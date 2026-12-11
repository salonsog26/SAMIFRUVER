# ENTREGABLE 1 — Informe de Auditoría del Código — SAMIFRUVER

Fecha: 2026-11-20 · Rama auditada: `main` @ `ff2dec5` · Alcance: `src/backend`, `src/frontend`, `database`, `sprints/`.

## 1. Estructura del proyecto

```
SAMIFRUBER/
├── database/            01_schema.sql · 02_seed.sql · 03_domicilios.sql · 04_migracion_pedidos.sql
├── sprints/             Documentación de épicas/historias de usuario (sprint-1..3 explícitos; 4–6 por épica)
└── src/
    ├── backend/         Express + PostgreSQL (pg). Controladores, libs, rutas, tests Vitest+supertest+pg-mem
    └── frontend/        React + Vite. Páginas por rol, componentes, contexts, utils, tests Vitest+Testing Library
```

### Backend (`src/backend`)
- **app.js**: monta rutas `/api/*`, CORS, JSON, manejo de errores.
- **controllers/**: `auth` (login unificado 4 roles), `clientes` (registro/login/perfil), `productos` (CRUD admin), `pedidos` (crear/consultar/historial/cancelar/avanzar/devolución/asignar), `metodos-pago` (tarjetas), `domicilios` (portal E5), `despacho` (portal E6).
- **lib/**: `db.js` (pool pg), `passwords.js` (scrypt), `tarjetas.js` (Luhn/marca/vencimiento), `pasarela.js` (cobro simulado, rechaza `0002`), `validaciones.js`, `util.js` (`asincrono`, `idDeUrl`, `esTexto`).
- **routes/**: un archivo por dominio, todos con autenticación por cabecera de demostración (`X-Cliente-Id`, `X-Domiciliario-Id`, `X-Despachador-Id`).

### Frontend (`src/frontend/src`)
- **pages/**: públicas (`/`, login, registro), cliente (catálogo, carrito, pago, pedidos), admin (productos), `domiciliario/*` (E5), `despachador/*` (E6).
- **utils/**: `auth.js` (sesión localStorage), `carrito.js` (localStorage por cliente), `pedidos.js`, `pagos.js`, `domicilios.js`, `despacho.js`, `validaciones.js`, `config.js` (API_URL).
- Lógica de presentación duplicada intencionalmente con el backend (validación de tarjeta, formato de moneda/fechas) — el servidor es la autoridad.

## 2. Funciones identificadas (unidades auditadas)

| Módulo | Unidades clave | Complejidad ciclomática aprox. |
|---|---|---|
| `lib/tarjetas.js` | `luhn`, `marcaDe`, `leerVencimiento`, `estaVencida`, `validarTarjeta` | validarTarjeta ≈ 14 decisiones |
| `lib/validaciones.js` | `validarCamposCliente`, `validarCamposProducto`, `limpiarEspacios` | ≈ 15–20 por función |
| `controllers/pedidos.controller.js` | `crearPedido`, `cancelarPedido`, `avanzarEstado`, `serializarPedido` | crearPedido ≈ 20+ (la más compleja del sistema) |
| `controllers/despacho.controller.js` | `asignarDomiciliario` (7 reglas), `despacharPedido` (5 reglas), `despachoDe` | asignar ≈ 12 |
| `controllers/domicilios.controller.js` | `iniciarEntrega`, `confirmarEntrega`, `listarAsignados` | ≈ 8–10 |
| `utils/carrito.js` | `agregarAlCarrito`, `sincronizarConCatalogo` | ≈ 8 |
| `utils/pagos.js` / `validaciones.js` / `pedidos.js` / `despacho.js` | validadores y formateadores | 2–10 |

## 3. Problemas encontrados (evidencia, sin corregir)

| # | Severidad | Ubicación | Descripción | Estado |
|---|---|---|---|---|
| H1 | **Media** | `backend/lib/tarjetas.js` (`marcaDe`) | El regex del rango Mastercard 2-series solo reconocía **2221–2299**; BIN 2300–2720 devolvían `null` → "Tarjeta inválida" aunque fueran válidas. Divergencia con el frontend. | **CORREGIDO** — ahora valida el rango oficial 2221–2720 (igual que `utils/pagos.js`); tests `E4_HU3_PU002` ampliados con los bordes 2220/2721 |
| H2 | Baja | `backend/lib/tarjetas.js` (`luhn`) | `luhn('')` devolvía `true` (suma vacía ≡ 0 mod 10). | **CORREGIDO** — guarda `if (!numero) return false`; test actualizado |
| H3 | Baja | `backend/server.js` | Sin `DATABASE_URL` el error se lanzaba al primer `query` (fallo tardío en producción). | **CORREGIDO** — `server.js` valida `DATABASE_URL` al arrancar y sale con mensaje claro |
| H4 | Info | `controllers/pedidos.controller.js` | `crearPedido` concentra ~20 decisiones (items, stock, pago, dirección, tarjeta, transacción). | Documentado — refactor opcional, no aplicado |
| H5 | Info | Autenticación por cabeceras `X-*-Id` | Esquema de **demostración**: cualquiera puede suplantar un id. | Documentado — requiere decisión de migración a JWT/sesiones |
| H6 | Resuelto | `auth.controller.js`, `clientes.controller.js` | La contraseña ya **no** se recorta con `trim()` (corrección aplicada en `e1262a8`/`5cff8ad`): login con espacios es rechazado. Verificado por pruebas unitarias `E2_HU2_PU003/006`. |

## 4. Diagnóstico general

- Arquitectura consistente y convenciones uniformes (mensajes en constantes `MSJ_*`, `asincrono()` para controladores, serialización única del pedido).
- Las validaciones críticas existen **en servidor y frontend** con reglas paralelas; la divergencia detectada (H1) **fue corregida** y las pruebas nuevas verifican los bordes del rango.
- No se encontraron secretos en el código; `.env` no está versionado.
- Recomendación pendiente: migrar la autenticación por cabeceras `X-*-Id` a JWT/sesiones antes de producción real (H5, decisión de arquitectura).
