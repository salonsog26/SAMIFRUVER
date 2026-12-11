// PRUEBAS UNITARIAS · Sprint 1 · Épica E1 Gestión de inventario (frontend)
// Cada prueba ejecuta UNA función aislada: no se renderiza ninguna pantalla ni se llama al servidor
// (fetch se reemplaza por un doble). El ID del caso es el mismo del documento de pruebas unitarias.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { validarProducto } from '../../context/ProductosContext';
import { sonProductosIguales, filtrarProductos } from '../../utils/productos';
import { login, guardarSesion, obtenerSesion, cerrarSesion } from '../../utils/auth';

const FORMULARIO_VALIDO = { nombre: 'Jengibre', precio: '2800', categoria: 'Especias', stock: '45', unidad: 'unidad' };
const PRODUCTO_GUARDADO = { id: 1, nombre: 'Tomate chonto', precio: 3000, categoria: 'Verduras', stock: 20, unidad: 'lb' };
const CATALOGO = [
    { id: 1, nombre: 'Tomate chonto' },
    { id: 2, nombre: 'Jengibre' },
    { id: 3, nombre: 'Tomate de árbol' }
];

afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
});

// ===================================================================== E1-HU1 Registrar producto
describe('E1-HU1 Registrar producto', () => {
    it('E1_HU1_PU007 · validarProducto: formulario válido → objeto de errores vacío {}', () => {
        expect(validarProducto(FORMULARIO_VALIDO)).toEqual({});
    });

    it('E1_HU1_PU008 · validarProducto: precio "abc" y stock "2.5" → error de número en cada campo', () => {
        const errores = validarProducto({ ...FORMULARIO_VALIDO, precio: 'abc', stock: '2.5' });
        expect(errores.precio).toBe('El precio debe ser un número válido');
        expect(errores.stock).toBe('El stock debe ser un número entero válido (sin decimales)');
        expect(Object.keys(errores)).toEqual(['precio', 'stock']);
    });

    it('E1_HU1_PU009 · validarProducto: valores límite del nombre (1 carácter se rechaza, 2 se aceptan)', () => {
        expect(validarProducto({ ...FORMULARIO_VALIDO, nombre: 'A' }).nombre)
            .toBe('Ingresa un nombre válido (2 a 60 caracteres, solo letras y números)');
        expect(validarProducto({ ...FORMULARIO_VALIDO, nombre: 'Ají' }).nombre).toBeUndefined();
    });

    it('E1_HU1_PU011 · validarProducto: valor límite de precio (10000000 / 10000001) y stock (1000000 / 1000001)', () => {
        expect(validarProducto({ ...FORMULARIO_VALIDO, precio: '10000000', stock: '1000000' })).toEqual({});
        const errores = validarProducto({ ...FORMULARIO_VALIDO, precio: '10000001', stock: '1000001' });
        expect(errores).toEqual({ precio: 'El precio no puede superar $10.000.000', stock: 'El stock no puede superar 1.000.000' });
    });
});

// ===================================================================== E1-HU2 Actualizar producto
describe('E1-HU2 Actualizar producto', () => {
    it('E1_HU2_PU005 · sonProductosIguales: mismos datos con espacios y números como texto → true (sin cambios)', () => {
        const formulario = { nombre: '  Tomate chonto ', precio: '3000', categoria: 'Verduras', stock: '20', unidad: 'lb' };
        expect(sonProductosIguales(PRODUCTO_GUARDADO, formulario)).toBe(true);
    });

    it('E1_HU2_PU006 · sonProductosIguales: stock 20 → 25 → false (hay cambios)', () => {
        const formulario = { nombre: 'Tomate chonto', precio: '3000', categoria: 'Verduras', stock: '25', unidad: 'lb' };
        expect(sonProductosIguales(PRODUCTO_GUARDADO, formulario)).toBe(false);
    });

    it('E1_HU2_PU007 · sonProductosIguales: producto sin unidad se compara como "lb" → true', () => {
        const { unidad, ...sinUnidad } = PRODUCTO_GUARDADO;
        expect(sonProductosIguales(sinUnidad, { ...PRODUCTO_GUARDADO, unidad: 'lb' })).toBe(true);
    });
});

// ===================================================================== E1-HU3 Consultar producto
describe('E1-HU3 Consultar producto', () => {
    it('E1_HU3_PU004 · filtrarProductos: "  TOMATE " → los dos tomates (sin distinguir mayúsculas ni espacios)', () => {
        expect(filtrarProductos(CATALOGO, '  TOMATE ').map((p) => p.id)).toEqual([1, 3]);
    });

    it('E1_HU3_PU005 · filtrarProductos: "mango" (no existe) → lista vacía []', () => {
        expect(filtrarProductos(CATALOGO, 'mango')).toEqual([]);
    });

    it('E1_HU3_PU006 · filtrarProductos: término vacío "" → catálogo completo', () => {
        expect(filtrarProductos(CATALOGO, '')).toEqual(CATALOGO);
    });
});

// ===================================================================== E1-HU4 Login de administrador
describe('E1-HU4 Login de administrador', () => {
    it('E1_HU4_PU005 · login (doble de fetch): respuesta 200 del servidor → { ok: true } y guarda la sesión con el token', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ success: true, token: 'tk-admin', usuario: { correo: 'admin@samifruver.com', rol: 'admin' } })
        }));

        const resultado = await login('admin@samifruver.com', 'admin123');

        expect(resultado).toEqual({ ok: true, usuario: { correo: 'admin@samifruver.com', rol: 'admin', token: 'tk-admin' } });
        expect(obtenerSesion().token).toBe('tk-admin');
        expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ correo: 'admin@samifruver.com', password: 'admin123' });
    });

    it('E1_HU4_PU006 · login (doble de fetch): servidor caído → { ok: false, red: true } con mensaje de conexión', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

        const resultado = await login('admin@samifruver.com', 'admin123');

        expect(resultado).toEqual({ ok: false, red: true, mensaje: 'No se pudo conectar con el servidor. Intenta de nuevo.' });
        expect(obtenerSesion()).toBeNull();
    });

    it('E1_HU4_PU007 · obtenerSesion: dato dañado en localStorage ("{no-json") → null, sin lanzar error', () => {
        localStorage.setItem('samifruber_sesion', '{no-json');
        expect(obtenerSesion()).toBeNull();
    });

    it('E1_HU4_PU008 · guardarSesion y cerrarSesion: guarda la sesión del administrador y luego la elimina', () => {
        guardarSesion({ correo: 'admin@samifruver.com', rol: 'admin', token: 'tk' });
        expect(obtenerSesion()).toEqual({ correo: 'admin@samifruver.com', rol: 'admin', token: 'tk' });
        cerrarSesion();
        expect(obtenerSesion()).toBeNull();
    });
});
