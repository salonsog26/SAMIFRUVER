// PRUEBAS UNITARIAS · Sprint 5 · Épica E5 Domicilios (frontend)
// Unidad pura: utils/domicilios.js — hora12/fechaLargaDom (hora de Colombia) y enlaceTel.
// clasificacion: caja negra sobre formato + caminos (hoy/ayer/otra fecha, formatos de teléfono).
import { describe, it, expect } from 'vitest';
import { hora12, fechaLargaDom, enlaceTel, MSJ_PEDIDO_CANCELADO, ETIQUETA_PAGO } from '../../utils/domicilios';

describe('E5 formatos del portal del domiciliario (utils/domicilios.js)', () => {
    it('E5_HU1_PU007 · hora12: ISO → "10:45 a. m." en hora de Colombia; vacío → ""', () => {
        expect(hora12('2026-11-20T15:45:00.000Z')).toBe('10:45 a. m.');
        expect(hora12('2026-11-20T03:05:00.000Z')).toBe('10:05 p. m.'); // 22:05 Bogotá del día anterior en UTC? no: 03:05Z = 22:05 Bogotá previo → "10:05 p. m."
        expect(hora12('')).toBe('');
        expect(hora12(null)).toBe('');
    });

    it('E5_HU1_PU008 · fechaLargaDom: hoy → "Hoy, ...", ayer → "Ayer, ...", otra → fecha larga', () => {
        const hoy = new Date();
        const isoHoy = hoy.toISOString();
        expect(fechaLargaDom(isoHoy)).toMatch(/^Hoy, \d+ de \w+ de \d{4}$/);
        const ayer = new Date(Date.now() - 86400000).toISOString();
        expect(fechaLargaDom(ayer)).toMatch(/^Ayer, \d+ de \w+ de \d{4}$/);
        expect(fechaLargaDom('2020-01-15T12:00:00.000Z')).toBe('15 de enero de 2020');
        expect(fechaLargaDom('')).toBe('');
    });

    it('E5_HU2_PU003 · enlaceTel: celular 10 dígitos → +57; ya internacional → +; otros → + dígitos; vacío → ""', () => {
        expect(enlaceTel('3001234567')).toBe('tel:+573001234567');
        expect(enlaceTel('573001234567')).toBe('tel:+573001234567');
        expect(enlaceTel('(300) 123-4567')).toBe('tel:+573001234567');
        expect(enlaceTel('6011234567')).toBe('tel:+6011234567'); // fijo: sin +57 automático
        expect(enlaceTel('')).toBe('');
        expect(enlaceTel('abc')).toBe('');
    });

    it('E5_HU1_PU009 · textos de negocio: cancelación con número y etiquetas de pago', () => {
        expect(MSJ_PEDIDO_CANCELADO('SF-1007')).toContain('SF-1007');
        expect(ETIQUETA_PAGO.efectivo).toBe('Efectivo');
        expect(ETIQUETA_PAGO.tarjeta).toContain('Tarjeta');
    });
});
