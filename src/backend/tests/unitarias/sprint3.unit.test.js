// PRUEBAS UNITARIAS · Sprint 3 · Épica E3 Gestión de pedidos (backend)
// Unidades: serializarPedido/aPedido, numeroPedido (puras, sin BD) y los caminos de error de
// crearPedido/listarPedidos/obtenerPedido/cancelarPedido/avanzarEstado ejecutados con dobles de BD.
// clasificacion: caja blanca — sentencias, decisiones (estado, método de pago) y caminos (errores 400/404/409).
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cargarConBaseSimulada, respuestaSimulada, filas, ejecutar } from './dobles.js';

const require = createRequire(import.meta.url);
const pc = require('../../controllers/pedidos.controller');
const { serializarPedido, numeroPedido, DOMICILIO, ErrorNegocio } = pc;

// Fila de "pedidos" completa (columnas que usa aPedido) — forma devuelta por SELECT *.
const FILA = {
    id: 7, estado: 'en_camino', subtotal: '27000.00', domicilio: '5000.00', total: '32000.00',
    metodo_pago: 'efectivo', pago_detalle: 'Efectivo al recibir', pago_estado: 'pendiente',
    pago_referencia: null, pagado_en: null, devolucion_ref: null, devolucion_iniciada: false,
    dir_alias: 'Casa', dir_nombre: 'Ana Pérez', dir_linea: 'Carrera 15 # 63-42, apto. 302',
    dir_ciudad: 'Bogotá', dir_telefono: '3001234567', dir_indicaciones: 'Portería',
    entrega_estimada: '2026-11-20T15:45:00.000Z', domiciliario_id: 1,
    cliente_nombre: 'Ana Pérez', cliente_telefono: '3001234567', cliente_foto: '',
    repartidor_nombre: 'Carlos Ruiz', repartidor_vehiculo: 'Moto', repartidor_telefono: '310',
    asignado_en: '2026-11-20T14:00:00.000Z', preparado_en: '2026-11-20T14:10:00.000Z',
    despachado_en: '2026-11-20T14:20:00.000Z', creado_en: '2026-11-20T14:02:00.000Z',
    en_camino_en: '2026-11-20T14:25:00.000Z', entregado_en: null, cancelado_en: null,
    devuelto_en: null, preparacion_en: '2026-11-20T14:10:00.000Z'
};
const ITEM = { id: 1, pedido_id: 7, producto_id: 1, nombre: 'Tomate', imagen: '/x.webp', unidad: 'lb', precio_unitario: '5000.00', cantidad: '2', subtotal: '10000.00' };

let entorno;
afterEach(() => {
    if (entorno) entorno.restaurar();
    entorno = null;
    vi.restoreAllMocks();
});

// ===================================================================== serialización (función pura)
describe('E3 serializarPedido / aPedido (pura)', () => {
    it('E3_HU1_PU001 · numeroPedido: id 7 → "SF-1007" y DOMICILIO = 5000', () => {
        expect(numeroPedido(7)).toBe('SF-1007');
        expect(DOMICILIO).toBe(5000);
    });

    it('E3_HU1_PU002 · etapas: 4 etapas; completada solo si tiene hora; unidades y productos suman items', () => {
        const p = serializarPedido(FILA, [ITEM, { ...ITEM, id: 2, cantidad: '1' }]);
        expect(p.etapas.map((e) => e.clave)).toEqual(['recibido', 'preparacion', 'en_camino', 'entregado']);
        expect(p.etapas.map((e) => e.completada)).toEqual([true, true, true, false]);
        expect(p.etapas[3].hora).toBeNull();
        expect(p.productos).toBe(2);
        expect(p.unidades).toBe(3);
        expect(p.numero).toBe('SF-1007');
        expect(p.puedeCancelar).toBe(false); // en_camino no se puede cancelar
        expect(p.repartidor.nombre).toBe('Carlos Ruiz');
    });

    it('E3_HU1_PU003 · llegadaEstimada: solo en "en_camino" con en_camino_en; ventana +30/+40 min', () => {
        const p = serializarPedido(FILA, [ITEM]);
        expect(p.llegadaEstimada.desde).toBe('2026-11-20T14:55:00.000Z');
        expect(p.llegadaEstimada.hasta).toBe('2026-11-20T15:05:00.000Z');
        expect(serializarPedido({ ...FILA, estado: 'preparacion' }, []).llegadaEstimada).toBeNull();
        expect(serializarPedido({ ...FILA, en_camino_en: null }, []).llegadaEstimada).toBeNull();
    });

    it('E3_HU4_PU001 · pago en efectivo pendiente → etiqueta "Pendiente", sin devolución', () => {
        const p = serializarPedido(FILA, [ITEM]);
        expect(p.pago.etiqueta).toBe('Pendiente');
        expect(p.pago.devolucion).toBeNull();
        expect(p.pago.metodo).toBe('efectivo');
    });

    it('E3_HU4_PU002 · pago con devolución en proceso → objeto devolucion con referencia y monto', () => {
        const p = serializarPedido({
            ...FILA, estado: 'cancelado', metodo_pago: 'tarjeta', pago_estado: 'devolucion_en_proceso',
            pago_referencia: 'TX-1007', devolucion_ref: 'DEV-1007', devolucion_iniciada: true, cancelado_en: '2026-11-20T15:00:00.000Z'
        }, [ITEM]);
        expect(p.pago.etiqueta).toBe('Devolución en proceso');
        expect(p.pago.devolucion).toMatchObject({ estado: 'devolucion_en_proceso', referencia: 'DEV-1007', monto: 32000 });
        expect(p.puedeCancelar).toBe(false);
    });

    it('E3_HU1_PU004 · pedido "recibido" → puedeCancelar true; sin repartidor → repartidor null', () => {
        const p = serializarPedido({ ...FILA, estado: 'recibido', repartidor_nombre: null }, []);
        expect(p.puedeCancelar).toBe(true);
        expect(p.repartidor).toBeNull();
        expect(p.clienteNombre).toBe('Ana Pérez');
        expect(p.direccion.linea).toBe('Carrera 15 # 63-42, apto. 302');
    });
});

// ===================================================================== crearPedido: validaciones previas a la BD
describe('E3-HU2 Crear pedido: validación de la solicitud', () => {
    const CLIENTE = { id: 1, nombre: 'Ana Pérez', telefono: '3001234567', direccion: '', ciudad: '' };
    const DIR = { alias: 'Casa', nombre: 'Ana', linea: 'Carrera 15 # 63-42', ciudad: 'Bogotá' };
    const conCliente = (body) => ({ body, cliente: CLIENTE });

    it('E3_HU2_PU001 · carrito vacío → 400 "No puedes realizar un pedido sin productos..."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido, conCliente({ items: [], metodoPago: 'efectivo', direccion: DIR }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(entorno.query).not.toHaveBeenCalled();
    });

    it('E3_HU2_PU002 · más de 50 productos → 400 "demasiados productos"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        const items = Array.from({ length: 51 }, (_, i) => ({ productoId: i + 1, cantidad: 1 }));
        await ejecutar(entorno.controlador.crearPedido, conCliente({ items, metodoPago: 'efectivo', direccion: DIR }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toContain('demasiados');
    });

    it.each([
        ['cantidad 0', { productoId: 1, cantidad: 0 }],
        ['cantidad decimal', { productoId: 1, cantidad: 1.5 }],
        ['cantidad enorme', { productoId: 1, cantidad: 10000 }],
        ['productoId texto', { productoId: 'abc', cantidad: 1 }]
    ])('E3_HU2_PU003 · item inválido (%s) → 400 "Los productos del carrito no son válidos."', async (_n, item) => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido,
            conCliente({ items: [item], metodoPago: 'efectivo', direccion: DIR }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Los productos del carrito no son válidos.');
    });

    it('E3_HU2_PU004 · productos repetidos se suman en una sola línea (Map por productoId)', async () => {
        // Camino válido hasta la transacción: la transacción simulada no ejecuta fn, así que
        // verificamos que dos items del mismo producto no generan error de validación.
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockResolvedValue(999);
        entorno.query
            .mockResolvedValueOnce(filas(FILA))   // SELECT pedido final
            .mockResolvedValueOnce(filas(ITEM));  // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido,
            conCliente({ items: [{ productoId: 1, cantidad: 2 }, { productoId: 1, cantidad: 3 }], metodoPago: 'efectivo', direccion: DIR }), res);
        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Pedido creado correctamente');
    });

    it('E3_HU2_PU005 · método de pago fuera del catálogo ("paypal") → 400 "Selección de método de pago es obligatorio"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido,
            conCliente({ items: [{ productoId: 1, cantidad: 1 }], metodoPago: 'paypal', direccion: DIR }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Selección de método de pago es obligatorio');
    });

    it('E3_HU2_PU006 · valor límite de la línea de dirección (4 caracteres, mínimo 5) → 400 "Selecciona o agrega una dirección de entrega."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido,
            conCliente({ items: [{ productoId: 1, cantidad: 1 }], metodoPago: 'efectivo', direccion: { linea: 'Cl 5', ciudad: 'Popayán' } }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Selecciona o agrega una dirección de entrega.');
    });

    it('E3_HU2_PU007 · teléfono de entrega inválido → 400 "El teléfono de entrega no es válido."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido,
            conCliente({ items: [{ productoId: 1, cantidad: 1 }], metodoPago: 'efectivo', direccion: { ...DIR, telefono: 'abc' } }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toBe('El teléfono de entrega no es válido.');
    });

    it('E3_HU2_PU008 · pago con una tarjeta que no es del cliente (metodoPagoId 9) → 400 "Selecciona una tarjeta guardada..."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        entorno.query.mockResolvedValueOnce(filas());            // la tarjeta 9 no pertenece al cliente
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.crearPedido,
            conCliente({ items: [{ productoId: 1, cantidad: 1 }], metodoPago: 'tarjeta', metodoPagoId: '9', direccion: DIR }), res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toContain('tarjeta');
        expect(entorno.query.mock.calls[0][1][0]).toBe(9);
    });
});

// ===================================================================== consultar e historial
describe('E3-HU1/HU3 Consultar pedido e historial', () => {
    const conCliente = (body, params) => ({ body, params, cliente: { id: 1 } });

    it('E3_HU1_PU005 · id inválido ("abc") → 404 sin consultar la base', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.obtenerPedido, { params: { id: 'abc' }, cliente: { id: 1 } }, res);
        expect(res.status).toHaveBeenCalledWith(404);
        expect(entorno.query).not.toHaveBeenCalled();
    });

    it('E3_HU1_PU006 · pedido de otro cliente o inexistente → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        entorno.query.mockResolvedValueOnce(filas());
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.obtenerPedido, { params: { id: '7' }, cliente: { id: 2 } }, res);
        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E3_HU1_PU007 · pedido propio → 200 con numero SF- y etapas', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA))   // SELECT pedido
            .mockResolvedValueOnce(filas(ITEM));  // itemsDe
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.obtenerPedido, { params: { id: '7' }, cliente: { id: 1 } }, res);
        const pedido = res.json.mock.calls[0][0].pedido;
        expect(pedido.numero).toBe('SF-1007');
        expect(pedido.etapas).toHaveLength(4);
        expect(pedido.items[0].nombre).toBe('Tomate');
    });

    it('E3_HU3_PU001 · historial filtra por estado pero total cuenta todos', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA, { ...FILA, id: 8, estado: 'entregado' }))  // pedidos
            .mockResolvedValueOnce(filas());                                            // items (ninguno)
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.listarPedidos, { query: { estado: 'entregado' }, cliente: { id: 1 } }, res);
        const data = res.json.mock.calls[0][0];
        expect(data.pedidos).toHaveLength(1);
        expect(data.pedidos[0].estado).toBe('entregado');
        expect(data.total).toBe(2);
    });
});

// ===================================================================== cancelar pedido
describe('E3-HU4 Cancelar pedido', () => {
    const conCliente = (params) => ({ params, cliente: { id: 1 } });

    it('E3_HU4_PU003 · pedido inexistente o ajeno → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        entorno.query
            .mockResolvedValueOnce(filas())                    // UPDATE cancel → vacío
            .mockResolvedValueOnce(filas());                  // SELECT estado → vacío
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.cancelarPedido, conCliente({ id: '99' }), res);
        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E3_HU4_PU004 · pedido "en_camino" → 409 "ya no se puede cancelar"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'en_camino' }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.cancelarPedido, conCliente({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toContain('ya no se puede cancelar');
    });

    it('E3_HU4_PU005 · cancelar dos veces → 409 "Este pedido ya fue cancelado."', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        entorno.query
            .mockResolvedValueOnce(filas())
            .mockResolvedValueOnce(filas({ estado: 'cancelado' }));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.cancelarPedido, conCliente({ id: '7' }), res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Este pedido ya fue cancelado.');
    });

    it('E3_HU4_PU006 · cancelar "recibido" → 200, devuelve stock y marca pago "anulado" (efectivo)', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        entorno.query
            .mockResolvedValueOnce(filas({ id: 7, pago_estado: 'pendiente' }))  // UPDATE cancel OK
            .mockResolvedValueOnce(filas(ITEM))                                // itemsDe dentro de la tx
            .mockResolvedValueOnce(filas())                                    // UPDATE productos (stock)
            .mockResolvedValueOnce(filas({ ...FILA, estado: 'cancelado', pago_estado: 'anulado' })) // SELECT final
            .mockResolvedValueOnce(filas(ITEM));                               // itemsDe final
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.cancelarPedido, conCliente({ id: '7' }), res);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Pedido cancelado correctamente');
        // El stock se devuelve: UPDATE productos con cantidad del item.
        expect(entorno.query.mock.calls[2][0]).toContain('UPDATE productos SET stock = stock +');
        expect(entorno.query.mock.calls[2][1]).toEqual([1, 2]);
    });
});

// ===================================================================== avanzar estado (provisional)
describe('Avanzar estado del pedido (avanzarEstado)', () => {
    it('E3_HU1_PU008 · pedido inexistente → ErrorNegocio 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        entorno.query.mockResolvedValueOnce(filas());
        await expect(entorno.controlador.avanzarEstado(99)).rejects.toMatchObject({ status: 404 });
    });

    it('E3_HU1_PU009 · "entregado" no puede avanzar → ErrorNegocio 409', async () => {
        entorno = cargarConBaseSimulada('../../controllers/pedidos.controller');
        entorno.query.mockResolvedValueOnce(filas({ estado: 'entregado' }));
        await expect(entorno.controlador.avanzarEstado(7)).rejects.toMatchObject({ status: 409 });
    });
});
