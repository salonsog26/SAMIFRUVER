# ENTREGABLE 6 — Informe de Resultados de la Ejecución

Fecha de ejecución: 2026-11-20 · Entorno: Windows, Node 24, Vitest 2.1.9.

## Resumen ejecutivo

| Suite | Ejecutadas | Aprobadas | Fallidas | Omitidas |
|---|---|---|---|---|
| Backend — integración (supertest + pg-mem) | 201 | 196 | **0** | 5 (`pedidos.postgres.test.js`, requiere PostgreSQL real) |
| Backend — unitarias nuevas (dobles) | 116 | **116** | **0** | 0 |
| Frontend — unitarias + componentes | 202 | **202** | **0** | 0 |
| **TOTAL** | **519** | **514** | **0** | **5** |

- Pruebas pendientes de ejecución: **ninguna** (las 5 omitidas son preexistentes y condicionales a Postgres real, no nuevas).
- Durante el desarrollo se detectaron y corrigieron **16 fallos iniciales de las pruebas nuevas** (todos en las pruebas, no en producción): mocks de `transaccion`, orden de consultas de login, caché de módulos en `dobles.js`, y 2 aserciones con expectativas incorrectas sobre comportamiento real (`despacho.etapa`, `marcaDe`/`luhn` documentados como hallazgos).

## Pruebas unitarias nuevas por sprint

| Sprint | Backend (`tests/unitarias/`) | Frontend (`src/tests/unitarias/`) | Casos |
|---|---|---|---|
| S1 Inventario/productos | sprint1 (17, preexistente) | sprint1 (13, preexistente) | 30 |
| S2 Usuarios/autenticación | sprint2 (23) | sprint2 (13) | 36 |
| S3 Pedidos | sprint3 (28) | sprint3 (14) | 42 |
| S4 Pagos | sprint4 (15) | sprint4 (8) | 23 |
| S5 Domicilios | sprint5 (16) | sprint5 (4) | 20 |
| S6 Despacho | sprint6 (17) | sprint6 (9) | 26 |

Nota: los archivos Sprint 1 ya existían; los sprints 2–6 son **nuevos** en esta entrega. Cobertura por sprint registrada en `02-matriz-pruebas-unitarias.md` / `.csv` (173 casos unitarios documentados con comando y resultado).

## Defectos identificados

| ID | Defecto | Impacto | Estado |
|---|---|---|---|
| H1 | `marcaDe` backend no reconocía Mastercard 2300–2720 (solo 2221–2299) | Tarjetas válidas rechazadas con "Tarjeta inválida"; divergencia con el frontend | **CORREGIDO** en `lib/tarjetas.js` + tests ampliados |
| H2 | `luhn('')` devolvía `true` | Ninguno práctico (la longitud se valida antes) | **CORREGIDO** (guarda de cadena vacía) |
| H3 | `db.js` fallaba al primer `query` si faltaba `DATABASE_URL` | Error tardío en producción | **CORREGIDO** en `server.js` (validación al arrancar) |
| H4 | `crearPedido` concentra demasiadas decisiones | Mantenibilidad | Documentado — refactor opcional no aplicado |
| H5 | Autenticación por cabeceras `X-*-Id` | Suplantación trivial de identidad | Documentado — pendiente decisión (JWT/sesiones) |

## Estado de las pruebas preexistentes

- **Conservadas íntegras**: ninguna prueba existente fue eliminada ni debilitada. Se reforzó `tests/unitarias/dobles.js` (recarga de controladores dependientes) sin cambiar su API.
- Las 5 pruebas omitidas (`pedidos.postgres.test.js`) requieren un PostgreSQL real y están marcadas `skip` por diseño — documentado, no es una regresión.

## Comandos de verificación

```bash
cd src/backend  && npm test              # 272 pasadas / 5 omitidas
cd src/backend  && npm run test:coverage # cobertura v8 (ver informe 03)
cd src/frontend && npm test              # 202 pasadas
cd src/backend  && npx vitest run tests/unitarias -t "E4_HU3_PU005"  # caso individual
```
