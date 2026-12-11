// src/backend/server.js — arranca el servidor
require('dotenv').config();

// Falla rápido al arrancar si falta la conexión: mejor un error claro aquí que un 500 en la primera consulta.
if (!process.env.DATABASE_URL) {
    console.error('Falta DATABASE_URL. Copia .env.example a .env y completa la conexión a PostgreSQL.');
    process.exit(1);
}

const app = require('./app');
const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
