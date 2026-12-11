// src/backend/controllers/despacho.controller.js — Épica 6: gestión de despacho (rol DESPACHADOR)
//   HU1 consultar pedidos pendientes · HU2 asignar domiciliario · HU3 despachar el pedido · HU4 consultar asignados
//
// El despachador se identifica con la cabecera X-Despachador-Id (mismo esquema de demostración que
// X-Cliente-Id y X-Domiciliario-Id). Todas las reglas se validan aquí, no solo en la interfaz.
//
// El despacho es INTERNO: no cambia el estado que ve el cliente. Tras despachar, el pedido sigue en
// "preparacion" hasta que el domiciliario pulsa "Iniciar entrega" (Épica 5), que lo pasa a "en_camino".
const { query } = require('../lib/db');
const { asincrono, idDeUrl } = require('../lib/util');
const { serializarPedido, itemsDe, ErrorNegocio, MSJ_NO_ENCONTRADO } = require('./pedidos.controller');

const MSJ_SIN_SESION = 'Inicia sesión para continuar.';
const MSJ_ASIGNADO = 'Domiciliario asignado correctamente';
const MSJ_SIN_DISPONIBLES = 'No hay domiciliarios disponibles en este momento';
const MSJ_SIN_SELECCION = 'Debe seleccionar un domiciliario';
const MSJ_YA_ASIGNADO = 'Este pedido ya tiene un domiciliario asignado';
const MSJ_DOM_NO_DISPONIBLE = 'El domiciliario seleccionado no está disponible en este momento.';
const MSJ_DOM_NO_ENCONTRADO = 'Domiciliario no encontrado.';
const MSJ_PREPARADO = 'Pedido marcado como preparado';
const MSJ_YA_PREPARADO = 'El pedido ya está marcado como preparado.';
const MSJ_DESPACHADO = 'Pedido despachado correctamente';
const MSJ_YA_DESPACHADO = 'Este pedido ya fue despachado. No se permite repetir el despacho.';
const MSJ_SIN_DOMICILIARIO = 'Debe asignar un domiciliario antes de despachar el pedido';
const MSJ_NO_PREPARADO = 'El pedido aún no está listo para ser despachado';
const MSJ_CANCELADO = 'Este pedido fue cancelado por el cliente. No se permite continuar el proceso de despacho.';
const MSJ_YA_SALIO = 'Este pedido ya salió a entrega.';

const VISTAS = ['pendientes', 'asignados', 'despacho'];
const HORA_ENTREGA_MIN = 60; // misma ventana que usa la asignación existente (pedidos.controller)

const responderError = (res, error) => res.status(error.status).json({ mensaje: error.mensaje });

// ---------------------------------------------------------------- identificación del despachador
const requiereDespachador = asincrono(async (req, res, next) => {
    const id = idDeUrl(req.get('x-despachador-id'));
    if (id === null) return res.status(401).json({ mensaje: MSJ_SIN_SESION });
    const { rows } = await query('SELECT id, nombre, correo, telefono, foto FROM despachadores WHERE id = $1', [id]);
    if (!rows[0]) return res.status(401).json({ mensaje: MSJ_SIN_SESION });
    req.despachador = rows[0];
    next();
});

// ---------------------------------------------------------------- consultas
const SELECT_PEDIDO = `
    SELECT p.*, c.nombre AS cliente_nombre, c.telefono AS cliente_telefono, c.foto AS cliente_foto,
           d.nombre AS dom_nombre, d.telefono AS dom_telefono, d.vehiculo AS dom_vehiculo, d.foto AS dom_foto
    FROM pedidos p
    JOIN clientes c ON c.id = p.cliente_id
    LEFT JOIN domiciliarios d ON d.id = p.domiciliario_id`;

const FILTRO_VISTA = {
    // HU1: confirmados (creados y con pago aprobado al crearlos) y sin domiciliario. Los cancelados salen solos.
    pendientes: `p.domiciliario_id IS NULL AND p.estado IN ('recibido', 'preparacion')`,
    // HU4: todo pedido con responsable, incluidos los despachados y los cancelados (se muestran como tal).
    asignados: 'p.domiciliario_id IS NOT NULL',
    // HU3: preparados, con domiciliario y aún sin despachar.
    despacho: `p.domiciliario_id IS NOT NULL AND p.estado = 'preparacion'
               AND p.preparado_en IS NOT NULL AND p.despachado_en IS NULL`
};
const ORDEN_VISTA = {
    pendientes: 'p.creado_en ASC, p.id ASC',
    asignados: 'p.id DESC', // se reordena por hora de asignación en listarPedidos
    despacho: 'p.preparado_en ASC, p.id ASC'
};

// Estado del proceso interno, tal como lo muestran los mockups ("Información del despacho").
const despachoDe = (p) => {
    const cancelado = p.estado === 'cancelado';
    const preparado = Boolean(p.preparado_en);
    const despachado = Boolean(p.despachado_en);
    let estado = 'pendiente';
    if (cancelado) estado = 'bloqueado';
    else if (despachado) estado = 'despachado';
    return {
        estado,                                              // pendiente | despachado | bloqueado
        preparacion: cancelado ? 'cancelado' : preparado ? 'preparado' : 'en_preparacion',
        // Etiqueta de la columna "Responsable / estado" del listado de asignados.
        etapa: cancelado ? 'cancelado' : despachado ? 'despachado' : preparado ? 'preparado' : 'en_preparacion',
        puedeAsignar: !cancelado && !p.domiciliario_id && (p.estado === 'recibido' || p.estado === 'preparacion'),
        puedeMarcarPreparado: !cancelado && !preparado && (p.estado === 'recibido' || p.estado === 'preparacion'),
        listoParaDespacho: !cancelado && !despachado && preparado && Boolean(p.domiciliario_id) && p.estado === 'preparacion'
    };
};

const aPedidoDespacho = async (fila) => ({
    ...serializarPedido(fila, await itemsDe(fila.id)),
    domiciliario: fila.domiciliario_id
        ? { id: fila.domiciliario_id, nombre: fila.dom_nombre, telefono: fila.dom_telefono, vehiculo: fila.dom_vehiculo, foto: fila.dom_foto || '' }
        : null,
    despacho: despachoDe(fila)
});

const leerPedido = async (id) => {
    const { rows } = await query(`${SELECT_PEDIDO} WHERE p.id = $1`, [id]);
    return rows[0] ? aPedidoDespacho(rows[0]) : null;
};

// Disponible = no tiene ninguna entrega "en camino" en este momento (regla acordada para E6-HU2).
const domiciliariosConDisponibilidad = async () => {
    const { rows } = await query('SELECT id, nombre, telefono, vehiculo, foto FROM domiciliarios ORDER BY nombre, id');
    const ocupados = await query(
        `SELECT DISTINCT domiciliario_id FROM pedidos WHERE estado = 'en_camino' AND domiciliario_id IS NOT NULL`
    );
    const idsOcupados = new Set(ocupados.rows.map((r) => Number(r.domiciliario_id)));
    return rows.map((d) => ({
        id: d.id, nombre: d.nombre, telefono: d.telefono, vehiculo: d.vehiculo, foto: d.foto || '',
        disponible: !idsOcupados.has(Number(d.id))
    }));
};

// GET /api/despacho/pedidos?vista=pendientes|asignados|despacho
const listarPedidos = asincrono(async (req, res) => {
    const vista = VISTAS.includes(req.query.vista) ? req.query.vista : 'pendientes';
    const { rows } = await query(`${SELECT_PEDIDO} WHERE ${FILTRO_VISTA[vista]} ORDER BY ${ORDEN_VISTA[vista]}`);
    const pedidos = [];
    for (const fila of rows) pedidos.push(await aPedidoDespacho(fila));
    if (vista === 'asignados') {
        const clave = (p) => p.asignadoEn || p.creadoEn || '';
        pedidos.sort((a, b) => (clave(a) < clave(b) ? 1 : clave(a) > clave(b) ? -1 : b.id - a.id));
    }
    const resumen = vista === 'asignados'
        ? { asignados: pedidos.length, despachados: pedidos.filter((p) => p.despachadoEn).length }
        : undefined;
    res.json({ vista, pedidos, total: pedidos.length, ...(resumen ? { resumen } : {}) });
});

// GET /api/despacho/pedidos/:id — detalle (productos, cliente, entrega, domiciliario, pago y despacho)
const obtenerPedido = asincrono(async (req, res) => {
    const id = idDeUrl(req.params.id);
    const pedido = id === null ? null : await leerPedido(id);
    if (!pedido) return res.status(404).json({ mensaje: MSJ_NO_ENCONTRADO });
    res.json({ pedido });
});

// GET /api/despacho/domiciliarios — lista con disponibilidad
const listarDomiciliarios = asincrono(async (req, res) => {
    const domiciliarios = await domiciliariosConDisponibilidad();
    res.json({ domiciliarios, disponibles: domiciliarios.filter((d) => d.disponible).length });
});

// ---------------------------------------------------------------- HU2: asignar domiciliario
// POST /api/despacho/pedidos/:id/asignar  { domiciliarioId }
const asignarDomiciliario = asincrono(async (req, res) => {
    const id = idDeUrl(req.params.id);
    if (id === null) return res.status(404).json({ mensaje: MSJ_NO_ENCONTRADO });
    try {
        const actual = (await query('SELECT id, estado, domiciliario_id FROM pedidos WHERE id = $1', [id])).rows[0];
        if (!actual) throw new ErrorNegocio(404, MSJ_NO_ENCONTRADO);
        if (actual.estado === 'cancelado') throw new ErrorNegocio(409, MSJ_CANCELADO);
        if (actual.domiciliario_id) {
            // CA4: se conserva la asignación existente; se devuelve el pedido para mostrar a quién está asignado.
            return res.status(409).json({ mensaje: MSJ_YA_ASIGNADO, pedido: await leerPedido(id) });
        }
        if (actual.estado !== 'recibido' && actual.estado !== 'preparacion') throw new ErrorNegocio(409, MSJ_YA_SALIO);

        const domiciliarioId = idDeUrl(req.body && req.body.domiciliarioId);
        if (domiciliarioId === null) throw new ErrorNegocio(400, MSJ_SIN_SELECCION);

        const lista = await domiciliariosConDisponibilidad();
        if (!lista.some((d) => d.disponible)) throw new ErrorNegocio(409, MSJ_SIN_DISPONIBLES);
        const elegido = lista.find((d) => Number(d.id) === domiciliarioId);
        if (!elegido) throw new ErrorNegocio(404, MSJ_DOM_NO_ENCONTRADO);
        if (!elegido.disponible) throw new ErrorNegocio(409, MSJ_DOM_NO_DISPONIBLE);

        const entrega = new Date(Date.now() + HORA_ENTREGA_MIN * 60000).toISOString();
        // Una sola sentencia: si otro despachador lo asignó un instante antes, no se sobrescribe.
        const r = await query(
            `UPDATE pedidos SET
                domiciliario_id = $2,
                asignado_en = now(),
                entrega_estimada = $3,
                estado = CASE WHEN estado = 'recibido' THEN 'preparacion' ELSE estado END,
                preparacion_en = CASE WHEN estado = 'recibido' THEN now() ELSE preparacion_en END
             WHERE id = $1 AND domiciliario_id IS NULL AND estado IN ('recibido', 'preparacion')
             RETURNING id`,
            [id, domiciliarioId, entrega]
        );
        if (!r.rows[0]) {
            const p = await leerPedido(id);
            if (p && p.estado === 'cancelado') throw new ErrorNegocio(409, MSJ_CANCELADO);
            return res.status(409).json({ mensaje: MSJ_YA_ASIGNADO, pedido: p });
        }
        res.json({ mensaje: MSJ_ASIGNADO, pedido: await leerPedido(id) });
    } catch (error) {
        if (error instanceof ErrorNegocio) return responderError(res, error);
        throw error;
    }
});

// ---------------------------------------------------------------- preparación (requisito de HU3)
// POST /api/despacho/pedidos/:id/preparado — el despachador confirma que el pedido está empacado y listo.
// Si seguía en "recibido", el cliente pasa a ver "En preparación".
const marcarPreparado = asincrono(async (req, res) => {
    const id = idDeUrl(req.params.id);
    if (id === null) return res.status(404).json({ mensaje: MSJ_NO_ENCONTRADO });
    try {
        const r = await query(
            `UPDATE pedidos SET
                preparado_en = now(),
                estado = CASE WHEN estado = 'recibido' THEN 'preparacion' ELSE estado END,
                preparacion_en = CASE WHEN estado = 'recibido' THEN now() ELSE preparacion_en END
             WHERE id = $1 AND estado IN ('recibido', 'preparacion') AND preparado_en IS NULL
             RETURNING id`,
            [id]
        );
        if (!r.rows[0]) {
            const p = (await query('SELECT estado, preparado_en FROM pedidos WHERE id = $1', [id])).rows[0];
            if (!p) throw new ErrorNegocio(404, MSJ_NO_ENCONTRADO);
            if (p.estado === 'cancelado') throw new ErrorNegocio(409, MSJ_CANCELADO);
            if (p.preparado_en) throw new ErrorNegocio(409, MSJ_YA_PREPARADO);
            throw new ErrorNegocio(409, MSJ_YA_SALIO);
        }
        res.json({ mensaje: MSJ_PREPARADO, pedido: await leerPedido(id) });
    } catch (error) {
        if (error instanceof ErrorNegocio) return responderError(res, error);
        throw error;
    }
});

// ---------------------------------------------------------------- HU3: despachar el pedido
// POST /api/despacho/pedidos/:id/despachar
// Registra fecha/hora y despachador. NO cambia el estado del cliente (sigue "En preparación").
// La notificación al domiciliario es el propio campo despachadoEn: su portal (E5) lo detecta y avisa
// "Pedido listo para recoger".
const despacharPedido = asincrono(async (req, res) => {
    const id = idDeUrl(req.params.id);
    if (id === null) return res.status(404).json({ mensaje: MSJ_NO_ENCONTRADO });
    try {
        const r = await query(
            `UPDATE pedidos SET despachado_en = now(), despachador_id = $2
             WHERE id = $1 AND estado = 'preparacion' AND domiciliario_id IS NOT NULL
               AND preparado_en IS NOT NULL AND despachado_en IS NULL
             RETURNING id`,
            [id, req.despachador.id]
        );
        if (!r.rows[0]) {
            const p = (await query(
                'SELECT estado, domiciliario_id, preparado_en, despachado_en FROM pedidos WHERE id = $1', [id]
            )).rows[0];
            if (!p) throw new ErrorNegocio(404, MSJ_NO_ENCONTRADO);
            if (p.estado === 'cancelado') throw new ErrorNegocio(409, MSJ_CANCELADO);
            if (p.despachado_en) throw new ErrorNegocio(409, MSJ_YA_DESPACHADO);
            if (!p.domiciliario_id) throw new ErrorNegocio(409, MSJ_SIN_DOMICILIARIO);
            if (!p.preparado_en) throw new ErrorNegocio(409, MSJ_NO_PREPARADO);
            throw new ErrorNegocio(409, MSJ_YA_SALIO);
        }
        const pedido = await leerPedido(id);
        res.json({
            mensaje: MSJ_DESPACHADO,
            pedido,
            notificacion: {
                domiciliarioId: pedido.domiciliario.id,
                mensaje: `${pedido.domiciliario.nombre} notificado para recoger el pedido.`
            }
        });
    } catch (error) {
        if (error instanceof ErrorNegocio) return responderError(res, error);
        throw error;
    }
});

const perfil = asincrono(async (req, res) => {
    res.json({ despachador: req.despachador });
});

module.exports = {
    requiereDespachador, listarPedidos, obtenerPedido, listarDomiciliarios,
    asignarDomiciliario, marcarPreparado, despacharPedido, perfil,
    MENSAJES: {
        MSJ_ASIGNADO, MSJ_SIN_DISPONIBLES, MSJ_SIN_SELECCION, MSJ_YA_ASIGNADO, MSJ_DOM_NO_DISPONIBLE,
        MSJ_PREPARADO, MSJ_YA_PREPARADO, MSJ_DESPACHADO, MSJ_YA_DESPACHADO, MSJ_SIN_DOMICILIARIO,
        MSJ_NO_PREPARADO, MSJ_CANCELADO
    }
};
