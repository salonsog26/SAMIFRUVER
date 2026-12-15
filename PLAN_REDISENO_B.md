# SAMIFRUVER — Rediseño visual "Opción B (Minimal)"

> Para Claude Code. Lee TODO este documento antes de tocar código. Trabajo por fases; al terminar cada fase corre los tests y detente a reportar.

## 0. Reglas no negociables
1. **Cambia solo la capa visual** (CSS + marcado JSX). NO cambies lógica, rutas (`AppRouter.jsx`), contextos, `utils/`, llamadas a la API, ni el backend.
2. Los textos, `aria-label` y roles que usan los tests (`src/tests/**`) deben seguir iguales. Si un test falla por marcado, ajusta el marcado, no el test.
3. Trabaja en una rama nueva: `git switch -c rediseno`. No hagas commit/push: yo lo hago.
4. Si ya hay cambios sin commitear de la auditoría (ponytail), termina/commitéalos primero o trabaja encima sin revertirlos.
5. Ejecuta `npm run build` y `npm test` (en `src/frontend`) al final de cada fase.
6. Referencia visual (3 propuestas; la elegida es **B · Minimal**): https://claude.ai/artifact/YSRtHrdE6MXFHxhn7vp6Y3 (si no puedes abrirla, usa las especificaciones de abajo).

## 1. Arquitectura / patrones (decisión)
Objetivo: poder cambiar el aspecto otra vez (esto es un proyecto de experimentación de interfaces) sin tocar la lógica.
- **Design Tokens** (variables CSS en `:root`): única fuente de color, tipografía, espaciado, radios y sombras. Ningún hex suelto en componentes nuevos.
- **Atomic Design** para la UI compartida en `src/components/ui/`: átomos (`Button`, `Badge`, `Field`, `Chip`, `Alert`), moléculas (`ProductCard`, `SearchBox`), organismos (`Navbar`, `Footer`, layouts), plantillas (layouts de rol) y páginas.
- **Container / Presentational + custom hooks**: sacar el `fetch` y el mapeo de datos de las páginas a hooks (`useProductos`, etc.) y dejar los componentes solo pintando. Es lo que hace el rediseño barato la próxima vez.
- **Context (Provider)** ya existe (`ProductosContext`): se mantiene.
- Estilos: CSS por componente con clases tipo BEM + tokens. No introducir librerías nuevas (ni Tailwind, ni MUI).
Esto se hace gradualmente: fase 1 solo tokens + componentes públicos; los hooks se extraen cuando se toque cada página.

## 2. Tokens (crear `src/styles/tokens.css`, importarlo primero en `main.jsx`)
```css
:root{
  /* color */
  --ink:#10271B;            /* texto principal */
  --ink-muted:#4A5F53;      /* texto secundario (4.5:1 sobre blanco) */
  --bg:#FFFFFF;
  --surface:#F2F5F3;        /* inputs, fondos suaves */
  --surface-green:#EAF2EC;
  --line:#E4EAE6;          /* bordes finos */
  --line-strong:#D5DED8;
  --brand:#20A34A;          /* acentos, rellenos */
  --brand-strong:#15803D;   /* texto verde y botones con texto blanco (≥4.5:1) */
  --danger:#D92D20; --warning:#B54708; --success:#15803D;
  /* tintes de categoría/producto */
  --tint-amarillo:#FBF0D2; --tint-rosa:#FBE3E3; --tint-naranja:#FBE6DA;
  --tint-verde:#E3F0DD; --tint-durazno:#FCEBD3; --tint-lima:#FAF3CF; --tint-lila:#EDE4F5;
  /* tipografía */
  --font-display:'Space Grotesk',sans-serif;  /* pesos 500/600/700 */
  --font-body:'Inter',sans-serif;
  /* forma */
  --r-sm:8px; --r-md:12px; --r-lg:16px; --r-xl:24px; --r-pill:999px;
  --space-1:4px; --space-2:8px; --space-3:12px; --space-4:16px; --space-5:24px; --space-6:32px; --space-7:48px; --space-8:64px;
  --container-pad:64px;      /* 24px en móvil */
}
```
Fuentes: en `index.html` añadir `Space+Grotesk:wght@500;600;700` al enlace de Google Fonts (mantener Inter y Manrope mientras queden usos de Manrope; migrarlos a `--font-display`).
**Migración de colores viejos:** `#2E7D32`→`--brand-strong`; marrones `#3E2723`/`#8D6E63`→`--ink`/`--ink-muted`; `#E6DEC9`→`--line`; `#FAFCF9`→`--bg`; `#F5F3EE`→`--surface`.

## 3. Especificación de componentes (público)
**Navbar** (`components/public/Navbar.jsx`): alto ~76px, padding horizontal `--container-pad`, borde inferior 1px `--line`, fondo blanco.
- Logo a la izquierda (el actual `logo-samifruver.png` o texto `samifruver.` en Space Grotesk 700/22px con el punto en `--brand`).
- Links (Catálogo / Mis pedidos / Métodos de pago): 15px, `--ink-muted`; el activo `--ink` y peso 600; separación 28px.
- Buscador: 44px de alto, `--r-md`, fondo `--surface`, sin borde, icono `Search` de lucide (reemplaza el div circular), ancho ~280px.
- Carrito: icono 22px, badge circular de 18px `--brand-strong` con texto blanco 11px/600.
- Usuario: avatar 40px circular fondo `--ink`, texto blanco 13px/600. Sin sesión: botón "Iniciar Sesión" (borde `--line-strong`, `--r-md`) y "Registrarse" (fondo `--ink`, texto blanco).
**Hero** (`CatalogoPublico.jsx`, clases `public-hero*`): quitar el overlay con degradado. Estructura nueva: etiqueta (13px, tracking .12em, `--brand-strong`, "COSECHA LOCAL · CALIDAD REAL") → `h1` Space Grotesk 600, `clamp(40px,6.5vw,84px)`, line-height 1, letter-spacing -0.035em, max 900px, con la 2.ª frase ("Frescura garantizada.") en `--brand-strong` → imagen de portada debajo (`bannerCatalogo`), ancho completo, alto 340px, `--r-xl`, `object-fit:cover`. Padding vertical 88px arriba / 56px abajo.
**Sección de productos:** título "Productos frescos" Space Grotesk 600/32px; subtítulo 16px `--ink-muted`. A la derecha, chips de categoría (44px, `--r-md`, borde `--line-strong`; activo: fondo `--ink`, texto blanco) — **solo si ya existe filtrado por categoría; si no, déjalo fuera de esta fase** (no inventes lógica). Cuadrícula: 4 columnas (`repeat(auto-fill,minmax(240px,1fr))` está bien), gap 32px vertical / 24px horizontal.
**ProductCard** (`components/public/ProductCard.jsx`): sin borde ni sombra de tarjeta; imagen `--r-lg`, alto 240px, `object-fit:cover`. Botón de agregar circular de 48px (fondo `--ink`, icono `+` blanco) en la esquina inferior derecha de la imagen: mantén el mismo `aria-label` (`Agregar X al carrito` / `X agotado`) y `disabled` cuando esté agotado (gris `--line-strong`, sin hover). Debajo: fila nombre (Inter 17px/600) a la izquierda y precio a la derecha (15px; la unidad en `--ink-muted`), y la categoría (13px `--ink-muted`) en una segunda línea. Mantén el componente `Badge` si los tests lo usan, restilizado como texto pequeño.
**Footer:** fondo blanco, borde superior 1px `--line`, padding 32px `--container-pad`, texto 14px `--ink-muted`, marca a la izquierda y el copyright/links a la derecha. Sin el verde oscuro.
**Botones globales:** primario = fondo `--ink`, texto blanco, `--r-md`, 44px mín. de alto, hover un poco más claro; secundario = borde `--line-strong`. Foco visible: `outline:2px solid var(--brand-strong); outline-offset:2px`.
**Alertas/toasts:** misma lógica, solo colores y radio `--r-md`.

## 4. Fases
1. **Fase 1 — base y catálogo público:** `tokens.css`, fuentes, Navbar, Hero, ProductCard, Footer, botones globales. (Criterio: `/` se ve como la opción B.)
2. **Fase 2 — flujo del cliente:** Login, Registro, Carrito, Pedido creado, Mis pedidos, Seguimiento, Métodos de pago, Perfil. Aplica los mismos tokens: fondo blanco, mucho aire, títulos Space Grotesk, tarjetas con borde `--line` y `--r-lg`, estados con color + texto (no solo color).
3. **Fase 3 — paneles internos** (admin, despachador, domiciliario): sidebar blanca con borde `--line`, ítem activo con fondo `--surface` y texto `--ink`, tablas con filas separadas por `--line`, badges de estado con fondo tinte + texto oscuro.
4. **Fase 4 — limpieza:** eliminar CSS muerto de `variables.css` (1.700+ líneas; renómbralo a algo más claro si quieres), unificar `Manrope`→`Space Grotesk`, revisar contraste (≥4.5:1 en texto normal) y responsive (móvil ≤ 640px: padding 24px, cuadrícula 2 columnas, navbar que se envuelve).

## 5. Criterios de aceptación por fase
- `npm run build` sin errores y `npm test` en verde.
- Cero cambios en `src/backend`, `AppRouter.jsx`, `utils/`, contextos.
- Sin colores hex nuevos fuera de `tokens.css`.
- Revisión en 1440px, 1024px y 390px de ancho.
- Informe final: archivos tocados y qué quedó pendiente.

Empieza por la Fase 1 y muéstrame el resultado antes de seguir.
