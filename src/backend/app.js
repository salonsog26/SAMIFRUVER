// src/backend/app.js — configuración de Express (sin abrir el puerto, para poder probarla con supertest)
const express = require('express');
const { query } = require('./lib/db');
const { ErrorNegocio } = require('./lib/util');
const cors = require('cors');
const productosRoutes = require('./routes/productos.routes');
const authRoutes = require('./routes/auth.routes');
const clientesRoutes = require('./routes/clientes.routes');
const pedidosRoutes = require('./routes/pedidos.routes');
const domiciliosRoutes = require('./routes/domicilios.routes');
const despachoRoutes = require('./routes/despacho.routes');
const metodosPagoRoutes = require('./routes/metodos-pago.routes');

const app = express();
const origenesPermitidos = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
const esVercelDelProyecto = /^https:\/\/samifruver[a-z0-9-]*\.vercel\.app$/;

app.use(cors({
    origin(origin, cb) {
        if (!origin || origenesPermitidos.length === 0) return cb(null, true);
        cb(null, origenesPermitidos.includes(origin) || esVercelDelProyecto.test(origin));
    },
}));
// 6 MB: las fotos de producto viajan como imagen en base64 (máx. 2 MB de archivo).
app.use(express.json({ limit: '6mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/domicilios', domiciliosRoutes);
app.use('/api/despacho', despachoRoutes);
app.use('/api/metodos-pago', metodosPagoRoutes);

app.get('/api/health', async (req, res) => {
    try {
        await query('SELECT 1');
        // Comprueba que la base tenga el esquema que espera este código (si no, crear pedidos falla con "Error interno").
        // Si la comprobación misma no se puede hacer, no se marca como error: solo se omite.
        let esquema = { alDia: true, faltantes: [] };
        try {
            const { rows } = await query(
                `SELECT table_name, column_name FROM information_schema.columns WHERE table_name IN ('pedidos', 'metodos_pago', 'despachadores')`
            );
            const existentes = new Set(rows.map((r) => `${r.table_name}.${r.column_name}`));
            const tablas = new Set(rows.map((r) => r.table_name));
            const faltantes = [
                ...['pedidos.pago_estado', 'pedidos.pago_referencia', 'pedidos.metodo_pago_id'].filter((c) => !existentes.has(c)),
                ...['metodos_pago', 'despachadores'].filter((t) => !tablas.has(t)).map((t) => `tabla ${t}`)
            ];
            esquema = { alDia: faltantes.length === 0, faltantes };
        } catch (e) { esquema = { alDia: null, faltantes: [] }; }
        res.json({
            status: esquema.alDia === false ? 'ADVERTENCIA' : 'OK',
            message: esquema.alDia === false
                ? 'Servidor funcionando, pero la base de datos está desactualizada: ejecuta npm run db:init'
                : 'Servidor de SAMIFRUBER funcionando correctamente',
            baseDatos: 'conectada',
            esquema
        });
    } catch (error) {
        res.status(503).json({ status: 'ERROR', message: 'El servidor funciona, pero no hay conexión con la base de datos', baseDatos: 'sin conexión' });
    }
});

// Errores de negocio, JSON mal formado u otros: respuesta en JSON, sin filtrar detalles internos.
app.use((err, req, res, next) => {
    if (err instanceof ErrorNegocio) return res.status(err.status).json({ mensaje: err.mensaje, ...err.extra });
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'JSON inválido.' });
    if (err && err.type === 'entity.too.large') return res.status(413).json({ mensaje: 'La imagen es demasiado grande.' });
    console.error(err);
    res.status(500).json({ mensaje: 'Error interno del servidor.' });
});

module.exports = app;
