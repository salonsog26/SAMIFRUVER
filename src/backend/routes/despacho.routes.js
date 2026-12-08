// src/backend/routes/despacho.routes.js — Épica 6 (rol despachador)
const express = require('express');
const {
    requiereDespachador, listarPedidos, obtenerPedido, listarDomiciliarios,
    asignarDomiciliario, marcarPreparado, despacharPedido, perfil
} = require('../controllers/despacho.controller');

const router = express.Router();

// Todas las rutas exigen un despachador identificado (cabecera X-Despachador-Id).
router.use(requiereDespachador);
router.get('/perfil', perfil);
router.get('/domiciliarios', listarDomiciliarios);
router.get('/pedidos', listarPedidos);
router.get('/pedidos/:id', obtenerPedido);
router.post('/pedidos/:id/asignar', asignarDomiciliario);
router.post('/pedidos/:id/preparado', marcarPreparado);
router.post('/pedidos/:id/despachar', despacharPedido);

module.exports = router;
