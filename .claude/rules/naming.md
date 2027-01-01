# One vocabulary

The library started with instrument-panel (music hardware) words and has grown well past it. Names for classes,
custom properties, attributes, tags, tokens and docs must all come from one shared vocabulary, so a word means one
thing everywhere and a reader can guess the next name.

- The single source is the glossary below. Before adding a name, find the word here. If the concept is new, add it to
  the glossary first (in the same change), then use it everywhere: SCSS, JS, tags, docs text, tests and the README.
- One concept, one word. Never two names for the same thing (no `knob` in one place and `dial` in another for the same
  part), and never the same word for two things.
- Same shape everywhere: classes are BEM (`block__part--variant`); custom properties are `--group-part`, with the group
  being a glossary word (`--cap-top`, `--lit-ink`); attributes are `data-*` in kebab-case, with the same name as the
  matching tag attribute (`data-lit` / `lit`); JS functions are `enhanceThing`.
- Tag names are `simar-` plus the component word, and their attributes use the same words as the HTML, ARIA and the
  glossary (`label`, `value`, `variant`), not new synonyms.
- Do not rename existing public names (classes, tokens, attributes) casually: this is a published library. A rename needs
  a deliberate change: add the new name, keep the old as an alias, note it in the README, and plan a major version.
- When in doubt, prefer the word the web platform already uses (HTML, ARIA, CSS) over an invented one.

## Glossary (current words, from the code)

| Word | Means |
|---|---|
| panel | a grouped area that holds controls (fieldset); `sheet` is a floating panel (dialog); `sheet--bottom` docks it to the screen bottom |
| well | the socket a key or control sits in (recessed in the styles that have depth) |
| key / cap | a pressable control; the `cap` is its raised top (`--cap-*`); a `key-group` is keys joined in one well |
| latch | a key held down in its selected state (`--latch-*`) |
| lit | the highlight color and everything derived from it (`--lit`, `--lit-ink`, `--lit-fill`, `--lit-glow`) |
| accent | the call-to-action color, derived from lit |
| fader / knob / rknob / range2 | the slider, the dial, the two-handle dial, the two-handle slider |
| dpad | a round pad of four arrow keys that moves something else on the page (`dpad__key`, `data-direction`, `data-distance`; `data-direction="center"` is the optional middle key and `up-right` and so on the diagonals; `data-repeat` repeats a held arrow, `data-joystick` keeps moving while the thumb is off center; the `dpad:move`, `dpad:center` and `dpad:end` events). Written D-pad in text; not `d-pad` in code, because `d-*` is layout |
| lcd | a small readout screen |
| groove, tick, grip, knurl, dish, metal, arc | the fine parts of faders and knobs (`--groove-*`, `--metal-*`) |
| link | a link's color: `--link` is the base color (any color), `--link-ink` the readable text made from it the same way as `--lit-ink` (it follows `--lit` when `--link` is unset); `--link-color` sets an exact color |
| ink | text color (`--ink`, `--ink-soft`, `--ink-disabled`); `on-*` is text on a colored surface |
| surface / sheet | page and floating backgrounds (`--surface-*`, `--sheet-*`) |
| input / field / form | text-like controls, a labelled control with its hint and error, and the form |
| hairline, lip, wall, shade, tint | edges, light rims, extrusion sides, and the shadow and highlight mixers |
| searchbar | the native `<search>` landmark with a search field, a Clear key and a Search key (`searchbar__field`, `searchbar__clear`) |
| calendar / event | month grids in the page for picking one day from a native date field (`calendar__field`, `calendar__cal`); an `event` is a dated item in its `calendar__events` list, shown by day, with a dialog (`calendar__dialog`) for a day that holds several |
| timepicker | a time field with a clock key that opens a popover of hour, minute and AM or PM keys (`timepicker__button`, `timepicker__pop`) |
| picker, suggest, menu, tabs, tooltip | list-style components; `suggest` is autocomplete suggestions |
| quote, blurb, media, card, timeline, list, prose, lead, display | content blocks and type styles; `media` is a figure holding an image, video or audio; `card` is an article with media, body and footer; `timeline` is an ordered list of events or steps on a rail; `list` is a styled `<ul>`, `<ol>` or `<dl>` |
| gallery | a grid of thumbnail links that open each picture larger in a dialog (`gallery__item`, `gallery__link`, `gallery__image`; the dialog is `sheet--photo`). The sliding row of pictures is the `carousel`, not this |
| top-nav / bottom-nav / appbar | the site's main places in a bar at the top (`top-nav__brand`, `top-nav__list`, `top-nav__actions`) or at the screen bottom (`bottom-nav__list`), keys like pagination; an `appbar` is a bar for one view's title and actions, kept at the top or bottom of its scroll area |
| Menu key | the key that folds and shows a bar's links (`top-nav__menu`, `appbar__menu`, `data-menu`, `data-open`); icon-only, it is drawn as a hamburger. "Hamburger" is for docs text, not for names in code |
| swipe-list | rows whose actions a swipe, or the row's Actions key, reveals (`swipe-list__main`, `swipe-list__actions`, `swipe-list__toggle`) |
| avatar | a person or thing as a small round picture or initials; `avatar-group` overlaps several, ending with `avatar--more` |
| tile | a list row with a leading avatar or icon, a title and detail, and a trailing action (`tile-list`, `tile__body`, `tile__action`, `tile__meta`) |
| skeleton | grey placeholder shapes shown while content loads (`skeleton__shape`) |
| empty | the message and next step shown when there is nothing to list (`empty__title`, `empty__text`) |
| rating | a row of star radios that picks a score; `rating-display` shows one (`rating__star`) |
| steps / wizard | an ordered list of where you are in a sequence (`steps__item`, `is-done`, `is-current`); a form split into steps, one at a time (`wizard__step`, `wizard__nav`). Not `stepper`, which is the number field with plus and minus |
| refresh | a list refreshed by its Refresh key or a pull from the top (`refresh__bar`, `refresh__body`) |
| settings words | Theme is the whole-page palette, Appearance is light, dark or auto (it follows the device), Style is shape and depth, Highlight is the lit color, Font is the type choice. The option that means no override is always "Default" ("Default (flat)" for Style, since flat is the default style); "Auto" is only for Appearance |
| alert / toast | a banner with an icon, a title and words (`alert__icon`, `alert__body`, `alert__close`); a `toast` is one shown for a while in the `toasts` live region, with an optional action key (`alert__action`, `data-toast-action`, the `toast:action` event) |
| chip | a small key that filters (checkbox), chooses (radio) or holds a value with a Remove key (`chip--input`, `chip__remove`) |
| speed-dial | a floating button that opens a short list of actions (`speed-dial__list`; a native `details`) |
| fab, side-menu | a floating button fixed to a screen corner; an edge tab that opens a panel beside it (`side-menu__toggle`, `side-menu__panel`) |
| container, row, col, d-*, gap-* | layout, named after Bootstrap's grid |
| core / part | the script's pieces: the `core` (shared helpers, icons, tooltips, toasts, haptics, the audit, `init`) is in every build; the `core-small` is the same core without its page-wide extras, for parts put together by hand; a `part` is one component's script (`src/components/<part>.js`, `dist/parts/<part>.min.js`). A custom build is the core plus the parts a site picks (`custom-build` on the docs page) |

## Known to tidy (open items)

Mixed-in words that don't yet fit the vocabulary, to be reconciled under the rule above: `sheet` (a dialog and a
background token), `day`/`cal`/`daterange` (calendar words), `check`/`switch` (should read as keys), `loader` vs
`spinner`, and `.sent` (a form's confirmation). Audit them together before the next major version.
