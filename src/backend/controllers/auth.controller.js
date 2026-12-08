// src/backend/controllers/auth.controller.js — inicio de sesión unificado (admin, cliente, domiciliario y despachador)
const { query } = require('../lib/db');
const { esTexto, asincrono } = require('../lib/util');
const passwords = require('../lib/passwords');

const TOKEN_ADMIN = 'mock-token-samifruber-12345';
const MSJ_INCORRECTO = 'La información de inicio de sesión que ingresaste es incorrecta.';

// El correo se normaliza (espacios/extremos y mayúsculas); la contraseña se compara exactamente como llega.
const normalizar = (body) => ({
    correo: esTexto(body && body.correo) ? body.correo.trim().toLowerCase() : '',
    password: esTexto(body && body.password) ? body.password : ''
});

const login = asincrono(async (req, res) => {
    const { correo, password } = normalizar(req.body);

    if (correo && password) {
        // 1) ¿Es administrador?
        const admin = (await query('SELECT nombre, correo, password_hash FROM administradores WHERE LOWER(correo) = $1', [correo])).rows[0];
        if (admin && (await passwords.verificar(password, admin.password_hash))) {
            return res.json({
                success: true,
                mensaje: 'Autenticación exitosa',
                token: TOKEN_ADMIN,
                usuario: { correo: admin.correo, nombre: admin.nombre, rol: 'admin' }
            });
        }

        // 2) ¿Es cliente?
        const cliente = (await query(
            'SELECT id, nombre, correo, telefono, documento, direccion, ciudad, foto, password_hash FROM clientes WHERE LOWER(correo) = $1',
            [correo]
        )).rows[0];
        if (cliente && (await passwords.verificar(password, cliente.password_hash))) {
            const { password_hash, ...datos } = cliente;
            return res.json({
                success: true,
                mensaje: 'Inicio de sesión exitoso',
                token: 'mock-token-cliente-' + cliente.id,
                usuario: { ...datos, rol: 'cliente' }
            });
        }

        // 3) ¿Es domiciliario?
        const domiciliario = (await query(
            'SELECT id, nombre, correo, telefono, vehiculo, foto, password_hash FROM domiciliarios WHERE LOWER(correo) = $1',
            [correo]
        )).rows[0];
        if (domiciliario && (await passwords.verificar(password, domiciliario.password_hash))) {
            const { password_hash, ...datos } = domiciliario;
            return res.json({
                success: true,
                mensaje: 'Inicio de sesión exitoso',
                token: 'mock-token-domiciliario-' + domiciliario.id,
                usuario: { ...datos, rol: 'domiciliario' }
            });
        }

        // 4) ¿Es despachador? (Épica 6)
        const despachador = (await query(
            'SELECT id, nombre, correo, telefono, foto, password_hash FROM despachadores WHERE LOWER(correo) = $1',
            [correo]
        )).rows[0];
        if (despachador && (await passwords.verificar(password, despachador.password_hash))) {
            const { password_hash, ...datos } = despachador;
            return res.json({
                success: true,
                mensaje: 'Inicio de sesión exitoso',
                token: 'mock-token-despachador-' + despachador.id,
                usuario: { ...datos, rol: 'despachador' }
            });
        }
    }

    // Mensaje genérico a propósito: no revela cuál dato falló.
    res.status(401).json({ success: false, mensaje: MSJ_INCORRECTO });
});

module.exports = { login, loginAdmin: login };
