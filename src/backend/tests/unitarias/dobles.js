// tests/unitarias/dobles.js — dobles de prueba para las PRUEBAS UNITARIAS del backend.
//
// Una prueba unitaria ejecuta UNA función aislada. Los controladores dependen de la base de datos
// (lib/db.js → query); aquí esa dependencia se reemplaza por un doble (vi.fn) ANTES de cargar el
// controlador, así la prueba no abre conexiones, no usa PostgreSQL ni pg-mem y no levanta Express.
import { createRequire } from 'node:module';
import { vi } from 'vitest';

const require = createRequire(import.meta.url);
const RUTA_DB = require.resolve('../../lib/db');

// Carga un controlador con la base de datos reemplazada por un doble.
// Devuelve { query, controlador, restaurar }:
//   query       → vi.fn() que reemplaza a lib/db.query (se programa con mockResolvedValueOnce)
//   restaurar() → deja el caché de módulos como estaba (llamar en afterEach)
export function cargarConBaseSimulada(rutaControlador) {
    const rutaControladorAbs = require.resolve(rutaControlador);
    const dbAnterior = require.cache[RUTA_DB];
    const query = vi.fn();
    require.cache[RUTA_DB] = {
        id: RUTA_DB,
        filename: RUTA_DB,
        loaded: true,
        exports: {
            query,
            transaccion: vi.fn(),
            getPool: vi.fn(),
            setPool: vi.fn(),
            cerrar: vi.fn(),
            esDuplicado: (error) => Boolean(error) && error.code === '23505'
        }
    };
    // Los controladores capturan `query` al ser requeridos: si un controlador dependencia
    // (p. ej. pedidos.controller, usado por domicilios y despacho) quedó en caché con un doble
    // anterior o con la base real, hay que recargarlo también. Se vacían TODOS los controladores.
    for (const clave of Object.keys(require.cache)) {
        if (/controllers[\\/]/.test(clave)) delete require.cache[clave];
    }
    delete require.cache[rutaControladorAbs];
    const controlador = require(rutaControladorAbs);
    const restaurar = () => {
        delete require.cache[rutaControladorAbs];
        if (dbAnterior) require.cache[RUTA_DB] = dbAnterior;
        else delete require.cache[RUTA_DB];
    };
    return { query, controlador, restaurar };
}

// Respuesta de Express simulada: registra el código de estado y el JSON enviado.
export function respuestaSimulada() {
    const res = {};
    res.status = vi.fn(() => res);
    res.json = vi.fn(() => res);
    return res;
}

// Resultado de una consulta SQL simulada ({ rows: [...] }).
export const filas = (...rows) => ({ rows, rowCount: rows.length });

// Ejecuta un controlador envuelto en asincrono(): si falla, el error llega a next().
// Un ErrorNegocio se responde igual que el manejador de errores de app.js; cualquier otro se relanza.
const { ErrorNegocio } = require('../../lib/util');
export async function ejecutar(controlador, req, res) {
    const next = vi.fn();
    await controlador(req, res, next);
    const error = next.mock.calls.length ? next.mock.calls[0][0] : null;
    if (error instanceof ErrorNegocio) return res.status(error.status).json({ mensaje: error.mensaje, ...error.extra });
    if (error) throw error;
    return res;
}
