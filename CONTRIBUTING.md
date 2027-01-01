# Contributing to simar-ui

Thanks for helping. simar-ui is free to use and held to a high bar for accessibility, so a change is only ready when it
comes with tests at the same standard as the rest of the project.

## Every change to the library needs tests

If you change anything in `src/` or `scss/`, the pull request must also change something in `tests/`, and `npm test`
must pass. The check runs automatically on every pull request; a library change with no test change is rejected.

A new or changed component needs all of these:

1. **Native first.** A real HTML element underneath, working without JavaScript where it can.
2. **Accessibility, tested.** Keyboard operation, accessible names, visible focus, 24px targets, contrast in light and dark
   (and with every highlight and palette), reduced motion and forced colors. Follow the WAI-ARIA pattern exactly where
   there is one. The target is WCAG 2.2 AA, 100%. Do not switch a rule off to get a green test; fix the cause.
3. **Tests in `tests/`.** The axe run (`tests/a11y.mjs`) covers every state the component can be in; `tests/wcag22.mjs`
   covers its behavior and keys; `tests/keyboard.mjs` tabs through it. Add the component's states to them.
4. **Responsive.** It works from a 320px phone to a desktop, with no sideways scrolling.
5. **Themed.** Colors, fonts and shadows come from tokens in `scss/themes/`, never hard-coded in a component.
6. **Docs.** A demo section in `index.html` with HTML and tag examples, a contents link, a README entry and a screenshot
   (`npm run screenshots`).
7. **Names.** Use the words in `.claude/rules/naming.md`; don't invent a second word for something that has one.
8. **A part of its own.** Script goes in `src/components/<part>.js`. It imports what it needs from `../core.js` and ends
   with `register('<part>', enhanceThing)`. Add the part's id to `ORDER` in `src/shared.js` (where it should run), an
   import to `src/simar-ui.js`, and a checkbox to the Custom build form in `index.html`. `tests/parts.mjs` fails until
   all of these agree.

## Keep it agnostic

simar-ui has to work in any page, with or without a framework. So the library has no runtime dependencies, imports
only its own files, uses plain DOM (no framework code), makes no network requests, keeps nothing in storage or
cookies, sets one global (`SimarUI`), ships plain scripts and a stylesheet that loads nothing else, and is configured
with HTML attributes and CSS custom properties. `tests/rules.mjs` checks all of this.

## Every component gets the same options

A demo section with an HTML key and a contents link, a README entry, and, for a component with a script, its own part
(item 8 above) with a Custom build checkbox and an "Add to custom build" box by its demo. `tests/rules.mjs` and
`tests/parts.mjs` fail until a component has them all.

## Before you commit, and before you open a pull request

```
npm install       # also turns on the git hooks
npm run check     # rebuild and the repo rules: a few seconds (the pre-commit hook runs it)
npm test          # everything: build, rules, axe, contrast, WCAG 2.2, custom build, keyboard in light and dark
```

`npm install` turns on the hooks in `.githooks/`. Each commit runs `npm run check` and refuses to go ahead if the
rebuilt `dist/` isn't staged (it is committed because the CDN serves it). Each push runs the whole `npm test`.
Every test must pass. Don't skip a hook with `--no-verify`, and don't loosen a test to make it pass; fix the cause.

Say in the description what you tested by hand that automation can't cover (screen readers, touch devices, other
browsers). If you used AI tools, that's fine; the tests and the review are what count.

By contributing you agree your work is released under the project's MIT license.
