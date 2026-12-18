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
11. [ ] Release names: choose a pattern for release titles (a codename such as a horror character or punk band, a short summary of what's new, or a different version format), retitle the four GitHub Releases (v1.2.0, v1.2.1, v1.3.0, v1.3.1; tags and npm versions stay), maybe add Release pages for v1.0.0 and v1.1.0, and add the pattern to `.claude/rules/working-style.md` so future releases follow it.

## Naming items to audit before the next major version

See `.claude/rules/naming.md`: `sheet`, `day`/`cal`/`daterange`, `check`/`switch`, `loader` vs `spinner`, `.sent`.

## Not verified

Screen readers, real touch devices, and Safari itself (Firefox, Edge and Safari's WebKit engine are tested; see the README).
