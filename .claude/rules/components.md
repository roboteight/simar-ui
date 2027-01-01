# Adding a component

Aim: a user never needs another library. Build once, then re-check each spec every few months.

1. Start from the native HTML element or the ARIA pattern; note the spec in the section's text.
2. Styles in `scss/components/_name.scss`, added to `scss/simar-ui.scss`; behavior in its own part, `src/components/name.js` (claimed once, so `init()` can run again), registered with `register()`, listed in `ORDER` in `src/shared.js` and imported by `src/simar-ui.js`; optional tag in `src/tags.js`.
3. Demo section in `index.html` with `data-example` snippets (Tag, HTML) and a link in the contents list, in the right group (Getting started, Customize, Content, Forms, Components); add the part to the Custom build form there too.
4. Tests in `tests/` (keyboard, names, states) plus the axe and contrast runs; add the component to the screenshot script and the README.
   Every component gets the same options: a demo section with an HTML key and a contents link, a README entry, and, if it has a script, its part with a Custom build checkbox and one "Add to custom build" box beside its demo's HTML key (add its section to `SECTIONS` and its `claim()` selector to `USES` in `docs/custom-build.js`; a component that runs on another's part lists its section under that part, and gets its own box, which shows a dash while the part is in the build through another pick). A component with no script gets a "Works without JS" note there instead, which the page adds by itself. `tests/rules.mjs` and `tests/parts.mjs` fail until it has them all.
5. Run `npm test`, then commit. Do one component at a time and check in between.
