// PRUEBAS UNITARIAS · Sprint 6 · Épica E6 Gestión de despacho (backend)
// Unidades: requiereDespachador, listarPedidos (vistas y resumen), listarDomiciliarios
// (disponibilidad), asignarDomiciliario (reglas HU2), marcarPreparado y despacharPedido —
// ejecutadas con dobles de BD (tests/unitarias/dobles.js).
// clasificacion: caja blanca — decisiones de estado, caminos de error 400/404/409 y ordenamiento.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cargarConBaseSimulada, respuestaSimulada, filas, ejecutar } from './dobles.js';

const require = createRequire(import.meta.url);
const dc = require('../../controllers/despacho.controller');

const DESP = { id: 3, nombre: 'Laura Gómez', correo: 'desp@c.com', telefono: '300', foto: '' };

const FILA = {
    id: 7, estado: 'preparacion', subtotal: '27000.00', domicilio: '5000.00', total: '32000.00',
    metodo_pago: 'efectivo', pago_detalle: 'Efectivo al recibir', pago_estado: 'pendiente',
    pago_referencia: null, pagado_en: null, devolucion_ref: null, devolucion_iniciada: false,
    dir_alias: 'Casa', dir_nombre: 'Ana Pérez', dir_linea: 'Carrera 15 # 63-42', dir_ciudad: 'Bogotá',
    dir_telefono: '3001234567', dir_indicaciones: '', entrega_estimada: null, domiciliario_id: null,
    cliente_nombre: 'Ana Pérez', cliente_telefono: '3001234567', cliente_foto: '',
    repartidor_nombre: null, repartidor_vehiculo: null, repartidor_telefono: null,
    asignado_en: null, preparado_en: null, despachado_en: null, creado_en: '2026-11-20T14:02:00.000Z',
    en_camino_en: null, entregado_en: null, cancelado_en: null, devuelto_en: null, preparacion_en: null
};
const ITEM = { id: 1, pedido_id: 7, producto_id: 1, nombre: 'Tomate', imagen: '/x.webp', unidad: 'lb', precio_unitario: '5000.00', cantidad: '2', subtotal: '10000.00' };

let entorno;
afterEach(() => {
    if (entorno) entorno.restaurar();
    entorno = null;
    vi.restoreAllMocks();
});

const conDesp = (params = {}, query = {}, body = {}) => ({
    params, query, body, get: () => '3', despachador: DESP
});

const { firmar } = require('../../lib/tokens');
const bearer = (rol, id) => `Bearer ${firmar(rol, id)}`;

describe('E6 autenticación del despachador (requiereDespachador)', () => {
    const llamar = async (req, res) => {
        const next = vi.fn();
        await entorno.controlador.requiereDespachador(req, res, next);
        return next;
    };

    it('E6_HU_PU001 · sin cabecera → 401; id inexistente → 401; válido → next()', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        const res = respuestaSimulada();
        const n1 = await llamar({ get: () => undefined }, res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(n1).not.toHaveBeenCalled();

        entorno.query.mockResolvedValueOnce(filas());
        const res2 = respuestaSimulada();
        const n2 = await llamar({ get: () => bearer('despachador', 99) }, res2);
        expect(res2.status).toHaveBeenCalledWith(401);
        expect(n2).not.toHaveBeenCalled();

        entorno.query.mockResolvedValueOnce(filas({ id: 3, nombre: 'Laura', correo: 'd@c.com', telefono: '300', foto: '' }));
        const res3 = respuestaSimulada();
        const req = { get: () => bearer('despachador', 3) };
        const n3 = await llamar(req, res3);
        expect(n3).toHaveBeenCalled();
        expect(req.despachador.nombre).toBe('Laura');
    });
});

describe('E6-HU1 Listado de pedidos pendientes', () => {
    it('E6_HU1_PU001 · vista inválida → "pendientes"; filtra y devuelve total', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA))   // pedidos de la vista
            .mockResolvedValueOnce(filas(ITEM));  // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.listarPedidos, conDesp({}, { vista: 'xyz' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.vista).toBe('pendientes');
        expect(data.pedidos[0].numero).toBe('SF-1007');
        expect(data.pedidos[0].despacho.estado).toBe('pendiente');
        expect(data.pedidos[0].despacho.etapa).toBe('en_preparacion');
    });

    it('E6_HU1_PU002 · vista "asignados" incluye resumen {asignados, despachados}', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        const FILA_ASIG = {
            ...FILA, domiciliario_id: 1, asignado_en: '2026-11-20T14:30:00.000Z',
            dom_nombre: 'Carlos Ruiz', dom_telefono: '310', dom_vehiculo: 'Moto', dom_foto: ''
        };
        entorno.query
            .mockResolvedValueOnce(filas(FILA_ASIG))
            .mockResolvedValueOnce(filas(ITEM));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.listarPedidos, conDesp({}, { vista: 'asignados' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.vista).toBe('asignados');
        expect(data.resumen).toEqual({ asignados: 1, despachados: 0 });
        expect(data.pedidos[0].domiciliario.nombre).toBe('Carlos Ruiz');
    });
});

describe('E6-HU2 Asignar domiciliario', () => {
    it('E6_HU2_PU001 · pedido inexistente → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query.mockResolvedValueOnce(filas());
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '99' }, {}, { domiciliarioId: 1 }), res);
        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E6_HU2_PU002 · pedido cancelado → 409 "fue cancelado por el cliente"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query.mockResolvedValueOnce(filas({ id: 7, estado: 'cancelado', domiciliario_id: null }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, { domiciliarioId: 1 }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toContain('cancelado');
    });

    it('E6_HU2_PU003 · pedido ya con domiciliario → 409 conservando la asignación', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7, estado: 'preparacion', domiciliario_id: 2 }))
            .mockResolvedValueOnce(filas({ ...FILA, domiciliario_id: 2, dom_nombre: 'Otro' })) // leerPedido SELECT
            .mockResolvedValueOnce(filas(ITEM));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, { domiciliarioId: 1 }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_YA_ASIGNADO);
    });

    it('E6_HU2_PU004 · sin domiciliarioId → 400 "Debe seleccionar un domiciliario"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query.mockResolvedValueOnce(filas({ id: 7, estado: 'preparacion', domiciliario_id: null }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, {}), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_SIN_SELECCION);
    });

    it('E6_HU2_PU005 · sin domiciliarios disponibles → 409', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7, estado: 'preparacion', domiciliario_id: null })) // pedido
            .mockResolvedValueOnce(filas({ id: 1, nombre: 'Carlos', telefono: '310', vehiculo: 'Moto', foto: '' })) // lista doms
            .mockResolvedValueOnce(filas({ domiciliario_id: 1 })); // ocupados en_camino
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, { domiciliarioId: 1 }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_SIN_DISPONIBLES);
    });

    it('E6_HU2_PU006 · domiciliario inexistente → 404; existente pero ocupado → 409', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7, estado: 'preparacion', domiciliario_id: null }))
            .mockResolvedValueOnce(filas({ id: 1, nombre: 'Carlos', telefono: '310', vehiculo: 'Moto', foto: '' }))
            .mockResolvedValueOnce(filas()); // ninguno ocupado
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, { domiciliarioId: 99 }), res);
        expect(res.status).toHaveBeenCalledWith(404);

        entorno.query
            .mockResolvedValueOnce(filas({ id: 7, estado: 'preparacion', domiciliario_id: null }))
            .mockResolvedValueOnce(filas({ id: 1, nombre: 'Carlos', telefono: '310', vehiculo: 'Moto', foto: '' }))
            .mockResolvedValueOnce(filas({ domiciliario_id: 1 }));
        const res2 = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, { domiciliarioId: 1 }), res2);
        expect(res2.status).toHaveBeenCalledWith(409);
    });

    it('E6_HU2_PU007 · asignación correcta → 200 con entrega_estimada ~60 min y estado "preparacion"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        const FILA_ASIG = {
            ...FILA, estado: 'preparacion', domiciliario_id: 1, asignado_en: '2026-11-20T15:00:00.000Z',
            entrega_estimada: '2026-11-20T16:00:00.000Z',
            dom_nombre: 'Carlos Ruiz', dom_telefono: '310', dom_vehiculo: 'Moto', dom_foto: ''
        };
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7, estado: 'recibido', domiciliario_id: null })) // pedido
            .mockResolvedValueOnce(filas({ id: 1, nombre: 'Carlos', telefono: '310', vehiculo: 'Moto', foto: '' })) // doms
            .mockResolvedValueOnce(filas())                                                      // ocupados
            .mockResolvedValueOnce(filas({ id: 7 }))                                             // UPDATE RETURNING
            .mockResolvedValueOnce(filas(FILA_ASIG))                                             // leerPedido
            .mockResolvedValueOnce(filas(ITEM));                                                 // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.asignarDomiciliario, conDesp({ id: '7' }, {}, { domiciliarioId: 1 }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.mensaje).toBe(dc.MENSAJES.MSJ_ASIGNADO);
        expect(data.pedido.domiciliario.id).toBe(1);
        // entrega estimada ≈ ahora + 60 min (ISO)
        const params = entorno.query.mock.calls[3][1];
        expect(new Date(params[2]).getTime() - Date.now()).toBeGreaterThan(55 * 60000);
    });
});

describe('E6 marcar preparado', () => {
    it('E6_PU001 · pedido inexistente → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query.mockResolvedValueOnce(filas());   // UPDATE vacío
        entorno.query.mockResolvedValueOnce(filas());   // SELECT estado → vacío
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.marcarPreparado, conDesp({ id: '99' }), res);
        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E6_PU002 · ya preparado → 409 "El pedido ya está marcado como preparado."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'preparacion', preparado_en: '2026-11-20T14:10:00.000Z' }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.marcarPreparado, conDesp({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_YA_PREPARADO);
    });
});

describe('E6-HU3 Despachar pedido', () => {
    it('E6_HU3_PU001 · pedido inexistente → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas())   // UPDATE vacío
            .mockResolvedValueOnce(filas()); // SELECT → vacío
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.despacharPedido, conDesp({ id: '99' }), res);
        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E6_HU3_PU002 · sin domiciliario → 409 "Debe asignar un domiciliario antes de despachar"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'preparacion', domiciliario_id: null, preparado_en: 'x', despachado_en: null }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.despacharPedido, conDesp({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_SIN_DOMICILIARIO);
    });

    it('E6_HU3_PU003 · sin preparar → 409 "El pedido aún no está listo para ser despachado"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'preparacion', domiciliario_id: 1, preparado_en: null, despachado_en: null }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.despacharPedido, conDesp({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_NO_PREPARADO);
    });

    it('E6_HU3_PU004 · ya despachado → 409 "No se permite repetir el despacho"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'preparacion', domiciliario_id: 1, preparado_en: 'x', despachado_en: '2026-11-20T15:00:00Z' }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.despacharPedido, conDesp({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(dc.MENSAJES.MSJ_YA_DESPACHADO);
    });

    it('E6_HU3_PU005 · despacho correcto → 200 con notificación al domiciliario', async () => {
        entorno = cargarConBaseSimulada('../../controllers/despacho.controller');
        const FILA_DESP = {
            ...FILA, estado: 'preparacion', domiciliario_id: 1, preparado_en: '2026-11-20T14:10:00.000Z',
            despachado_en: '2026-11-20T15:00:00.000Z',
            dom_nombre: 'Carlos Ruiz', dom_telefono: '310', dom_vehiculo: 'Moto', dom_foto: ''
        };
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7 }))        // UPDATE RETURNING
            .mockResolvedValueOnce(filas(FILA_DESP))       // leerPedido SELECT
            .mockResolvedValueOnce(filas(ITEM));           // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.despacharPedido, conDesp({ id: '7' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.mensaje).toBe(dc.MENSAJES.MSJ_DESPACHADO);
        expect(data.notificacion).toMatchObject({ domiciliarioId: 1 });
        expect(data.notificacion.mensaje).toContain('Carlos Ruiz');
        expect(data.pedido.despacho.estado).toBe('despachado');
    });
});
