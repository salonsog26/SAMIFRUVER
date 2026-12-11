// PRUEBAS UNITARIAS · Sprint 1 · Épica E1 Gestión de inventario (backend)
// Cada prueba ejecuta UNA función aislada. Las que dependen de la base de datos usan un doble de prueba
// (tests/unitarias/dobles.js): no hay servidor Express, ni PostgreSQL, ni pg-mem.
// El ID del caso (E1_HUx_PUyyy) es el mismo del documento "Formato pruebas unitarias".
import { describe, it, expect, afterEach, vi } from 'vitest';
import { createRequire } from 'node:module';
import { cargarConBaseSimulada, respuestaSimulada, filas, ejecutar } from './dobles.js';

const require = createRequire(import.meta.url);
const { validarCamposProducto } = require('../../lib/validaciones');
const { idDeUrl, esNumero } = require('../../lib/util');
const passwords = require('../../lib/passwords');

const PRODUCTO_VALIDO = { nombre: 'Tomate chonto', precio: 3000, categoria: 'Verduras', stock: 20, unidad: 'lb' };
const FILA_TOMATE = { id: 1, nombre: 'Tomate chonto', precio: '3000.00', categoria: 'Verduras', stock: '20', unidad: 'lb', imagen: '/images/tomate-chonto.webp' };

let entorno;
afterEach(() => {
    if (entorno) entorno.restaurar();
    entorno = null;
    vi.restoreAllMocks();
});

// ===================================================================== E1-HU1 Registrar producto
describe('E1-HU1 Registrar producto', () => {
    it('E1_HU1_PU001 · validarCamposProducto: datos válidos → null (sin error)', () => {
        expect(validarCamposProducto(PRODUCTO_VALIDO)).toBeNull();
    });

    it('E1_HU1_PU002 · validarCamposProducto: precio "002800" con ceros a la izquierda → mensaje de error', () => {
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, precio: '002800' }))
            .toBe('El precio no puede tener ceros a la izquierda.');
    });

    it('E1_HU1_PU003 · validarCamposProducto: valores límite del stock (0 se rechaza, 1 se acepta)', () => {
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, stock: 0 })).toBe('El stock debe ser un número mayor que 0.');
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, stock: 1 })).toBeNull();
    });

    it('E1_HU1_PU004 · validarCamposProducto: categoría "Lácteos" fuera del catálogo → "La categoría no es válida."', () => {
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, categoria: 'Lácteos' })).toBe('La categoría no es válida.');
    });

    it('E1_HU1_PU005 · crearProducto (doble de BD): nombre ya registrado → 409 "El producto ya existe." y no ejecuta el INSERT', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        entorno.query.mockResolvedValueOnce(filas({ '?column?': 1 })); // mismoNombre: ya existe
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.crearProducto, { body: { ...PRODUCTO_VALIDO, nombre: '  TOMATE CHONTO ' } }, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(res.json).toHaveBeenCalledWith({ mensaje: 'El producto ya existe.' });
        expect(entorno.query).toHaveBeenCalledTimes(1);
        expect(entorno.query.mock.calls[0][1][0]).toBe('TOMATE CHONTO'); // compara sin espacios en los extremos
    });

    it('E1_HU1_PU006 · crearProducto (doble de BD): producto nuevo → 201, nombre sin espacios y unidad "lb" por defecto', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        entorno.query
            .mockResolvedValueOnce(filas())                                   // mismoNombre: no existe
            .mockResolvedValueOnce(filas({ id: 7 }))                          // INSERT ... RETURNING id
            .mockResolvedValueOnce(filas({ ...FILA_TOMATE, id: 7, nombre: 'Mango Tommy' })); // buscarPorId
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.crearProducto,
            { body: { nombre: '  Mango Tommy ', precio: '4500', categoria: 'Frutas', stock: '12' } }, res);

        expect(res.status).toHaveBeenCalledWith(201);
        expect(res.json.mock.calls[0][0].mensaje).toBe('Producto registrado con éxito');
        const parametrosInsert = entorno.query.mock.calls[1][1];
        expect(parametrosInsert).toEqual(['Mango Tommy', 4500, 'Frutas', 12, 'lb', '/images/producto-defecto.webp']);
    });

    it('E1_HU1_PU010 · validarCamposProducto: valor límite de precio (10.000.000 / 10.000.001) y stock (1.000.000 / 1.000.001)', () => {
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, precio: 10000000 })).toBeNull();
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, precio: 10000001 })).toBe('El precio no puede superar $10.000.000.');
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, stock: 1000000 })).toBeNull();
        expect(validarCamposProducto({ ...PRODUCTO_VALIDO, stock: 1000001 })).toBe('El stock no puede superar 1.000.000.');
    });
});

// ===================================================================== E1-HU2 Actualizar producto
describe('E1-HU2 Actualizar producto', () => {
    it('E1_HU2_PU001 · actualizarProducto (doble de BD): solo cambia el precio → 200 y conserva los demás datos', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA_TOMATE))                        // buscarPorId (actual)
            .mockResolvedValueOnce(filas())                                   // mismoNombre
            .mockResolvedValueOnce(filas())                                   // UPDATE
            .mockResolvedValueOnce(filas({ ...FILA_TOMATE, precio: '3500.00' })); // buscarPorId (nuevo)
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.actualizarProducto, { params: { id: '1' }, body: { precio: 3500 } }, res);

        expect(res.status).not.toHaveBeenCalled(); // 200 por defecto
        expect(res.json.mock.calls[0][0].mensaje).toBe('Producto actualizado con éxito');
        expect(entorno.query.mock.calls[2][1]).toEqual(['Tomate chonto', 3500, 'Verduras', 20, 'lb', '/images/tomate-chonto.webp', 1]);
    });

    it('E1_HU2_PU002 · idDeUrl: "12" → 12; "abc", "-3" y "1.5" → null', () => {
        expect(idDeUrl('12')).toBe(12);
        expect(idDeUrl('abc')).toBeNull();
        expect(idDeUrl('-3')).toBeNull();
        expect(idDeUrl('1.5')).toBeNull();
    });

    it('E1_HU2_PU003 · actualizarProducto (doble de BD): id "abc" → 404 sin consultar la base de datos', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.actualizarProducto, { params: { id: 'abc' }, body: { precio: 3500 } }, res);

        expect(res.status).toHaveBeenCalledWith(404);
        expect(res.json).toHaveBeenCalledWith({ mensaje: 'Producto no encontrado' });
        expect(entorno.query).not.toHaveBeenCalled();
    });

    it('E1_HU2_PU004 · actualizarProducto (doble de BD): renombrar con el nombre de otro producto → 409 y no ejecuta el UPDATE', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        entorno.query
            .mockResolvedValueOnce(filas(FILA_TOMATE))         // buscarPorId
            .mockResolvedValueOnce(filas({ '?column?': 1 }));  // mismoNombre: otro producto ya se llama así
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.actualizarProducto, { params: { id: '1' }, body: { nombre: 'Jengibre' } }, res);

        expect(res.status).toHaveBeenCalledWith(409);
        expect(entorno.query).toHaveBeenCalledTimes(2);
        expect(entorno.query.mock.calls[1][1]).toEqual(['Jengibre', 1]); // excluye al propio producto
    });
});

// ===================================================================== E1-HU3 Consultar producto
describe('E1-HU3 Consultar producto', () => {
    it('E1_HU3_PU001 · obtenerProductos (doble de BD): convierte precio y stock de texto (NUMERIC) a número', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        entorno.query.mockResolvedValueOnce(filas(FILA_TOMATE));
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.obtenerProductos, {}, res);

        expect(res.json).toHaveBeenCalledWith([
            { id: 1, nombre: 'Tomate chonto', precio: 3000, categoria: 'Verduras', stock: 20, unidad: 'lb', imagen: '/images/tomate-chonto.webp' }
        ]);
    });

    it('E1_HU3_PU002 · obtenerProductos (doble de BD): catálogo vacío → lista vacía []', async () => {
        entorno = cargarConBaseSimulada('../../controllers/productos.controller');
        entorno.query.mockResolvedValueOnce(filas());
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.obtenerProductos, {}, res);

        expect(res.json).toHaveBeenCalledWith([]);
    });

    it('E1_HU3_PU003 · esNumero: acepta 3000 y "3000"; rechaza "abc" y "12a"', () => {
        expect(esNumero(3000)).toBe(true);
        expect(esNumero('3000')).toBe(true);
        expect(esNumero('abc')).toBe(false);
        expect(esNumero('12a')).toBe(false);
    });
});

// ===================================================================== E1-HU4 Login de administrador
describe('E1-HU4 Login de administrador', () => {
    const ADMIN = { nombre: 'Administrador', correo: 'admin@samifruver.com', password_hash: 'scrypt$16384$aa$bb' };

    it('E1_HU4_PU001 · passwords.verificar: contraseña correcta → true; distinta → false; hash dañado → false', async () => {
        const guardado = passwords.hashSync('admin123', '73616c');
        expect(await passwords.verificar('admin123', guardado)).toBe(true);
        expect(await passwords.verificar('Admin123', guardado)).toBe(false);
        expect(await passwords.verificar('admin123', 'texto-sin-formato')).toBe(false);
    });

    it('E1_HU4_PU002 · login (dobles de BD y de verificar): credenciales de administrador → token y rol "admin"', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query.mockResolvedValueOnce(filas(ADMIN));
        vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'admin@samifruver.com', password: 'admin123' } }, res);

        expect(res.json).toHaveBeenCalledWith({
            success: true,
            mensaje: 'Autenticación exitosa',
            token: 'mock-token-samifruber-12345',
            usuario: { correo: 'admin@samifruver.com', nombre: 'Administrador', rol: 'admin' }
        });
    });

    it('E1_HU4_PU003 · login (doble de BD): el correo "  ADMIN@SAMIFRUVER.COM " se busca normalizado', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query.mockResolvedValueOnce(filas(ADMIN));
        vi.spyOn(passwords, 'verificar').mockResolvedValue(true);
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: '  ADMIN@SAMIFRUVER.COM ', password: 'admin123' } }, res);

        expect(entorno.query.mock.calls[0][1]).toEqual(['admin@samifruver.com']);
        expect(res.json.mock.calls[0][0].usuario.rol).toBe('admin');
    });

    it('E1_HU4_PU004 · login (dobles): contraseña incorrecta → 401 con mensaje genérico', async () => {
        entorno = cargarConBaseSimulada('../../controllers/auth.controller');
        entorno.query.mockResolvedValue(filas());            // no es cliente, domiciliario ni despachador
        entorno.query.mockResolvedValueOnce(filas(ADMIN));    // sí existe como administrador…
        vi.spyOn(passwords, 'verificar').mockResolvedValue(false); // …pero la contraseña no coincide
        const res = respuestaSimulada();

        await ejecutar(entorno.controlador.login, { body: { correo: 'admin@samifruver.com', password: 'Clave999' } }, res);

        expect(res.status).toHaveBeenCalledWith(401);
        expect(res.json).toHaveBeenCalledWith({ success: false, mensaje: 'La información de inicio de sesión que ingresaste es incorrecta.' });
    });
});
