// Pruebas de la gestión de despacho (Épica 6: E6-HU1, E6-HU2, E6-HU3, E6-HU4) e integración con la Épica 5.
// Base en memoria con el esquema real del proyecto (ver helpers.js).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { prepararEntorno, tarjetaGuardada } from './helpers.js';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const db = require('../lib/db');

let env;
beforeEach(() => { env = prepararEntorno(); });
afterEach(() => { vi.restoreAllMocks(); return env.limpiar(); });

const comoCliente = (id) => ({ 'X-Cliente-Id': String(id) });
const comoDom = (id) => ({ 'X-Domiciliario-Id': String(id) });
const DESP = { 'X-Despachador-Id': '1' };
const DIRECCION = { alias: 'Casa', nombre: 'Ana Pérez', linea: 'Carrera 15 # 63-42, apto. 302', ciudad: 'Bogotá', telefono: '310 555 0182' };

async function crearPedido(cliente = 1) {
    const metodoPagoId = await tarjetaGuardada(env.api, cliente);
    const r = await env.api.post('/api/pedidos').set(comoCliente(cliente))
        .send({ items: [{ productoId: 1, cantidad: 2 }], direccion: DIRECCION, metodoPago: 'tarjeta', metodoPagoId });
    expect(r.status).toBe(201);
    return r.body.pedido.id;
}
const listar = (vista) => env.api.get(`/api/despacho/pedidos?vista=${vista}`).set(DESP);
const asignar = (id, domiciliarioId) => env.api.post(`/api/despacho/pedidos/${id}/asignar`).set(DESP).send({ domiciliarioId });
const preparar = (id) => env.api.post(`/api/despacho/pedidos/${id}/preparado`).set(DESP);
const despachar = (id) => env.api.post(`/api/despacho/pedidos/${id}/despachar`).set(DESP);
const fila = (id) => env.leerTabla('pedidos').find((p) => p.id === id);

// Pone a un domiciliario "en camino" con otro pedido (deja de estar disponible).
async function ocupar(domId) {
    const id = await crearPedido();
    expect((await asignar(id, domId)).status).toBe(200);
    await preparar(id);
    await despachar(id);
    expect((await env.api.post(`/api/domicilios/pedidos/${id}/iniciar`).set(comoDom(domId))).status).toBe(200);
    return id;
}

describe('Seguridad del módulo de despacho', () => {
    it('sin sesión de despachador → 401 en todas las rutas', async () => {
        expect((await env.api.get('/api/despacho/pedidos')).status).toBe(401);
        expect((await env.api.get('/api/despacho/domiciliarios')).status).toBe(401);
        expect((await env.api.post('/api/despacho/pedidos/1/asignar').send({ domiciliarioId: 1 })).status).toBe(401);
        expect((await env.api.post('/api/despacho/pedidos/1/despachar')).status).toBe(401);
    });

    it('un cliente o domiciliario no puede usar las operaciones del despachador', async () => {
        const id = await crearPedido();
        const r1 = await env.api.post(`/api/despacho/pedidos/${id}/asignar`).set(comoCliente(1)).send({ domiciliarioId: 1 });
        const r2 = await env.api.post(`/api/despacho/pedidos/${id}/asignar`).set(comoDom(1)).send({ domiciliarioId: 1 });
        expect(r1.status).toBe(401);
        expect(r2.status).toBe(401);
        expect(fila(id).domiciliario_id).toBeNull();
    });

    it('un id de despachador inexistente → 401', async () => {
        expect((await env.api.get('/api/despacho/pedidos').set({ 'X-Despachador-Id': '99' })).status).toBe(401);
    });

    it('el login reconoce al despachador con su rol', async () => {
        const r = await env.api.post('/api/auth/login').send({ correo: 'despacho@samifruver.com', password: 'despacho123' });
        expect(r.status).toBe(200);
        expect(r.body.usuario).toMatchObject({ id: 1, nombre: 'Laura Gómez', rol: 'despachador' });
        expect(r.body.usuario.password_hash).toBeUndefined();
    });
});

describe('E6-HU1 Consultar pedidos pendientes', () => {
    it('CA1: lista los pedidos confirmados sin domiciliario con número, fecha, cliente, dirección, total y pago', async () => {
        const id = await crearPedido();
        const r = await listar('pendientes');
        expect(r.status).toBe(200);
        expect(r.body.total).toBe(1);
        const p = r.body.pedidos[0];
        expect(p).toMatchObject({ id, numero: 'SF-1001', clienteNombre: 'Ana Pérez', total: 11000, metodoPago: 'tarjeta', domiciliario: null });
        expect(p.creadoEn).toBeTruthy();
        expect(p.direccion.linea).toBe('Carrera 15 # 63-42, apto. 302');
        expect(p.despacho.puedeAsignar).toBe(true);
    });

    it('CA2: sin pedidos pendientes → lista vacía', async () => {
        const r = await listar('pendientes');
        expect(r.status).toBe(200);
        expect(r.body.pedidos).toEqual([]);
        expect(r.body.total).toBe(0);
    });

    it('CA3: un pedido nuevo confirmado se incorpora al listado', async () => {
        await crearPedido();
        expect((await listar('pendientes')).body.total).toBe(1);
        const nuevo = await crearPedido(2);
        const r = await listar('pendientes');
        expect(r.body.total).toBe(2);
        expect(r.body.pedidos.map((p) => p.id)).toContain(nuevo);
    });

    it('CA4: un pedido cancelado por el cliente sale del listado y no se puede asignar', async () => {
        const id = await crearPedido();
        expect((await env.api.post(`/api/pedidos/${id}/cancelar`).set(comoCliente(1))).status).toBe(200);
        expect((await listar('pendientes')).body.pedidos).toEqual([]);
        const r = await asignar(id, 1);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toMatch(/cancelado por el cliente/);
        expect(fila(id).domiciliario_id).toBeNull();
    });

    it('un pedido asignado ya no aparece en pendientes', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        expect((await listar('pendientes')).body.pedidos).toEqual([]);
    });
});

describe('E6-HU2 Asignar domiciliario', () => {
    it('lista domiciliarios con su disponibilidad (ocupado = tiene una entrega en camino)', async () => {
        let r = await env.api.get('/api/despacho/domiciliarios').set(DESP);
        expect(r.status).toBe(200);
        expect(r.body.disponibles).toBe(2);
        await ocupar(1);
        r = await env.api.get('/api/despacho/domiciliarios').set(DESP);
        expect(r.body.disponibles).toBe(1);
        expect(r.body.domiciliarios.find((d) => d.id === 1).disponible).toBe(false);
        expect(r.body.domiciliarios.find((d) => d.id === 2).disponible).toBe(true);
    });

    it('CA1: asignación exitosa → mensaje, pasa de Pendientes a Asignados con hora de asignación', async () => {
        const id = await crearPedido();
        const r = await asignar(id, 1);
        expect(r.status).toBe(200);
        expect(r.body.mensaje).toBe('Domiciliario asignado correctamente');
        expect(r.body.pedido.domiciliario).toMatchObject({ id: 1, nombre: 'Carlos Ruiz' });
        expect(r.body.pedido.asignadoEn).toBeTruthy();
        expect((await listar('pendientes')).body.pedidos).toEqual([]);
        const asignados = await listar('asignados');
        expect(asignados.body.pedidos.map((p) => p.id)).toEqual([id]);
        expect(asignados.body.resumen).toEqual({ asignados: 1, despachados: 0 });
        // El cliente ve "En preparación" (comportamiento existente de la asignación).
        expect(fila(id).estado).toBe('preparacion');
    });

    it('CA2: sin domiciliarios disponibles → 409 y el pedido sigue en Pendientes', async () => {
        await ocupar(1);
        await ocupar(2);
        const id = await crearPedido();
        const r = await asignar(id, 1);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toBe('No hay domiciliarios disponibles en este momento');
        expect((await listar('pendientes')).body.pedidos.map((p) => p.id)).toEqual([id]);
    });

    it('un domiciliario no disponible no se puede elegir', async () => {
        await ocupar(1);
        const id = await crearPedido();
        const r = await asignar(id, 1);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toBe('El domiciliario seleccionado no está disponible en este momento.');
        expect(fila(id).domiciliario_id).toBeNull();
    });

    it('CA3: sin seleccionar domiciliario → 400 "Debe seleccionar un domiciliario"', async () => {
        const id = await crearPedido();
        for (const cuerpo of [{}, { domiciliarioId: '' }, { domiciliarioId: 'abc' }]) {
            const r = await env.api.post(`/api/despacho/pedidos/${id}/asignar`).set(DESP).send(cuerpo);
            expect(r.status).toBe(400);
            expect(r.body.mensaje).toBe('Debe seleccionar un domiciliario');
        }
        expect(fila(id).domiciliario_id).toBeNull();
    });

    it('CA4: pedido ya asignado → 409, se conserva la asignación existente', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        const r = await asignar(id, 2);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toBe('Este pedido ya tiene un domiciliario asignado');
        expect(r.body.pedido.domiciliario.nombre).toBe('Carlos Ruiz');
        expect(fila(id).domiciliario_id).toBe(1);
    });

    it('CA5: error del servidor → 500 y la asignación no se modifica', async () => {
        const id = await crearPedido();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        // Se simula la caída de la base justo en la sentencia que guarda la asignación.
        const pool = db.getPool();
        const consultaOriginal = pool.query.bind(pool);
        vi.spyOn(pool, 'query').mockImplementation((texto, params) => {
            if (/UPDATE pedidos SET\s+domiciliario_id/.test(String(texto))) return Promise.reject(new Error('conexión perdida'));
            return consultaOriginal(texto, params);
        });
        const r = await asignar(id, 1);
        expect(r.status).toBe(500);
        expect(fila(id).domiciliario_id).toBeNull();
        expect(fila(id).asignado_en).toBeNull();
    });

    it('pedido inexistente → 404', async () => {
        expect((await asignar(99, 1)).status).toBe(404);
    });
});

describe('E6-HU3 Despachar el pedido', () => {
    async function listoParaDespacho() {
        const id = await crearPedido();
        await asignar(id, 1);
        expect((await preparar(id)).status).toBe(200);
        return id;
    }

    it('marcar como preparado: queda disponible en "Despacho de pedidos"', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        expect((await listar('despacho')).body.pedidos).toEqual([]);
        const r = await preparar(id);
        expect(r.status).toBe(200);
        expect(r.body.mensaje).toBe('Pedido marcado como preparado');
        expect(r.body.pedido.despacho).toMatchObject({ preparacion: 'preparado', listoParaDespacho: true });
        expect((await listar('despacho')).body.pedidos.map((p) => p.id)).toEqual([id]);
        expect((await preparar(id)).status).toBe(409);
    });

    it('CA1: despacho exitoso → registra fecha/hora y despachador, notifica y sale de la lista de despacho', async () => {
        const id = await listoParaDespacho();
        const r = await despachar(id);
        expect(r.status).toBe(200);
        expect(r.body.mensaje).toBe('Pedido despachado correctamente');
        expect(r.body.pedido.despachadoEn).toBeTruthy();
        expect(r.body.pedido.despacho.estado).toBe('despachado');
        expect(r.body.notificacion).toEqual({ domiciliarioId: 1, mensaje: 'Carlos Ruiz notificado para recoger el pedido.' });
        expect(fila(id).despachado_en).toBeTruthy();
        expect(fila(id).despachador_id).toBe(1);
        expect((await listar('despacho')).body.pedidos).toEqual([]);
    });

    it('regla de estados: el despacho NO cambia el estado del cliente a "En camino"', async () => {
        const id = await listoParaDespacho();
        await despachar(id);
        expect(fila(id).estado).toBe('preparacion');
        const seguimiento = await env.api.get(`/api/pedidos/${id}`).set(comoCliente(1));
        expect(seguimiento.body.pedido.estado).toBe('preparacion');
        expect(seguimiento.body.pedido.etapas.find((e) => e.clave === 'en_camino').completada).toBe(false);
    });

    it('CA2: pedido sin domiciliario asignado → 409', async () => {
        const id = await crearPedido();
        await preparar(id);
        const r = await despachar(id);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toBe('Debe asignar un domiciliario antes de despachar el pedido');
        expect(fila(id).despachado_en).toBeNull();
    });

    it('CA3: pedido no preparado → 409 y no aparece en Despacho de pedidos', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        const r = await despachar(id);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toBe('El pedido aún no está listo para ser despachado');
        expect(fila(id).despachado_en).toBeNull();
        expect((await listar('despacho')).body.pedidos).toEqual([]);
    });

    it('CA4: cancelar la confirmación (no se llama al backend) deja el pedido igual', async () => {
        const id = await listoParaDespacho();
        const antes = fila(id);
        expect(antes.despachado_en).toBeNull();
        expect((await listar('despacho')).body.pedidos.map((p) => p.id)).toEqual([id]);
    });

    it('CA5: error del servidor → 500, no registra el despacho ni cambia el estado', async () => {
        const id = await listoParaDespacho();
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const pool = db.getPool();
        const consultaOriginal = pool.query.bind(pool);
        vi.spyOn(pool, 'query').mockImplementation((texto, params) => {
            if (/SET despachado_en/.test(String(texto))) return Promise.reject(new Error('conexión perdida'));
            return consultaOriginal(texto, params);
        });
        const r = await despachar(id);
        expect(r.status).toBe(500);
        expect(fila(id).despachado_en).toBeNull();
        expect(fila(id).estado).toBe('preparacion');
    });

    it('prevención de despacho duplicado → 409', async () => {
        const id = await listoParaDespacho();
        await despachar(id);
        const r = await despachar(id);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toBe('Este pedido ya fue despachado. No se permite repetir el despacho.');
    });

    it('pedido cancelado → no se puede despachar', async () => {
        const id = await listoParaDespacho();
        await env.api.post(`/api/pedidos/${id}/cancelar`).set(comoCliente(1));
        const r = await despachar(id);
        expect(r.status).toBe(409);
        expect(r.body.mensaje).toMatch(/cancelado por el cliente/);
    });
});

describe('E6-HU4 Consultar pedidos asignados', () => {
    it('CA1: lista los asignados con domiciliario, dirección, total y estados', async () => {
        const id = await crearPedido();
        await asignar(id, 2);
        const r = await listar('asignados');
        expect(r.status).toBe(200);
        expect(r.body.pedidos[0]).toMatchObject({
            id, numero: 'SF-1001', clienteNombre: 'Ana Pérez', estado: 'preparacion', total: 11000,
            domiciliario: { id: 2, nombre: 'Reparto Dos' },
            despacho: { estado: 'pendiente', etapa: 'en_preparacion' }
        });
    });

    it('CA2: sin pedidos asignados → lista vacía', async () => {
        await crearPedido();
        const r = await listar('asignados');
        expect(r.body.pedidos).toEqual([]);
        expect(r.body.resumen).toEqual({ asignados: 0, despachados: 0 });
    });

    it('CA3: el detalle trae productos, cantidades, cliente, dirección, domiciliario, pago y estado', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        const r = await env.api.get(`/api/despacho/pedidos/${id}`).set(DESP);
        expect(r.status).toBe(200);
        const p = r.body.pedido;
        expect(p.items).toEqual([expect.objectContaining({ nombre: 'Tomate', cantidad: 2, precioUnitario: 3000, subtotal: 6000 })]);
        expect(p).toMatchObject({ clienteNombre: 'Ana Pérez', clienteTelefono: '3001234567', metodoPago: 'tarjeta', pagoEstado: 'aprobado', estado: 'preparacion' });
        expect(p.direccion.ciudad).toBe('Bogotá');
        expect(p.domiciliario.nombre).toBe('Carlos Ruiz');
        expect((await env.api.get('/api/despacho/pedidos/99').set(DESP)).status).toBe(404);
    });

    it('CA4: un pedido despachado sigue en Asignados como "despachado"', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        await preparar(id);
        await despachar(id);
        const r = await listar('asignados');
        expect(r.body.pedidos[0]).toMatchObject({ id, despacho: { estado: 'despachado', etapa: 'despachado', listoParaDespacho: false } });
        expect(r.body.resumen).toEqual({ asignados: 1, despachados: 1 });
    });

    it('CA5: un pedido cancelado se identifica como "Cancelado" y su despacho queda bloqueado', async () => {
        const id = await crearPedido();
        await asignar(id, 1);
        await env.api.post(`/api/pedidos/${id}/cancelar`).set(comoCliente(1));
        const r = await listar('asignados');
        expect(r.body.pedidos[0]).toMatchObject({ id, estado: 'cancelado', despacho: { estado: 'bloqueado', etapa: 'cancelado', listoParaDespacho: false } });
        expect((await preparar(id)).status).toBe(409);
        expect((await despachar(id)).status).toBe(409);
    });
});

describe('Integración E6 → E5 (módulo del domiciliario)', () => {
    it('flujo completo: pedido → asignar → preparar → despachar → iniciar entrega → entregar', async () => {
        const id = await crearPedido();
        expect((await asignar(id, 1)).status).toBe(200);

        // El domiciliario ya lo ve, pero no puede salir antes del despacho.
        const antes = await env.api.get('/api/domicilios/pedidos').set(comoDom(1));
        expect(antes.body.pedidos.map((p) => p.id)).toEqual([id]);
        expect(antes.body.pedidos[0].despachadoEn).toBeNull();
        expect((await env.api.post(`/api/domicilios/pedidos/${id}/iniciar`).set(comoDom(1))).status).toBe(409);

        await preparar(id);
        await despachar(id);

        // "Notificación": su portal recibe despachadoEn y puede iniciar la entrega.
        const despues = await env.api.get(`/api/domicilios/pedidos/${id}`).set(comoDom(1));
        expect(despues.body.pedido.despachadoEn).toBeTruthy();
        expect(despues.body.pedido.estado).toBe('preparacion');

        const ini = await env.api.post(`/api/domicilios/pedidos/${id}/iniciar`).set(comoDom(1));
        expect(ini.status).toBe(200);
        expect(ini.body.pedido.estado).toBe('en_camino');

        const conf = await env.api.post(`/api/domicilios/pedidos/${id}/confirmar`).set(comoDom(1));
        expect(conf.status).toBe(200);
        expect(conf.body.pedido.estado).toBe('entregado');

        // Sigue consultable en Asignados como despachado.
        const asignados = await listar('asignados');
        expect(asignados.body.pedidos[0]).toMatchObject({ id, estado: 'entregado', despacho: { estado: 'despachado' } });
    });
});
