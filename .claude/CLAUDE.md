# simar-ui

A public, MIT-licensed, dependency-free library of form controls and page components built on native HTML.
Detailed rules are in `.claude/rules/`; read the ones that apply before changing code.

- Build: `npm run build` (SCSS to `dist/`, esbuild bundle, docs CSS). `dist/` is committed because the CDN serves it.
- Test: `npm test` (build, repo rules, axe, contrast, WCAG 2.2, custom build, keyboard in light and dark). It must pass before every commit; the git hooks run `npm run check` on commit and `npm test` on push (`.claude/rules/commits.md`).
- Agnostic: no runtime dependencies, no framework code, no network, no storage, one global (`.claude/rules/agnostic.md`).
- Demo and docs: `index.html` (with `docs/`). Screenshots: `npm run screenshots`.
