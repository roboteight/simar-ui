# To do

Build queue, in order. One component at a time; check in between. Standing rules: native HTML and CSS first (script only adds extras), controls are ordinary keys like pagination, browsers last. Last commit when saved: `67eac62` (pushed).

1. [x] Check list (Forms): checkbox items, select-all with indeterminate, "x of y done" status.
2. [x] Sticky bars: top and bottom app bars (with an optional collapsible mobile menu), sticky table headers and footers; the docs header now uses the component.
3. [x] Carousel and photo gallery (works with no JS: scroll-snap row plus jump links; script adds keys, status, optional auto-play with Pause).
4. [x] Icon dropdown: `data-icon` on the options of a `data-picker` select (Appearance with monitor/sun/moon, Alert type with the alert icons); plain native select without JS.
5. [x] Mobile UI set (Material/Android and iOS-style patterns), each working without JS where it can: bottom navigation, chips, bottom sheet, search bar, time picker, speed dial, swipe list, avatar and avatar group, tile list, skeleton, empty state, rating, steps and wizard (the stepper name stays with the number field), refreshable list. Segmented control is the button group; the snackbar is a toast with an action key (`data-toast-action`, done 2026-12-17).
6. [x] Alien content pass: names, captions, alt text, quotes, charts, timeline, map and images now come from the film (Nostromo, Mother, LV-426, Ripley, Dallas, Kane, Ash, Lambert, Parker, Brett, Jones). The Volume, Reverb, Tone and Band control labels stay, because they name what a control does.
7. [x] Suggested flows: `docs/flows.html` (sign in, checkout, onboarding, empty and error pages), tested in `tests/flows.mjs`. Components they needed (wizard, steps, empty state, tile list) were built in step 5.
8. [x] Copy pass: the "no override" option is "Default" everywhere ("Default (flat)" for Style), Auto stays only for Appearance, "our own" became "part of the map", and the settings words are in the glossary.
9. [x] Other browsers: Edge 142 passes the full suite; Firefox 159 and WebKit 26.0 pass the smoke test (`npm run test:firefox`, `npm run test:webkit`). Left: Safari itself (needs "Allow remote automation" turned on in its Developer settings), and a hand check on real devices.
10. [x] Calendar (Forms): month grids in the page for a native date field (without JS, the date field and the list of events), one or more months at once, Previous and Next keys, APG date picker keys, booked events with a count badge and a dialog listing a day's events (optional checkbox and delete key). Tested (keyboard, names, states, axe, contrast), with demo, README and screenshot.
11. [x] Release names: GitHub Releases are named after 1970s punk bands, A to Z, one letter per release (then 1980s bands), confirmed with Chris each time; the rule is in `.claude/rules/working-style.md`. All six are named (v1.0.0 The Adverts to v1.3.1 Fear) and v1.0.0 and v1.1.0 have Release pages. v1.4.0 is Gang of Four and v1.4.1 is The Heartbreakers and v1.4.2 is Iggy and the Stooges. Next is J.

## Found while using it in Vector Run (2026-12-31)

1. [x] Switch outline in Windows High Contrast.
2. [x] Every floating surface (picker, menu, suggestions, dialogs, date and time popovers) is solid and has an edge in High Contrast. So are the app bar, top nav and bottom nav.
3. [x] Picker copes with a select that has no matching value.
4. [x] Picker shows a value set by code after a `picker:refresh` event (or `change`).
5. [x] Picker carries the select's `aria-describedby`, `aria-invalid`, `required` and `disabled`, now and when they change. An empty required one takes the focus when the form is sent.
6. [x] Picker rebuilds itself when its options change; taking `data-picker` off removes it.
7. [x] Picker list always fits the window and follows its button when the page scrolls.
8. [x] Picker leaves no gap when no option has an icon or art.
9. [x] Checkbox ticks and lit icon keys use the system's own color in High Contrast.
10. [x] A wide table in an accordion no longer pushes the page sideways.
11. [x] The Menu key draws its own icon.
12. [x] A small core for using single parts without the page-wide extras: `dist/parts/core-small.min.js`, an optional extra file. It starts only where `SimarUI.init(element)` is called, and runs every part but toast.

Found on the way: a disabled option could be chosen in the picker, the form's error summary lost a picker's label, and the chart's table ran past a 320px screen without JavaScript. All fixed.

- [x] Custom build list: a View link by each part goes to its demo, and Back to list returns; ticking a box never moves the page.

- [x] The dropdown menu and autocomplete lists are placed the old way: pinned to the window, so they don't follow the page when it scrolls, and can run past a short window. Give them the picker's placement.

Found next in 1.4.0 and 1.4.1, all fixed:

- [x] A meter's fill covered only half its height in Chrome, and was missing in High Contrast.
- [x] The D-pad lost the first 5 pixels of a slide, and took a slow, tiny slide for a tap.

### D-pad

- [x] Built, tested (names, keys, click, tap, slide, cancelled and second touches, forced colors, reduced motion, no JS, a disabled arrow), with README and screenshot.
- [x] An optional middle key that recenters (`dpad:center`).
- [x] Optional extras, each off by default: eight directions (diagonal keys), hold to repeat (`data-repeat`) and joystick (`data-joystick`). A screen-corner option was left out: a site can place the pad itself.

### Top navigation

- [x] `top-nav`, the partner of `bottom-nav`, with a hamburger Menu key that folds the links below a breakpoint. It shares its Menu key code with the app bar (`src/menu-key.js`).

## Naming items to audit before the next major version

See `.claude/rules/naming.md`: `sheet`, `day`/`cal`/`daterange`, `check`/`switch`, `loader` vs `spinner`, `.sent`.

## Not verified

Screen readers, real touch devices, and Safari itself (Firefox, Edge and Safari's WebKit engine are tested; see the README).
