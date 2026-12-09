// src/backend/app.js — configuración de Express (sin abrir el puerto, para poder probarla con supertest)
const express = require('express');
const { query } = require('./lib/db');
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
        res.json({ status: 'OK', message: 'Servidor de SAMIFRUBER funcionando correctamente', baseDatos: 'conectada' });
    } catch (error) {
        res.status(503).json({ status: 'ERROR', message: 'El servidor funciona, pero no hay conexión con la base de datos', baseDatos: 'sin conexión' });
    }
});

// JSON mal formado u otros errores: respuesta 400/500 en JSON, sin filtrar detalles.
app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'JSON inválido.' });
    if (err && err.type === 'entity.too.large') return res.status(413).json({ mensaje: 'La imagen es demasiado grande.' });
    console.error(err);
    res.status(500).json({ mensaje: 'Error interno del servidor.' });
});

module.exports = app;
