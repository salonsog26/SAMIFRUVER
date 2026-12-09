// src/utils/despacho.js — Épica 6: llamadas a la API del despachador, textos y formatos de las pantallas.
// Mientras la autenticación sea de demostración, el despachador se identifica con X-Despachador-Id
// (igual que el cliente con X-Cliente-Id y el domiciliario con X-Domiciliario-Id).
import { API_URL } from './config';
import { obtenerSesion } from './auth';
import { formatoCOP, fechaCorta, fechaLarga } from './pedidos';
import { hora12 } from './domicilios';

const cabeceras = (extra = {}) => {
    const sesion = obtenerSesion();
    return {
        'Content-Type': 'application/json',
        ...(sesion?.id ? { 'X-Despachador-Id': String(sesion.id) } : {}),
        ...extra
    };
};

// Devuelve { ok, status, data, red? } sin lanzar errores: las pantallas deciden qué mensaje mostrar.
async function pedir(ruta, opciones = {}) {
    try {
        const respuesta = await fetch(`${API_URL}${ruta}`, { ...opciones, headers: cabeceras(opciones.headers) });
        let data = {};
        try { data = await respuesta.json(); } catch (e) { /* respuesta sin cuerpo */ }
        return { ok: respuesta.ok, status: respuesta.status, data };
    } catch (error) {
        return { ok: false, status: 0, red: true, data: {}, mensaje: 'No se pudo conectar con el servidor. Intenta de nuevo.' };
    }
}

export const listarPedidosDespacho = (vista) => pedir(`/api/despacho/pedidos?vista=${vista}`);
export const obtenerPedidoDespacho = (id) => pedir(`/api/despacho/pedidos/${id}`);
export const listarDomiciliariosDespacho = () => pedir('/api/despacho/domiciliarios');
export const asignarDomiciliarioDespacho = (id, domiciliarioId) =>
    pedir(`/api/despacho/pedidos/${id}/asignar`, { method: 'POST', body: JSON.stringify({ domiciliarioId }) });
export const marcarPreparadoDespacho = (id) => pedir(`/api/despacho/pedidos/${id}/preparado`, { method: 'POST' });
export const despacharPedidoDespacho = (id) => pedir(`/api/despacho/pedidos/${id}/despachar`, { method: 'POST' });
export const obtenerPerfilDespachador = () => pedir('/api/despacho/perfil');

// ------------------------------------------------------------ pestañas del módulo (Login → Inicio → Pedidos)
export const PESTANAS = [
    { clave: 'pendientes', texto: 'Pendientes', ruta: '/despachador/pedidos/pendientes' },
    { clave: 'asignados', texto: 'Asignados', ruta: '/despachador/pedidos/asignados' },
    { clave: 'despacho', texto: 'Despacho de pedidos', ruta: '/despachador/pedidos/despacho' }
];

// ------------------------------------------------------------ textos de los criterios de aceptación
export const MSJ_SIN_PENDIENTES = 'No hay pedidos pendientes por el momento';
export const MSJ_SIN_PENDIENTES_DETALLE = 'Los nuevos pedidos confirmados aparecerán aquí para su asignación.';
export const MSJ_SIN_ASIGNADOS = 'No hay pedidos asignados por el momento';
export const MSJ_SIN_ASIGNADOS_DETALLE = 'Cuando asignes un domiciliario, podrás consultar aquí sus pedidos.';
export const MSJ_SIN_DESPACHO = 'No hay pedidos listos para despachar';
export const MSJ_SIN_DESPACHO_DETALLE = 'Los pedidos preparados y con domiciliario asignado aparecerán aquí.';
export const MSJ_NUEVO_PEDIDO = (numero) => `Nuevo pedido confirmado: ${numero}. Ya está disponible para asignar.`;
export const MSJ_PEDIDO_CANCELADO = (numero) => `El cliente canceló el pedido ${numero}. Se retiró del listado y no puede asignarse.`;

export const MSJ_ASIGNADO = 'Domiciliario asignado correctamente';
export const MSJ_SIN_DISPONIBLES = 'No hay domiciliarios disponibles en este momento';
export const MSJ_SELECCIONE = 'Debe seleccionar un domiciliario';
export const MSJ_YA_ASIGNADO = 'Este pedido ya tiene un domiciliario asignado';
export const MSJ_ERROR_ASIGNAR = 'No fue posible asignar el domiciliario. Intente nuevamente';

export const MSJ_DESPACHADO = 'Pedido despachado correctamente';
export const MSJ_SIN_DOMICILIARIO = 'Debe asignar un domiciliario antes de despachar el pedido';
export const MSJ_NO_PREPARADO = 'El pedido aún no está listo para ser despachado';
export const MSJ_ERROR_DESPACHAR = 'No fue posible despachar el pedido. Intente nuevamente';
export const MSJ_LISTO_DESPACHO = 'Pedido preparado y con domiciliario asignado. Disponible en Despacho de pedidos.';
export const MSJ_PREPARADO = 'Pedido marcado como preparado';
export const MSJ_ERROR_PREPARADO = 'No fue posible actualizar la preparación del pedido. Intente nuevamente';
export const MSJ_CANCELADO_DETALLE = 'Cancelado por el cliente · No se permite continuar el proceso de despacho.';

// ------------------------------------------------------------ etiquetas
export const ETIQUETA_PAGO = { tarjeta: 'Tarjeta', mercadopago: 'Mercado Pago', efectivo: 'Efectivo' };
export const etiquetaPago = (metodo) => ETIQUETA_PAGO[metodo] || metodo || '';

// Estado del cobro tal como lo muestran los mockups ("Pendiente de cobro", "No cobrado"...).
export const etiquetaEstadoPago = (p) => {
    if (p.metodoPago === 'efectivo') {
        if (p.pagoEstado === 'aprobado') return 'Cobrado';
        return p.estado === 'cancelado' ? 'No cobrado' : 'Pendiente de cobro';
    }
    if (p.estado === 'cancelado' && p.devolucionIniciada) return 'Devolución iniciada';
    return 'Pagado';
};
export const notaPago = (p) => (p.metodoPago === 'efectivo' ? 'Cobrar al entregar' : 'Pagado en línea');

// Columna "Responsable / estado" (Asignados y Despacho de pedidos).
export const ETAPAS_DESPACHO = {
    en_preparacion: { texto: 'En preparación', tono: 'gris' },
    preparado: { texto: 'Preparado', tono: 'verde' },
    despachado: { texto: 'Despachado', tono: 'verde' },
    cancelado: { texto: 'Cancelado', tono: 'rojo' }
};
export const etiquetaEtapa = (etapa) => ETAPAS_DESPACHO[etapa]?.texto || etapa;

// Seguimiento del cliente (independiente del despacho interno).
export const SEGUIMIENTO_CLIENTE = {
    recibido: 'Pedido recibido', preparacion: 'En preparación', en_camino: 'En camino', entregado: 'Entregado', cancelado: 'Cancelado'
};

// ------------------------------------------------------------ formatos (siempre en hora de Colombia)
// "$32.000 COP" como en los mockups.
export const cop = (valor) => `${formatoCOP(valor).replace('$ ', '$')} COP`;
export const copCorto = (valor) => formatoCOP(valor).replace('$ ', '$');

const MESES_CORTOS = /^(\d+) (\S+) \d{4}$/;
// "20 nov. · 10:02 a. m."
export const fechaHoraLista = (iso) => {
    if (!iso) return '';
    const m = fechaCorta(iso).match(MESES_CORTOS);
    const dia = m ? `${m[1]} ${m[2]}` : fechaCorta(iso);
    return `${dia} · ${hora12(iso)}`;
};
// "20 nov. 2026, 10:35 a. m."
export const fechaHoraDespacho = (iso) => (iso ? `${fechaCorta(iso)}, ${hora12(iso)}` : '');
// "20 de noviembre de 2026 · 10:02 a. m."
export const fechaLargaHora12 = (iso) => (iso ? `${fechaLarga(iso)} · ${hora12(iso)}` : '');

// Clave AAAA-MM-DD en hora de Colombia, para el filtro de fecha.
const DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit', day: '2-digit' });
export const diaBogota = (iso) => (iso ? DIA.format(new Date(iso)) : '');
export const hoyBogota = () => DIA.format(new Date());
// "20 nov. 2026" a partir de "2026-11-20" (mediodía para no cambiar de día por la zona horaria).
export const etiquetaDia = (clave) => (clave ? fechaCorta(`${clave}T12:00:00-05:00`) : 'Todas las fechas');

// "Carrera 15 # 63-42, apto. 302" y "Chapinero · Bogotá"
export const zonaDe = (direccion = {}) =>
    [direccion.alias && direccion.alias !== 'Casa' ? direccion.alias : null, direccion.ciudad].filter(Boolean).join(' · ');

// "2 lb × $5.000"
export const detalleItem = (item) => {
    const unidad = item.unidad === 'unidad' ? (item.cantidad === 1 ? 'unidad' : 'unidades') : (item.unidad || 'lb');
    return `${item.cantidad} ${unidad} × ${copCorto(item.precioUnitario)}`;
};

// Búsqueda por número de pedido, cliente, dirección o domiciliario.
export const coincideBusqueda = (pedido, termino) => {
    const q = String(termino || '').trim().toLowerCase();
    if (!q) return true;
    const d = pedido.direccion || {};
    return [pedido.numero, pedido.clienteNombre, d.nombre, d.linea, d.ciudad, pedido.domiciliario?.nombre]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
};
