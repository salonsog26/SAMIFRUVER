// PRUEBAS UNITARIAS · Sprint 4 · Épica E4 Pagos (backend)
// Unidades: lib/tarjetas.js (validación de tarjeta — Luhn, marca, vencimiento),
// lib/pasarela.js (cobro simulado), aMetodo (metodos-pago.controller) y los caminos
// de error de agregarMetodo/eliminarMetodo con dobles de BD.
// clasificacion: caja blanca — lazo de Luhn, expresiones regulares, límites de fecha y decisiones.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cargarConBaseSimulada, respuestaSimulada, filas, ejecutar } from './dobles.js';

const require = createRequire(import.meta.url);
const tarjetas = require('../../lib/tarjetas');
const pasarela = require('../../lib/pasarela');
const { aMetodo } = require('../../controllers/metodos-pago.controller');

const AHORA = new Date(2026, 10, 9);           // 9 nov 2026
const TARJETA_OK = {
    titular: 'Ana Pérez', numero: '4242 4242 4242 4242', vencimiento: '08/28', cvv: '123'
};

let entorno;
afterEach(() => {
    if (entorno) entorno.restaurar();
    entorno = null;
    vi.restoreAllMocks();
});

// ===================================================================== algoritmo de Luhn (caja blanca: lazo + condición doble)
describe('E4-HU3 Luhn y marca de tarjeta (lib/tarjetas.js)', () => {
    it('E4_HU3_PU001 · luhn: números válidos → true; un dígito cambiado → false', () => {
        expect(tarjetas.luhn('4242424242424242')).toBe(true);
        expect(tarjetas.luhn('4242424242424241')).toBe(false);
        expect(tarjetas.luhn('5555555555554444')).toBe(true);
        expect(tarjetas.luhn('')).toBe(false); // corregido: cadena vacía ya no pasa Luhn por vacuidad
    });

    it('E4_HU3_PU002 · marcaDe: Visa (4...), Mastercard (51-55 y 2221-2720), otra → null', () => {
        expect(tarjetas.marcaDe('4242424242424242')).toBe('visa');
        expect(tarjetas.marcaDe('5555555555554444')).toBe('mastercard');
        expect(tarjetas.marcaDe('2221000000000009')).toBe('mastercard');
        // Rango oficial Mastercard 2-series completo: 2221–2720 (corregido; antes solo 2221–2299).
        expect(tarjetas.marcaDe('2720999999999999')).toBe('mastercard');
        expect(tarjetas.marcaDe('2300000000000000')).toBe('mastercard');
        expect(tarjetas.marcaDe('2220000000000000')).toBe(null);   // 2220 está por debajo del rango
        expect(tarjetas.marcaDe('2721000000000000')).toBe(null);   // 2721 está por encima
        expect(tarjetas.marcaDe('378282246310005')).toBe(null);   // Amex: fuera del catálogo
        expect(tarjetas.marcaDe('6011000000000004')).toBe(null);   // Discover
    });
});

// ===================================================================== vencimiento MM/AA (decisiones del regex y del mes)
describe('E4-HU3 Vencimiento de tarjeta', () => {
    it('E4_HU3_PU003 · leerVencimiento: "08/28", "8/2028" y "08 / 28" válidos; "13/28" y texto → null', () => {
        expect(tarjetas.leerVencimiento('08/28')).toEqual({ mes: 8, anio: 2028 });
        expect(tarjetas.leerVencimiento('8/2028')).toEqual({ mes: 8, anio: 2028 });
        expect(tarjetas.leerVencimiento('08 / 28')).toEqual({ mes: 8, anio: 2028 });
        expect(tarjetas.leerVencimiento('13/28')).toBeNull();
        expect(tarjetas.leerVencimiento('00/28')).toBeNull();
        expect(tarjetas.leerVencimiento('abc')).toBeNull();
        expect(tarjetas.leerVencimiento('')).toBeNull();
    });

    it('E4_HU3_PU004 · estaVencida: el mes actual todavía vale; el mes anterior ya venció', () => {
        // ahora = 9 nov 2026 → índice de mes = 2026*12 + 10
        expect(tarjetas.estaVencida({ mes: 11, anio: 2026 }, AHORA)).toBe(false);  // noviembre 2026 vigente
        expect(tarjetas.estaVencida({ mes: 10, anio: 2026 }, AHORA)).toBe(true);   // octubre 2026 venció
        expect(tarjetas.estaVencida({ mes: 12, anio: 2025 }, AHORA)).toBe(true);
        expect(tarjetas.estaVencida({ mes: 1, anio: 2027 }, AHORA)).toBe(false);
    });
});

// ===================================================================== validarTarjeta (decisiones por campo)
describe('E4-HU3 validarTarjeta (caja blanca: cada condición del objeto errores)', () => {
    it('E4_HU3_PU005 · tarjeta correcta → errores {} y datos con ultimos4/marca/vence', () => {
        const { errores, datos } = tarjetas.validarTarjeta(TARJETA_OK, AHORA);
        expect(errores).toEqual({});
        expect(datos).toMatchObject({ titular: 'Ana Pérez', marca: 'visa', ultimos4: '4242', venceMes: 8, venceAnio: 2028 });
        expect(datos.predeterminada).toBe(false);
        // El número completo y el CVV no se conservan.
        expect(JSON.stringify(datos)).not.toContain('4242424242424242');
        expect(JSON.stringify(datos)).not.toContain('123');
    });

    it('E4_HU3_PU006 · campos vacíos → "Este campo es obligatorio" en los 4', () => {
        expect(tarjetas.validarTarjeta({}, AHORA).errores).toEqual({
            titular: 'Este campo es obligatorio',
            numero: 'Este campo es obligatorio',
            vencimiento: 'Este campo es obligatorio',
            cvv: 'Este campo es obligatorio'
        });
    });

    it('E4_HU3_PU007 · titular inválido: corto, con números o símbolos → "Ingresa un nombre válido"', () => {
        for (const titular of ['An', 'Ana123', 'Ana@Pérez', 'A'.repeat(81)]) {
            expect(tarjetas.validarTarjeta({ ...TARJETA_OK, titular }, AHORA).errores.titular).toBe('Ingresa un nombre válido');
        }
        expect(tarjetas.validarTarjeta({ ...TARJETA_OK, titular: '  Ana   María  ' }, AHORA).datos.titular).toBe('Ana María');
    });

    it('E4_HU3_PU008 · número inválido: corto, Luhn incorrecto, marca desconocida o con letras → "Tarjeta inválida"', () => {
        for (const numero of ['4242', '4242 4242 4242 4241', '3782 8224 6310 005', '4242 4242 4242 42AB', '5555 5555 5555 5555']) {
            expect(tarjetas.validarTarjeta({ ...TARJETA_OK, numero }, AHORA).errores.numero).toBe('Tarjeta inválida');
        }
    });

    it('E4_HU3_PU009 · vencimiento inválido o vencido → mensaje correspondiente; con errores datos es null', () => {
        expect(tarjetas.validarTarjeta({ ...TARJETA_OK, vencimiento: '8' }, AHORA).errores.vencimiento).toBe('Fecha inválida (MM/AA)');
        expect(tarjetas.validarTarjeta({ ...TARJETA_OK, vencimiento: '13/28' }, AHORA).errores.vencimiento).toBe('Fecha inválida (MM/AA)');
        expect(tarjetas.validarTarjeta({ ...TARJETA_OK, vencimiento: '01/20' }, AHORA).errores.vencimiento).toBe('La tarjeta está vencida');
        const r = tarjetas.validarTarjeta({ ...TARJETA_OK, cvv: '12' }, AHORA);
        expect(r.errores.cvv).toBe('Código de seguridad inválido');
        expect(r.datos).toBeNull();
    });
});

// ===================================================================== pasarela de pago simulada
describe('E4-HU2 Pasarela de pago simulada (lib/pasarela.js)', () => {
    it('E4_HU2_PU001 · últimos4 "0002" → rechazado con referencia INT-; otra → aprobado', async () => {
        const rechazada = await pasarela.cobrar({ ultimos4: '0002', monto: 32000 });
        expect(rechazada.aprobado).toBe(false);
        expect(rechazada.referencia).toMatch(/^INT-\d{6}$/);
        expect((await pasarela.cobrar({ ultimos4: '4242' })).aprobado).toBe(true);
        expect((await pasarela.cobrar({ ultimos4: '0003' })).aprobado).toBe(true);
    });
});

// ===================================================================== serialización de método de pago
describe('E4-HU3 aMetodo (metodos-pago.controller)', () => {
    const FILA_MP = {
        id: 4, marca: 'mastercard', ultimos4: '4444', titular: 'Ana Pérez',
        vence_mes: 8, vence_anio: 2028, predeterminada: true, creado_en: '2026-11-01T15:00:00.000Z'
    };

    it('E4_HU3_PU010 · aMetodo: etiqueta "Mastercard", vence "08/28", descripcion y fecha ISO', () => {
        const m = aMetodo(FILA_MP);
        expect(m).toMatchObject({
            id: 4, marca: 'mastercard', marcaEtiqueta: 'Mastercard', ultimos4: '4444',
            vence: '08/28', predeterminada: true, descripcion: 'Mastercard terminada en 4444'
        });
        expect(m.venceMes).toBe(8);
        expect(m.venceAnio).toBe(2028);
        expect(m.creadoEn).toBe('2026-11-01T15:00:00.000Z');
    });

    it('E4_HU3_PU011 · marca desconocida → etiqueta = marca cruda; predeterminada falsy → false', () => {
        const m = aMetodo({ ...FILA_MP, marca: 'amex', predeterminada: 0 });
        expect(m.marcaEtiqueta).toBe('amex');
        expect(m.predeterminada).toBe(false);
        expect(m.descripcion).toBe('amex terminada en 4444');
    });
});

// ===================================================================== métodos de pago: caminos de error con dobles
describe('E4-HU3 Métodos de pago guardados (con dobles de BD)', () => {
    it('E4_HU3_PU012 · agregarMetodo con tarjeta inválida → 400 "Revisa los datos de tu tarjeta." sin tocar la BD', async () => {
        entorno = cargarConBaseSimulada('../../controllers/metodos-pago.controller');
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.agregarMetodo,
            { body: { titular: '', numero: '1234', vencimiento: 'xx', cvv: '' }, cliente: { id: 1 } }, res);
        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Revisa los datos de tu tarjeta.');
        expect(entorno.query).not.toHaveBeenCalled();
    });

    it('E4_HU3_PU013 · más de 5 tarjetas → 409 con el límite', async () => {
        entorno = cargarConBaseSimulada('../../controllers/metodos-pago.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        entorno.query.mockResolvedValueOnce(filas(
            ...Array.from({ length: 5 }, (_, i) => ({ id: i + 1, marca: 'visa', ultimos4: '000' + i, vence_mes: 1, vence_anio: 2030 }))
        ));
        const res = respuestaSimulada();
        await ejecutar(entorno.controlador.agregarMetodo,
            { body: TARJETA_OK, cliente: { id: 1 } }, res);
        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toContain('hasta 5 tarjetas');
    });

    it('E4_HU3_PU014 · eliminarMetodo con id inválido o ajeno → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/metodos-pago.controller');
        const { transaccion } = require('../../lib/db');
        transaccion.mockImplementation(async (fn) => fn({ query: entorno.query }));
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.eliminarMetodo, { params: { id: 'abc' }, cliente: { id: 1 } }, res);
        expect(res.status).toHaveBeenCalledWith(404);

        entorno.query.mockResolvedValueOnce(filas()); // DELETE ... RETURNING → vacío
        await ejecutar(entorno.controlador.eliminarMetodo, { params: { id: '9' }, cliente: { id: 1 } }, res);
        expect(res.status).toHaveBeenCalledWith(404);
    });
});
