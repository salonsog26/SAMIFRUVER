// src/backend/routes/productos.routes.js
const express = require('express');
const router = express.Router();
const {
    obtenerProductos,
    crearProducto,
    actualizarProducto,
    eliminarProducto
} = require('../controllers/productos.controller');
const { requiereAdminSesion } = require('../controllers/pedidos.controller');

router.get('/', obtenerProductos);
// Leer el catálogo es público; cambiarlo exige sesión de administrador.
router.post('/', requiereAdminSesion, crearProducto);
router.put('/:id', requiereAdminSesion, actualizarProducto);
router.delete('/:id', requiereAdminSesion, eliminarProducto);

module.exports = router;