// PRUEBAS UNITARIAS · Sprint 4 · Épica E4 Pagos (frontend)
// Unidad pura: utils/pagos.js — formateadores de tarjeta, marcaDe (paridad con backend),
// luhn y validarTarjeta (misma lógica que backend/lib/tarjetas.js).
// clasificacion: caja blanca — regex de tarjeta, lazo de Luhn, decisiones por campo y fecha.
import { describe, it, expect } from 'vitest';
import {
    formatearNumero, formatearVencimiento, formatearCvv, marcaDe, validarTarjeta,
    MARCAS, MSJ_OBLIGATORIO, MSJ_TARJETA_INVALIDA
} from '../../utils/pagos';

const AHORA = new Date(2026, 10, 9); // 9 nov 2026
const OK = { titular: 'Ana Pérez', numero: '4242 4242 4242 4242', vencimiento: '08/28', cvv: '123' };

describe('E4-HU3 Formateo de campos de tarjeta', () => {
    it('E4_HU3_PU020 · formatearNumero agrupa de a 4 y corta en 16 dígitos', () => {
        expect(formatearNumero('4242424242424242')).toBe('4242 4242 4242 4242');
        expect(formatearNumero('4242-4242 4242')).toBe('4242 4242 4242');
        expect(formatearNumero('42424242424242421234')).toBe('4242 4242 4242 4242'); // max 16
        expect(formatearNumero('abc')).toBe('');
    });

    it('E4_HU3_PU021 · formatearVencimiento inserta "/" tras 2 dígitos; formatearCvv corta en 4', () => {
        expect(formatearVencimiento('0828')).toBe('08/28');
        expect(formatearVencimiento('8')).toBe('8');
        expect(formatearVencimiento('08281')).toBe('08/28');
        expect(formatearCvv('12345')).toBe('123'); // regla actual: CVV de 3 dígitos
        expect(formatearCvv('abc')).toBe('');
    });

    it('E4_HU3_PU022 · marcaDe: Visa por prefijo 4; Mastercard 51-55 y 2-series; otro → null', () => {
        expect(marcaDe('4242424242424242')).toBe('visa');
        expect(marcaDe('5555555555554444')).toBe('mastercard');
        expect(marcaDe('2221000000000009')).toBe('mastercard');
        expect(marcaDe('2720999999999999')).toBe('mastercard'); // rango 2-series completo 2221–2720
        expect(marcaDe('378282246310005')).toBe(null);
        expect(marcaDe('')).toBe(null);
        expect(MARCAS.visa).toBe('Visa');
    });
});

describe('E4-HU3 validarTarjeta (frontend, paridad con backend)', () => {
    it('E4_HU3_PU023 · tarjeta correcta → objeto de errores vacío', () => {
        expect(validarTarjeta(OK, AHORA)).toEqual({});
    });

    it('E4_HU3_PU024 · campos vacíos → "Este campo es obligatorio" en los 4', () => {
        expect(validarTarjeta({}, AHORA)).toEqual({
            titular: MSJ_OBLIGATORIO, numero: MSJ_OBLIGATORIO,
            vencimiento: MSJ_OBLIGATORIO, cvv: MSJ_OBLIGATORIO
        });
    });

    it('E4_HU3_PU025 · titular inválido → "Ingresa un nombre válido"', () => {
        for (const titular of ['An', 'Ana123', 'Ana@Pérez']) {
            expect(validarTarjeta({ ...OK, titular }, AHORA).titular).toBe('Ingresa un nombre válido');
        }
    });

    it('E4_HU3_PU026 · número inválido: corto, Luhn erróneo, letras → "Tarjeta inválida"', () => {
        for (const numero of ['4242', '4242 4242 4242 4241', '4242 4242 4242 42AB', '3782 8224 6310 005']) {
            expect(validarTarjeta({ ...OK, numero }, AHORA).numero).toBe(MSJ_TARJETA_INVALIDA);
        }
    });

    it('E4_HU3_PU027 · vencimiento inválido o vencido → mensaje; cvv de 2 o 5 dígitos → inválido', () => {
        expect(validarTarjeta({ ...OK, vencimiento: '13/28' }, AHORA).vencimiento).toBe('Fecha inválida (MM/AA)');
        expect(validarTarjeta({ ...OK, vencimiento: 'abc' }, AHORA).vencimiento).toBe('Fecha inválida (MM/AA)');
        expect(validarTarjeta({ ...OK, vencimiento: '10/20' }, AHORA).vencimiento).toBe('La tarjeta está vencida');
        expect(validarTarjeta({ ...OK, cvv: '12' }, AHORA).cvv).toBe('Código de seguridad inválido');
        expect(validarTarjeta({ ...OK, cvv: '12345' }, AHORA).cvv).toBe('Código de seguridad inválido');
        expect(validarTarjeta({ ...OK, cvv: '1234' }, AHORA).cvv).toBe('Código de seguridad inválido'); // regla actual: exactamente 3 dígitos
        expect(validarTarjeta({ ...OK, cvv: '123' }, AHORA).cvv).toBeUndefined();
    });
});
