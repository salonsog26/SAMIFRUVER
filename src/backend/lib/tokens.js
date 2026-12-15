// src/backend/lib/tokens.js — sesión firmada (HMAC, incluido en Node).
// Formato: rol.id.vence.firma. Sin el secreto nadie puede fabricar ni alterar un token.
const crypto = require('crypto');

// shortcut: sin TOKEN_SECRET se genera uno al arrancar y las sesiones caducan al reiniciar; defínelo en producción.
const SECRETO = process.env.TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const DURACION_MS = 7 * 24 * 60 * 60 * 1000;

const firma = (texto) => crypto.createHmac('sha256', SECRETO).update(texto).digest('base64url');

const firmar = (rol, id, ahora = Date.now()) => {
    const cuerpo = `${rol}.${id}.${ahora + DURACION_MS}`;
    return `${cuerpo}.${firma(cuerpo)}`;
};

// Devuelve { rol, id } o null si el token falta, está alterado o venció.
const verificar = (token, ahora = Date.now()) => {
    const partes = String(token || '').split('.');
    if (partes.length !== 4) return null;
    const [rol, id, vence, recibida] = partes;
    const esperada = Buffer.from(firma(`${rol}.${id}.${vence}`));
    const dada = Buffer.from(recibida);
    if (dada.length !== esperada.length || !crypto.timingSafeEqual(dada, esperada)) return null;
    if (!(Number(vence) > ahora) || !/^[0-9]{1,9}$/.test(id)) return null;
    return { rol, id: Number(id) };
};

// Id del usuario si la cabecera "Authorization: Bearer <token>" es válida y del rol pedido; si no, null.
const idDeToken = (req, rol) => {
    const t = verificar(String(req.get('authorization') || '').replace(/^Bearer\s+/i, ''));
    return t && t.rol === rol ? t.id : null;
};

module.exports = { firmar, verificar, idDeToken };
