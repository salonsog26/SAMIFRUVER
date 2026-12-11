// PRUEBAS UNITARIAS · Sprint 3 · Épica E3 Gestión de pedidos (frontend)
// Unidades puras: utils/pedidos.js (estados, formatos COP/fechas Bogotá, minutosRestantes,
// etiquetaPago) y utils/carrito.js (localStorage por cliente: agregar/cambiar/eliminar/
// sincronizar/totales). El hook useCarrito se cubre en las pruebas de componentes.
// clasificacion: caja blanca — tabla de estados, decisiones de stock y caminos de error.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    DOMICILIO, ESTADOS, etiquetaEstado, tonoEstado, ETAPAS,
    formatoCOP, hora, fechaCorta, fechaHoraCorta, fechaLarga, fechaLargaHora, diaMes,
    precioPorUnidad, pluralUnidad, resumenCantidades, minutosRestantes,
    ESTADOS_PAGO, etiquetaPago, tonoPago
} from '../../utils/pedidos';
import {
    leerCarrito, agregarAlCarrito, cambiarCantidad, eliminarDelCarrito, vaciarCarrito,
    sincronizarConCatalogo, totalesDe, MSJ_SIN_STOCK
} from '../../utils/carrito';
import { guardarSesion, cerrarSesion } from '../../utils/auth';

const PRODUCTO = { id: 1, nombre: 'Tomate', precio: 5000, unidad: 'lb', imagen: '/t.webp', stock: 5 };

beforeEach(() => { localStorage.clear(); cerrarSesion(); });
afterEach(() => { localStorage.clear(); vi.restoreAllMocks(); });

// ===================================================================== pedidos.js (puro)
describe('E3 formatos y estados (utils/pedidos.js)', () => {
    it('E3_HU3_PU002 · formatoCOP: miles con punto, redondeo y valores no numéricos → $ 0', () => {
        expect(formatoCOP(39500)).toBe('$ 39.500');
        expect(formatoCOP(1000000)).toBe('$ 1.000.000');
        expect(formatoCOP(1234.6)).toBe('$ 1.235');
        expect(formatoCOP('abc')).toBe('$ 0');
        expect(formatoCOP(null)).toBe('$ 0');
    });

    it('E3_HU3_PU003 · fechas/horas en hora de Colombia: ISO → "20 nov. 2026" y "15:45"', () => {
        const iso = '2026-11-20T20:45:00.000Z'; // 15:45 en Bogotá
        expect(hora(iso)).toBe('15:45');
        expect(fechaCorta(iso)).toBe('20 nov. 2026');
        expect(fechaLarga(iso)).toBe('20 de noviembre de 2026');
        expect(diaMes(iso)).toBe('20 de noviembre');
        expect(fechaHoraCorta(iso)).toBe('20 nov. 2026 · 15:45');
        expect(fechaLargaHora(iso)).toBe('20 de noviembre de 2026 · 15:45');
        expect(hora('')).toBe('');
        expect(fechaCorta(null)).toBe('');
    });

    it('E3_HU3_PU004 · etiquetaEstado/tonoEstado: estados conocidos y desconocido → crudo/verde', () => {
        expect(etiquetaEstado('en_camino')).toBe('En camino');
        expect(tonoEstado('cancelado')).toBe('rojo');
        expect(etiquetaEstado('raro')).toBe('raro');
        expect(tonoEstado('raro')).toBe('verde');
        expect(ETAPAS).toHaveLength(4);
        expect(ETAPAS.map((e) => e.clave)).toEqual(['recibido', 'preparacion', 'en_camino', 'entregado']);
        expect(ESTADOS.cancelado.tono).toBe('rojo');
    });

    it('E3_HU3_PU005 · precioPorUnidad/pluralUnidad/resumenCantidades', () => {
        expect(precioPorUnidad(5000, 'lb')).toBe('$ 5.000 / lb');
        expect(precioPorUnidad(3000)).toBe('$ 3.000 / lb'); // unidad por defecto
        expect(pluralUnidad(1, 'unidad')).toBe('unidad');
        expect(pluralUnidad(3, 'unidad')).toBe('unidades');
        expect(pluralUnidad(3, 'lb')).toBe('lb');
        expect(resumenCantidades(2, 5)).toBe('2 productos · 5 unidades de venta');
        expect(resumenCantidades(1, 1)).toBe('1 producto · 1 unidad de venta');
    });

    it('E3_HU1_PU010 · minutosRestantes: ventana futura, ventana pasada → "Llegando ahora", sin datos → ""', () => {
        const ahora = Date.parse('2026-11-20T15:00:00.000Z');
        const llegada = { desde: '2026-11-20T15:10:00.000Z', hasta: '2026-11-20T15:20:00.000Z' };
        expect(minutosRestantes(llegada, ahora)).toBe('En 10–20 min');
        expect(minutosRestantes({ desde: '2026-11-20T14:00:00.000Z', hasta: '2026-11-20T14:30:00.000Z' }, ahora)).toBe('Llegando ahora');
        expect(minutosRestantes(null, ahora)).toBe('');
    });

    it('E3_HU1_PU011 · etiquetas de pago: pendiente/aprobado/devolución/anulado y tono por defecto', () => {
        expect(etiquetaPago('pendiente')).toBe('Pendiente');
        expect(tonoPago('aprobado')).toBe('verde');
        expect(etiquetaPago('devolucion_en_proceso')).toBe('Devolución en proceso');
        expect(etiquetaPago('desconocido')).toBe('desconocido');
        expect(tonoPago('desconocido')).toBe('neutro');
        expect(Object.keys(ESTADOS_PAGO)).toContain('anulado');
    });
});

// ===================================================================== carrito.js
describe('E3-HU2 Carrito de compras (utils/carrito.js)', () => {
    it('E3_HU2_PU010 · sin sesión de cliente → agregarAlCarrito falla con sinSesion', () => {
        const r = agregarAlCarrito(PRODUCTO);
        expect(r.ok).toBe(false);
        expect(r.sinSesion).toBe(true);
        expect(leerCarrito()).toEqual([]);
    });

    it('E3_HU2_PU011 · sesión de OTRO rol (admin) → tampoco puede usar el carrito', () => {
        guardarSesion({ id: 1, rol: 'admin', token: 't' });
        expect(agregarAlCarrito(PRODUCTO).ok).toBe(false);
    });

    it('E3_HU2_PU012 · agregar producto → queda en localStorage con datos del catálogo', () => {
        guardarSesion({ id: 7, rol: 'cliente', token: 't' });
        expect(agregarAlCarrito(PRODUCTO)).toEqual({ ok: true });
        expect(agregarAlCarrito(PRODUCTO)).toEqual({ ok: true }); // segunda unidad
        const items = leerCarrito();
        expect(items).toHaveLength(1);
        expect(items[0]).toMatchObject({ productoId: 1, nombre: 'Tomate', precio: 5000, cantidad: 2, stock: 5 });
    });

    it('E3_HU2_PU013 · stock agotado o límite → mensaje correspondiente sin modificar el carrito', () => {
        guardarSesion({ id: 7, rol: 'cliente', token: 't' });
        expect(agregarAlCarrito({ ...PRODUCTO, stock: 0 }).mensaje).toBe('Este producto está agotado.');
        for (let i = 0; i < 5; i += 1) agregarAlCarrito(PRODUCTO); // llena hasta stock=5
        const r = agregarAlCarrito(PRODUCTO);
        expect(r.ok).toBe(false);
        expect(r.mensaje).toBe(MSJ_SIN_STOCK);
        expect(r.disponible).toBe(5);
        expect(leerCarrito()[0].cantidad).toBe(5);
    });

    it('E3_HU2_PU014 · cambiarCantidad: +1/-1, no baja de 1 ni pasa del stock', () => {
        guardarSesion({ id: 7, rol: 'cliente', token: 't' });
        agregarAlCarrito(PRODUCTO);
        expect(cambiarCantidad(1, 1).ok).toBe(true);
        expect(cambiarCantidad(1, -1).ok).toBe(true);
        expect(cambiarCantidad(1, -5).ok).toBe(false); // no baja de 1
        expect(leerCarrito()[0].cantidad).toBe(1);
        expect(cambiarCantidad(99, 1).ok).toBe(false); // producto inexistente
        for (let i = 1; i < 5; i += 1) cambiarCantidad(1, 1);
        const r = cambiarCantidad(1, 1); // ya en stock máximo
        expect(r.ok).toBe(false);
        expect(r.mensaje).toBe(MSJ_SIN_STOCK);
    });

    it('E3_HU2_PU015 · eliminarDelCarrito/vaciarCarrito y totalesDe con domicilio', () => {
        guardarSesion({ id: 7, rol: 'cliente', token: 't' });
        agregarAlCarrito(PRODUCTO);
        agregarAlCarrito({ ...PRODUCTO, id: 2, nombre: 'Aguacate', precio: 8000, unidad: 'unidad', stock: 3 });
        eliminarDelCarrito(2);
        expect(leerCarrito()).toHaveLength(1);
        vaciarCarrito();
        expect(leerCarrito()).toEqual([]);
        const t = totalesDe([{ precio: 5000, cantidad: 2 }, { precio: 8000, cantidad: 1 }]);
        expect(t).toMatchObject({ productos: 2, unidades: 3, subtotal: 18000, domicilio: DOMICILIO, total: 18000 + DOMICILIO });
        expect(totalesDe([])).toMatchObject({ productos: 0, domicilio: 0, total: 0 });
    });

    it('E3_HU2_PU016 · sincronizarConCatalogo: actualiza precios, recorta stock y quita agotados/inexistentes', () => {
        guardarSesion({ id: 7, rol: 'cliente', token: 't' });
        agregarAlCarrito(PRODUCTO);                 // id 1, cantidad 1
        agregarAlCarrito({ ...PRODUCTO, id: 2, nombre: 'Aguacate', stock: 4 });
        agregarAlCarrito({ ...PRODUCTO, id: 3, stock: 2 });
        cambiarCantidad(3, 1);                      // id 3 → cantidad 2
        const catalogo = [
            { id: 1, nombre: 'Tomate', precio: 6000, unidad: 'lb', stock: 10 },  // subió el precio
            { id: 2, nombre: 'Aguacate', precio: 8000, unidad: 'unidad', stock: 0 }, // agotado → se quita
            { id: 3, nombre: 'Limón', precio: 2000, unidad: 'lb', stock: 1 }    // stock bajó → cantidad recortada
        ];
        const quitados = sincronizarConCatalogo(catalogo);
        expect(quitados).toEqual(['Aguacate']);
        const items = leerCarrito();
        expect(items).toHaveLength(2);
        expect(items[0]).toMatchObject({ productoId: 1, precio: 6000 });
        expect(items[1]).toMatchObject({ productoId: 3, nombre: 'Limón', cantidad: 1, stock: 1 });
    });

    it('E3_HU2_PU017 · JSON corrupto en localStorage → carrito vacío sin error', () => {
        guardarSesion({ id: 7, rol: 'cliente', token: 't' });
        localStorage.setItem('samifruber_carrito_7', '{roto');
        expect(leerCarrito()).toEqual([]);
        localStorage.setItem('samifruber_carrito_7', '[{"productoId":"x"},{"productoId":2,"cantidad":-1},{"productoId":3,"cantidad":2}]');
        expect(leerCarrito()).toEqual([{ productoId: 3, cantidad: 2 }]); // filtra items inválidos
    });
});
