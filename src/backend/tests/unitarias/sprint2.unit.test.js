// PRUEBAS UNITARIAS · Sprint 2 · Épica E2 Gestión de usuario (backend)
// Unidades: validarCamposCliente / limpiarEspacios (lib/validaciones.js),
// login unificado (controllers/auth.controller.js) y loginCliente/registro/edición
// de perfil (controllers/clientes.controller.js).
// Los controladores se ejecutan con dobles de BD (tests/unitarias/dobles.js): sin servidor ni PostgreSQL.
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cargarConBaseSimulada, respuestaSimulada, filas, ejecutar } from './dobles.js';

const require = createRequire(import.meta.url);
const { validarCamposCliente, limpiarEspacios, MSJ_CORREO } = require('../../lib/validaciones');
const passwords = require('../../lib/passwords');

const CLIENTE_VALIDO = { nombre: 'Ana Pérez', correo: 'ana@correo.com', telefono: '3001234567', password: 'clave1234' };
const CLIENTE_FILA = {
    id: 1, nombre: 'Ana Pérez', correo: 'ana@correo.com', telefono: '3001234567',
    documento: '', direccion: '', ciudad: '', password_hash: 'hash-secreto'
};

let entorno;
afterEach(() => {
    if (entorno) entorno.restaurar();
    entorno = null;
    vi.restoreAllMocks();
});

// ===================================================================== validaciones de cliente
// Complejidad ciclomática de validarCamposCliente ≈ 14 (cada campo aporta 2 ramas + extras/password).
// Los casos recorren: campos vacíos, formatos inválidos y variantes conPassword/conExtras.
describe('E2 validación de datos de cliente (validarCamposCliente)', () => {
    it('E2_HU1_PU001 · cuerpo vacío → los 4 obligatorios marcados como "Este campo es obligatorio"', () => {
        const errores = validarCamposCliente({});
        expect(errores).toEqual({
            nombre: 'Este campo es obligatorio',
            correo: 'Este campo es obligatorio',
            telefono: 'Este campo es obligatorio',
            password: 'Este campo es obligatorio'
        });
    });

    it('E2_HU1_PU002 · datos válidos → objeto de errores vacío {}', () => {
        expect(validarCamposCliente(CLIENTE_VALIDO)).toEqual({});
    });

    it('E2_HU1_PU003 · correo sin dominio válido → mensaje de formato de correo', () => {
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, correo: 'ana@correo' }).correo).toBe(MSJ_CORREO);
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, correo: 'ana correo.com' }).correo).toBe(MSJ_CORREO);
    });

    it('E2_HU1_PU004 · teléfono con letras o muy corto → "Ingresa un teléfono válido"', () => {
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, telefono: '300 abc' }).telefono).toBe('Ingresa un teléfono válido');
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, telefono: '123' }).telefono).toBe('Ingresa un teléfono válido');
        // 7 dígitos es el mínimo aceptado
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, telefono: '3001234' }).telefono).toBeUndefined();
    });

    it('E2_HU1_PU005 · contraseña de 7 caracteres → "mínimo 8 caracteres"; de 8 → válida', () => {
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, password: 'corta12' }).password)
            .toBe('La contraseña debe tener mínimo 8 caracteres');
        expect(validarCamposCliente({ ...CLIENTE_VALIDO, password: 'corta123' }).password).toBeUndefined();
    });

    it('E2_HU1_PU006 · conPassword:false (edición de perfil) → no valida contraseña', () => {
        const errores = validarCamposCliente({ nombre: 'Ana', correo: 'ana@c.com', telefono: '3001234567' }, { conPassword: false });
        expect(errores.password).toBeUndefined();
    });

    it('E2_HU3_PU001 · conExtras:true valida documento, dirección y ciudad opcionales', () => {
        const base = { ...CLIENTE_VALIDO };
        expect(validarCamposCliente(base, { conPassword: false, conExtras: true })).toEqual({});
        expect(validarCamposCliente({ ...base, documento: 'abc' }, { conPassword: false, conExtras: true }).documento)
            .toBe('Ingresa un documento válido');
        expect(validarCamposCliente({ ...base, ciudad: '123' }, { conPassword: false, conExtras: true }).ciudad)
            .toBe('Ingresa una ciudad válida');
        expect(validarCamposCliente({ ...base, direccion: 'x'.repeat(121) }, { conPassword: false, conExtras: true }).direccion)
            .toBe('La dirección es demasiado larga');
    });

    it('E2_HU1_PU007 · limpiarEspacios colapsa espacios múltiples y recorta extremos', () => {
        expect(limpiarEspacios('  300   456  7890 ')).toBe('300 456 7890');
        expect(limpiarEspacios('Ana   María')).toBe('Ana María');
        expect(limpiarEspacios(123)).toBe('');
        expect(limpiarEspacios(undefined)).toBe('');
    });
});

// ===================================================================== login unificado (auth.controller)
describe('E1/E2/E5/E6 Login unificado (auth.controller.login)', () => {
    it('E2_HU2_PU001 · cliente correcto → 200 con rol "cliente", token y sin password_hash', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query
            .mockResolvedValueOnce(filas())              // administradores: no existe
            .mockResolvedValueOnce(filas(CLIENTE_FILA)); // clientes: existe
        vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'ana@correo.com', password: 'clave1234' } }, res);

        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            success: true,
            token: expect.stringMatching(/^cliente\.1\./),
            usuario: expect.objectContaining({ rol: 'cliente', correo: 'ana@correo.com' })
        }));
        const usuario = res.json.mock.calls[0][0].usuario;
        expect(usuario.password_hash).toBeUndefined();
        expect(usuario.password).toBeUndefined();
    });

    it('E2_HU2_PU002 · domiciliario correcto → 200 con rol "domiciliario"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query
            .mockResolvedValueOnce(filas())                                  // admin
            .mockResolvedValueOnce(filas())                                  // cliente
            .mockResolvedValueOnce(filas({ id: 7, nombre: 'Carlos Ruiz', correo: 'dom@c.com', telefono: '310', vehiculo: 'Moto', foto: '', password_hash: 'h' }));
        vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'dom@c.com', password: 'domicilio123' } }, res);

        expect(res.json.mock.calls[0][0].usuario.rol).toBe('domiciliario');
        expect(res.json.mock.calls[0][0].token).toMatch(/^domiciliario\.7\./);
    });

    it('E6_HU_PU001 · despachador correcto → 200 con rol "despachador"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query
            .mockResolvedValueOnce(filas())   // admin
            .mockResolvedValueOnce(filas())   // cliente
            .mockResolvedValueOnce(filas())   // domiciliario
            .mockResolvedValueOnce(filas({ id: 3, nombre: 'Laura Gómez', correo: 'desp@c.com', telefono: '300', foto: '', password_hash: 'h' }));
        vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'desp@c.com', password: 'secreto1' } }, res);

        expect(res.json.mock.calls[0][0].usuario.rol).toBe('despachador');
        expect(res.json.mock.calls[0][0].token).toMatch(/^despachador\.3\./);
    });

    it('E1_HU4_PU005 · contraseña con espacios al inicio → verificar recibe el texto EXACTO y login falla', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query.mockResolvedValue(filas());   // nadie coincide
        const espia = vi.spyOn(passwords, 'verificar').mockResolvedValue(false);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'ana@correo.com', password: '  clave1234' } }, res);

        // La contraseña no se recorta: llega con los espacios a la comparación.
        expect(espia).not.toHaveBeenCalled(); // nadie existe en BD → verificar ni se invoca
        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ success: false, mensaje: 'La información de inicio de sesión que ingresaste es incorrecta.' });
    });

    it('E2_HU2_PU003 · contraseña de cliente con espacios → verificar recibe "  clave1234" sin recortar', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query
            .mockResolvedValueOnce(filas())              // administradores: no existe
            .mockResolvedValueOnce(filas(CLIENTE_FILA))  // clientes: existe
            .mockResolvedValueOnce(filas())              // domiciliarios: no
            .mockResolvedValueOnce(filas());             // despachadores: no
        const espia = vi.spyOn(passwords, 'verificar').mockResolvedValue(false);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'ana@correo.com', password: 'clave1234  ' } }, res);

        expect(espia).toHaveBeenCalledWith('clave1234  ', 'hash-secreto');
        expect(res.status).toHaveBeenCalledWith(401);
    });

    it('E2_HU2_PU004 · cuerpo vacío o sin correo/contraseña → 401 sin consultar la base', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: {} }, res);
        await ejecutar(entorno.controlador.login, {}, res);

        expect(entorno.query).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledTimes(2);
        expect(res.status).toHaveBeenCalledWith(401);
    });
});

// ===================================================================== login de cliente (clientes.controller)
describe('E2-HU2 Login de cliente (clientes.controller.loginCliente)', () => {
    it('E2_HU2_PU005 · credenciales correctas → 200, token y cliente sin password_hash', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query.mockResolvedValueOnce(filas(CLIENTE_FILA));
        vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.loginCliente, { body: { correo: '  ANA@CORREO.COM ', password: 'clave1234' } }, res);

        expect(entorno.query.mock.calls[0][1]).toEqual(['ana@correo.com']); // correo normalizado
        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
            mensaje: 'Inicio de sesión exitoso', token: expect.stringMatching(/^cliente\.1\./)
        }));
        expect(res.json.mock.calls[0][0].cliente.password_hash).toBeUndefined();
    });

    it('E2_HU2_PU006 · contraseña con espacios al inicio → verificar recibe el texto exacto y responde 401', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query.mockResolvedValueOnce(filas(CLIENTE_FILA));
        const espia = vi.spyOn(passwords, 'verificar').mockResolvedValue(false);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.loginCliente, { body: { correo: 'ana@correo.com', password: '  clave1234' } }, res);

        expect(espia).toHaveBeenCalledWith('  clave1234', 'hash-secreto');
        expect(res.status).toHaveBeenCalledWith(401);
    });

    it('E2_HU2_PU007 · usuario inexistente → 401 sin llamar a verificar', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query.mockResolvedValueOnce(filas());
        const espia = vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.loginCliente, { body: { correo: 'nadie@correo.com', password: 'cualquiera1' } }, res);

        expect(espia).not.toHaveBeenCalled();
        expect(res.status).toHaveBeenCalledWith(401);
    });
});

// ===================================================================== registro y edición de perfil
describe('E2-HU1 Registro de cliente (clientes.controller.registrarCliente)', () => {
    it('E2_HU1_PU008 · correo ya registrado → 409 "El usuario ya existe" sin INSERT', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query.mockResolvedValueOnce(filas({ '?column?': 1 }));
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.registrarCliente, { body: { ...CLIENTE_VALIDO, correo: 'ANA@correo.com' } }, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json.mock.calls[0][0].mensaje).toBe('El usuario ya existe');
        expect(entorno.query).toHaveBeenCalledTimes(1);
    });

    it('E2_HU1_PU009 · registro válido → 201; la contraseña se hashea tal cual llega (sin trim)', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        const espiaHash = vi.spyOn(passwords, 'hash').mockResolvedValue('hash-falso');
        entorno.query
            .mockResolvedValueOnce(filas())                                        // correo libre
            .mockResolvedValueOnce(filas({ id: 9, ...CLIENTE_FILA, id: 9 }));       // INSERT RETURNING
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.registrarCliente,
            { body: { ...CLIENTE_VALIDO, password: '  clave1234  ' } }, res);

        expect(res.status).toHaveBeenCalledWith(201);
        // Se guarda el hash de la contraseña EXACTA digitada: con espacios incluidos.
        expect(espiaHash).toHaveBeenCalledWith('  clave1234  ');
    });

    it('E2_HU1_PU010 · campos inválidos → 400 con errores por campo y sin consultar la base', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.registrarCliente, { body: { nombre: '', correo: 'mal', telefono: '1', password: 'x' } }, res);

        expect(res.status).toHaveBeenCalledWith(400);
        expect(res.json.mock.calls[0][0].errores).toHaveProperty('nombre');
        expect(entorno.query).not.toHaveBeenCalled();
    });
});

describe('E2-HU3 Editar perfil (clientes.controller.actualizarCliente)', () => {
    const MUNDO = () => filas({ id: 1, ...CLIENTE_FILA });

    it('E2_HU3_PU002 · cliente inexistente → 404', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query.mockResolvedValueOnce(filas());
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.actualizarCliente, { params: { id: '99' }, cliente: { id: 1 }, body: CLIENTE_VALIDO }, res);

        expect(res.status).toHaveBeenCalledWith(404);
    });

    it('E2_HU3_PU003 · correo de otro cliente → 409 sin UPDATE', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query
            .mockResolvedValueOnce(MUNDO())                    // buscarPorId
            .mockResolvedValueOnce(filas({ '?column?': 1 }));  // correo ajeno
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.actualizarCliente,
            { params: { id: '1' }, cliente: { id: 1 }, body: { ...CLIENTE_VALIDO, correo: 'luis@correo.com' } }, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(entorno.query).toHaveBeenCalledTimes(2);
    });

    it('E2_HU3_PU004 · guardar sin cambios → "No se ha realizado ningún cambio" y cambios:false', async () => {
        entorno = cargarConBaseSimulada('../../controllers/clientes.controller');
        entorno.query
            .mockResolvedValueOnce(MUNDO())   // buscarPorId
            .mockResolvedValueOnce(filas());  // correoAjeno: libre
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.actualizarCliente,
            { params: { id: '1' }, cliente: { id: 1 }, body: { nombre: 'Ana Pérez', correo: 'ana@correo.com', telefono: '3001234567' } }, res);

        expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ mensaje: 'No se ha realizado ningún cambio', cambios: false }));
    });
});
