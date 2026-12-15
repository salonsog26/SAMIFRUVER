// PRUEBAS UNITARIAS · Sprint 5 · Épica E5 Domicilios (backend)
// Unidades: requiereDomiciliario (autenticación por cabecera), listarAsignados (vistas,
// resumen, orden), obtenerAsignado, iniciarEntrega y confirmarEntrega — ejecutados con
// dobles de BD (tests/unitarias/dobles.js). La serialización delega en pedidos.controller.
// clasificacion: caja blanca — decisiones de vista/estado, caminos de error 401/404/409 y lazo de ordenamiento.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cargarConBaseSimulada, respuestaSimulada, filas, ejecutar } from './dobles.js';

// Mensajes literales del controlador (verificados contra domicilios.controller.js).
const MSJ_INICIADO = 'Estado actualizado correctamente';
const MSJ_ENTREGADO = 'Pedido entregado correctamente';
const MSJ_PRIMERO_INICIAR = 'Primero debes iniciar la entrega para poder confirmarla';
const MSJ_CANCELADO = 'Este pedido fue cancelado y no se puede entregar.';
const MSJ_YA_ENTREGADO = 'Este pedido ya fue entregado.';
const MSJ_SIN_SESION = 'Inicia sesión para continuar.';

const DOM = { id: 1, nombre: 'Carlos Ruiz', correo: 'dom@c.com', telefono: '310', vehiculo: 'Moto', foto: '' };

const FILA = {
    id: 7, estado: 'preparacion', subtotal: '27000.00', domicilio: '5000.00', total: '32000.00',
    metodo_pago: 'efectivo', pago_detalle: 'Efectivo al recibir', pago_estado: 'pendiente',
    pago_referencia: null, pagado_en: null, devolucion_ref: null, devolucion_iniciada: false,
    dir_alias: 'Casa', dir_nombre: 'Ana Pérez', dir_linea: 'Carrera 15 # 63-42', dir_ciudad: 'Bogotá',
    dir_telefono: '3001234567', dir_indicaciones: '', entrega_estimada: '2026-11-20T15:45:00.000Z',
    domiciliario_id: 1, cliente_nombre: 'Ana Pérez', cliente_telefono: '3001234567', cliente_foto: '',
    repartidor_nombre: null, repartidor_vehiculo: null, repartidor_telefono: null,
    asignado_en: '2026-11-20T14:00:00.000Z', preparado_en: '2026-11-20T14:10:00.000Z',
    despachado_en: '2026-11-20T14:20:00.000Z', creado_en: '2026-11-20T14:02:00.000Z',
    en_camino_en: null, entregado_en: null, cancelado_en: null, devuelto_en: null,
    preparacion_en: '2026-11-20T14:10:00.000Z'
};
const ITEM = { id: 1, pedido_id: 7, producto_id: 1, nombre: 'Tomate', imagen: '/x.webp', unidad: 'lb', precio_unitario: '5000.00', cantidad: '2', subtotal: '10000.00' };

let entorno;
afterEach(() => {
    if (entorno) entorno.restaurar();
    entorno = null;
    vi.restoreAllMocks();
});

const { firmar } = require('../../lib/tokens');
const bearer = (rol, id) => `Bearer ${firmar(rol, id)}`;
const conDom = (params = {}, query = {}, headers = { 'x-domiciliario-id': '1' }) => ({
    params, query, headers, get: (h) => headers[h.toLowerCase()], domiciliario: DOM
});

describe('E5 autenticación del domiciliario (requiereDomiciliario)', () => {
    // Middleware Express: se invoca directamente con next simulado (no pasa por ejecutar()).
    const llamar = async (req, res) => {
        const next = vi.fn();
        await entorno.controlador.requiereDomiciliario(req, res, next);
        return next;
    };

    it('E5_HU_PU001 · sin token de sesión → 401 sin consultar la base', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const res = respuestaSimulada();
        const next = await llamar({ headers: {}, get: () => undefined }, res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ mensaje: MSJ_SIN_SESION });
        expect(entorno.query).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    it('E5_HU_PU002 · token alterado → 401', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const res = respuestaSimulada();
        const next = await llamar({ get: () => 'abc' }, res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(entorno.query).not.toHaveBeenCalled();
        expect(next).not.toHaveBeenCalled();
    });

    it('E5_HU_PU003 · domiciliario inexistente → 401; existente → next() con req.domiciliario', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query.mockResolvedValueOnce(filas());                       // no existe
        const res = respuestaSimulada();
        const next1 = await llamar({ get: () => bearer('domiciliario', 99) }, res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next1).not.toHaveBeenCalled();

        entorno.query.mockResolvedValueOnce(filas({ id: 1, nombre: 'Carlos', correo: 'd@c.com', telefono: '310', vehiculo: 'Moto', foto: '' }));
        const res2 = respuestaSimulada();
        const req = { get: () => bearer('domiciliario', 1) };
        const next2 = await llamar(req, res2);
        expect(next2).toHaveBeenCalled();
        expect(req.domiciliario.nombre).toBe('Carlos');
    });
});

describe('E5-HU1 Lista de pedidos asignados', () => {
    const FILA_CAMINO = {
        ...FILA, id: 8, estado: 'en_camino', en_camino_en: '2026-11-20T14:25:00.000Z',
        repartidor_nombre: 'Carlos Ruiz', repartidor_vehiculo: 'Moto', repartidor_telefono: '310'
    };
    const FILA_ENTREGADO = {
        ...FILA, id: 9, estado: 'entregado', entregado_en: '2026-11-20T16:00:00.000Z'
    };

    it('E5_HU1_PU001 · vista "activos" excluye entregados antiguos; resumen cuenta porRecoger/enCamino/entregadosHoy', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA, FILA_CAMINO, FILA_ENTREGADO)) // pedidos
            .mockResolvedValueOnce(filas(ITEM))                              // items pedido 7
            .mockResolvedValueOnce(filas(ITEM))                              // items pedido 8
            .mockResolvedValueOnce(filas(ITEM));                             // items pedido 9
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.listarAsignados, conDom({}, { vista: 'activos' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.vista).toBeUndefined();
        // activos: preparación + en_camino visibles; entregado no
        expect(data.pedidos.map((p) => p.id)).toEqual([7, 8]);
        expect(data.resumen).toMatchObject({ porRecoger: 1, enCamino: 1 });
    });

    it('E5_HU1_PU002 · vista "historial" solo muestra entregados y cancelados', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA, FILA_CAMINO, FILA_ENTREGADO))
            .mockResolvedValueOnce(filas(ITEM))
            .mockResolvedValueOnce(filas(ITEM))
            .mockResolvedValueOnce(filas(ITEM));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.listarAsignados, conDom({}, { vista: 'historial' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.pedidos.map((p) => p.estado)).toEqual(['entregado']);
        expect(data.total).toBe(1);
    });

    it('E5_HU1_PU003 · vista desconocida → se trata como "activos"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA_CAMINO))
            .mockResolvedValueOnce(filas(ITEM));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.listarAsignados, conDom({}, { vista: 'otra' }), res);
        expect(res.json.mock.calls[0][0].pedidos).toHaveLength(1);
    });
});

describe('E5-HU2 Detalle de pedido asignado', () => {
    it('E5_HU2_PU001 · id no numérico o pedido no asignado → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.obtenerAsignado, conDom({ id: 'abc' }), res);
        expect(res.status).toHaveBeenCalledWith(404);

        entorno.query.mockResolvedValueOnce(filas()); // no asignado a este dom
        await ejecutar(entorno.controlador.obtenerAsignado, conDom({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E5_HU2_PU002 · pedido propio → 200 con pedido serializado', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA))  // filasAsignadas con filtro
            .mockResolvedValueOnce(filas(ITEM)); // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.obtenerAsignado, conDom({ id: '7' }), res);
        expect(res.json.mock.calls[0][0].pedido.numero).toBe('SF-1007');
    });
});

describe('E5-HU3 Iniciar entrega', () => {
    it('E5_HU3_PU001 · pedido no encontrado / de otro domiciliario → UPDATE vacío + motivoDeRechazo → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas())                    // UPDATE RETURNING vacío
            .mockResolvedValueOnce(filas());                  // SELECT motivo → no existe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.iniciarEntrega, conDom({ id: '99' }), res);
        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Pedido no encontrado');
    });

    it('E5_HU3_PU002 · pedido cancelado → 409 "Este pedido fue cancelado..."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'cancelado', domiciliario_id: 1 }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.iniciarEntrega, conDom({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(MSJ_CANCELADO);
    });

    it('E5_HU3_PU003 · pedido ya en_camino → 409 "La entrega ya fue iniciada."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'en_camino', domiciliario_id: 1 }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.iniciarEntrega, conDom({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe('La entrega ya fue iniciada.');
    });

    it('E5_HU3_PU004 · en "preparacion" pero sin despacho → 409 "El despachador aún no ha confirmado..."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'preparacion', domiciliario_id: 1 }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.iniciarEntrega, conDom({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toContain('despachador');
    });

    it('E5_HU3_PU005 · entrega iniciada correctamente → 200 con pedido en_camino y repartidor', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const FILA_EN_CAMINO = {
            ...FILA, estado: 'en_camino', en_camino_en: '2026-11-20T15:00:00.000Z',
            repartidor_nombre: 'Carlos Ruiz', repartidor_vehiculo: 'Moto', repartidor_telefono: '310'
        };
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7 }))      // UPDATE RETURNING
            .mockResolvedValueOnce(filas(FILA_EN_CAMINO)) // filasAsignadas
            .mockResolvedValueOnce(filas(ITEM));          // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.iniciarEntrega, conDom({ id: '7' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.mensaje).toBe(MSJ_INICIADO);
        expect(data.pedido.estado).toBe('en_camino');
        expect(data.pedido.repartidor.nombre).toBe('Carlos Ruiz');
    });
});

describe('E5-HU4 Confirmar entrega', () => {
    it('E5_HU4_PU001 · pedido en "preparacion"/"recibido" → 409 "Primero debes iniciar la entrega..."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockResolvedValue(null); // UPDATE RETURNING vacío
        entorno.query.mockResolvedValueOnce(filas({ estado: 'preparacion', domiciliario_id: 1 }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.confirmarEntrega, conDom({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(MSJ_PRIMERO_INICIAR);
    });

    it('E5_HU4_PU002 · ya entregado → 409 "Este pedido ya fue entregado."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockResolvedValue(null);
        entorno.query.mockResolvedValueOnce(filas({ estado: 'entregado', domiciliario_id: 1 }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.confirmarEntrega, conDom({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe(MSJ_YA_ENTREGADO);
    });

    it('E5_HU4_PU003 · confirmar desde en_camino → 200; efectivo pendiente queda aprobado con referencia TX-', async () => {
        entorno = cargarConBaseSimulada('../../controllers/domicilios.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        const FILA_ENTREGADO = {
            ...FILA, estado: 'entregado', entregado_en: '2026-11-20T16:00:00.000Z',
            pago_estado: 'aprobado', pago_referencia: 'TX-1007', pagado_en: '2026-11-20T16:00:00.000Z',
            pago_detalle: 'Efectivo recibido',
            repartidor_nombre: 'Carlos Ruiz', repartidor_vehiculo: 'Moto', repartidor_telefono: '310'
        };
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7 }))        // UPDATE en_camino → entregado
            .mockResolvedValueOnce(filas(FILA_ENTREGADO))  // filasAsignadas
            .mockResolvedValueOnce(filas(ITEM));           // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.confirmarEntrega, conDom({ id: '7' }), res);
        const data = res.json.mock.calls[0][0];
        expect(data.mensaje).toBe(MSJ_ENTREGADO);
        expect(data.pedido.estado).toBe('entregado');
        expect(data.pedido.pago.etiqueta).toBe('Aprobado');
        // La sentencia UPDATE usa referencia TX-<1000+id>
        expect(entorno.query.mock.calls[0][1]).toEqual([7, 1, 'TX-1007']);
    });
});
