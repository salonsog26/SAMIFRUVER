# ENTREGABLE 4 — Informe de Cobertura (métricas reales)

Comando: `cd src/backend && npm run test:coverage` (Vitest + v8, ejecutado el 2026-11-20).
Frontend: `cd src/frontend && npx vitest run` — sin reporte de cobertura configurado (no existe `test:coverage` en `src/frontend/package.json`); las métricas de frontend se reportan como pruebas ejecutadas, no como % de cobertura.

## Backend — resumen global

| Métrica | Valor |
|---|---|
| Sentencias | **96.11 %** |
| Ramas (decisiones) | **88.42 %** |
| Funciones | **95.45 %** |
| Líneas | **96.11 %** |

## Backend — por archivo

| Archivo | % Sentencias | % Ramas | % Funciones | % Líneas | Líneas sin cubrir |
|---|---|---|---|---|---|
| `app.js` | 88.23 | 42.85 | 100 | 88.23 | 35–40 (middleware de errores no ejercitado por unitarias; cubierto parcialmente por integración) |
| `controllers/auth.controller.js` | 100 | 100 | 100 | 100 | — |
| `controllers/clientes.controller.js` | 89.92 | 78.72 | 100 | 89.92 | bloques de edición de extras/documento |
| `controllers/despacho.controller.js` | 96.00 | 91.96 | 83.33 | 96.00 | `perfil`, casos borde de `domiciliariosConDisponibilidad` |
| `controllers/domicilios.controller.js` | 94.70 | 86.30 | 100 | 94.70 | `perfil`, rama `pedidoId` en `filasAsignadas` |
| `controllers/metodos-pago.controller.js` | 100 | 97.36 | 100 | 100 | línea 46 (guarda menor) |
| `controllers/pedidos.controller.js` | 96.95 | 88.23 | 100 | 96.95 | caminos de tarjeta/pasarela dentro de `crearPedido` (cubiertos por integración `pedidos.test.js`/`pagos.test.js` con pg-mem) |
| `controllers/productos.controller.js` | 94.59 | 77.55 | 100 | 94.59 | 62–64, 98–100 (borrado con pedidos asociados) |
| `lib/db.js` | 83.63 | 72.72 | 71.42 | 83.63 | 10–18 (creación de pool — infraestructura) |
| `lib/pasarela.js` | 100 | 100 | 100 | 100 | — |
| `lib/passwords.js` | 100 | 80 | 100 | 100 | ramas de error de scrypt |
| `lib/tarjetas.js` | 100 | 98.03 | 100 | 100 | línea 36 (guarda de `leerVencimiento`) |
| `lib/util.js` | 100 | 100 | 100 | 100 | — |
| `lib/validaciones.js` | 100 | 90.54 | 100 | 100 | ramas de `conExtras`/`conPassword` en producto |
| `routes/*.js` (7 archivos) | 100 | 100 | 100 | 100 | — |

## Funciones sin cubrir (o parcialmente)

- `db.js: crearPool/getPool` — solo se ejecuta con `DATABASE_URL` real; en tests se sustituye por dobles/pg-mem. **Justificado**: es infraestructura, no lógica de negocio.
- `app.js:35-40` — handler de errores globales y `express.json` malformado; alcanzable solo vía HTTP real.
- `passwords.js` ramas de excepción de `scrypt` — difícil de provocar sin inyectar fallos del SO.

## Pruebas ejecutadas por suite

| Suite | Archivo(s) | Resultado |
|---|---|---|
| Backend integración (pg-mem + supertest) | `tests/*.test.js` (9 archivos) | 196 pasadas / 5 omitidas (`pedidos.postgres.test.js`, requiere Postgres real) |
| Backend unitarias (dobles) | `tests/unitarias/*.test.js` (6 archivos) | 116 pasadas |
| **Backend total** | | **272 pasadas / 5 omitidas / 0 fallidas** |
| Frontend unitarias + componentes | `src/tests/**/*.test.*` (16 archivos) | **202 pasadas / 0 fallidas** |

Cobertura ≠ % de pruebas aprobadas: las métricas anteriores son de líneas/sentencias/ramas/funciones del código fuente backend, medidas por v8 sobre la ejecución completa de la suite.
