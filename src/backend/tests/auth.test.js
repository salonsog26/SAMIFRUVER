import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { prepararEntorno, sesion } from './helpers.js';
import { createRequire } from 'node:module';
const { verificar } = createRequire(import.meta.url)('../lib/tokens');
let env;
beforeEach(() => { env = prepararEntorno(); });
afterEach(() => env.limpiar());

describe('E1-HU4 Login de administrador (API)', () => {
    it('E1-HU4 ESC1: credenciales incorrectas → 401 con mensaje genérico', async () => {
        const r = await env.api.post('/api/auth/login').send({ correo: 'admin@samifruber.com', password: 'mala' });
        expect(r.status).toBe(401);
        expect(r.body.mensaje).toBe('La información de inicio de sesión que ingresaste es incorrecta.');
        expect(r.body.token).toBeUndefined();
    });
    it('E1-HU4 ESC2: credenciales correctas → 200, token y rol admin', async () => {
        const r = await env.api.post('/api/auth/login').send({ correo: 'admin@samifruber.com', password: 'admin123' });
        expect(r.status).toBe(200);
        expect(r.body.token).toBeTruthy();
        expect(r.body.usuario.rol).toBe('admin');
    });
    it.each([
        ['espacios al inicio', '  admin123'],
        ['espacios al final', 'admin123  ']
    ])('E1_HU4_CA2: contraseña con %s → 401 y sin sesión', async (_n, password) => {
        const r = await env.api.post('/api/auth/login').send({ correo: 'admin@samifruber.com', password });
        expect(r.status).toBe(401);
        expect(r.body.mensaje).toBe('La información de inicio de sesión que ingresaste es incorrecta.');
        expect(r.body.token).toBeUndefined();
    });
});

describe('E2-HU2 Login de cliente (API)', () => {
    it('E2-HU2 ESC1: datos incorrectos → 401', async () => {
        const r = await env.api.post('/api/clientes/login').send({ correo: 'ana@correo.com', password: 'incorrecta' });
        expect(r.status).toBe(401);
        expect(r.body.mensaje).toContain('incorrecta');
    });
    it('E2-HU2 ESC2: datos correctos → 200, token y sin contraseña en la respuesta', async () => {
        const r = await env.api.post('/api/clientes/login').send({ correo: 'ANA@correo.com ', password: 'clave1234' });
        expect(r.status).toBe(200);
        expect(verificar(r.body.token)).toEqual({ rol: 'cliente', id: 1 });
        expect(r.body.cliente.password).toBeUndefined();
    });
    it('E2-HU2 ESC3: sin datos → 401', async () => {
        expect((await env.api.post('/api/clientes/login').send({})).status).toBe(401);
    });
    it.each([
        ['espacios al inicio', '  clave1234'],
        ['espacios al final', 'clave1234  ']
    ])('E1_HU4_CA2: contraseña de cliente con %s → 401 y sin sesión', async (_n, password) => {
        const r = await env.api.post('/api/clientes/login').send({ correo: 'ana@correo.com', password });
        expect(r.status).toBe(401);
        expect(r.body.mensaje).toContain('incorrecta');
        expect(r.body.token).toBeUndefined();
    });
});

describe('Sesión firmada: nadie entra sin token ni se hace pasar por otro', () => {
    it('cambiar productos sin sesión de administrador → 401', async () => {
        expect((await env.api.delete('/api/productos/1')).status).toBe(401);
        expect((await env.api.delete('/api/productos/1').set(sesion('cliente', 1))).status).toBe(401);
        expect(env.leerTabla('productos')).toHaveLength(2);
    });
    it('el perfil de otro cliente no se puede ver ni editar', async () => {
        expect((await env.api.get('/api/clientes/2')).status).toBe(401);
        expect((await env.api.get('/api/clientes/2').set(sesion('cliente', 1))).status).toBe(404);
        expect((await env.api.put('/api/clientes/2').set(sesion('cliente', 1)).send({ nombre: 'X', correo: 'x@x.com', telefono: '3001234567' })).status).toBe(404);
        expect((await env.api.get('/api/clientes/1').set(sesion('cliente', 1))).status).toBe(200);
    });
    it('un token alterado o la cabecera vieja X-Cliente-Id → 401', async () => {
        const [rol, , vence, firma] = sesion('cliente', 1).Authorization.slice(7).split('.');
        expect((await env.api.get('/api/pedidos').set({ Authorization: `Bearer ${rol}.2.${vence}.${firma}` })).status).toBe(401);
        expect((await env.api.get('/api/pedidos').set({ 'X-Cliente-Id': '1' })).status).toBe(401);
    });
    it('el token del login sirve para las rutas protegidas', async () => {
        const r = await env.api.post('/api/auth/login').send({ correo: 'admin@samifruver.com', password: 'admin123' });
        const borrar = await env.api.delete('/api/productos/2').set({ Authorization: `Bearer ${r.body.token}` });
        expect(borrar.status).toBe(200);
    });
});
