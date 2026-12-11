# 🗄️ Base de Datos

Esta carpeta contiene todo lo relacionado con el modelo de datos de **SAMIFRUBER** para garantizar el correcto almacenamiento del inventario y los pedidos.


## Épica 3 · Pedidos

`01_schema.sql` agrega las tablas `pedidos` y `pedido_items` (el pedido guarda una copia de dirección, precios y nombres, así el historial no cambia si luego se edita el producto).

- **Bases ya creadas (local, Supabase, Neon):** vuelve a correr `npm run db:init` desde `src/backend`; usa `CREATE TABLE IF NOT EXISTS`, no borra datos existentes.
- Estados: `recibido → preparacion → en_camino → entregado`, o `cancelado`.
- Al crear un pedido se descuenta el stock en una transacción; al cancelar se restituye.

## Épica 6 · Despacho

`05_despacho.sql` agrega la tabla `despachadores` y en `pedidos` las columnas `asignado_en`, `preparado_en`,
`despachado_en` y `despachador_id`. Es idempotente y no borra datos: vuelve a correr `npm run db:init`.

- El despacho es **interno**: no cambia el `estado` que ve el cliente. Tras confirmar el despacho el pedido
  sigue en `preparacion` ("En preparación") hasta que el domiciliario pulsa "Iniciar entrega" (`en_camino`).
- El domiciliario solo puede iniciar la entrega de un pedido ya despachado (`despachado_en` no nulo).
- Despachador de demostración: `despacho@samifruver.com` / `despacho123`.
