-- =====================================================================
-- SAMIFRUVER — Esquema de la base de datos (PostgreSQL 14+)
-- Ejecutar UNA vez sobre una base vacía:  npm run db:init   (ver README.md)
-- =====================================================================

-- Categorías del catálogo (Verduras, Frutas, Especias...).
CREATE TABLE IF NOT EXISTS categorias (
    id      SERIAL PRIMARY KEY,
    nombre  VARCHAR(40) NOT NULL UNIQUE
);

-- Administradores del panel (Épica 1, HU4). La contraseña se guarda cifrada (scrypt), nunca en texto plano.
CREATE TABLE IF NOT EXISTS administradores (
    id             SERIAL PRIMARY KEY,
    nombre         VARCHAR(60)  NOT NULL,
    correo         VARCHAR(120) NOT NULL,
    password_hash  TEXT         NOT NULL,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_administradores_correo ON administradores (LOWER(correo));

-- Clientes registrados (Épica 2: HU1 registro, HU2 login, HU3 editar perfil).
-- documento, direccion y ciudad son opcionales: se guardan como texto vacío si no se llenan.
CREATE TABLE IF NOT EXISTS clientes (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(60)  NOT NULL,
    correo          VARCHAR(120) NOT NULL,
    telefono        VARCHAR(30)  NOT NULL,
    password_hash   TEXT         NOT NULL,
    documento       VARCHAR(30)  NOT NULL DEFAULT '',
    direccion       VARCHAR(120) NOT NULL DEFAULT '',
    ciudad          VARCHAR(60)  NOT NULL DEFAULT '',
    foto            TEXT         NOT NULL DEFAULT '',
    creado_en       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
-- El correo no distingue mayúsculas: ANA@x.com y ana@x.com son el mismo cliente ("El usuario ya existe").
CREATE UNIQUE INDEX IF NOT EXISTS ux_clientes_correo ON clientes (LOWER(correo));

-- Domiciliarios (Épica 5). Misma idea que clientes: cuenta propia, contraseña cifrada.
-- El domiciliario solo ve los pedidos cuyo domiciliario_id es el suyo.
CREATE TABLE IF NOT EXISTS domiciliarios (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(60)  NOT NULL,
    correo          VARCHAR(120) NOT NULL,
    telefono        VARCHAR(30)  NOT NULL,
    vehiculo        VARCHAR(40)  NOT NULL DEFAULT 'Moto',
    foto            TEXT         NOT NULL DEFAULT '',
    password_hash   TEXT         NOT NULL,
    creado_en       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_domiciliarios_correo ON domiciliarios (LOWER(correo));

-- Despachadores (Épica 6). Asignan domiciliarios y confirman el despacho interno de los pedidos.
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

-- Productos del catálogo (Épica 1: HU1 registrar, HU2 actualizar, HU3 consultar).
CREATE TABLE IF NOT EXISTS productos (
    id              SERIAL PRIMARY KEY,
    nombre          VARCHAR(60)    NOT NULL,
    precio          NUMERIC(12,2)  NOT NULL CHECK (precio > 0),
    categoria_id    INTEGER        NOT NULL REFERENCES categorias (id),
    stock           NUMERIC(12,2)  NOT NULL CHECK (stock >= 0),
    unidad          VARCHAR(10)    NOT NULL DEFAULT 'lb' CHECK (unidad IN ('lb', 'unidad')),
    imagen          TEXT           NOT NULL DEFAULT '/images/producto-defecto.webp',
    creado_en       TIMESTAMPTZ    NOT NULL DEFAULT now(),
    actualizado_en  TIMESTAMPTZ    NOT NULL DEFAULT now()
);
-- No puede haber dos productos con el mismo nombre (sin importar mayúsculas).
CREATE UNIQUE INDEX IF NOT EXISTS ux_productos_nombre ON productos (LOWER(nombre));
CREATE INDEX IF NOT EXISTS ix_productos_categoria ON productos (categoria_id);

-- =====================================================================
-- Épica 4 — Gestión de Pago (E4-HU3): tarjetas guardadas del cliente.
-- Solo se guardan marca, últimos 4 dígitos, titular y vencimiento. NUNCA el número completo ni el CVV.
-- =====================================================================
CREATE TABLE IF NOT EXISTS metodos_pago (
    id              SERIAL PRIMARY KEY,
    cliente_id      INTEGER      NOT NULL REFERENCES clientes (id) ON DELETE CASCADE,
    marca           VARCHAR(12)  NOT NULL CHECK (marca IN ('visa', 'mastercard')),
    ultimos4        VARCHAR(4)   NOT NULL,
    titular         VARCHAR(80)  NOT NULL,
    vence_mes       INTEGER      NOT NULL CHECK (vence_mes BETWEEN 1 AND 12),
    vence_anio      INTEGER      NOT NULL CHECK (vence_anio BETWEEN 2000 AND 2099),
    predeterminada  BOOLEAN      NOT NULL DEFAULT FALSE,
    creado_en       TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_metodos_pago_cliente ON metodos_pago (cliente_id);

-- =====================================================================
-- Épica 3 — Gestión de Pedidos
-- =====================================================================

-- Pedidos de los clientes (E3-HU2 crear, HU1 consultar/seguimiento, HU3 historial, HU4 cancelar).
-- estado: recibido → preparacion → en_camino → entregado   (o cancelado)
-- La dirección y el pago se guardan COPIADOS en el pedido: si el cliente cambia su perfil después,
-- el pedido conserva los datos con los que se hizo.
-- Cada cambio de estado guarda su hora (creado_en = "Pedido recibido") para la línea de seguimiento.
CREATE TABLE IF NOT EXISTS pedidos (
    id                   SERIAL PRIMARY KEY,
    cliente_id           INTEGER        NOT NULL REFERENCES clientes (id),
    estado               VARCHAR(15)    NOT NULL DEFAULT 'recibido'
                         CHECK (estado IN ('recibido', 'preparacion', 'en_camino', 'entregado', 'cancelado')),
    subtotal             NUMERIC(12,2)  NOT NULL CHECK (subtotal >= 0),
    domicilio            NUMERIC(12,2)  NOT NULL DEFAULT 0 CHECK (domicilio >= 0),
    total                NUMERIC(12,2)  NOT NULL CHECK (total >= 0),
    metodo_pago          VARCHAR(15)    NOT NULL CHECK (metodo_pago IN ('tarjeta', 'efectivo')),
    pago_detalle         VARCHAR(60)    NOT NULL DEFAULT '',
    -- Épica 4 (pagos): estado del pago y datos del cobro / reintegro (el pago es simulado, no hay cobro real).
    pago_estado          VARCHAR(25)    NOT NULL DEFAULT 'pendiente'
                         CHECK (pago_estado IN ('pendiente', 'aprobado', 'devolucion_en_proceso', 'devuelto', 'anulado')),
    pago_referencia      VARCHAR(20),
    pagado_en            TIMESTAMPTZ,
    metodo_pago_id       INTEGER,
    devolucion_ref       VARCHAR(20),
    devuelto_en          TIMESTAMPTZ,
    dir_alias            VARCHAR(40)    NOT NULL DEFAULT 'Casa',
    dir_nombre           VARCHAR(80)    NOT NULL DEFAULT '',
    dir_linea            VARCHAR(160)   NOT NULL,
    dir_ciudad           VARCHAR(60)    NOT NULL,
    dir_telefono         VARCHAR(30)    NOT NULL DEFAULT '',
    dir_indicaciones     VARCHAR(200)   NOT NULL DEFAULT '',
    domiciliario_id      INTEGER        REFERENCES domiciliarios (id),
    entrega_estimada     TIMESTAMPTZ,
    repartidor_nombre    VARCHAR(80),
    repartidor_vehiculo  VARCHAR(40),
    repartidor_telefono  VARCHAR(30),
    devolucion_iniciada  BOOLEAN        NOT NULL DEFAULT FALSE,
    -- Épica 6 (despacho interno). No cambian el "estado" que ve el cliente:
    -- asignado_en = hora de asignación del domiciliario, preparado_en = el pedido quedó listo para entregar,
    -- despachado_en / despachador_id = el despachador entregó el pedido al domiciliario.
    asignado_en          TIMESTAMPTZ,
    preparado_en         TIMESTAMPTZ,
    despachado_en        TIMESTAMPTZ,
    despachador_id       INTEGER        REFERENCES despachadores (id),
    creado_en            TIMESTAMPTZ    NOT NULL DEFAULT now(),
    preparacion_en       TIMESTAMPTZ,
    en_camino_en         TIMESTAMPTZ,
    entregado_en         TIMESTAMPTZ,
    cancelado_en         TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_pedidos_cliente ON pedidos (cliente_id, creado_en);
-- ix_pedidos_domiciliario se crea en 03_domicilios.sql: en bases antiguas la columna
-- domiciliario_id todavía no existe cuando corre este archivo.

-- Productos de cada pedido. Se copian nombre, imagen y precio del momento de la compra, así el historial
-- no cambia si luego se edita o se elimina el producto (en ese caso producto_id queda en NULL).
CREATE TABLE IF NOT EXISTS pedido_items (
    id               SERIAL PRIMARY KEY,
    pedido_id        INTEGER        NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
    producto_id      INTEGER        REFERENCES productos (id) ON DELETE SET NULL,
    nombre           VARCHAR(60)    NOT NULL,
    imagen           TEXT           NOT NULL DEFAULT '/images/producto-defecto.webp',
    unidad           VARCHAR(10)    NOT NULL DEFAULT 'lb',
    precio_unitario  NUMERIC(12,2)  NOT NULL CHECK (precio_unitario >= 0),
    cantidad         INTEGER        NOT NULL CHECK (cantidad > 0),
    subtotal         NUMERIC(12,2)  NOT NULL CHECK (subtotal >= 0)
);
CREATE INDEX IF NOT EXISTS ix_pedido_items_pedido ON pedido_items (pedido_id);
