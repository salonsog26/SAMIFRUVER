// src/backend/routes/clientes.routes.js
const express = require('express');
const { registrarCliente, loginCliente, obtenerCliente, actualizarCliente } = require('../controllers/clientes.controller');
const { requiereCliente } = require('../controllers/pedidos.controller');
const router = express.Router();

router.post('/registro', registrarCliente);
router.post('/login', loginCliente);
// Solo el propio cliente (token de sesión) puede ver o editar su perfil.
router.get('/:id', requiereCliente, obtenerCliente);
router.put('/:id', requiereCliente, actualizarCliente);

module.exports = router;
