// PRUEBAS UNITARIAS · Sprint 2 · Épica E2 Gestión de usuario (frontend)
// Unidades puras: utils/validaciones.js (cada validador y los combinadores) y
// utils/auth.js (sesión en localStorage: guardar/obtener/token/cerrar + sesión corrupta).
// clasificacion: caja blanca — expresiones regulares, límites de longitud y caminos de error.
import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
    OBLIGATORIO, MSJ_CORREO, MSJ_CORREO_LOGIN,
    validarNombre, validarCorreo, validarTelefono, validarPassword,
    validarDocumento, validarDireccion, validarCiudad, validarCorreoLogin,
    validarPerfil, validarRegistro, normalizarTexto
} from '../../utils/validaciones';
import { guardarSesion, obtenerSesion, obtenerToken, cerrarSesion } from '../../utils/auth';

describe('E2-HU1 Validadores de formulario (utils/validaciones.js)', () => {
    it('E2_HU1_PU011 · validarNombre: vacío→obligatorio, >60 o con dígitos→inválido, "Ana María"→ok', () => {
        expect(validarNombre('')).toBe(OBLIGATORIO);
        expect(validarNombre('   ')).toBe(OBLIGATORIO);
        expect(validarNombre('Ana123')).toBe('Ingresa un nombre válido');
        expect(validarNombre('A'.repeat(61))).toBe('Ingresa un nombre válido');
        expect(validarNombre('Ana   María')).toBeUndefined();
        expect(validarNombre("O'Brien-Smith")).toBeUndefined();
    });

    it('E2_HU1_PU012 · validarCorreo: vacío, sin dominio y formato válido', () => {
        expect(validarCorreo('')).toBe(OBLIGATORIO);
        expect(validarCorreo('ana@correo')).toBe(MSJ_CORREO);
        expect(validarCorreo('ana correo.com')).toBe(MSJ_CORREO);
        expect(validarCorreo('ana@correo.com')).toBeUndefined();
    });

    it('E2_HU1_PU013 · validarTelefono: acepta "300 456 7890" (7–15 dígitos); rechaza letras y <7 dígitos', () => {
        expect(validarTelefono('')).toBe(OBLIGATORIO);
        expect(validarTelefono('300 abc')).toBe('Ingresa un teléfono válido');
        expect(validarTelefono('123456')).toBe('Ingresa un teléfono válido');
        expect(validarTelefono('3001234')).toBeUndefined();
        expect(validarTelefono('300 456 7890')).toBeUndefined();
        expect(validarTelefono('1234567890123456')).toBe('Ingresa un teléfono válido'); // 16 dígitos
    });

    it('E2_HU1_PU014 · validarPassword: <8 caracteres → mínimo; 8+ → ok', () => {
        expect(validarPassword('')).toBe(OBLIGATORIO);
        expect(validarPassword('corta12')).toBe('La contraseña debe tener mínimo 8 caracteres');
        expect(validarPassword('corta123')).toBeUndefined();
        expect(validarPassword('  clave1234  ')).toBeUndefined(); // espacios extremos se recortan para medir
    });

    it('E2_HU3_PU005 · validarDocumento/Direccion/Ciudad: opcionales vacíos→ok; inválidos→mensaje', () => {
        expect(validarDocumento('')).toBeUndefined();
        expect(validarDocumento('abc')).toBe('Ingresa un documento válido');
        expect(validarDocumento('1020304050')).toBeUndefined();
        expect(validarDireccion('x'.repeat(121))).toBe('La dirección es demasiado larga');
        expect(validarDireccion('Calle 1 # 2-3')).toBeUndefined();
        expect(validarCiudad('')).toBeUndefined();
        expect(validarCiudad('123')).toBe('Ingresa una ciudad válida');
        expect(validarCiudad('Bogotá')).toBeUndefined();
    });

    it('E2_HU2_PU008 · validarCorreoLogin solo revisa formato (la clave la valida el servidor)', () => {
        expect(validarCorreoLogin('ana@correo')).toBe(MSJ_CORREO_LOGIN);
        expect(validarCorreoLogin('  ana@correo.com  ')).toBeUndefined();
        expect(validarCorreoLogin('')).toBe(MSJ_CORREO_LOGIN);
    });

    it('E2_HU1_PU015 · validarRegistro/validarPerfil combinan errores solo de campos con problema', () => {
        expect(validarRegistro({ nombre: 'Ana', correo: 'ana@correo.com', telefono: '3001234567', password: 'clave1234' })).toEqual({});
        const errores = validarRegistro({ nombre: '', correo: 'mal', telefono: '1', password: 'x' });
        expect(Object.keys(errores).sort()).toEqual(['correo', 'nombre', 'password', 'telefono']);
        expect(validarPerfil({ nombre: 'Ana', correo: 'ana@correo.com', telefono: '3001234567', documento: '', direccion: '', ciudad: '' })).toEqual({});
        expect(normalizarTexto('  Ana   María  ')).toBe('Ana María');
    });
});

describe('E2 sesión en localStorage (utils/auth.js)', () => {
    beforeEach(() => localStorage.clear());
    afterEach(() => localStorage.clear());

    it('E2_HU2_PU009 · guardar/obtener sesión: objeto completo y token accesible', () => {
        expect(obtenerSesion()).toBeNull();
        guardarSesion({ id: 1, nombre: 'Ana', rol: 'cliente', token: 'tok-1' });
        expect(obtenerSesion()).toMatchObject({ id: 1, rol: 'cliente' });
        expect(obtenerToken()).toBe('tok-1');
    });

    it('E2_HU2_PU010 · sesión corrupta en localStorage → null (sin lanzar error)', () => {
        localStorage.setItem('samifruber_sesion', '{json roto');
        expect(obtenerSesion()).toBeNull();
        localStorage.setItem('samifruber_sesion', '"solo texto"');
        expect(obtenerSesion()).toBeNull();
        localStorage.setItem('samifruber_sesion', 'null');
        expect(obtenerSesion()).toBeNull();
    });

    it('E2_HU2_PU011 · cerrarSesion elimina la sesión y el token queda null', () => {
        guardarSesion({ id: 1, rol: 'cliente', token: 'tok-1' });
        cerrarSesion();
        expect(obtenerSesion()).toBeNull();
        expect(obtenerToken()).toBeNull();
    });

    it('E2_HU2_PU012 · login envía correo/password al backend y guarda la sesión devuelta', async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ success: true, token: 'tok-9', usuario: { id: 9, nombre: 'Ana', rol: 'cliente' } })
        });
        vi.stubGlobal('fetch', fetchMock);
        const { login } = await import('../../utils/auth');
        const r = await login('ana@correo.com', 'clave1234');
        expect(r.ok).toBe(true);
        expect(r.usuario.token).toBe('tok-9');
        expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('/api/auth/login'),
            expect.objectContaining({ method: 'POST', body: JSON.stringify({ correo: 'ana@correo.com', password: 'clave1234' }) }));
        expect(obtenerSesion().id).toBe(9);
        vi.unstubAllGlobals();
    });

    it('E2_HU2_PU013 · login rechazado por el servidor → ok:false con el mensaje del backend', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: false, status: 401,
            json: async () => ({ success: false, mensaje: 'La información de inicio de sesión que ingresaste es incorrecta.' })
        }));
        const { login } = await import('../../utils/auth');
        const r = await login('ana@correo.com', '  clave1234');
        expect(r.ok).toBe(false);
        expect(r.mensaje).toContain('incorrecta');
        expect(obtenerSesion()).toBeNull(); // no se guarda sesión fallida
        vi.unstubAllGlobals();
    });

    it('E2_HU2_PU014 · login sin conexión (fetch lanza) → ok:false red:true', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('sin red')));
        const { login } = await import('../../utils/auth');
        const r = await login('ana@correo.com', 'clave1234');
        expect(r).toMatchObject({ ok: false, red: true });
        vi.unstubAllGlobals();
    });
});
