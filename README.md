<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo/simar-ui-sans-dark.svg">
    <img src="docs/logo/simar-ui-sans-light.svg" alt="simar-ui" width="420">
  </picture>
</p>

# simar-ui v1 beta

![license: MIT](https://img.shields.io/badge/license-MIT-2b2d31?style=flat-square)
![dependencies: none](https://img.shields.io/badge/dependencies-none-2b2d31?style=flat-square)
![accessibility: axe, keyboard and contrast tested](https://img.shields.io/badge/accessibility-axe%20%C2%B7%20keyboard%20%C2%B7%20contrast%20tested-2b2d31?style=flat-square)

**A dependency-free, accessible UI library built on native HTML.** Forms, navigation, data display, feedback and layout: nearly forty components, each one a real HTML element underneath (`<button>`, `<input>`, `<dialog>`, `<table>`, `<details>`), with the styling, the keyboard behavior and the ARIA on top. You configure them with HTML attributes, they work without JavaScript, they follow light and dark, and they are built to meet WCAG 2.2 AA. The aim is that you never need another library for a component.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/hero-dark.png">
  <img src="docs/screenshots/hero.png" alt="Keys, icon keys and radio keys on a light page" width="720">
</picture>

**Free and open source.** simar-ui is public and MIT licensed: use it in personal and commercial projects, change it, and ship it, no strings attached.

## Why simar-ui

- **Native first.** The browser does the work: forms, labels, validation, focus, the keyboard and screen-reader behavior all come from the real element. Where no native element exists (tabs, menus, a combobox), it follows the matching WAI-ARIA pattern exactly. The script only enhances, so a component still works when it doesn't run.
- **Tokens all the way down.** Shape, depth, color and type are CSS custom properties, and you choose how fine-grained to be. Global tokens (`--radius`, `--depth`, `--fade`, `--lit`) move everything together; every component also has its own (`--key-radius`, `--card-radius`) that falls back to the global one. Nine ready-made styles (`data-style`) bundle them, from `basic` (plain, flat HTML) to `brutal`, and each works in light and dark, with every palette and highlight. [More below.](#styles-and-design-tokens)
- **Accessible, and kept that way.** Keyboard operable, WCAG 2.2 AA contrast (gradients, disabled controls and chart colors included), 24px targets, no dragging required, reduced motion and forced colors supported. Axe, contrast, keyboard and WCAG 2.2 checks run over the demo in light and dark, in every style, and the library warns you while you build if you forget a label. It says plainly what automation cannot confirm. [More below.](#accessibility)
- **Small.** About 44 KB gzipped for the CSS, the script and the icons together. Charts are an optional add-on (1.4 KB plus [Chartist](https://chartist.dev)), and nothing else is downloaded unless you choose a web font.
- **Works without JavaScript.** Native controls, content stacked in order, forms that submit. Newer CSS is guarded and falls back to the browser's defaults.
- **Configured in HTML.** Options are attributes (`min`, `max`, `step`, `data-lit="blue"`, `data-style="soft"`), or short tags like `<simar-knob label="Volume" max="11">`. No config objects, and it sits alongside any framework because it is just markup.
- **Responsive.** Mobile first, with Bootstrap-style breakpoints, a grid and display helpers; nothing scrolls sideways at 320px.

## Install

**From a CDN** (two lines):

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/roboteight/simar-ui@1/dist/simar-ui.min.css">
<script src="https://cdn.jsdelivr.net/gh/roboteight/simar-ui@1/dist/simar-ui.min.js" defer></script>
```

**With npm:**

```sh
npm install simar-ui
```

```js
import 'simar-ui/css';
import 'simar-ui'; // starts itself
```

**Or copy the files:** `dist/simar-ui.min.css` and `dist/simar-ui.min.js`.

**Or build a smaller script:** the whole script is about 80 kB minified. The demo page's **Custom build** section (under Getting started) has a checkbox for each component, all off to start, with **Select all** to pick every one. Every component with a script also has one box beside its demo's **HTML** key (its tooltip says **Add … to custom build**), kept in step with the list, so you can pick parts as you read. A dash in a box means that component's script is already in the build through another pick: Dialog, Confirmation dialog and Bottom sheet share the dialog part, so picking one gives the others a dash. Unpicking a component takes its part out only when no other picked component needs it. Components with no script say **Works without JS** by their HTML key instead (Tooltips are in every build, and Charts and Map use their own add-on script). Once one is picked, a floating **Download build** key in the bottom corner (with **Turn JS off** moving up above it) downloads from anywhere on the page. **Download custom build** gives you one file, `simar-ui-<version>-custom.min.js`, holding the core and only the parts you picked. The core is in every build: the shared helpers, icons, tooltips, toasts (`SimarUI.toast`), haptics and the accessibility check, about 15 kB. Use the file in place of `simar-ui.min.js`. Pick a part for every component your markup uses, and **Declarative tags** too if you write `<simar-*>` tags. The custom build is the script only; the stylesheet stays one file. The pieces are in `dist/parts/` (`core.min.js`, one `<part>.min.js` per component, and `manifest.json` with their sizes). If you join them yourself, put the core first; the parts can follow in any order, and one loaded in a later script runs as soon as it arrives. Ticking a box never moves the page; the **View** link beside it goes to that component's demo, and **Back to list** returns to where you were.

**Or use a few parts with the small core:** for an app that wants a part or two and none of the page-wide extras, `dist/parts/core-small.min.js` takes the place of the core. It is about 2 kB instead of 16 kB, because it leaves out tooltips, toasts, haptics, the accessibility audit and the icon sprite. Load it, then the parts from the same version, then call `init` where you want them:

```html
<script src="https://cdn.jsdelivr.net/gh/roboteight/simar-ui@1/dist/parts/core-small.min.js"></script>
<script src="https://cdn.jsdelivr.net/gh/roboteight/simar-ui@1/dist/parts/picker.min.js"></script>
<script>SimarUI.init(document.querySelector('#crew-form'));</script>
```

It doesn't start itself, and it touches nothing outside the element you give it. Every part works with it except `toast`, which needs the full core and says so in the console. Put the icons in the page yourself (`dist/simar-ui-icons.svg`); a missing one is named in the console. Icon-only keys keep their accessible names but show no tooltip, and nothing warns you about a control with no name, so check those yourself. Load one core, not both. From npm, the files are `simar-ui/parts/core-small.min.js`, `simar-ui/parts/picker.min.js` and so on.

The script injects its own icons. To have icons also show with JavaScript off, paste `dist/simar-ui-icons.svg` into the page once, just inside `<body>`.

## Use it

Write the native markup, or use short tags that expand into it:

```html
<simar-fader label="Brightness" name="brightness" min="0" max="100" value="40" unit="%"></simar-fader>
<simar-knob label="Tone" name="tone" max="3" step="1" labels="Flat,Warm,Bright,Punch"></simar-knob>
<simar-date-range name="stay" from="2026-11-02" to="2026-11-09" months="2"></simar-date-range>
```

The tags are replaced with real inputs, so values submit with their form and `input` / `change` events work as usual. Tags need JavaScript; the native markup doesn't. For markup added after page load, call `SimarUI.init(element)`.

Open `index.html` for the live demo: a contents list that floats on the left (below 75rem it folds into a side menu on the left edge), a sticky header with in-page search (Ctrl or Cmd + K) and an Appearance dropdown (Auto, Light, Dark), and a settings side menu on the right edge that appears once you scroll past Page settings. Every component has an **HTML** key that shows exactly how it was added to the page, with the tag form and JavaScript examples. After each new version, a **What’s new** dialog lists its changes once; closing it remembers the version (in the page’s own storage), so it comes back only for the next version or after site data is cleared. Add `?whats-new` to the address to see it again.

## What's inside

**Content:** avatar, card, carousel and gallery, gallery dialog, code, divider, empty state, embed, layout and breakpoints, lists, media, quotes, refreshable list, skeleton, steps, swipe list, text blurbs, tile list, timeline, typography. **Forms:** calendar, check list, checkboxes and switches, datalist and autocomplete, date range, D-pad, form control, input group, knobs, radio buttons, range pickers, rating, search bar, select, time picker, validation, wizard. **Components:** accordion, alerts and toasts, app bars, badge, bottom navigation, bottom sheet, breadcrumb, button group, buttons, charts (an optional add-on), chips, confirmation dialog, dialog, dropdown menu, floating button, speed dial, map (an optional add-on), meter, pagination, progress, side menu, spinners, table, tabs, tooltips, top navigation. **Customize:** design tokens, styles, themes, fonts, highlight colors, configuration.

The demo page, its contents list and this README share one order: Getting started, then Customize, then Content, Forms and Components, each of those three alphabetical (a few close relatives, such as Button group beside Buttons, happen to fall together).

### Content

#### Avatar

A person or thing as a small round picture or initials. It is plain content with no role of its own. A photo is an `<img>`: its `alt` is the name when the avatar stands alone, and empty when the name is written beside it, so it is not read twice. Initials are text: the letters are hidden from assistive tech and the name is visually hidden text, so a screen reader says "Ellen Ripley", not "E R". Beside a visible name, hide the whole avatar with `aria-hidden="true"`. Sizes are `avatar--sm`, `avatar--lg` and `avatar--xl`; `avatar--square` rounds the corners instead; a link or button around one keeps a 24px or larger target and a focus ring. A group (`avatar-group`) is a named list that overlaps the avatars and can end with a count that says how many more. Tags: `<simar-avatar>` and `<simar-avatars>`.

<img src="docs/screenshots/avatars.png" alt="Avatars in four sizes, a photo and a link, and a group of three overlapping avatars with a plus three count" width="420">

```html
<span class="avatar"><span aria-hidden="true">ER</span><span class="visually-hidden">Ellen Ripley</span></span>

<ul class="avatar-group" role="list" aria-label="On watch">
  <li><span class="avatar">…</span></li>
  <li><span class="avatar avatar--more"><span aria-hidden="true">+3</span><span class="visually-hidden">and 3 more</span></span></li>
</ul>
```

#### Card

A self-contained block: an `<article>` with an optional image, a heading and words, and a footer for actions. Every part is optional. Lay cards in a `blurb-grid` and they wrap to fit. To make the whole card a link, put one `<a class="card__link">` inside the heading: a click anywhere follows it, while a keyboard and a screen reader meet a single link named by the heading. Buttons and links in the footer stay separate.

<img src="docs/screenshots/cards.png" alt="Three cards: one with an image whose heading is a link, one with a Follow button and a Details link, and a text-only card" width="640">

```html
<article class="card">
  <img class="card__media" src="poster.jpg" alt="" width="1200" height="675" loading="lazy">
  <div class="card__body">
    <h4 class="card__title"><a class="card__link" href="/ripley">Ellen Ripley</a></h4>
    <p class="card__text">A few words.</p>
  </div>
</article>
```

#### Carousel and gallery

A row of slides that scrolls sideways and snaps, built on plain HTML and CSS so it works without script: swipe it, focus it and use the arrow keys, or follow the numbered links (each points at a slide's `id`, so the browser scrolls to it). Script adds only the extras: Previous and Next keys (they wrap round), Home and End on the focused row (on a plain row they scroll the page, not the slides), `aria-current` on the link of the slide in view, and a polite "Slide 2 of 4" status that speaks only when the person moves.

It follows the WAI-ARIA *Carousel* pattern: a region with `aria-roledescription="carousel"` and a name, a focusable named row, and each slide a group named "1 of 4". Use a `media` figure for each picture, with real alt text. Nothing moves by itself. `data-autoplay="4000"` (milliseconds, 3000 or more) turns on auto-play, and then there is always a Pause key (it reads "Play slides" once paused), it stops while the pointer or keyboard focus is inside, it never announces itself, and it does not start at all for visitors who asked for reduced motion (WCAG 2.2.2). Add `carousel--multi` for a gallery that shows one slide on a phone, two from sm and three from lg. Tokens: `--carousel-gap`, `--carousel-per`.

<img src="docs/screenshots/carousel.png" alt="A carousel showing a house under a full moon, with the caption LV-426 at night, and Previous, 1 to 4 and Next below" width="640">
<img src="docs/screenshots/gallery.png" alt="A gallery showing two photos side by side, a house under a moon and a cabin by a lake, with Previous, 1 to 4 and Next below" width="640">

```html
<section class="carousel" aria-roledescription="carousel" aria-label="Decks">
  <div class="carousel__track" tabindex="0" role="group" aria-label="Deck photos">
    <div class="carousel__slide" id="v1" role="group" aria-roledescription="slide" aria-label="1 of 2">
      <figure class="media media--16x9">
        <img src="nostromo.jpg" alt="The Nostromo against the stars" width="1200" height="675">
        <figcaption>The Nostromo, outbound.</figcaption>
      </figure>
    </div>
    <div class="carousel__slide" id="v2" role="group" aria-roledescription="slide" aria-label="2 of 2"> … </div>
  </div>
  <div class="carousel__bar">
    <nav class="carousel__nav" aria-label="Choose a slide"><ol>
      <li><a class="key" href="#v1"><span class="visually-hidden">Slide </span>1</a></li>
      <li><a class="key" href="#v2"><span class="visually-hidden">Slide </span>2</a></li>
    </ol></nav>
  </div>
</section>
```

#### Gallery dialog

A grid of thumbnails that open the picture larger in a dialog. Each thumbnail is a plain link to the full picture, so without script it simply opens the picture. With script the link opens a native modal `<dialog>` (focus held inside, Esc closes, a click outside closes) with the picture, its alt text, an optional caption from `data-caption`, Previous and Next keys that wrap round (the Left and Right arrow keys do the same), a Close key, and a polite "Photo 2 of 4" status that speaks only when the person moves on. Closing returns focus to the thumbnail of the picture last shown. Tokens: `--gallery-min`, `--gallery-gap`.

```html
<ul class="gallery" aria-label="Ship photos, open one larger">
  <li class="gallery__item"><a class="gallery__link" href="nostromo.jpg" data-caption="The Nostromo, outbound.">
    <img class="gallery__image" src="nostromo-thumb.jpg" alt="The Nostromo against the stars" width="1200" height="675" loading="lazy">
  </a></li>
</ul>
```

#### Code

A terminal-style block: monospace text on a dark screen, with a title bar when it has a label, with line numbers and a copy button. The numbers are skipped by screen readers and aren't copied; the block can be scrolled by keyboard.

<img src="docs/screenshots/html-key.png" alt="The HTML key opened to show how a component is written" width="640">

```html
<simar-code lang="html"><template><button class="key">Push</button></template></simar-code>
```

#### Divider

A standalone `<hr>`: a thin line that marks a change of topic. Add `divider` (inside `.prose` a plain `<hr>` gets the same look). It is a real thematic break, so a screen reader can announce it.

```html
<hr class="divider">
```

#### Embed

A responsive frame for content you don't control the size of: an `<iframe>` (a map, a video player, a document), an `<embed>`, an `<object>`, a `<canvas>` or a `<video>`. It keeps an aspect ratio (16:9, or `embed--4x3`, `embed--1x1`, `embed--21x9`, or any ratio with `--embed-ratio`) and scales with its container, so it never overflows a phone. An `<iframe>` must have a `title`, which is its name for a screen reader. When keyboard focus moves into the frame the embed draws a focus ring (the page's own CSS can't see focus inside a frame, so the script marks it).

```html
<div class="embed embed--4x3">
  <iframe src="https://example.com/player" title="The Nostromo, outbound" loading="lazy"></iframe>
</div>
```

#### Layout and breakpoints

Responsive behavior borrowed from [Bootstrap](https://getbootstrap.com/docs/5.3/layout/grid/): a `container`, a 12-column `row` of `col-*` items, and `d-*` display helpers that change at five mobile-first breakpoints (`sm` 36rem, `md` 48rem, `lg` 62rem, `xl` 75rem, `xxl` 87.5rem, in `rem` so they follow the reader's text size). The class names will be familiar; the code is our own, and uses CSS grid.

```html
<div class="container">
  <div class="row">
    <div class="col-12 col-md-6 col-lg-4">One</div>
    <div class="col-12 col-md-6 col-lg-4">Two</div>
    <div class="col-12 col-lg-4">Three</div>
  </div>
</div>
<span class="d-md-none">Shown below md</span>
```

#### Lists

Native `<ul>`, `<ol>` and `<dl>`, styled. A bare list is left to the browser, so add `list`. The markers take the theme's highlight color and nested lists indent. A description list puts each term beside its detail (`list--stacked` puts the detail underneath, and on a phone they stack). `list--divided` draws a line between items, like a list group. `list--plain` drops the markers; give a plain or divided list `role="list"`, because Safari with VoiceOver stops announcing a list once its markers are gone. Tokens: `--list-gap`, `--list-marker`.

```html
<ul class="list"><li>Dallas</li><li>Lambert</li></ul>

<ul class="list list--divided" role="list"><li>Ellen Ripley</li><li>Dallas</li></ul>

<dl class="list"><dt>Ship</dt><dd>Nostromo</dd><dt>Captain</dt><dd>Dallas</dd></dl>
```

#### Media

Images, video and audio on the native elements. Put `media` on a `<figure>` and its picture scales down to fit, keeps its shape and gets the same rim as other surfaces; `media--16x9`, `media--4x3` and `media--1x1` crop to a fixed shape. Give every image its `width` and `height` (so the page doesn't jump while it loads) and an `alt` that says what it shows. Video and audio keep the browser's own controls, which a keyboard and screen reader can use; the library does not add captions, so supply a `<track>` or a transcript for any recording.

<img src="docs/screenshots/media.png" alt="A night scene of a house under a moon, shown at 16:9 and cropped to a square, with captions, above an audio player" width="640">

```html
<figure class="media media--16x9">
  <img src="poster.jpg" alt="Ellen Ripley in the airlock under red emergency light" width="1200" height="675" loading="lazy">
  <figcaption>Ripley, aboard the Nostromo.</figcaption>
</figure>
```

#### Quotes

A `<blockquote>` in a `<figure class="quote">`, with who said it in the `<figcaption>`. Add `quote--pull` for a pull quote.

<img src="docs/screenshots/quotes.png" alt="A block quote with a colored bar and a centered pull quote" width="640">

```html
<figure class="quote">
  <blockquote><p>In space, no one can hear you scream.</p></blockquote>
  <figcaption><cite>Alien</cite>, 1979</figcaption>
</figure>
```

#### Tile list

Rows with a leading avatar or icon, a title with a line of detail, and a trailing action or note. It is a plain `<ul>`. The leading avatar is hidden from assistive tech because the name is written beside it, the title can be a link, and the trailing action is an ordinary key whose `aria-label` says what it does and to whom. A short note (a time, a count) can stand in for the key with `tile__meta`.

<img src="docs/screenshots/tiles.png" alt="Three crew rows, each with a round avatar, a name, a line of detail and a share key or a time" width="420">

```html
<ul class="tile-list" role="list">
  <li class="tile">
    <span class="avatar" aria-hidden="true">ER</span>
    <div class="tile__body"><a class="tile__title" href="/crew/ripley">Ellen Ripley</a><span class="tile__text">Warrant officer, Nostromo</span></div>
    <span class="well tile__action"><button type="button" class="key key--sq" aria-label="Share Ellen Ripley">…</button></span>
  </li>
</ul>
```

#### Skeleton

Grey shapes that stand where content will be while it loads. The wrapper is a polite `role="status"` with words for assistive tech ("Loading the crew"); the shapes are decoration (`aria-hidden`), so nothing is read twice. Swap the wrapper for the real content when it arrives. The shimmer stops under `prefers-reduced-motion`, and in forced colors the shapes get a plain outline.

<img src="docs/screenshots/skeleton.png" alt="Two rows of a grey circle and two grey bars, and a grey block below" width="420">

```html
<div class="skeleton" role="status">
  <span class="visually-hidden">Loading the crew</span>
  <div class="skeleton__row" aria-hidden="true">
    <span class="skeleton__shape skeleton__shape--avatar"></span>
    <div class="skeleton__lines"><span class="skeleton__shape"></span><span class="skeleton__shape skeleton__shape--short"></span></div>
  </div>
</div>
```

#### Empty state

What a list, search or page says when there is nothing to show, and what to do next: a heading (pick the level that fits the page), a sentence and one action. The icon is decoration. Say what is empty and why, and give a way forward ("Clear search", not "OK").

<img src="docs/screenshots/empty-state.png" alt="A magnifier icon, the heading No crew found, a sentence and a Clear search key" width="420">

```html
<div class="empty">
  <svg class="icon empty__icon" aria-hidden="true"><use href="#i-search"/></svg>
  <h4 class="empty__title">No crew found</h4>
  <p class="empty__text">Nobody matches "Kane". Try a shorter name, or clear the search.</p>
  <span class="well"><button type="button" class="key">Clear search</button></span>
</div>
```

#### Steps

Where you are in a short sequence. An ordered list, one item per step: done (a check), current (`aria-current="step"`) and upcoming (an outline). State is a shape and a word, never color alone: each mark is a check, a filled number or an outlined number, and a visually hidden ", completed" or ", current step" follows the name. On a narrow screen the list stacks. The wizard builds this list for itself.

<img src="docs/screenshots/steps.png" alt="Three steps: Cart with a check, Shipping with a filled 2, Payment with an outlined 3" width="420">

```html
<ol class="steps" aria-label="Checkout">
  <li class="steps__item is-done"><span class="steps__mark" aria-hidden="true">…check</span><span class="steps__label">Cart<span class="visually-hidden">, completed</span></span></li>
  <li class="steps__item is-current" aria-current="step"><span class="steps__mark" aria-hidden="true">2</span><span class="steps__label">Shipping<span class="visually-hidden">, current step</span></span></li>
</ol>
```

#### Refreshable list

A scrolling list that can be refreshed by pulling it down from the top on a touch screen, or, always, by its visible Refresh key, which is the real control: the pull is only a convenience and nothing needs it. While it works the status says "Refreshing..." and the body is `aria-busy`; afterwards the status says what happened. The page does the loading: listen for `refresh` on the element, call `event.detail.wait()` if it will finish later, then `event.detail.done("message")` (or `done()` for "Updated at ..."). Without the script the bar is hidden and the content is just a list.

<img src="docs/screenshots/refresh.png" alt="A Refresh key and a status line above a scrolling list of crew" width="420">

```html
<div class="refresh" data-refresh>
  <div class="refresh__bar"><p class="refresh__status" role="status"></p><span class="well"><button type="button" class="key" data-refresh-key>Refresh</button></span></div>
  <div class="refresh__body" tabindex="0" role="region" aria-label="Crew on watch">…the list…</div>
</div>
```

#### Swipe list

Rows with actions, such as Archive and Delete. Without the script the actions are ordinary keys on each row, so everything works. With the script they sit behind the row and there are three ways to reach them: swipe left (touch and pen only, so a mouse can still select text and the page still scrolls up and down), press the "Actions for ..." key at the end of the row, or use Enter or Space on that key. Dragging is never the only way. Closed actions are out of the tab order. Esc closes the open row and returns focus to its key, choosing an action closes it, and only one row is open at a time.

<img src="docs/screenshots/swipe-list.png" alt="A list of three crew rows; the second has slid aside to show Archive and Delete keys" width="420">

```html
<ul class="swipe-list" role="list" data-swipe-list>
  <li class="swipe-list__item">
    <div class="swipe-list__main">
      <span class="swipe-list__text">Ellen Ripley</span>
      <span class="swipe-list__hint">Warrant officer, Nostromo</span>
    </div>
    <div class="swipe-list__actions" role="group" aria-label="Actions for Ellen Ripley">
      <span class="well"><button type="button" class="key">Archive</button></span>
      <span class="well"><button type="button" class="key key--danger">Delete</button></span>
    </div>
  </li>
</ul>
```

#### Text blurbs

A short block with a small label, a title and a few words. Put several in a `blurb-grid` and they wrap to fit the window; `blurb--inset` sinks one into the page.

<img src="docs/screenshots/blurbs.png" alt="Three text blurbs side by side" width="640">

#### Timeline

Events or steps in order, as a native `<ol>`, so a screen reader says how many there are. Each entry has a dot on a thin rail, in the style of the depth rail on the case studies at chrissimari.com. The state is in the shape of the dot, not only its color: a filled dot is done, a glowing ring (`aria-current="step"`) is now, and a hollow ring (`timeline__item--upcoming`) is still to come. It is vertical by default; `timeline--horizontal` runs it left to right from the md breakpoint up and stacks on a phone, so it never needs sideways scrolling. Tokens: `--timeline-dot`, `--timeline-rail`, `--timeline-gap`.

<img src="docs/screenshots/timeline.png" alt="A vertical timeline of three evenings events, and a horizontal delivery timeline with two done steps, a current one and an upcoming one" width="640">

```html
<ol class="timeline timeline--horizontal" aria-label="Delivery">
  <li class="timeline__item">
    <time class="timeline__time" datetime="2026-10-24">24 Oct</time>
    <h4 class="timeline__title">Ordered <span class="visually-hidden">(completed)</span></h4>
  </li>
  <li class="timeline__item" aria-current="step">
    <time class="timeline__time" datetime="2026-10-27">27 Oct</time>
    <h4 class="timeline__title">Shipped <span class="visually-hidden">(current step)</span></h4>
  </li>
  <li class="timeline__item timeline__item--upcoming">
    <time class="timeline__time" datetime="2026-10-29">29 Oct</time>
    <h4 class="timeline__title">Delivered <span class="visually-hidden">(upcoming)</span></h4>
  </li>
</ol>
```

#### Typography

Headings, display type, a lead paragraph and running text. Use the classes anywhere (`.h1` to `.h6`, `.display-1` to `.display-3`, `.lead`), or wrap text in `.prose` to style the plain elements inside it (links, lists, `mark`, `kbd`, `abbr`, `hr`). Sizes scale with the window, so they fit a phone.

<img src="docs/screenshots/typography.png" alt="Headings one to six, display type, a lead paragraph and body text" width="640">

```html
<h1 class="display-1">Display</h1>
<div class="prose">
  <p class="lead">What this page is about.</p>
  <p>Text with a <a href="/">link</a>, <mark>a mark</mark> and <kbd>Ctrl</kbd> + <kbd>K</kbd>.</p>
</div>
```

**Fonts.** The page's own (system) fonts are the default and nothing is downloaded. Set `data-font="sans"`, `"serif"` or `"both"` (serif headings, sans text) on `<html>` to use Inter and Source Serif 4 from Google Fonts; load them yourself with a `<link>` (the demo page does it the first time you pick one). Code always uses a monospace font (JetBrains Mono, then the system's). To use your own fonts, set three tokens:

```css
:root {
  --font-body: "Your Sans", system-ui, sans-serif;
  --font-heading: "Your Serif", Georgia, serif;
  --font-mono: "Your Mono", ui-monospace, monospace;
}
```

### Forms

#### Calendar

One native date input stays the source of truth, so typing, `min`/`max` and form submission all work without JavaScript. With JavaScript, month grids show in the page under the field for picking one day (`data-months` shows several at once). It follows the date picker grid of the WAI-ARIA Authoring Practices: the arrow keys move between days, Home and End go to the ends of the week, Page Up and Page Down change the month, and Shift with Page Up or Page Down changes the year. The days are native buttons; the chosen day is pressed and today is marked as the current date.

Events are a plain list of `<time datetime>` items inside the calendar, readable as they are without JavaScript. With it, the list becomes marks on the days: each booked day shows how many events it holds, and the count is part of its name ("Saturday, December 19, 2026, 3 events"). Picking a booked day opens a modal dialog that lists its events in time order, and a **Show** key under the grid reopens it. Add `data-event-check` for a checkbox by each event in the dialog (a checked event gets `data-checked` on its list item) and `data-event-delete` for a Delete key, which fires a cancelable `calendar:delete` event (its `detail` has the `item` and the `date`) and then removes the item. A booked day can still be picked, so a day can take any number of events. The list stays the source: add or remove an item and the calendar follows.

<img src="docs/screenshots/calendar.png" alt="A session date field above December 2026 and January 2027, with booked days counted and the 19th chosen" width="640">

```html
<simar-calendar label="Session date" name="session-date" value="2026-12-19" min="2026-12-01" months="2" first-day="1" event-check event-delete>
  <simar-event date="2026-12-19T12:00" title="The Damned">Rehearsal in the live room, 3 hours</simar-event>
  <simar-event date="2026-12-19T16:00" title="X">Mixing in the control room, 2 hours</simar-event>
</simar-calendar>
```

#### Check list

A fieldset of native checkboxes (the WAI-ARIA *Checkbox (Mixed-State)* pattern). Add `data-checklist` and script puts a **Select all** box on top, checked when every item is and mixed when only some are (it `aria-controls` the items), and a polite status line below ("2 of 4 done"). Disabled items are left out of the count and of select all, and the select-all box has no `name`, so it is never submitted. `data-all` sets its label and `data-done` the word after "x of y". Without JavaScript it is a plain group of checkboxes.

<img src="docs/screenshots/checklist.png" alt="A packing list of four items with a mixed Select all box and the status 1 of 3 done" width="640">

```html
<simar-checklist label="Pre-launch checks" all="Check them all" done="checked">
  <simar-checkbox label="Seal the airlock" name="check" checked></simar-checkbox>
  <simar-checkbox label="Plot a course for Earth" name="check"></simar-checkbox>
</simar-checklist>
```

#### Checks and radios

Keys are real buttons, set in a well. They go down quickly and ease back up, a selected key stays latched with its dot lit, and small keys light their label or icon instead. How raised they look depends on the style: `flat` is low, `classic` stands tall on a wall, and `basic` is flat fills and an outline. Checkboxes show a check mark (a dash when mixed) and a switch slides a cap, so neither relies on color alone.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/radios-dark.png">
  <img src="docs/screenshots/radios.png" alt="Radio keys: Mode, Channel and Align" width="640">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/checks-dark.png">
  <img src="docs/screenshots/checks.png" alt="Checkboxes, including a mixed one, and switches" width="640">
</picture>

```html
<simar-keys name="mode" legend="Mode">
  <simar-key value="auto" checked>Auto</simar-key>
  <simar-key value="manual">Manual</simar-key>
</simar-keys>
<simar-checkbox label="Send me the newsletter" name="news" checked></simar-checkbox>
<simar-switch label="Notifications" name="notify"></simar-switch>
```

#### Datalist and autocomplete

A text field with suggestions: add `list` to an input and point it at a `<datalist>`. It stays a plain input, so anything can still be typed, and the browser shows matches as you type. The list is drawn by the browser, so it follows light and dark but not the rest of the theme. It works on text, search, email, url, number, date, time and color fields.

<img src="docs/screenshots/datalist.png" alt="City, website, quantity and color fields that offer suggestions" width="640">

For a themed list that filters as you type, add `data-autocomplete`. The datalist stays as the fallback without JavaScript; with it, a listbox appears under the field with the matching part in bold. It follows the ARIA editable combobox pattern: focus stays in the field, the arrow keys move, Enter picks, Esc closes, and a live region says how many suggestions there are.

<img src="docs/screenshots/autocomplete.png" alt="A country field with United Kingdom and United States suggested" width="460">

```html
<simar-input label="Country" name="country" suggest>
  <simar-option value="Argentina"></simar-option>
  <simar-option value="Australia"></simar-option>
</simar-input>
```

#### Date range

Two native date inputs stay the source of truth, so typing, `min`/`max` and form submission all work. A calendar opens as a native popover: click a start day, then an end day.

<img src="docs/screenshots/date-range.png" alt="A two-month calendar with a range selected" width="640">

```html
<simar-date-range name="stay" from="2026-11-02" to="2026-11-09" min="2026-10-26" months="2" max-span="14"></simar-date-range>
```

#### D-pad

A round pad that moves something else on the page: a map, a camera, a game. Press an arrow for one step, use the arrow keys while one has focus, or slide a finger anywhere on it for fine movement, like a trackpad. An optional middle key (`center="Recenter"`, or a button with `data-direction="center"`) puts things back. It holds no value and sends events instead. It needs its script, so it stays hidden without JS. Set its size with `--dpad-size`.

<img src="docs/screenshots/dpad.png" alt="A round pad with four arrows and a recenter key in the middle, beside a small screen with a dot it moves" width="640">

```html
<simar-dpad label="Move the map" distance="20" center="Recenter"></simar-dpad>
```

```js
pad.addEventListener('dpad:move', (e) => move(e.detail.x, e.detail.y)); // px; e.detail.source is "key" or "slide"
pad.addEventListener('dpad:center', () => recenter());                  // the middle key
pad.addEventListener('dpad:end', () => save());                         // once, when the press or slide is over
```

Three extras, each off unless you ask for it:

| Extra | Tag | HTML |
| --- | --- | --- |
| Eight directions | `directions="8"` | Add keys with `data-direction="up-right"`, `"down-right"`, `"down-left"` and `"up-left"`. Each moves `data-distance` both ways at once |
| Hold to repeat: an arrow held with a finger or the mouse keeps stepping | `repeat`, or `repeat="200"` | `data-repeat`, with the ms between steps if you like (120 by default) |
| Joystick: things keep moving while the thumb is held off center, faster toward the rim | `joystick`, or `joystick="300"` | `data-joystick`, with the top speed in px a second if you like (240 by default) |

A pad with `data-joystick` ignores `data-repeat`, since holding already moves things. The arrows and arrow keys step as usual in every mode, so nothing needs a drag.

#### Form control

Text-like fields sunk into the panel, like the well a key sits in. One class, `.input`, covers text, email, password, search, tel, url, number, the date and time types, file, textarea and select. Every field has a real `<label>`; a hint and an error are linked to it with `aria-describedby`; a required field is flagged in words.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/form-control-dark.png">
  <img src="docs/screenshots/form-control.png" alt="Text fields and a textarea" width="640">
</picture>

```html
<simar-input label="Email" type="email" name="email" required
             hint="Used only for receipts." error="Enter an email like name@chrissimari.com"></simar-input>
<simar-textarea label="Message" name="message" rows="4" maxlength="200"></simar-textarea>
```

<img src="docs/screenshots/date-time.png" alt="Date and time fields, a file field and a color field" width="640">

Color has a readout beside it, so the color is never the only way to know what's picked.

#### Input group

A field with a control attached: a number with a key on each side, a password with a show/hide button. Both stay real inputs. The keys are added by the script, announce the new value, and without JavaScript you get the plain native field. The number field follows the ARIA spinbutton pattern in the script too, because browsers differ on whether the arrow keys step a number field: Up and Down step by one, Page Up and Page Down by ten, and min and max are kept.

<img src="docs/screenshots/input-group.png" alt="A number stepper and a password field with a reveal button" width="640">

```html
<simar-number label="Quantity" name="qty" min="1" max="10" value="2"></simar-number>
<simar-input label="Password" type="password" name="password" reveal></simar-input>
```

#### Range

Native `<input type="range">` with a gripped cap. `step` snaps the cap, `data-marks` draws a tick at each step, and a pair of inputs makes a min/max range.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/faders-dark.png">
  <img src="docs/screenshots/faders.png" alt="Faders and a two-handle range" width="640">
</picture>

Knobs: drag up or right, hold Shift for fine control, double-click to reset, use the arrow keys, or click the ring or a label. `labels` turns a knob into a stepped selector, and a rotary range puts two handles on one arc.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/knobs-dark.png">
  <img src="docs/screenshots/knobs.png" alt="Continuous and stepped knobs" width="640">
</picture>

<img src="docs/screenshots/rotary.png" alt="Rotary ranges with two handles on an arc" width="640">

```html
<simar-fader label="Quality" min="1" max="5" step="1" value="3" marks></simar-fader>
<simar-range label="Price" min="0" max="500" step="5" low="120" high="340" prefix="$"></simar-range>
<simar-knob label="Volume" max="11" step="1" value="7" ticks="12"></simar-knob>
```

#### Search bar

The native `<search>` landmark around a form with one `type="search"` input, a leading icon and a Search key (a submit button), so it submits and works with no script. The script adds a Clear key that shows once there is text: it empties the field, fires the `input` event so a filter or suggestions update, fires `search:clear`, and returns focus to the field; Esc in the field does the same. Name the landmark with `aria-label` and keep a real label on the field, because a placeholder is not a name. Tag: `<simar-search>`.

<img src="docs/screenshots/searchbar.png" alt="A search bar with a magnifier icon, the text Ripley, a Clear key and a green Search key" width="420">

```html
<search class="searchbar" aria-label="Crew">
  <form action="/crew">
    <label class="visually-hidden" for="crew-q">Search the crew</label>
    <span class="searchbar__field">
      <svg class="icon searchbar__icon" aria-hidden="true"><use href="#i-search"/></svg>
      <input class="input" id="crew-q" name="q" type="search" placeholder="Name or role" enterkeyhint="search">
      <button type="button" class="searchbar__clear" aria-label="Clear search" aria-controls="crew-q" data-clear hidden>…</button>
    </span>
    <span class="well"><button class="key key--accent" type="submit">Search</button></span>
  </form>
</search>
```

#### Select

Native `<select>`, so the list that opens is the browser's own: accessible, searchable by typing, and following the theme. Wrap a single select to get the chevron; a multiple select is a list box; `<datalist>` gives a text field native suggestions.

<img src="docs/screenshots/select.png" alt="Single selects with a chevron, a multiple select list box and a field with suggestions" width="640">

```html
<simar-select label="Size" name="size">
  <simar-option value="s">Small</simar-option>
  <simar-option value="m" selected>Medium</simar-option>
</simar-select>
```

**With icons.** Add `data-picker` to the select and `data-icon="sun"` (any library icon) to its options, and the script draws a themed list with an icon beside each choice, as the select-only combobox from the WAI-ARIA Authoring Practices (Down, Up, Enter or Space open it; arrows, Home, End and letters move; Enter or Space picks; Esc closes). The native `<select>` stays in the form and keeps the value, and the icons are decoration: each option is still named by its words. Without JavaScript it is the plain native select, with no icons. On the tag, write `picker` on `<simar-select>` and `icon="sun"` on each `<simar-option>`.

<img src="docs/screenshots/select-icons.png" alt="An Appearance select showing a sun icon beside Light, and an Alert type select" width="640">

```html
<simar-select label="Appearance" name="appearance" picker>
  <simar-option value="auto" icon="monitor" selected>Auto</simar-option>
  <simar-option value="light" icon="sun">Light</simar-option>
  <simar-option value="dark" icon="moon">Dark</simar-option>
</simar-select>
```

The picker follows its select: options you add, remove or change, and `disabled`, `required`, `aria-describedby` and `aria-invalid`, are picked up by themselves. The one thing a browser gives no sign of is a value set by code, so refresh the picker after that. To remove the picker, take `data-picker` off the select; the plain select comes back.

```js
select.value = 'dark';
select.dispatchEvent(new Event('picker:refresh')); // or 'change', if your own listeners should hear it too
```

#### Time picker

A native `<input type="time">` stays the real field, so typing, `step`, `min`, `max` and forms work with no script. The script adds a clock key that opens a popover of choices: hours, minutes and, on a 12-hour clock, AM or PM. Every choice is a native radio drawn as a key (arrow keys move inside a group, Tab moves between groups), the radios sit outside any form so they never submit, and a choice writes the field at once and fires `input` and `change`. Esc or a click outside closes it and focus returns to the clock key. Minutes step by 5 unless you set `data-minute-step` (or a whole-minute `step`); a typed minute off the step is kept as a choice. The clock follows the page language, or set `data-hour12="true|false"`. Seconds are not offered. Tag: `<simar-input type="time" picker>`.

<img src="docs/screenshots/timepicker.png" alt="A time field showing 7:30 PM with its popover of hour, minute and AM or PM keys" width="420">

```html
<div class="timepicker" data-timepicker data-hour12="true">
  <input class="input" id="call" name="call" type="time">
</div>
```

#### Rating

A row of stars that picks a score. They are native radios in a fieldset with a legend, so the arrow keys move the choice, the value submits and it works with no script. Each star is named in words ("3 stars"), a filled star differs from an empty one by shape, not only color, and a read-only `rating-display` writes the score out ("4 of 5") beside hidden stars.

<img src="docs/screenshots/rating.png" alt="Five stars with the first three solid, and the line 4 of 5 beside four solid stars" width="420">

```html
<fieldset class="rating">
  <legend class="rating__legend">Rate this watch</legend>
  <div class="rating__stars">
    <label class="rating__star"><input type="radio" name="rate" value="1"><span class="visually-hidden">1 star</span><svg class="icon" aria-hidden="true"><use href="#i-star"/></svg></label>
    <!-- up to 5 -->
  </div>
</fieldset>
```

#### Wizard

A form split into steps. Without the script it is one long form with every step showing and the usual submit key. With the script it shows one step at a time under a list of steps (done, current, upcoming), adds Back and Next keys, and moves focus to the new step's heading so it is announced. Next checks the current step's fields first, with the browser's own messages, and Enter inside a field does the same instead of submitting early. The last step keeps the form's own submit key. Fires `wizard:step`.

<img src="docs/screenshots/wizard.png" alt="A three-step list with Crew current, a Name field and a Next key" width="420">

```html
<form data-wizard data-label="Send a manifest">
  <fieldset class="wizard__step"><legend>Crew</legend> … </fieldset>
  <fieldset class="wizard__step"><legend>Review and send</legend> <button type="submit">Send manifest</button></fieldset>
</form>
```

#### Validation

Add `data-validate` to a form and the browser's pop-up bubbles are replaced with messages in the page: words and an icon under each field, linked with `aria-describedby`; a summary announced at the top; focus sent to the first problem; each error clears the moment the field is valid. The text is the field's `data-error`, or the browser's own message. Without JavaScript the browser's native validation still applies.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/validation-errors-dark.png">
  <img src="docs/screenshots/validation-errors.png" alt="A sign-up form with four errors, a summary and linked messages" width="640">
</picture>

```html
<form data-validate>
  <simar-input label="Email" type="email" name="email" required
               error="Enter an email like name@chrissimari.com"></simar-input>
  <simar-checkbox label="I agree to the terms" name="terms" required></simar-checkbox>
  <button type="submit" class="key key--accent">Submit</button>
</form>
```

### Components

#### Accordion, buttons and dialog

A native `<details>` accordion, keys (`<button class="key">`, also on submit and reset), and a native `<dialog>` opened with `command="show-modal"` (no JavaScript needed where supported).

<img src="docs/screenshots/keys.png" alt="Buttons and icon buttons" width="640">

The icons come from [Lucide](https://lucide.dev), a free set of clean outline icons (ISC license, credited in `THIRD_PARTY_LICENSES.md`). They are SVG, so they take the color of the text around them and follow light, dark and every style. Name one with `<use href="#i-name">`, mark it `aria-hidden`, and give an icon-only key an `aria-label`. Add your own the same way.

<img src="docs/screenshots/accordion.png" alt="An accordion with the first item open" width="640">

<img src="docs/screenshots/dialog.png" alt="A modal dialog with radio keys, a fader and buttons" width="420">

```html
<button type="button" command="show-modal" commandfor="settings">Open</button>

<simar-accordion name="faq">
  <simar-item title="What is it?" open>A set of form controls.</simar-item>
</simar-accordion>
```


#### Alerts and toasts

An alert is a banner in the page with an icon, a title and some words, so the kind of message never depends on color alone: `info`, `success`, `warning` and `danger`. Add `data-dismissible` for a close button. A toast is the same banner shown for a few seconds in a live region, so it is announced without moving focus. It waits while the pointer or focus is on it, can always be dismissed (Esc too), and an error interrupts while the others wait their turn. A toast can carry one action key, such as Undo: `data-toast-action="Undo"` on the button (the key fires a `toast:action` event on that button), or `action` and `onAction` in script. A toast with an action stays until it is used or dismissed, so there is time to reach it, and when a toast closes with focus inside it, focus goes back to where it was.

<img src="docs/screenshots/alerts.png" alt="Four alerts: information, success, warning and error" width="640">

```html
<simar-alert variant="success" title="Saved" dismissible>Your changes are in.</simar-alert>

<button type="button" class="key" data-toast="Your changes are in." data-toast-variant="success">Save</button>
<button type="button" class="key" data-toast="Archived the message from Joey Ramone." data-toast-action="Undo">Archive</button>
<script>
  SimarUI.toast("Your changes are in.", { variant: "success", duration: 6000 });
  SimarUI.toast("Archived the message from Joey Ramone.", { title: "Archived", action: "Undo", onAction: () => restore() });
</script>
```

#### App bars

A bar that stays at the top or bottom of its scroll area: a native `<header>` or `<footer>` with `position: sticky`, so it needs no script and reads in order without CSS. At the top level of a page they are the banner and content-info landmarks; inside a `<section>` they are plain groups. The bars cover what scrolls beneath them, so the page gets `scroll-padding` and a focused control is never left hidden underneath (WCAG 2.2, Focus Not Obscured). On a narrow screen a bar wraps to a second row rather than pushing the page wider. This page's own header is an app bar. Token: `--appbar-height`.

For a **collapsible mobile menu**, add `data-menu` to the bar and a `<nav class="appbar__nav" aria-label="…">` of links. Script adds a Menu key (a disclosure: `aria-expanded`, `aria-controls`) and the links fold behind it below the md breakpoint (`data-menu="lg"` picks another, `data-menu="always"` folds at every width, `data-menu-label` renames the key). Esc closes it and returns focus to the key, and choosing a link closes it. Without JavaScript there is no key and the links just wrap in the bar. Mark the current page with `aria-current="page"`; it is shown bold and underlined, not by color alone.

<img src="docs/screenshots/appbars.png" alt="A scrolling box with a Manifest bar and a Share key at the top and a bar with Discard and Save manifest at the bottom" width="640">

```html
<header class="appbar">
  <a class="appbar__brand" href="/">simar-ui</a>
  <div class="appbar__actions"><span class="well"><button type="button" class="key">Share</button></span></div>
</header>
<footer class="appbar appbar--bottom"> … </footer>
```

A table can keep its heading row and totals in view too: put it in `table-wrap table-wrap--scroll` (height set by `--table-height`) and add `table--sticky`. The cells take a solid color, so rows never show through.

<img src="docs/screenshots/sticky-table.png" alt="An orders table with its heading row and total pinned while the rows between scroll" width="640">

#### Badge

A small label for a status or a count. It always has words (or a number with hidden words after it), so the kind never depends on color alone; the dot is decoration. `badge--info`, `--success`, `--warning`, `--danger` and `badge--count`.

<img src="docs/screenshots/badges.png" alt="Badges: Draft, New, Paid, Pending, Overdue and an Inbox key with a count" width="640">

```html
<simar-badge variant="success">Paid</simar-badge>
<button type="button" class="key">Inbox <span class="badge badge--count">3<span class="visually-hidden"> unread</span></span></button>
```

#### Breadcrumb

Where you are in the site: an ordered list of links in a labelled `<nav>`, with the current page as plain text and `aria-current="page"`. The slashes are drawn by CSS with empty alt text, so a screen reader hears a list of links. Long names wrap.

<img src="docs/screenshots/breadcrumb.png" alt="Home, Components, a long section name and the current page, Breadcrumb" width="640">

```html
<nav aria-label="Breadcrumb">
  <ol class="breadcrumb">
    <li><a href="/">Home</a></li>
    <li><a href="/components">Components</a></li>
    <li aria-current="page">Breadcrumb</li>
  </ol>
</nav>
```

#### Button group

A few related keys joined edge to edge in one well. Give the group a `role` and an `aria-label` so a screen reader says what it is for. Use it for actions, for toggles (`aria-pressed`, which your script flips) or, with native radios, for choosing one (the arrow keys move between them with no script). Only the two outer ends are rounded and each key keeps its own states, so the selected one stays latched. `key-group--vertical` stacks them, and a group too wide for a narrow screen wraps.

<img src="docs/screenshots/button-group.png" alt="Cut, Copy and Paste joined together; Bold, Italic and Underline with Bold pressed; Small, Medium and Large with Medium selected; Left, Center and Right stacked" width="640">

```html
<div class="well key-group" role="group" aria-label="Text style">
  <button type="button" class="key" aria-pressed="true">Bold</button>
  <button type="button" class="key" aria-pressed="false">Italic</button>
</div>
```

#### Charts

A chart is a figure whose data is a native `<table>`. The table is the accessible version, so it works with no script and no chart library. With the optional charts add-on (`dist/simar-ui-charts.min.js`) it is drawn as a **line, bar, pie or donut** chart in SVG by [Chartist](https://chartist.dev) (MIT; load it first, it is not bundled), styled with the theme's tokens so it follows light, dark, palettes and styles. The chart is an image named by its title and described by a short summary (`data-summary` to write your own). Each series has its own color, a dash pattern and a legend entry, so color is never the only clue, and the table moves into a "Data table" disclosure that opens from the keyboard. The eight series colors (`--chart-1` to `--chart-8`) are in the theme file and are tested at 3:1 against the panel in light and dark.

<img src="docs/screenshots/charts.png" alt="A line chart of two ships' watch hours per month, a bar chart of ore processed and a donut chart of watch hours, each with a legend" width="640">

```html
<figure class="chart" data-chart="line">
  <figcaption class="chart__title">Watch hours per month</figcaption>
  <table class="table">
    <caption class="visually-hidden">Watch hours per month, by ship</caption>
    <thead><tr><th scope="col">Month</th><th scope="col">Nostromo</th><th scope="col">Narcissus</th></tr></thead>
    <tbody>
      <tr><th scope="row">Jan</th><td>12</td><td>8</td></tr>
      <tr><th scope="row">Feb</th><td>14</td><td>11</td></tr>
    </tbody>
  </table>
</figure>
```

#### Confirmation dialog

A short question and two actions, for something that is hard to undo or that sends something out. It is a `<dialog>` with `role="alertdialog"` (the WAI-ARIA alert dialog pattern), named by its title and described by its message. Focus starts on the safe action (`autofocus` on Cancel), Esc and a click outside both cancel (the result reads "dismissed"), Tab stays in the dialog, and focus returns to the button that opened it. The action says what it does ("Delete draft", not "OK").

<img src="docs/screenshots/confirm-dialog.png" alt="A confirmation: Delete this draft? with Cancel and a red Delete draft key" width="420">

```html
<dialog id="confirm" class="sheet sheet--confirm" role="alertdialog"
        aria-labelledby="confirm-title" aria-describedby="confirm-text">
  <form method="dialog">
    <div class="sheet__body">
      <h3 class="sheet__title" id="confirm-title">Delete this draft?</h3>
      <p class="sheet__text" id="confirm-text">This cannot be undone.</p>
    </div>
    <footer class="sheet__actions">
      <button class="key" value="cancel" autofocus>Cancel</button>
      <button class="key key--danger" value="deleted">Delete draft</button>
    </footer>
  </form>
</dialog>
```

#### Bottom sheet

The dialog docked to the bottom edge: full width on a phone, a centred column from the md breakpoint up (`sheet--bottom` on the same native modal `<dialog>`). Esc, a click on the backdrop and the Close key all close it, focus returns to the key that opened it, and it scrolls inside when it is taller than the screen. The grab handle is a decorative mark: nothing drags, so every way to close it is a key or Esc.

<img src="docs/screenshots/bottom-sheet.png" alt="A bottom sheet titled Share manifest with an email field, Cancel and Share keys" width="320">

```html
<button type="button" command="show-modal" commandfor="share">Share</button>

<dialog id="share" class="sheet sheet--bottom" aria-labelledby="share-title">
  <form method="dialog">
    <h3 id="share-title">Share manifest</h3>
    <button value="cancel" aria-label="Close">Close</button>
  </form>
</dialog>
```

#### Dropdown menu

A button that opens a list of actions or links. It is a native `popover`, so it opens, closes and dismisses with no JavaScript; the script adds the menu roles and the keys from the ARIA menu button pattern (Enter, Space and the arrows open it, arrows, Home, End and letters move, Esc returns focus to the button, Tab leaves).

<img src="docs/screenshots/menu.png" alt="An Actions button with its menu open: Edit, Duplicate, Export, Archive and Delete" width="460">

```html
<simar-menu label="Actions">
  <simar-menu-item>Edit</simar-menu-item>
  <simar-menu-item href="/export">Export</simar-menu-item>
  <simar-menu-separator></simar-menu-separator>
  <simar-menu-item danger>Delete</simar-menu-item>
</simar-menu>
```

#### Floating button

A key fixed to a corner of the screen, reachable from anywhere on the page. Put a `.key` in a `.well` with the `fab` class. Bottom end is the default; `fab--start` moves it to the other side and `fab--top` to the top; `fab--round` makes an icon-only one, which needs an `aria-label`. It clears the notch and home bar on a phone, is hidden in print, and its key keeps a target of 24px or more. Because it floats over content, give the page `fab-space` so on a small screen it never covers the last of the content. The "Turn JS off" button on the demo page is one. Token: `--fab-size`.

```html
<span class="well fab"><button type="button" class="key key--accent">Compose</button></span>
```

#### Speed dial

A floating button that opens a short list of related actions. It is a native `<details>` with the key as its summary, so it opens and closes with no script (Enter, Space or a click). The actions are ordinary keys, links or buttons, with a visible label, and the first is nearest the key. The script adds Esc (closes and returns focus to the key), closing on a click or Tab outside, and closing after an action is chosen. Opening turns the plus into an x. `fab--start` and `fab--top` change the corner and the way it opens. A round one needs an `aria-label`.

<img src="docs/screenshots/speed-dial.png" alt="A round green plus key with three labelled keys, Upload, Link and Event, stacked above it" width="420">

```html
<details class="well fab speed-dial">
  <summary class="key key--accent key--round" aria-label="Add">
    <svg class="icon icon--turn" aria-hidden="true"><use href="#i-plus"/></svg>
  </summary>
  <ul class="speed-dial__list">
    <li><span class="well"><a class="key" href="/upload">Upload</a></span></li>
    <li><span class="well"><button type="button" class="key">Copy link</button></span></li>
  </ul>
</details>
```

#### Map

A map whose data is a list of places. The list is the accessible version and works with no script: each place has a link out to OpenStreetMap. With the optional maps add-on (`dist/simar-ui-maps.min.js`) the places are also pins on a map drawn by [Leaflet](https://leafletjs.com) (BSD-2-Clause; load it first, it is not bundled) on OpenStreetMap tiles. The map is a labelled region: the arrow keys move it and plus and minus zoom. The pins are real buttons with names, and the zoom, show-all and pan keys are part of the map, so dragging is never the only way to move it. Each place in the list gets a "Show on map" button that opens it and puts focus on its pin. The mouse wheel keeps scrolling the page, one finger on a touch screen scrolls the page too, animation is off under reduced motion, and in the dark theme the tiles are darkened. The map shows the OpenStreetMap credit. Tiles come from OpenStreetMap by default, whose [usage policy](https://operations.osmfoundation.org/policies/tiles/) suits light use: point `data-tiles` and `data-attribution` at your own or a commercial provider for more. Tokens: `--map-height`, `--map-radius`, `--map-pin`, `--map-tile-filter`.

```html
<figure class="map" data-map data-zoom="14">
  <figcaption class="map__title">Studios</figcaption>
  <ul class="map__places list list--divided" role="list">
    <li data-lat="51.4075" data-lng="-0.4615">
      <h4 class="map__place-name">Shepperton Studios</h4>
      <p class="map__place-text">A film studio in Surrey.</p>
      <div class="map__place-actions">
        <a href="https://www.openstreetmap.org/?mlat=51.4075&amp;mlon=-0.4615#map=17/51.4075/-0.4615">Open in OpenStreetMap</a>
      </div>
    </li>
  </ul>
</figure>
```

#### Meter, progress and spinners

`<meter>` for a known quantity (a gauge), `<progress>` for work being done, and a spinner. The meter's fill is told apart by pattern as well as color: solid is good, striped is middling, dotted is poor. Motion stops with `prefers-reduced-motion`, and `data-paused` freezes it.

<img src="docs/screenshots/meter.png" alt="Three meters: solid green, striped amber and dotted red" width="640">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/progress-dark.png">
  <img src="docs/screenshots/progress.png" alt="A progress bar and an indeterminate bar" width="640">
</picture>

<img src="docs/screenshots/spinners.png" alt="A spinner style picker showing the active spinner" width="640">

Four spinner styles, all SVG so they stay crisp on any background: `ticks` (default), `ring`, `dots` and `bars`. Pick one with `variant` on the tag or a `spinner--ring` class.

```html
<simar-meter label="Battery" value="85" low="20" high="50" optimum="100"></simar-meter>
<simar-loader label="Uploading" value="64" max="100"></simar-loader>
<simar-spinner label="Loading results" variant="ring"></simar-spinner>
```

#### Bottom navigation

The three to five main places of an app, in a bar at the bottom of the screen where a thumb reaches. It is a native `<nav>` with its own label and a list of links, drawn as the same keys as pagination: the place you are on has `aria-current="page"` and stays latched. The words always show beside the icon, so the link's name is its visible text and the icon is hidden. It works without JavaScript. Add `bottom-nav--mobile` (or `mobile` on the tag) to show it only below the md breakpoint, where the app bar's links fold away.

<img src="docs/screenshots/bottom-nav.png" alt="A bar of four keys, each with an icon above its words: Crew (current), Scan, Decks and Systems" width="640">

```html
<nav class="bottom-nav" aria-label="Main">
  <ul class="bottom-nav__list">
    <li><a class="key" href="/crew" aria-current="page"><svg class="icon" aria-hidden="true"><use href="#i-eye"/></svg>Crew</a></li>
    <li><a class="key" href="/scan"><svg class="icon" aria-hidden="true"><use href="#i-search"/></svg>Scan</a></li>
  </ul>
</nav>
```

```html
<simar-bottom-nav label="Main">
  <simar-link href="/crew" icon="eye" current>Crew</simar-link>
  <simar-link href="/scan" icon="search">Scan</simar-link>
</simar-bottom-nav>
```

#### Chips

Small keys that filter, choose or hold a value. **Filter** chips are native checkboxes (any number on) and **choice** chips are native radios (one on), so they submit, reset and work without JavaScript; a latched key means on. **Input** chips are values someone has entered, each with a Remove key: script takes the chip out, says so in a status line (`Ellen Ripley removed. 2 left.`), moves focus to its neighbour and fires `chip:remove`; Delete or Backspace on the Remove key does the same. Without script, make the Remove key a submit button in a form. Name each group: `role="group"` for filters, `role="radiogroup"` for choices, an `aria-label` on the list for inputs.

<img src="docs/screenshots/chips.png" alt="Filter chips Command and Medical on, choice chips First, Second and Third, and input chips with Remove keys" width="640">

```html
<div class="chips" role="group" aria-label="Show crew">
  <label class="chip"><input type="checkbox" name="show" value="medical" checked><span class="key">Medical</span></label>
  <label class="chip"><input type="checkbox" name="show" value="science"><span class="key">Science</span></label>
</div>
```

```html
<simar-chips label="Watch" type="choice" name="watch">
  <simar-chip value="first">First</simar-chip>
  <simar-chip value="second" checked>Second</simar-chip>
</simar-chips>
<simar-chips label="Send to" type="input"><simar-chip>Ellen Ripley</simar-chip></simar-chips>
```

#### Pagination

Page links in a `<nav>` with its own label. They are real links, so they work without JavaScript. The current page has `aria-current="page"` and stays latched; Previous and Next carry `rel="prev"` and `rel="next"`, and one that can't be used is `aria-disabled="true"`.

<img src="docs/screenshots/pagination.png" alt="Previous, pages 1 to 3, a gap, page 12 and Next, with page 2 current" width="640">

```html
<nav class="pagination" aria-label="Orders pages">
  <ul class="pagination__list">
    <li><a class="key" href="?page=1" rel="prev">Previous</a></li>
    <li><a class="key" href="?page=2" aria-label="Page 2, current page" aria-current="page">2</a></li>
    <li><a class="key" href="?page=3" rel="next">Next</a></li>
  </ul>
</nav>
```

#### Side menu

A tab on the edge of the screen that opens a panel beside it, for options or navigation that should be one press away without taking room. It is a disclosure, not a modal: the tab is a button with `aria-expanded` and `aria-controls`, Esc closes the panel and returns focus to the tab, and so does moving focus out of it. Without JavaScript the panel is just content in the page. `side-menu--start` puts it on the left edge, `side-menu--docked` keeps the panel open as a column from the xl breakpoint (75rem) up, and `data-close-on-select` closes it when a link inside is chosen. Open or close one from code with the `side-menu:open` and `side-menu:close` events. The demo page's contents list and settings are both side menus. Tokens: `--side-menu-radius`, `--side-menu-width`.

```html
<aside class="side-menu side-menu--end" data-side-menu aria-label="Options">
  <button type="button" class="key key--sq side-menu__toggle"
          aria-label="Options" aria-expanded="false" aria-controls="options">…</button>
  <div class="panel side-menu__panel" id="options">…</div>
</aside>
```

#### Table

A native `<table>` with a `<caption>` and `<th scope>`, in a `.table-wrap` that scrolls sideways on a narrow screen (the wrapper takes keyboard focus). `table--striped`, `table--hover`, and `data-sortable` with `data-sort` on headers for sorting: the script adds the buttons and keeps `aria-sort` on one column.

<img src="docs/screenshots/table.png" alt="A sortable table of orders with status badges" width="640">

```html
<div class="table-wrap" role="region" aria-labelledby="cap" tabindex="0">
  <table class="table table--hover" data-sortable>
    <caption id="cap">Recent orders</caption>
    <thead><tr><th scope="col" data-sort>Order</th><th scope="col" class="num" data-sort>Total</th></tr></thead>
    <tbody><tr><th scope="row">#1042</th><td class="num">$120.00</td></tr></tbody>
  </table>
</div>
```

#### Tabs

Write each tab as a headed section. Without JavaScript they stack under their headings; with it the headings become traditional tabs, close together and rounded on top, with the selected one joined to its panel, and one panel shows at a time. Left and Right arrows, Home and End move between tabs (the ARIA tabs pattern).

<img src="docs/screenshots/tabs.png" alt="A row of three tabs with the middle one selected, and its panel below" width="640">

```html
<simar-tabs label="Project">
  <simar-tab title="Overview">The summary.</simar-tab>
  <simar-tab title="Details" selected>The details.</simar-tab>
</simar-tabs>
```

#### Tooltips

Add `data-tooltip="Text"` to a button, link or radio key. It shows on mouse hover and on keyboard focus, Esc dismisses it, and you can move the pointer onto it (WCAG 1.4.13). Icon-only keys with an `aria-label` get theirs as a tooltip automatically; opt one out with `data-tooltip=""`.

<img src="docs/screenshots/tooltip.png" alt="A tooltip above a Save key" width="460">

```html
<button type="button" class="key" aria-label="Settings" data-tooltip="Settings">…</button>
<simar-button tooltip="Saves a copy to this device">Save</simar-button>
```

Keep the `aria-label` in the markup: a tooltip needs JavaScript, a label doesn't. The library warns if a control's only name is its tooltip.

#### Top navigation

The main places of a site, in a bar at the top of the page: the partner of bottom navigation. It is a native `<nav>` with its own label, an optional site name (`top-nav__brand`), a list of links drawn as keys and optional actions (`top-nav__actions`). The place you are on has `aria-current="page"` and stays latched. Token: `--top-nav-height`.

Below the md breakpoint the links fold behind a **hamburger key** that the script adds (`data-menu="lg"` picks another breakpoint, `always` folds at every width, `never` at none; `data-menu-label` renames the key). It is a disclosure named "Menu" (`aria-expanded`, `aria-controls`) and turns into an X while open. Esc closes it and returns focus to the key; choosing a link or tabbing past the last one closes it too. Without JavaScript there is no hamburger and the links wrap. Use an app bar instead for a title and actions that belong to one view.

<img src="docs/screenshots/top-nav.png" alt="A bar with the name Nostromo, links to Crew (current), Decks and Cargo and a Dock key; below it a folded bar with its hamburger menu open" width="640">

```html
<nav class="top-nav" aria-label="Main">
  <a class="top-nav__brand" href="/">Nostromo</a>
  <ul class="top-nav__list">
    <li><a class="key" href="/crew" aria-current="page">Crew</a></li>
    <li><a class="key" href="/decks">Decks</a></li>
  </ul>
</nav>
```

```html
<simar-top-nav label="Main" brand="Nostromo" href="/">
  <simar-link href="/crew" current>Crew</simar-link>
  <simar-link href="/decks">Decks</simar-link>
</simar-top-nav>
```

## Suggested flows

[`docs/flows.html`](docs/flows.html) puts the components together into four common journeys: **sign in** (a password you can reveal, a failed attempt as an alert), **checkout** (a wizard in four steps with a steps list), **onboarding** (a welcome that asks one thing at a time and can be skipped) and **empty and error pages** (not found, something went wrong, offline, no results). Each one is plain HTML first: it works with no script and submits as a normal form, and the script adds the steps and messages. `tests/flows.mjs` runs axe over the page in light and dark, at desktop and 320px, with JavaScript on and off, and drives the sign-in and checkout flows.

## Themes

All of the styling is a theme: the components describe structure and read their colors, fonts and shapes from tokens, so a new look is a change to values and never to the components. Color lives in one file in `scss/themes/` (`_default.scss`): the design tokens for light and dark, the highlight presets (`data-lit`, including the Material palette), the color of each button variant (`key--primary`, `--secondary`, `--success`, `--danger`, `--warning`, `--info`, `--light`, `--dark`) and whole-page palettes (`data-palette="indigo"`, `teal`, `rose`, `amber`, `forest`, `ocean`), which retint every surface and bring their own highlight and button colors. Shape and depth live in `scss/themes/_styles.scss` (see [Styles and design tokens](#styles-and-design-tokens)), so a style, a palette and a highlight combine freely.

## Styles and design tokens

Shape and depth are CSS custom properties, so a developer can change one thing without touching the rest. Set them on `:root` for the whole page, or on any element for just that part:

```css
:root { --radius: 8px; --radius-lg: 12px; --depth: 0.5; }   /* everything at once */
.card { --card-radius: 0; }                                  /* one component */
.sidebar { --radius: 20px; --ring-w: 2px; }                  /* one part of the page */
```

- **Global tokens:** `--radius` (controls), `--radius-lg` (surfaces), `--depth` (every soft shadow, 0 is none), `--fade` (every gradient, 0% is a flat color), `--travel` (how tall a key stands), `--bevel`, `--cap-drop`, `--cap-blur`, `--ring-w` and `--ring-mix` (an outline round everything), `--wall-ink`, `--wall-far-mix` and `--elev-*` (the shadow under panels).
- **Component tokens:** each component has its own radius (`--key-radius`, `--input-radius`, `--panel-radius`, `--card-radius`, `--sheet-radius`, `--menu-radius` and more, all listed on the demo page). If you don't set one, it falls back to the global radius.
- **Styles:** `data-style="basic | brutal | classic | crisp | deep | flat | line | round | soft"` on `<html>` or any element sets a whole bundle of these tokens. With no `data-style` you get `flat`. Colors stay with `data-theme`, `data-palette` and `data-lit`, so every style works in light and dark and with every palette. `basic` is plain, functional HTML: flat fills, a thin outline and a 2px radius. A new style is one more entry in `scss/themes/_styles.scss`.
- **Theme builder:** the demo page has sliders that change the main tokens on a preview, and a **Link color** choice, and gives you the CSS to copy.
- **Link color:** set `--link` to any color (`:root { --link: #3f51b5; }`) and links take it, made readable in light and dark the same way as the highlight's text. Without it, links follow the highlight. `--link-color` sets an exact color instead. The Style select in Page settings switches the whole page.

<img src="docs/screenshots/theme-builder.png" alt="Sliders for radius, depth, key height and outline width beside a preview of a key, a field and a card, with the generated CSS below" width="640">

## Light and dark

simar-ui follows the system setting. To choose, put `data-theme="dark"` or `data-theme="light"` on `<html>`, or on any element to theme just that part of the page. The demo has an **Appearance** dropdown (Auto, Light, Dark) in the top right; Auto is the default.

<img src="docs/screenshots/theme-control.png" alt="The Appearance dropdown, set to Auto" width="190">

The demo page's contents list floats in the left margin on wide screens, marking the section you're reading. Below 76rem it folds into an icon that floats on the left edge and opens a drawer (Esc closes it, and so does choosing a link). Without JavaScript it simply sits above the page. A matching settings icon on the right edge opens Theme, Highlight and Font once you've scrolled past the Page settings panel:

<img src="docs/screenshots/toc.png" alt="The floating table of contents" width="420">

### Highlight color

One value, `--lit`, recolors every lit part. Set it on any element, or pick a preset with `data-lit`.

<img src="docs/screenshots/themes.png" alt="The default green highlight, four presets and a custom color" width="460">

```html
<section data-lit="blue">…</section>
<div style="--lit: #ff4d6d">…</div>
```

Every color and size is a CSS custom property, so you can restyle without touching the source:

```css
:root {
  --lit: #ff4d6d;     /* highlight */
  --accent: #3b8cff;  /* the accent key */
  --radius: 10px;     /* key corners */
  --travel: 3px;      /* how tall keys stand */
}
```

## Configure with HTML

| Attribute | On | Effect |
| --- | --- | --- |
| `min` `max` `step` `value` `name` | range, date | Native meaning. `step` snaps the cap to each value |
| `data-marks` / `marks` | fader | Tick marks at every step, or `data-marks="5"` for five |
| `data-menu="lg"`, `"always"`, `"never"`, `data-menu-label` | top nav, app bar | When the links fold behind the Menu key (below md by default; an app bar needs `data-menu` to fold at all, and has no `never`), and the key's name |
| `data-distance` | D-pad | How far one press of an arrow moves, in px (40 by default) |
| `data-repeat`, `data-joystick` | D-pad | Repeat a held arrow every so many ms (120 by default); keep moving while the thumb is off center, up to so many px a second (240 by default) |
| `data-ticks`, `data-labels` | knob | Tick count, or labelled detents (click a label to jump to it) |
| `data-unit`, `data-prefix` | faders, knobs, ranges | Text around the readout |
| `data-lit="blue"`, `style="--lit:#ff4d6d"` | any element | Highlight color for it and everything inside |
| `data-theme="dark"` / `"light"` | any element | Force a theme; leave off to follow the system |
| `data-style="basic"`, `"brutal"`, `"classic"`, `"crisp"`, `"deep"`, `"flat"`, `"line"`, `"round"`, `"soft"` | any element | Shape and depth of every component; leave off for `flat` |
| `data-haptic="off"` | any element | Vibration: `on`, `off`, `tick`, `click`, `heavy`, or milliseconds like `10,30,10` |
| `data-months`, `data-max-span`, `data-first-day` | date range | Months shown, longest range in days, week start |
| `data-months`, `data-first-day` | calendar | Months shown, week start: 0 is Sunday, 1 is Monday |
| `data-event-check`, `data-event-delete` | calendar | A checkbox and a Delete key by each event in the dialog |
| `.calendar__events` | calendar | A list of `<li>` items, each with a `<time datetime>`: the calendar's events |
| `name="faq"` / `multiple` | accordion | Items open one at a time, or several at once |
| `data-paused` | spinner, loader (or an ancestor) | Freezes the loading motion |
| `data-tooltip="Text"` | button, link, radio key | A tooltip on hover and keyboard focus (Esc dismisses). On a tag: `tooltip="Text"` |
| `checked` `disabled` `indeterminate` | checkbox, switch | Native states; `data-indeterminate` sets the mixed state |
| `data-validate` | form | Show validation as messages in the page (see Validation) |
| `required`, `hint`, `error`, `reveal` | form-control tags | Required flag, hint text, error text, show/hide on a password |
| `nolines` / `nocopy` | code block | Leave off the line numbers or the copy button |
| `data-lit`, `data-palette="indigo"`, `data-font="serif"` | `<html>` or any element | Highlight color, whole-page theme (indigo, teal, rose, amber, forest, ocean) and fonts (sans, serif, both; system fonts by default) |
| `variant="ring"` / `spinner--ring` | spinner | ticks (default), ring, dots or bars |
| `data-tabs` | tabs wrapper | Turns headed sections into tabs |
| `data-sortable`, `data-sort` | table, header cells | Sortable columns with `aria-sort` |
| `data-autocomplete`, `list="id"` | text input | A themed suggestion list over a `<datalist>`; `data-autocomplete="first"` makes Enter take the top result |
| `data-dismissible` | alert | Adds a close button |
| `data-toast`, `data-toast-variant`, `data-duration` | button | Shows a toast when pressed; `SimarUI.toast(text, options)` does the same from script |
| `data-toast-action` | button | Adds an action key (such as Undo) to the toast; pressing it closes the toast and fires `toast:action` on the button. The toast stays until used or dismissed |
| `popovertarget`, `.menu__list` | dropdown menu | A native popover; the script adds the menu roles and keys |
| `select[data-picker]`, `option[data-icon]` | select | A themed list that can show an icon (`data-icon`) or moving artwork (`data-art`, see the spinner picker) beside each choice |

Haptics use the browser's Vibration API, so there is nothing to install. It works on Android browsers; iOS Safari doesn't support it and the calls are skipped. They are wired once for the whole page rather than per component: every button, summary and link drawn as a key clicks, radios, checkboxes and switches click when they change, selects tick, and range inputs (faders and knobs) tick as they move. `data-haptic` on any element changes or turns off everything inside it.

## Accessibility

Every control is a native element, so the keyboard, focus and screen-reader behavior comes from the browser, and the styling sits on top.

- **Keyboard:** everything is reachable and operable. Knobs and faders respond to the arrow keys, Home and End; the calendar has full arrow, Page Up/Down, Home and End navigation; Esc closes dialogs, the bottom sheet, the calendar, the time picker, the speed dial and an open swipe-list row (and returns focus to the key that opened it); the time picker's hours, minutes and AM or PM are native radio groups, so arrows move inside a group and Tab moves between groups.
- **Names:** a knob or fader is its `<input>` with a real `<label>`; icon-only keys need an `aria-label` (the tags take a `label` attribute).
- **Focus:** every stop shows a ring, in both themes, and is never hidden behind the floating buttons.
- **Color:** text meets WCAG AA (4.5:1) in light and dark and in every highlight preset, including on the gradient key caps and the dark readout screens. The preloader's fill and lit tick meet 3:1 against what's behind them.
- **No dragging or swiping required (WCAG 2.5.7, 2.5.1):** a click on a knob's ring, the groove of a two-handle range, or the arc of a rotary range sets the value; stepped knobs also jump when you click a label. A swipe-list row's actions open with a swipe (touch and pen only) or with its "Actions for ..." key; the bottom sheet's handle is decorative and closes by key, Esc or the backdrop; the carousel has Previous, Next and jump links; the D-pad's arrows are buttons, and the arrow keys work on them.
- **Reflow and target size:** no sideways scrolling down to 320px wide; every target is at least 24 by 24px.
- **Motion and contrast modes:** `prefers-reduced-motion` turns transitions and animation off (the preloader shows a still "busy" state). In `forced-colors` (Windows High Contrast) the controls drop their gradients and use only system colors, so the user's own theme decides.
- **Tooltips (WCAG 1.4.13):** dismissible with Esc, hoverable, persistent, shown on keyboard focus, linked with `aria-describedby`, and kept on screen at the page edge.
- **Code blocks:** line numbers are skipped by screen readers, can't be selected, and aren't copied; the block can be scrolled by keyboard.
- **ARIA patterns:** native elements first. Where none exists the component follows the WAI-ARIA Authoring Practices exactly: tabs (arrows, Home, End), menu button (arrows, letters, Esc, Tab), editable combobox for autocomplete (`aria-activedescendant`, a live count of suggestions) and select-only combobox for the picker. Alerts use `role="status"`, and errors `role="alert"`. Native disclosures (`<details>`) cover the accordion and the speed dial, and the swipe list's row key is a disclosure button (`aria-expanded`, `aria-controls`); the search bar is the native `<search>` landmark around a `type="search"` field; the time picker keeps the native `type="time"` field and adds a popover dialog of native radios. Closed popovers, dialogs, speed dials and swipe-list actions are out of the accessibility tree and the tab order.
- **Disabled controls** are held to 4.5:1 too, even though WCAG exempts them, so they stay readable in every theme.
- **Toasts (WCAG 2.2.1):** announced in a polite live region, paused while hovered or focused, dismissible by button or Esc.
- **Standard:** the target is WCAG 2.2 AA, 100%, which covers what the ADA, Section 508 and the DOJ's WCAG 2.1 AA rule point to. We say "tested against WCAG 2.2 AA", not "ADA compliant": that is a legal judgment this project can't make.

### Safeguards

- **While you build:** after the page is enhanced, `src/audit.js` checks for controls with no accessible name, unnamed dialogs, and scrolling code blocks that keyboard users can't reach. Each problem is logged (`[simar-ui] accessibility: ...`), marked with `data-a11y-issue`, and outlined in dashed red on localhost, `file:` pages, or with `?a11y` in the URL. Call `SimarUI.audit()` to run it again.
- **Before you ship:** `npm run test:a11y` runs, in both light and dark:
  - the [axe](https://github.com/dequelabs/axe-core) engine, with every rule on, over the demo in each state (JS on and off, calendar open, dialog and confirmation open, bottom sheet, time picker, speed dial and a swipe-list row open);
  - a contrast check across every gradient and highlight preset (axe can't do gradients);
  - WCAG 2.2 checks for 320px reflow, target size, reduced motion, forced colors, click-only alternatives to dragging, non-text contrast and the accessibility tree (roles, names and states of the search bar, time picker, speed dial, swipe list, chips and bottom sheet included);
  - a keyboard pass that tabs through every control and checks the focus ring is actually on screen and not hidden behind a floating button;
  - the same checks with every highlight color, every whole-page palette, the font choices, and states such as menus, suggestions and toasts showing;
  - behavior tests for tabs, the menu, autocomplete, sortable tables, the contents drawer, the settings tab, header search, pagination, breadcrumbs, media, cards and button groups, and a responsive grid test at phone, tablet and desktop widths;
  - an app test that serves the page, checks the manifest and icons and the service worker, and loads the page with the network off.
  - a rules test (`tests/rules.mjs`) that keeps the library agnostic: no runtime dependencies, no imports from outside `src/`, no framework code, no network requests, no storage, one global, plain built scripts and a stylesheet that loads nothing else. It also checks that every component has the same options: a contents link, a README entry and, if it has a script, its Custom build options;
  - a flows test (`tests/flows.mjs`) that runs axe over the suggested flows and drives the sign-in and checkout journeys;
  - a custom build test (`tests/parts.mjs`). It checks that every component is built and offered. It runs the core with each part on its own, and checks that the core with every part enhances the demo exactly as the whole script does. It drives the Custom build form by keyboard (all off to start; Select all on, off and mixed; the size line; the downloaded file's contents, which must also run). It checks that every component has its box or a "Works without JS" note, that the boxes by each demo stay in step with the form, and that components sharing a part (the dialog's three) show a dash while another pick has put the part in the build, and that the floating Download key appears, downloads by keyboard and reports in a toast. It also checks the error message, 320px and the no-JavaScript fallback. The keyboard pass runs with that key showing.

  `npm run test:firefox` and `npm run test:webkit` run the cross-browser smoke test (`tests/browsers.mjs`); they are not part of `npm test` because they need Firefox installed and Playwright's WebKit (`PLAYWRIGHT_DIR`).

  `npm test` builds first; `npm publish` runs it automatically.
- **The tests can fail.** `SABOTAGE=1 node tests/keyboard.mjs` strips the focus rings and the run must exit non-zero.
- **If a check fails, fix the page. Do not switch the rule off.**

What automation can't cover, and you should test by hand: a real finger on the swipe list (the test sends touch pointer events from the browser), what real screen readers (VoiceOver, NVDA, TalkBack) actually announce (Chrome's automation interface can't show `aria-valuetext`, so the stepped knobs' labels in particular need a listen), touch and switch access, and Safari itself. Firefox and Safari's engine (WebKit) get the axe run and the key behaviors by keyboard (see Browser support); they do not get the full suite.

## Offline and installable

The demo and docs page is a small web app: a [manifest](manifest.webmanifest) with the app icons (192, 512 and a maskable one, made from the logo with `npm run icons`) and a service worker (`sw.js`). Served over https (or localhost) it works offline, and a browser can install it. When a new version has been fetched in the background, the page says so and offers a reload. The library in `dist/` does not need any of this. When you change the version in `package.json`, change `VERSION` in `sw.js` too; a test checks they match.

## Without JavaScript

Keys, radio keys, the accordion, the progress bar, and the dialog (via `command="show-modal"`) are CSS and HTML only. Faders, knobs and date fields fall back to their native inputs, styled as plain faders. `html[data-js="on"]` is set when the script runs, so your own CSS can tell the two cases apart. The demo's **Turn JS off** button shows exactly how it downgrades.

<img src="docs/screenshots/no-js.png" alt="Faders and knobs with JavaScript off, shown as plain styled faders" width="640">

In Windows High Contrast the controls use system colors:

<img src="docs/screenshots/forced-colors.png" alt="The controls in forced-colors mode" width="640">

## Browser support

Recent evergreen browsers. simar-ui uses modern CSS (`color-mix()`, `:has()`, `@property`, the Popover API) and degrades where it can: no animated key fades without `@property`, no `command` invokers in older browsers (a small fallback opens dialogs). Where it has been tested (2026-10-30):

| Browser | What ran | Result |
|---|---|---|
| Chrome | the full suite (`npm test`: axe, contrast, WCAG 2.2, keyboard and focus rings in light and dark, the flows) | passes |
| Edge 142 | the full suite (`CHROME_PATH="/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" npm run test:a11y`) | passes |
| Firefox 159 | the smoke test (`npm run test:firefox`): axe on the demo and the flows, light and dark, phone and desktop, the script blocked; the dialog, bottom sheet, speed dial, date range, time picker, dropdown menu, suggestions, swipe list, search bar and wizard by keyboard; the Custom build form, the boxes by each demo and the floating Download key (by keyboard, including a real download); Tab order and focus rings; reflow at 320px | passes |
| WebKit 27.2 (the engine inside Safari, in Playwright's build) | the same smoke test (`npm run test:webkit`) | passes. This engine has no `command` invokers, so the small `data-dialog-open` fallback opens the dialogs |

The smoke test is not the whole suite: the full suite leans on Chrome's automation (pixel focus checks, the accessibility tree), so Firefox and WebKit get the axe run and the key behaviors instead. **Not tested:** Safari itself (Playwright's WebKit is the same engine, not the browser; automating Safari needs "Allow remote automation" switched on in its Developer settings), older versions of any of these, and real touch devices.

## Build

The library is SCSS (`scss/`) and JavaScript (`src/`): a core and one part per component, which `src/simar-ui.js` joins into the whole script. Compiled files are committed in `dist/` so the demo and CDN work without a build.

```sh
npm install
npm run build          # css, js, the parts for custom builds, demo css
npm run check          # build plus the repo rules (agnostic, same options for every component): seconds
npm run dev            # watch the SCSS
npm run serve          # http://localhost:8000
npm test               # build, the repo rules, then every accessibility check
npm run screenshots    # regenerate docs/screenshots
```

`npm install` also turns on the git hooks in `.githooks/`: each commit runs `npm run check` (and makes sure the rebuilt `dist/` is staged), and each push runs the whole `npm test`. See CONTRIBUTING.md.

```
scss/       simar-ui.scss (library), docs.scss (demo page only)
src/        simar-ui.js (the whole script), core.js, core-small.js, shared.js (what both cores use), components/ (one part each), tags.js, audit.js, icons.svg
dist/       built css, js, icon sprite; parts/ for custom builds
scripts/    build-parts.mjs, hooks.mjs, screenshots, icons
.githooks/  pre-commit (npm run check), pre-push (npm test)
docs/       demo-only scripts and styles, themes.html, screenshots
tests/      accessibility tests
index.html  the demo and documentation page
```

## Roadmap

Next: a Material set (bottom navigation, top app bar, bottom sheet, chips, search bar, time picker), suggested flows, more chart types, avatar, skeleton loader, empty state, popover variants, rating, tree view, file dropzone. Also planned: a review of edge cases (right-to-left text, print, very long words, high zoom), a naming audit so every class and token follows one vocabulary, spacing and sizing utilities, fallbacks for older browsers, and a periodic check that each component still matches its spec.

## Contributing

Contributions are welcome, and every change to the library has to come with tests at the same standard as the rest of the project (a check enforces it on pull requests). See [CONTRIBUTING.md](CONTRIBUTING.md).

## How it's made

simar-ui is designed and directed by Chris Simari and built with AI assistance (Claude, by Anthropic). Chris chose the look, the scope and the rules, and reviewed the work as it went. The accessibility, keyboard, contrast and layout claims in this README are backed by the tests in `tests/`, which run on every build, so they don't depend on who or what wrote the code. If you find something wrong, please [open an issue](https://github.com/roboteight/simar-ui/issues).

## License

Copyright &copy; 2026 [Chris Simari](https://chrissimari.com/projects/simar-ui). [MIT](LICENSE), free for any use. Icons are from [Lucide](https://lucide.dev) (ISC), see [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
