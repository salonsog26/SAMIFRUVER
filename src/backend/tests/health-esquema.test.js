// /api/health informa si la base tiene el esquema que espera el código (detecta una base desactualizada tras un despliegue).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { prepararEntorno } from './helpers.js';

let env;
beforeEach(() => { env = prepararEntorno(); });
afterEach(() => env.limpiar());

describe('GET /api/health', () => {
    it('informa conexión y esquema al día', async () => {
        const r = await env.api.get('/api/health');
        expect(r.status).toBe(200);
        expect(r.body.baseDatos).toBe('conectada');
        expect(r.body.status).toBe('OK');
        expect(r.body.esquema).toEqual({ alDia: true, faltantes: [] });
    });

    it('avisa cuando la base está desactualizada (falta una columna de pagos)', async () => {
        env.ejecutar('ALTER TABLE pedidos DROP COLUMN pago_estado');
        const r = await env.api.get('/api/health');
        expect(r.status).toBe(200);
        expect(r.body.status).toBe('ADVERTENCIA');
        expect(r.body.esquema.alDia).toBe(false);
        expect(r.body.esquema.faltantes).toContain('pedidos.pago_estado');
        expect(r.body.message).toContain('npm run db:init');
    });
});
