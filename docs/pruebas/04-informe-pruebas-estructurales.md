# ENTREGABLE 5 — Informe de Pruebas Estructurales (caja blanca)

Clasificación aplicada por unidad. No se aplicaron todas las técnicas a todas las funciones: se justificó por unidad según su estructura real.

## Cobertura de sentencias

- **Backend `lib/*`**: 100 % de sentencias en `tarjetas`, `pasarela`, `util`, `validaciones`. Cada validador recorre todos sus `return`/ramas de error.
- **Backend `controllers/*`**: 89.9–100 %. Los caminos no cubiertos son respuestas de error HTTP que ya ejercitan las suites de integración (`*.test.js` con pg-mem) — p. ej. los `catch` de `crearPedido` con stock insuficiente.
- **Frontend `utils/*`**: cada función pura tiene casos para todas sus sentencias (campos vacíos, válidos, límites, formatos extremos).

## Cobertura de decisiones (ramas)

- `validarTarjeta` (backend y frontend): las 4 ramas por campo (obligatorio / formato / Luhn-marca / vencida) recorridas en ambos sentidos → rama cubierta.
- `marcaDe`: ramas Visa / Mastercard-51-55 / Mastercard-2-series / null. **Documenta el defecto H1**: la rama 2-series del backend está implementada con un regex que no cubre todo el rango declarado.
- `leerVencimiento`/`estaVencida`: MM/AA de 2 y 4 dígitos, mes 0 y 13, año actual vs. vencido (parámetro `ahora` inyectado para prueba determinista).
- `despachoDe`/`etiquetaEstadoPago`: matriz de estados probada celda a celda (efectivo×aprobado/pendiente/cancelado, tarjeta×devolución).
- `listarAsignados`: vistas `activos`/`historial`/desconocida y resumen `{porRecoger, enCamino, entregadosHoy}`.
- `asignarDomiciliario`: las 7 reglas de rechazo (404, cancelado, ya asignado, sin selección, sin disponibles, no encontrado, no disponible) + éxito.

## Cobertura de condiciones

- Expresiones compuestas auditadas: `actual.estado !== 'recibido' && actual.estado !== 'preparacion'` (ambos operandos forzados a falso en casos de prueba), `p.estado === 'cancelado' && diaBogota(...) === hoy`, `!p || !(stock > 0)` en `sincronizarConCatalogo` (producto inexistente y agotado probados por separado).
- `agregarAlCarrito`: `!(stock > 0)` con stock 0, negativo y string; límite `cantidadActual + 1 > stock` en el borde exacto.

## Cobertura de caminos (campos independientes)

- `crearPedido`: caminos de error tempranos (carrito vacío → items inválidos → método de pago → dirección → teléfono → tarjeta) ejecutados **sin tocar la BD** (la validación ocurre antes de la transacción) + camino feliz con transacción simulada.
- `cancelarPedido`/`confirmarEntrega`: camino de rechazo (UPDATE vacío → `motivoDeRechazo` → 404/409 según estado) y camino feliz con restauración de stock / cobro de efectivo en la misma transacción.
- `iniciarEntrega`: los 4 motivos de rechazo (no existe, cancelado, ya en camino, sin despacho) + éxito con datos del repartidor.

## Complejidad ciclomática de funciones críticas

| Función | CC aprox. | Caminos independientes verificados |
|---|---|---|
| `crearPedido` | ~20 | 6 caminos de error + transacción tarjeta/efectivo + éxito |
| `asignarDomiciliario` | ~12 | 7 rechazos + éxito + carrera (UPDATE vacío) |
| `despacharPedido` | ~9 | 5 rechazos + éxito |
| `validarTarjeta` (back y front) | ~14 | 4 campos × (vacío/inválido/válido) + vencimiento temporal |
| `sincronizarConCatalogo` | ~6 | existe/agotado/inexistente × cantidad recortada |
| `listarAsignados` | ~7 | 3 vistas × estados × resumen |

## Flujo de datos (definición–uso de variables)

- `serializarPedido` (pura): se verificó el flujo fila-DB → objeto JSON (etapas, llegada estimada calculada desde `en_camino_en`, pago con devolución, `puedeCancelar` derivado del estado).
- Carrito: `leerCarrito → mutación → guardar → evento window` verificado de punta a punta con localStorage real (jsdom).
- Sesión: `guardarSesion → obtenerSesion → clave de carrito` — la clave `samifruber_carrito_<id>` solo existe para `rol === 'cliente'` (probado con rol admin).

## Pruebas de excepciones

- `pedir()`/`login()`/`fetch` caído → `{ ok:false, red:true }` sin lanzar (probado con `fetch` mockeado que rechaza).
- JSON corrupto en localStorage (carrito y sesión) → valores por defecto, sin excepción.
- `idDeUrl` con ids no numéricos → 404/401 temprano sin consultar la base.
- Errores de negocio (`ErrorNegocio`) → status HTTP correcto; errores inesperados se propagan a `next`.

## Pruebas de mutación (evaluación)

Se evaluó si las pruebas detectarían mutaciones típicas (justificación cualitativa; no se ejecutó mutación automática — no hay herramienta configurada):

- `luhn`: mutar `d > 9` o el `% 10` sería detectado por los casos válido/inválido.
- `marcaDe`: mutar rangos sería detectado (y de hecho el regex actual ya es una "mutación" frente a la especificación — ver H1).
- `estaVencida`: invertir `<` sería detectado por los casos mes actual/mes anterior.
- `agregarAlCarrito`: quitar el chequeo de stock sería detectado por `MSJ_SIN_STOCK`/agotado.
- `validarTarjeta`: relajar longitud de CVV sería detectado por casos 2/5 dígitos.
- **Debilidad detectada**: `luhn('')` → las pruebas no exigían `false` para entrada vacía (se documentó el comportamiento real). Ninguna mutación de producción quedaría oculta en los caminos de negocio porque las longitudes se validan antes.

## Clasificación final por técnica

| Técnica | Dónde se aplicó |
|---|---|
| Sentencias / decisiones / condiciones / caminos | Todas las unidades de `lib/` y `utils/` + controladores con dobles |
| Flujo de datos | `serializarPedido`, carrito, sesión |
| Excepciones | `pedir`, `login`, JSON corrupto, ids inválidos |
| Mutación | Evaluación cualitativa documentada (sin herramienta de mutación en el proyecto) |
| Caja negra (complementaria) | Suites de integración existentes `tests/*.test.js` (supertest+pg-mem) y `src/tests/*.test.jsx` (Testing Library) — clasificadas como **integración/UI**, no unitarias |
