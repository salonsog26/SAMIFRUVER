-- =====================================================================
-- SAMIFRUVER — Épica 6: gestión de despacho
-- Para bases que ya tenían el esquema de las Épicas 3 y 5.
-- Se puede ejecutar varias veces. No borra datos: agrega la tabla de despachadores,
-- columnas nuevas en pedidos y completa la hora de asignación de los pedidos que ya tenían domiciliario.
-- npm run db:init lo ejecuta después de 04_migracion_pedidos.sql.
-- =====================================================================

CREATE TABLE IF NOT EXISTS despachadores (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(60)  NOT NULL,
    correo          VARCHAR(120) NOT NULL,
    telefono        VARCHAR(30)  NOT NULL DEFAULT '',
    foto            TEXT         NOT NULL DEFAULT '',
    password_hash   TEXT         NOT NULL,
    creado_en       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_despachadores_correo ON despachadores (LOWER(correo));

-- Despacho interno. El estado que ve el cliente (recibido, preparacion, en_camino...) no cambia:
-- el pedido sigue "En preparación" hasta que el domiciliario pulse "Iniciar entrega".
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS asignado_en    TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS preparado_en   TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS despachado_en  TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS despachador_id INTEGER REFERENCES despachadores (id);

-- Pedidos que ya tenían domiciliario antes de esta épica: se toma la hora de preparación como hora de asignación.
UPDATE pedidos SET asignado_en = COALESCE(preparacion_en, creado_en)
WHERE domiciliario_id IS NOT NULL AND asignado_en IS NULL;

CREATE INDEX IF NOT EXISTS ix_pedidos_despacho ON pedidos (domiciliario_id, preparado_en, despachado_en);
