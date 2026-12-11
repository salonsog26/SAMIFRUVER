// PRUEBAS UNITARIAS · Sprint 6 · Épica E6 Gestión de despacho (frontend)
// Unidad pura: utils/despacho.js — etiquetas de pago/etapa, formatos COP/fecha-hora,
// zonaDe/detalleItem/coincideBusqueda (lógica de presentación del módulo).
// clasificacion: caja blanca — decisiones de etiquetaEstadoPago (efectivo/tarjeta/cancelado/devolución)
// y caminos de búsqueda.
import { describe, it, expect } from 'vitest';
import {
    etiquetaPago, etiquetaEstadoPago, notaPago, etiquetaEtapa, ETAPAS_DESPACHO,
    cop, copCorto, fechaHoraLista, fechaHoraDespacho, fechaLargaHora12,
    diaBogota, hoyBogota, etiquetaDia, zonaDe, detalleItem, coincideBusqueda,
    MSJ_NUEVO_PEDIDO, MSJ_PEDIDO_CANCELADO, SEGUIMIENTO_CLIENTE
} from '../../utils/despacho';

const PEDIDO = {
    numero: 'SF-1007', clienteNombre: 'Ana Pérez', estado: 'preparacion',
    direccion: { alias: 'Casa', nombre: 'Ana', linea: 'Carrera 15 # 63-42', ciudad: 'Bogotá' },
    domiciliario: { id: 1, nombre: 'Carlos Ruiz' },
    metodoPago: 'efectivo', pagoEstado: 'pendiente', devolucionIniciada: false
};

describe('E6 etiquetas y estados de pago (utils/despacho.js)', () => {
    it('E6_HU4_PU001 · etiquetaEstadoPago: matriz efectivo/tarjeta × pendiente/aprobado/cancelado/devolución', () => {
        // Efectivo: cobro al entregar
        expect(etiquetaEstadoPago({ metodoPago: 'efectivo', pagoEstado: 'aprobado', estado: 'entregado' })).toBe('Cobrado');
        expect(etiquetaEstadoPago({ metodoPago: 'efectivo', pagoEstado: 'pendiente', estado: 'preparacion' })).toBe('Pendiente de cobro');
        expect(etiquetaEstadoPago({ metodoPago: 'efectivo', pagoEstado: 'pendiente', estado: 'cancelado' })).toBe('No cobrado');
        // Tarjeta / Mercado Pago: ya pagado en línea; cancelado con devolución → estado especial
        expect(etiquetaEstadoPago({ metodoPago: 'tarjeta', pagoEstado: 'aprobado', estado: 'preparacion' })).toBe('Pagado');
        expect(etiquetaEstadoPago({ metodoPago: 'mercadopago', pagoEstado: 'aprobado', estado: 'entregado' })).toBe('Pagado');
        expect(etiquetaEstadoPago({ metodoPago: 'tarjeta', pagoEstado: 'aprobado', estado: 'cancelado', devolucionIniciada: true })).toBe('Devolución iniciada');
        expect(etiquetaEstadoPago({ metodoPago: 'tarjeta', pagoEstado: 'aprobado', estado: 'cancelado', devolucionIniciada: false })).toBe('Pagado');
    });

    it('E6_HU4_PU002 · notaPago/etiquetaPago/etiquetaEtapa: textos por método y etapa', () => {
        expect(notaPago({ metodoPago: 'efectivo' })).toBe('Cobrar al entregar');
        expect(notaPago({ metodoPago: 'tarjeta' })).toBe('Pagado en línea');
        expect(etiquetaPago('mercadopago')).toBe('Mercado Pago');
        expect(etiquetaPago('otro')).toBe('otro');
        expect(etiquetaPago('')).toBe('');
        expect(etiquetaEtapa('preparado')).toBe('Preparado');
        expect(etiquetaEtapa('desconocida')).toBe('desconocida');
        expect(Object.keys(ETAPAS_DESPACHO)).toEqual(['en_preparacion', 'preparado', 'despachado', 'cancelado']);
        expect(SEGUIMIENTO_CLIENTE.en_camino).toBe('En camino');
    });
});

describe('E6 formatos del módulo de despacho', () => {
    it('E6_HU1_PU005 · cop/copCorto: "$32.000 COP" y "$32.000"', () => {
        expect(cop(32000)).toBe('$32.000 COP');
        expect(copCorto(32000)).toBe('$32.000');
        expect(cop(500)).toBe('$500 COP');
    });

    it('E6_HU1_PU006 · fechaHoraLista/Despacho/LargaHora12 usan hora de Colombia', () => {
        const iso = '2026-11-20T15:02:00.000Z'; // 10:02 a. m. Bogotá
        expect(fechaHoraLista(iso)).toBe('20 nov. · 10:02 a. m.');
        expect(fechaHoraDespacho(iso)).toBe('20 nov. 2026, 10:02 a. m.');
        expect(fechaLargaHora12(iso)).toBe('20 de noviembre de 2026 · 10:02 a. m.');
        expect(fechaHoraLista('')).toBe('');
        expect(fechaHoraDespacho(null)).toBe('');
    });

    it('E6_HU1_PU007 · diaBogota/hoyBogota devuelven AAAA-MM-DD; etiquetaDia formatea o "Todas las fechas"', () => {
        expect(diaBogota('2026-11-20T15:00:00.000Z')).toBe('2026-11-20');
        expect(diaBogota('')).toBe('');
        expect(hoyBogota()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(etiquetaDia('2026-11-20')).toBe('20 nov. 2026');
        expect(etiquetaDia('')).toBe('Todas las fechas');
        expect(etiquetaDia(null)).toBe('Todas las fechas');
    });
});

describe('E6 presentación de datos (zonaDe/detalleItem/coincideBusqueda)', () => {
    it('E6_HU1_PU008 · zonaDe: alias distinto de "Casa" + ciudad unidas con " · "; sin alias → solo ciudad', () => {
        expect(zonaDe({ alias: 'Oficina', ciudad: 'Bogotá' })).toBe('Oficina · Bogotá');
        expect(zonaDe({ alias: 'Casa', ciudad: 'Bogotá' })).toBe('Bogotá');
        expect(zonaDe({ ciudad: 'Medellín' })).toBe('Medellín');
        expect(zonaDe({})).toBe('');
    });

    it('E6_HU4_PU003 · detalleItem: "2 lb × $5.000"; unidad singular/plural', () => {
        expect(detalleItem({ cantidad: 2, unidad: 'lb', precioUnitario: 5000 })).toBe('2 lb × $5.000');
        expect(detalleItem({ cantidad: 1, unidad: 'unidad', precioUnitario: 3000 })).toBe('1 unidad × $3.000');
        expect(detalleItem({ cantidad: 3, unidad: 'unidad', precioUnitario: 3000 })).toBe('3 unidades × $3.000');
        expect(detalleItem({ cantidad: 1, precioUnitario: 1000 })).toBe('1 lb × $1.000'); // unidad por defecto
    });

    it('E6_HU1_PU009 · coincideBusqueda: número, cliente, dirección y domiciliario; término vacío → true', () => {
        expect(coincideBusqueda(PEDIDO, '')).toBe(true);
        expect(coincideBusqueda(PEDIDO, '   ')).toBe(true);
        expect(coincideBusqueda(PEDIDO, 'sf-1007')).toBe(true);       // número, case-insensitive
        expect(coincideBusqueda(PEDIDO, 'ana')).toBe(true);           // cliente
        expect(coincideBusqueda(PEDIDO, 'chapinero')).toBe(false);
        expect(coincideBusqueda(PEDIDO, 'carlos')).toBe(true);        // domiciliario
        expect(coincideBusqueda(PEDIDO, 'carrera 15')).toBe(true);    // dirección
        expect(coincideBusqueda({ numero: 'SF-1' }, 'xyz')).toBe(false);
    });

    it('E6_HU1_PU010 · mensajes dinámicos con número de pedido', () => {
        expect(MSJ_NUEVO_PEDIDO('SF-1007')).toContain('SF-1007');
        expect(MSJ_PEDIDO_CANCELADO('SF-1007')).toContain('canceló');
    });
});
