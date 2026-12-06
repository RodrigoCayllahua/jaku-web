<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Reglas de Arquitectura y Buenas Prácticas JAKU

### 1. Prohibido anidar `<form>` dentro de `<form>` (Zero Nested Forms)
- En HTML y React está prohibido que una etiqueta `<form>` sea descendiente de otra etiqueta `<form>`. Provoca advertencias críticas de hidratación en consola (`validateDOMNesting`).
- Los componentes reutilizables (como `SelectorUbicacion`, buscadores embebidos, filtros rápidos o modales) que puedan ser renderizados dentro de formularios principales (`FormularioLocalAdmin`, `FormularioRegistroNegocio`, `PanelMiNegocioView`) NUNCA deben usar `<form>`. Deben estructurarse con contenedores `<div>`, control de tecla Enter (`onKeyDown`) y botones con `type="button"`.

### 2. Prevención de errores de hidratación en inputs
- Para evitar desajustes de hidratación provocados por extensiones del navegador (que inyectan atributos como `__gcruniqueid`), los inputs de búsqueda y campos dinámicos deben incluir `suppressHydrationWarning`, `autoComplete="off"` y `spellCheck={false}`.

### 3. Buenas prácticas en React 19 y Hooks
- Nunca invocar `setState` de manera sincrónica directa en el cuerpo de un `useEffect` para evitar renders en cascada y warnings del linter `react-hooks/set-state-in-effect`. Encapsularlo en temporizadores, peticiones asíncronas o manejadores de eventos.

### 4. Verificación de compilación y linter
- Siempre verificar cambios con `compile_applet` y `lint_applet` para garantizar cero errores y cero advertencias antes de cerrar una intervención.
