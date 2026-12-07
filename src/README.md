# Dashboard source sections

Edit these ordered classic-script sections, not the generated root `app.js`. They share the original global scope and execute in this exact order. This is a staged refactor, not independent ES modules.

- `01-core.js`: configuration, formatting and shared helpers.
- `02-charts.js`: historical chart rendering and interaction.
- `03-accounting.js`: custody, supply, treasury, vault and history views.
- `04-markets.js`: market benchmarks and execution comparisons.
- `05-governance-sources.js`: releases, governance, source diagnostics and distribution.
- `06-ui-runtime.js`: rendering, publication loading, updates and UI interactions.

After editing run `node scripts/build-app.cjs`, then `node scripts/build-app.cjs --check` and the existing tests. Commit both sources and generated `app.js`. Deployment rejects a stale bundle. The browser continues to load a single versioned script; no runtime loader or new dependencies are required.
