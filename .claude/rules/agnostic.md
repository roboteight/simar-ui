# Agnostic: works in any page, with any stack

The library is plain HTML, CSS and JavaScript that a site drops in, whatever else it uses (no framework, a framework, a CMS, a static page). Keep it that way. `tests/rules.mjs` checks each point below on every commit; extend the test when a new kind of risk appears, never relax it.

- No runtime dependencies: `package.json` has `devDependencies` only. The charts and maps add-ons use a library the page loads itself (Chartist, Leaflet), and say so.
- Source files import only each other (relative paths inside `src/`). No packages, no CDNs.
- Plain DOM only: no framework code, no framework-specific hooks. Frameworks use the library through its markup, the `<simar-*>` tags and `SimarUI.init(element)`.
- No network requests and no URLs in the code. The one exception is the maps add-on's default tile server, which `data-tiles` replaces.
- Nothing kept in storage or cookies. The docs page may remember its settings; the library may not.
- One global per file: `SimarUI` (and `SimarUICharts`, `SimarUIMaps` for the add-ons). Everything else stays inside the bundle.
- The built scripts in `dist/` are plain scripts (no module syntax), so a `<script>` tag works anywhere; the npm package also exposes them through `exports`.
- The stylesheet loads nothing else: no web fonts, no remote images. Fonts are the visitor's own unless a site chooses one (see `native-first.md`).
- Configuration is HTML (`data-*` attributes, tag attributes) and tokens (CSS custom properties), never a build step the site must run.
