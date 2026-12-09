-- Épica 4 — Gestión de Pago: migración para bases de datos que YA tenían pedidos (Épica 3, 5 o 6).
-- Es idempotente (se puede ejecutar varias veces) y no hace nada en una base nueva creada con 01_schema.sql.
-- La ejecuta `npm run db:init` AL FINAL de las demás migraciones (después de 05_despacho.sql): vuelve a crear los
-- checks de metodo_pago y pago_estado, así que ninguna migración anterior debe redefinirlos.

ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pago_estado     VARCHAR(25) NOT NULL DEFAULT 'pendiente';
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pago_referencia VARCHAR(20);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS pagado_en       TIMESTAMPTZ;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS metodo_pago_id  INTEGER;
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS devolucion_ref  VARCHAR(20);
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS devuelto_en     TIMESTAMPTZ;

-- Bases creadas con el esquema de main (03_domicilios.sql): pago_estado era VARCHAR(15) con valor por defecto
-- 'aprobado', y el efectivo entregado quedaba en 'recibido'. Se ensancha la columna y se normaliza ese estado.
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_pago_estado_check;
ALTER TABLE pedidos ALTER COLUMN pago_estado TYPE VARCHAR(25);
ALTER TABLE pedidos ALTER COLUMN pago_estado SET DEFAULT 'pendiente';
UPDATE pedidos SET pago_estado = 'aprobado', pagado_en = COALESCE(pagado_en, entregado_en, creado_en),
                   pago_referencia = COALESCE(pago_referencia, 'TX-' || CAST(1000 + id AS TEXT))
 WHERE pago_estado = 'recibido';

-- Mercado Pago ya no existe como método: esos pedidos antiguos pasan a "tarjeta".
ALTER TABLE pedidos DROP CONSTRAINT IF EXISTS pedidos_metodo_pago_check;
UPDATE pedidos SET metodo_pago = 'tarjeta' WHERE metodo_pago = 'mercadopago';
ALTER TABLE pedidos ADD CONSTRAINT pedidos_metodo_pago_check CHECK (metodo_pago IN ('tarjeta', 'efectivo'));

-- Pedidos anteriores a la E4 (se pagaban "con tarjeta" de forma simulada): quedan como aprobados.
UPDATE pedidos SET pago_estado = 'aprobado', pagado_en = creado_en, pago_referencia = 'TX-' || CAST(1000 + id AS TEXT)
 WHERE metodo_pago = 'tarjeta' AND pago_referencia IS NULL AND pago_estado = 'pendiente' AND estado <> 'cancelado';
UPDATE pedidos SET pago_estado = 'devolucion_en_proceso', pagado_en = creado_en,
                   pago_referencia = 'TX-' || CAST(1000 + id AS TEXT), devolucion_ref = 'DEV-' || CAST(1000 + id AS TEXT)
 WHERE metodo_pago = 'tarjeta' AND pago_referencia IS NULL AND pago_estado = 'pendiente' AND estado = 'cancelado';

-- Pedidos creados con el esquema de main: tarjeta aprobada sin referencia, tarjeta cancelada que seguía "aprobada"
-- y efectivo cancelado o entregado que seguía "pendiente".
UPDATE pedidos SET pagado_en = COALESCE(pagado_en, creado_en), pago_referencia = COALESCE(pago_referencia, 'TX-' || CAST(1000 + id AS TEXT))
 WHERE metodo_pago = 'tarjeta' AND pago_estado = 'aprobado' AND pago_referencia IS NULL;
UPDATE pedidos SET pago_estado = 'devolucion_en_proceso', devolucion_ref = COALESCE(devolucion_ref, 'DEV-' || CAST(1000 + id AS TEXT))
 WHERE estado = 'cancelado' AND metodo_pago = 'tarjeta' AND pago_estado = 'aprobado';
UPDATE pedidos SET pago_estado = 'anulado'
 WHERE estado = 'cancelado' AND metodo_pago = 'efectivo' AND pago_estado = 'pendiente';
UPDATE pedidos SET pago_estado = 'aprobado', pagado_en = COALESCE(pagado_en, entregado_en, creado_en),
                   pago_referencia = COALESCE(pago_referencia, 'TX-' || CAST(1000 + id AS TEXT))
 WHERE estado = 'entregado' AND metodo_pago = 'efectivo' AND pago_estado = 'pendiente';

ALTER TABLE pedidos ADD CONSTRAINT pedidos_pago_estado_check
    CHECK (pago_estado IN ('pendiente', 'aprobado', 'devolucion_en_proceso', 'devuelto', 'anulado'));

-- Las tarjetas guardadas (tabla nueva) ya vienen de 01_schema.sql.
