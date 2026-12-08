# 🗄️ Base de Datos

Esta carpeta contiene todo lo relacionado con el modelo de datos de **SAMIFRUBER** para garantizar el correcto almacenamiento del inventario y los pedidos.


## Épica 3 · Pedidos

`01_schema.sql` agrega las tablas `pedidos` y `pedido_items` (el pedido guarda una copia de dirección, precios y nombres, así el historial no cambia si luego se edita el producto).

- **Bases ya creadas (local, Supabase, Neon):** vuelve a correr `npm run db:init` desde `src/backend`; usa `CREATE TABLE IF NOT EXISTS`, no borra datos existentes.
- Estados: `recibido → preparacion → en_camino → entregado`, o `cancelado`.
- Al crear un pedido se descuenta el stock en una transacción; al cancelar se restituye.

## Épica 4 · Pagos

- `01_schema.sql` agrega la tabla `metodos_pago` (tarjetas guardadas del cliente: **solo marca, últimos 4 dígitos, titular y vencimiento; nunca el número completo ni el CVV**) y, en `pedidos`, las columnas `pago_estado` (`pendiente`, `aprobado`, `devolucion_en_proceso`, `devuelto`, `anulado`), `pago_referencia` (TX-…), `pagado_en`, `metodo_pago_id`, `devolucion_ref` (DEV-…) y `devuelto_en`. `metodo_pago` ahora es `tarjeta` o `efectivo` (Mercado Pago ya no existe).
- `03_e4_migracion.sql` actualiza una base que **ya tenía la Épica 3** (agrega las columnas, cambia los checks y marca los pedidos viejos como pagados). Es idempotente y `npm run db:init` la ejecuta sola, **al final de las demás migraciones** (después de `05_despacho.sql`), porque vuelve a crear los checks de `metodo_pago` y `pago_estado`. Si prefieres hacerlo a mano en Supabase/Neon, pega primero `01_schema.sql`, luego `03_domicilios.sql`, `04_migracion_pedidos.sql` y `05_despacho.sql`, y al final `03_e4_migracion.sql` en el editor SQL.

## Épica 6 · Despacho

`05_despacho.sql` agrega la tabla `despachadores` y en `pedidos` las columnas `asignado_en`, `preparado_en`,
`despachado_en` y `despachador_id`. Es idempotente y no borra datos: vuelve a correr `npm run db:init`.

- El despacho es **interno**: no cambia el `estado` que ve el cliente. Tras confirmar el despacho el pedido
  sigue en `preparacion` ("En preparación") hasta que el domiciliario pulsa "Iniciar entrega" (`en_camino`).
- El domiciliario solo puede iniciar la entrega de un pedido ya despachado (`despachado_en` no nulo).
- Despachador de demostración: `despacho@samifruver.com` / `despacho123`.
