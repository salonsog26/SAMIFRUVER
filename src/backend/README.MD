# ⚙️ Backend (Lógica del Servidor)

Este directorio contiene la lógica de negocio, la API y la conexión a la base de datos de **SAMIFRUBER**.


## Base de datos (PostgreSQL)

El backend usa PostgreSQL. Los scripts SQL viven en `database/` (en la raíz del repo, fuera de `src`); ver `database/README.md`.

```bash
cd src/backend
cp .env.example .env        # editar DATABASE_URL
npm install
npm run db:init             # crea tablas + datos demo (admin@samifruver.com / admin123)
npm run db:migrar-json      # opcional: importa data/*.json (hashea contraseñas)
npm run dev
```

Variables: `DATABASE_URL`, `DATABASE_SSL=true` (Neon/Render/Supabase), `CORS_ORIGIN`, `PORT`.
Contraseñas con scrypt. `GET /api/health` confirma la conexión. Tests: `npm test` (132 con la Épica 3, usan pg-mem, no requieren Postgres).

## Pedidos (Épica 3)

Rutas bajo `/api/pedidos` (el cliente se identifica con el header `X-Cliente-Id`; **identificación de demostración, no es autenticación real**):

| Método | Ruta | Uso |
|---|---|---|
| POST | `/api/pedidos` | Crea el pedido (E3-HU2). 409 si no hay stock suficiente |
| GET | `/api/pedidos` | Historial del cliente (E3-HU3) |
| GET | `/api/pedidos/:id` | Seguimiento (E3-HU1) |
| POST | `/api/pedidos/:id/cancelar` | Cancela y restituye stock (E3-HU4); 409 si ya va en camino/entregado |
| PATCH | `/api/pedidos/:id/estado` | Avanza el estado; requiere header `X-Admin-Key` = `ADMIN_KEY` |

Variables nuevas: `ADMIN_KEY` (defínela también en Render; si no existe, el endpoint de avance responde 403).

Para avanzar un pedido en una demo:

```bash
npm run pedido:avanzar -- SF-1003          # un paso (recibido → preparación → en camino → entregado)
npm run pedido:avanzar -- SF-1003 --todo   # hasta entregado
```

Pruebas: `npm test` (132). Las de rollback y concurrencia corren solo contra PostgreSQL real:
`TEST_DATABASE_URL=postgresql://usuario:clave@localhost:5432/samifruver_test npm test`.

## Despacho (Épica 6)

Rutas bajo `/api/despacho`. El despachador se identifica con la cabecera `X-Despachador-Id`
(**identificación de demostración**, igual que `X-Cliente-Id` y `X-Domiciliario-Id`). Sin ella → 401.

| Método | Ruta | Uso |
|---|---|---|
| GET | `/api/despacho/pedidos?vista=pendientes` | E6-HU1: confirmados sin domiciliario (los cancelados no aparecen) |
| GET | `/api/despacho/pedidos?vista=asignados` | E6-HU4: con domiciliario (incluye despachados y cancelados) + `resumen` |
| GET | `/api/despacho/pedidos?vista=despacho` | E6-HU3: preparados, con domiciliario y sin despachar |
| GET | `/api/despacho/pedidos/:id` | Detalle (productos, cliente, entrega, domiciliario, pago, despacho) |
| GET | `/api/despacho/domiciliarios` | Domiciliarios con `disponible` (= sin ninguna entrega `en_camino`) |
| POST | `/api/despacho/pedidos/:id/asignar` | E6-HU2 `{ domiciliarioId }`. 400 sin selección · 409 ya asignado / sin disponibles / cancelado |
| POST | `/api/despacho/pedidos/:id/preparado` | Marca el pedido como preparado (requisito para despachar) |
| POST | `/api/despacho/pedidos/:id/despachar` | E6-HU3. 409 sin domiciliario / no preparado / ya despachado / cancelado |

- El despacho **no** cambia el estado del cliente: sigue "En preparación" hasta que el domiciliario pulsa
  "Iniciar entrega" (`POST /api/domicilios/pedidos/:id/iniciar`), que ahora exige `despachado_en`.
- La "notificación" al domiciliario es el campo `despachadoEn`: su portal lo detecta en el sondeo y muestra
  "Pedido listo para recoger".
- Usuario de demostración: `despacho@samifruver.com` / `despacho123` (se crea con `npm run db:init`).
- Pruebas: `tests/despacho.test.js`.
