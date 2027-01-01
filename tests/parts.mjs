// The custom build: the core and the parts in dist/parts/, and the docs page's Custom build form.
//   1. Every component in src/components/ is built, listed in the manifest, and offered on the page.
//   2. The core plus each single part runs on the docs page with no errors, and enhances something.
//   3. The core plus every part enhances the page exactly as the whole script does.
//   4. The small core runs every part but toast, only where init() is called, with none of the page-wide extras.
//   5. The form: all parts start off; Select all (by keyboard) picks every part and clears them again,
//      and is mixed when only some are picked; the size line follows; Download makes one file of the
//      core and the picked parts, which runs; without JavaScript the form is hidden and the link stays.
//   node tests/parts.mjs          (run `npm run build` first; set CHROME_PATH if Chrome is elsewhere)

import puppeteer from 'puppeteer-core';
import { createServer } from 'node:http';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
let failed = 0;
const pass = (m) => console.log(`  ✓ ${m}`);
const fail = (m) => { failed++; console.log(`  ✗ ${m}`); };
const check = (ok, good, bad = good) => (ok ? pass(good) : fail(bad));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

console.log('Custom build: the parts');
const ids = readdirSync(path.join(root, 'src/components')).filter((f) => f.endsWith('.js')).map((f) => f.slice(0, -3)).sort();
const manifest = JSON.parse(readFileSync(path.join(root, 'dist/parts/manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const html = readFileSync(path.join(root, 'index.html'), 'utf8');
const offered = [...html.matchAll(/<input type="checkbox" name="part" value="([^"]+)">/g)].map((m) => m[1]).sort();
const listed = Object.keys(manifest.parts).filter((id) => id !== 'core').sort();
check(JSON.stringify(listed) === JSON.stringify(ids), `the manifest lists all ${ids.length} parts`, `manifest parts ${listed} differ from src/components ${ids}`);
check(JSON.stringify(offered) === JSON.stringify(ids), `the page offers every part, once each`, `page offers ${offered}, src/components has ${ids}`);
const order = JSON.parse(readFileSync(path.join(root, 'src/shared.js'), 'utf8').match(/^const ORDER = (\[[^\]]*\]);$/m)[1].replace(/'/g, '"').replace(/,\s*\]/, ']')).sort();
check(JSON.stringify(order) === JSON.stringify(ids), 'ORDER in src/shared.js names every part once', `ORDER ${order} differs from src/components ${ids}`);
const imported = [...readFileSync(path.join(root, 'src/simar-ui.js'), 'utf8').matchAll(/^import '\.\/components\/([^']+)\.js';$/gm)].map((m) => m[1]).sort();
check(JSON.stringify(imported) === JSON.stringify(ids), 'src/simar-ui.js imports every part', `simar-ui.js imports ${imported}, src/components has ${ids}`);
const missing = ['core', ...ids].filter((id) => !existsSync(path.join(root, `dist/parts/${id}.min.js`)));
check(!missing.length, 'every part is built', `not built: ${missing}`);
check(manifest.version === pkg.version, `the manifest is for this version (${pkg.version})`, `manifest version ${manifest.version}, package ${pkg.version}`);
const part = (id) => readFileSync(path.join(root, `dist/parts/${id}.min.js`), 'utf8');

// The docs page, served, with dist/simar-ui.js swapped for whatever a test asks for.
let swap = null;
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (swap !== null && pathname === '/dist/simar-ui.js') { res.writeHead(200, { 'content-type': 'text/javascript' }).end(swap); return; }
  let file = path.join(root, pathname);
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

// The docs page also loads Chartist and Leaflet styles from a CDN and map tiles from OpenStreetMap. This test counts
// what each part enhances and needs none of them, so every host but the local server fails at once: a slow remote
// server can't stall a page load past its timeout.
const REMOTE_OFF = '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1';
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox', REMOTE_OFF] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 900 });
let errors = [];
page.on('pageerror', (e) => errors.push(e.message));

// What the script did to the page: controls claimed, tooltips made, tags left unexpanded.
const open = async (script, query = '', waitUntil = 'networkidle0') => {
  swap = script;
  errors = [];
  await page.goto(url + query, { waitUntil });
  // Smooth scrolling can make a click land mid-scroll, on the box above or below the one meant.
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  await wait(300);
  return page.evaluate(() => ({
    claimed: document.querySelectorAll('[data-simar]').length,
    tips: document.querySelectorAll('.tooltip[role="tooltip"]').length,
    tags: [...document.querySelectorAll('*')].filter((n) => n.localName.startsWith('simar-')).length,
    js: document.documentElement.dataset.js,
  }));
};

console.log('\nCustom build: each part on its own');
const tagsOnly = await open(`${part('core')}\n${part('tags')}`);
check(!errors.length && tagsOnly.js === 'on' && tagsOnly.tags === 0, 'the core with the tags part runs and expands every tag', `core + tags: ${errors.join('; ') || JSON.stringify(tagsOnly)}`);
const lazy = [];
const claimedWith = {}; // how many controls each part claims, to compare the small core with
for (const id of ids.filter((id) => id !== 'tags')) {
  const result = await open(`${part('core')}\n${part('tags')}\n${part(id)}`);
  claimedWith[id] = result.claimed;
  if (errors.length) fail(`${id}: ${errors.join('; ')}`);
  else if (result.claimed <= tagsOnly.claimed) lazy.push(id);
}
check(!lazy.length, `each of the other ${ids.length - 1} parts runs with only the core and enhances its own markup`, `these parts ran but enhanced nothing: ${lazy}`);

console.log('\nThe small core');
const smallCore = part('core-small');
let consoleErrors = [];
const onConsole = (m) => { if (m.text().startsWith('[simar-ui]')) consoleErrors.push(`${m.type()}: ${m.text()}`); };
page.on('console', onConsole);
check(manifest.coreSmall === Buffer.byteLength(smallCore) && smallCore.length < 3000 && smallCore.length * 4 < part('core').length, `it is ${smallCore.length} bytes, under a quarter of the full core`, `small core is ${smallCore.length} bytes, manifest says ${manifest.coreSmall}`);
// Nothing happens until init() is called, and then only inside the element it is given.
const scoped = await open(`${smallCore}\n${part('tags')}\n${part('fader')}`);
check(!errors.length && scoped.claimed === 0 && scoped.tips === 0, 'it does not start itself', `small core at load: ${errors.join('; ')} ${JSON.stringify(scoped)}`);
const only = await page.evaluate(() => {
  const box = document.createElement('div');
  box.innerHTML = '<input class="fader" type="range" aria-label="Volume"><button type="button" class="key" aria-label="Call Ripley" data-tooltip="Call Ripley"></button>';
  document.body.append(box);
  let buzzed = 0;
  Object.defineProperty(navigator, 'vibrate', { value: () => { buzzed++; return true; }, configurable: true });
  window.SimarUI.init(box);
  box.querySelector('button').click();
  return { inside: box.querySelectorAll('[data-simar]').length, all: document.querySelectorAll('[data-simar]').length, tips: document.querySelectorAll('.tooltip').length, buzzed, api: Object.keys(window.SimarUI).join() };
});
check(only.inside === 1 && only.all === 1 && !only.tips && !only.buzzed && only.api === 'init,internal', 'init(element) enhances that element and nothing else, with no tooltips or vibration', `small core scope: ${JSON.stringify(only)}`);
// A part that arrives after init() waits for the next init() instead of searching the whole page.
const lateSmall = await page.evaluate((code) => {
  const s = document.createElement('script');
  s.textContent = code;
  document.body.append(s);
  const before = document.querySelectorAll('.knob[data-simar], [data-simar] .knob').length + document.querySelectorAll('[data-simar]').length;
  window.SimarUI.init();
  return { before, after: document.querySelectorAll('[data-simar]').length };
}, part('knob'));
check(lateSmall.before === 1 && lateSmall.after > 1, 'a part added later waits for the next init()', `late part: ${JSON.stringify(lateSmall)}`);
// Every part, on the whole docs page: the same controls claimed as with the full core, and each key it draws has a name.
const claimedNow = () => page.evaluate(() => { window.SimarUI.init(); return { claimed: document.querySelectorAll('[data-simar]').length, unnamed: [...document.querySelectorAll('button')].filter((n) => !n.textContent.trim() && !n.getAttribute('aria-label') && !n.getAttribute('aria-labelledby')).length }; });
const different = [];
for (const id of ids.filter((name) => name !== 'tags' && name !== 'toast')) {
  consoleErrors = [];
  await open(`${smallCore}\n${part('tags')}\n${part(id)}`, '', 'load'); // nothing runs until init(), so there is no need to wait for quiet
  const result = await claimedNow();
  if (errors.length || consoleErrors.length || result.unnamed || result.claimed !== claimedWith[id]) different.push(`${id}: ${JSON.stringify(result)} against ${claimedWith[id]} ${[...errors, ...consoleErrors].join('; ')}`);
}
check(!different.length, `each of the other ${ids.length - 2} parts works with it and enhances what it does with the full core, and every key is named`, `with the small core: ${different.join('; ')}`);
consoleErrors = [];
await open(`${smallCore}\n${part('toast')}\n${part('fader')}`);
const afterToast = await claimedNow();
check(!errors.length && consoleErrors.length === 1 && /toast part needs the full core/.test(consoleErrors[0]) && afterToast.claimed > 1, 'the toast part says it needs the full core, and the parts after it still run', `toast: ${JSON.stringify([errors, consoleErrors, afterToast])}`);
// The calendar and the date range still open and change month without tooltips.
await open(`${smallCore}\n${part('daterange')}`);
const month = await page.evaluate(async () => {
  window.SimarUI.init();
  const pop = document.querySelector('[data-daterange] [popover]');
  pop.showPopover();
  await new Promise((r) => setTimeout(r, 200));
  const was = pop.querySelector('.cal__title').textContent;
  pop.querySelector('[data-nav="1"]').click();
  return { was, now: pop.querySelector('.cal__title').textContent, focus: document.activeElement.dataset.nav };
});
check(!errors.length && month.was !== month.now && month.focus === '1', 'the date range changes month and keeps focus on its key', `date range: ${errors.join('; ')} ${JSON.stringify(month)}`);
// Two cores: whichever came first stays, or says what is lost. A missing icon is named once.
const bare = await page.evaluate(async (small, full, search) => {
  const run = async (scripts, body = '') => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const said = [];
    for (const type of ['error', 'warn']) frame.contentWindow.console[type] = (text) => said.push(String(text));
    frame.contentDocument.body.innerHTML = body;
    for (const code of scripts) { const s = frame.contentDocument.createElement('script'); s.textContent = code; frame.contentDocument.body.append(s); }
    const small = !!frame.contentWindow.SimarUI.internal.small;
    const js = [frame.contentDocument.documentElement.dataset.js];
    frame.contentWindow.SimarUI.init();
    js.push(frame.contentDocument.documentElement.dataset.js);
    await new Promise((r) => setTimeout(r, 50));
    frame.remove();
    return { small, said, js };
  };
  const field = '<div class="timepicker" data-timepicker><input class="input" type="time" aria-label="Call Laurie Strode at"></div>';
  return { smallSecond: await run([full, small]), fullSecond: await run([small, full]), icons: await run([small, search], field + field) };
}, smallCore, part('core'), part('timepicker'));
check(!bare.smallSecond.small && /already on this page/.test(bare.smallSecond.said.join()) && /Load one core/.test(bare.fullSecond.said.join()), 'loading both cores is reported in the console', `two cores: ${JSON.stringify(bare)}`);
check(!bare.icons.js[0] && bare.icons.js[1] === 'on', 'the page is marked as having JavaScript only once init() has run', `data-js: ${bare.icons.js}`);
check(bare.icons.said.length === 1 && /no icon "i-clock"/.test(bare.icons.said[0]), 'an icon the page lacks is named in the console, once', `icons: ${JSON.stringify(bare.icons)}`);
page.off('console', onConsole);

console.log('\nCustom build: no part needs another');
// Each demo section, run with only its own parts (from the form's map in docs/custom-build.js), must come out
// exactly as it does with the whole script. If a part ever starts to depend on another, its section differs
// here, and the form would have to pick the other part too. Two sections hold other components on purpose:
// the tags demo writes faders, knobs, ranges and a date range, and the dialog demo has a fader inside it.
const sectionsOf = Function(`return ${readFileSync(path.join(root, 'docs/custom-build.js'), 'utf8').match(/const SECTIONS = (\{[\s\S]*?\});/)[1]}`)();
const NESTED = { tags: ['fader', 'range', 'range-knob', 'knob', 'daterange'], dialogs: ['fader'] };
const partsIn = {};
for (const [id, sections] of Object.entries(sectionsOf)) for (const s of sections) (partsIn[s] ??= new Set(['code', 'tags', ...(NESTED[s] ?? [])])).add(id); // code: every section's HTML snippet
const sectionShape = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('main section[aria-labelledby]')].map((s) => [
  s.getAttribute('aria-labelledby'),
  [...s.querySelectorAll('*')].filter((n) => !n.closest('.custom-build__pick')).map((n) => `${n.localName}[${[...n.attributes].map((a) => `${a.name}=${a.value.replace(/\d+/g, '#')}`).sort()}]`).join('|'),
])));
await open(null);
const wholeShape = await sectionShape();
const leaning = [];
for (const [section, parts] of Object.entries(partsIn)) {
  await open(['core', ...parts].map(part).join('\n'));
  if (errors.length || (await sectionShape())[section] !== wholeShape[section]) leaning.push(`${section} (${[...parts]})`);
}
check(!leaning.length, `all ${Object.keys(partsIn).length} demo sections work with only their own parts, as with the whole script`, `these sections need more than their own parts: ${leaning.join('; ')}`);

console.log('\nCustom build: every part matches the whole script');
const whole = await open(null);
const everything = await open(['core', ...ids].map(part).join('\n'));
check(!errors.length && JSON.stringify(whole) === JSON.stringify(everything), `the core and all parts enhance the page as the whole script does (${whole.claimed} controls, ${whole.tips} tooltips)`, `whole ${JSON.stringify(whole)} vs parts ${JSON.stringify(everything)} ${errors.join('; ')}`);
// Parts loaded in separate scripts, after the page has started, are run as they arrive.
const late = await page.evaluate(async (core, fader) => {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.open();
  doc.write(`<!doctype html><input class="fader" type="range" aria-label="Volume"><script>${core}<\/script>`);
  doc.close();
  await new Promise((r) => setTimeout(r, 50));
  const before = doc.querySelector('.fader').hasAttribute('data-simar');
  const s = doc.createElement('script');
  s.textContent = fader;
  doc.body.append(s);
  const after = doc.querySelector('.fader').hasAttribute('data-simar');
  frame.remove();
  return { before, after };
}, part('core'), part('fader'));
check(!late.before && late.after, 'a part loaded after the page has started is run straight away', `late part: ${JSON.stringify(late)}`);

// The parts with a list share its placement (src/place-list.js), each in its own copy: alone with the core, a list must
// still fit a short window and follow its button or field when the page scrolls.
const unplaced = [];
for (const [id, anchor, list] of [['menu', '#menu-demo-button', '#menu-demo'], ['suggest', '#ac-country', '.suggest:popover-open'], ['picker', '.field:has(#si-appearance) .picker__button', '.picker__list:popover-open']]) {
  await open(`${part('core')}\n${part('tags')}\n${part(id)}`);
  await page.setViewport({ width: 640, height: 320 });
  await page.$eval(anchor, (n) => { n.scrollIntoView({ block: 'center', behavior: 'instant' }); n.focus({ preventScroll: true }); });
  await page.keyboard.press('ArrowDown');
  await wait(150);
  const where = () => page.evaluate((a, l) => { const x = document.querySelector(a).getBoundingClientRect(), y = document.querySelector(l)?.getBoundingClientRect(); return { y: Math.round(x.top), gap: y && Math.round(y.top >= x.bottom ? y.top - x.bottom : x.top - y.bottom), fits: !!y?.height && y.top >= 0 && y.bottom <= innerHeight }; }, anchor, list);
  const was = await where();
  await page.evaluate(() => scrollBy({ top: 30, behavior: 'instant' }));
  await wait(150);
  const now = await where();
  if (errors.length || !was.fits || !now.fits || was.gap !== 4 || now.gap !== 4 || was.y === now.y) unplaced.push(`${id} ${JSON.stringify([was, now])} ${errors.join('; ')}`);
}
await page.setViewport({ width: 1280, height: 900 });
check(!unplaced.length, 'the menu, suggestions and picker parts each place their list with only the core', `list placement: ${unplaced.join('; ')}`);

console.log('\nCustom build: the form');
await open(null);
const form = () => page.evaluate(() => {
  const boxes = [...document.querySelectorAll('#custom-build-form input[name="part"]')];
  const all = document.querySelector('#custom-build-form .checklist__all input');
  return {
    checked: boxes.filter((b) => b.checked).length, total: boxes.length,
    all: all && { checked: all.checked, mixed: all.indeterminate, focused: document.activeElement === all, name: all.labels[0]?.textContent.trim() },
    status: document.querySelector('#custom-build-form .checklist__status')?.textContent,
    size: document.getElementById('custom-build-size').textContent,
    visible: !!document.getElementById('custom-build-form').getClientRects().length,
  };
});
let state = await form();
check(state.visible && state.total === ids.length && state.checked === 0 && state.all && !state.all.checked && !state.all.mixed,
  `every part starts off (0 of ${state.total})`, `start: ${JSON.stringify(state)}`);
check(state.size === `Core only: ${(manifest.parts.core / 1000).toFixed(1)} kB minified (the whole script is ${(manifest.whole / 1000).toFixed(1)} kB).`, `the size line says ${state.size}`, `size line: ${state.size}`);

// Select all, by keyboard: Tab to it from the link before the form, then Space.
await page.focus('#custom-build ~ .note a[download]');
await page.keyboard.press('Tab');
state = await form();
check(state.all.focused && state.all.name === 'Select all', 'Tab from the whole-script link reaches Select all', `focus after Tab: ${JSON.stringify(state.all)}`);
await page.keyboard.press('Space');
state = await form();
check(state.checked === ids.length && state.all.checked && !state.all.mixed && state.status === `${ids.length} of ${ids.length} parts chosen`, `Space on Select all picks every part (${state.status})`, `after Select all: ${JSON.stringify(state)}`);
await page.keyboard.press('Space');
state = await form();
check(state.checked === 0 && !state.all.checked && !state.all.mixed, 'Space again clears them all', `after clearing: ${JSON.stringify(state)}`);

// Pick two by keyboard: Tab onto the first part, Space, then on to the next and Space.
await page.keyboard.press('Tab');
await page.keyboard.press('Space');
await page.focus('#custom-build-form input[value="fader"]');
await page.keyboard.press('Space');
state = await form();
const expected = manifest.parts.core + manifest.parts.tags + manifest.parts.fader;
check(state.checked === 2 && state.all.mixed && !state.all.checked && state.size.startsWith(`Core and 2 parts: ${(expected / 1000).toFixed(1)} kB`), `two picked: Select all is mixed and the size line says ${state.size}`, `two picked: ${JSON.stringify(state)}`);

// Download: catch the file the form makes instead of saving it.
await page.evaluate(() => {
  window.caught = null;
  HTMLAnchorElement.prototype.click = function click() {
    const name = this.download;
    window.caught = fetch(this.href).then((r) => r.text()).then((text) => ({ name, text }));
  };
});
await page.focus('#custom-build-form button[type="submit"]');
await page.keyboard.press('Enter');
await wait(500);
const file = await page.evaluate(() => window.caught);
const done = await page.evaluate(() => document.getElementById('custom-build-done').textContent);
check(file?.name === `simar-ui-${pkg.version}-custom.min.js`, `Download (Enter) makes ${file?.name}`, `download name: ${file?.name}`);
check(file?.text.startsWith(`/*! simar-ui ${pkg.version} custom build: core, tags, fader. MIT License.`) && file.text.includes(part('fader')) && file.text.includes(part('core')) && !file.text.includes(part('knob')),
  'the file is the core and the two picked parts, with a header naming them', `file header: ${file?.text.slice(0, 120)}`);
check(done.startsWith(`Downloaded simar-ui-${pkg.version}-custom.min.js: core and 2 parts`), `the status says "${done}"`, `status: ${done}`);
const built = await open(file.text);
check(!errors.length && built.js === 'on' && built.tags === 0 && built.claimed > tagsOnly.claimed, 'the downloaded file runs: tags expand and faders are enhanced', `downloaded file: ${errors.join('; ') || JSON.stringify(built)}`);

// A failed fetch says what happened and what to do.
await open(null);
await page.setRequestInterception(true);
const block = (req) => (req.url().includes('/dist/parts/') && req.url().endsWith('.min.js') ? req.abort() : req.continue());
page.on('request', block);
await page.click('#custom-build-form button[type="submit"]');
await wait(300);
const problem = await page.evaluate(() => { const p = document.getElementById('custom-build-error'); return { text: p.textContent, role: p.getAttribute('role') }; });
check(problem.role === 'alert' && problem.text.includes('Check your connection'), 'a failed download is announced and says what to do', `error: ${JSON.stringify(problem)}`);
page.off('request', block);
await page.setRequestInterception(false);

console.log('\nCustom build: the boxes by each demo, and the floating Download key');
await open(null);
const demo = () => page.evaluate(() => {
  const boxes = [...document.querySelectorAll('input[data-part]')];
  const fab = document.getElementById('custom-build-fab');
  return {
    count: boxes.length,
    parts: [...new Set(boxes.map((b) => b.dataset.part))].sort(),
    checked: boxes.filter((b) => b.checked).map((b) => b.dataset.part),
    mixed: boxes.filter((b) => b.indeterminate).map((b) => b.closest('section').getAttribute('aria-labelledby')),
    named: boxes.every((b) => /^Add .+ to custom build$/.test(b.labels[0]?.textContent.trim()) && b.closest('section[aria-labelledby]')),
    beside: boxes.every((b) => b.closest('.custom-build__row')?.querySelector(':scope > .snippet > summary') && b.dataset.tooltip === b.labels[0].textContent.trim()),
    form: [...document.querySelectorAll('#custom-build-form input[name="part"]:checked')].map((b) => b.value),
    fab: !fab.hidden && !!fab.getClientRects().length, fabName: fab.querySelector('button').textContent.trim(),
  };
});
let shown = await demo();
const components = Object.values(sectionsOf).flat().length; // one box for each section a part serves
check(JSON.stringify(shown.parts) === JSON.stringify(ids) && shown.count === components && shown.named && shown.beside, `every scripted component has one "Add … to custom build" box, beside its demo's HTML key, with its name as a tooltip (${shown.count} boxes for ${ids.length} parts)`, `demo boxes: ${JSON.stringify(shown)}`);
// Every component in Content, Forms and Components has a box or, with no script of its own, a note saying so.
const cover = await page.evaluate(() => {
  const groups = [...document.querySelectorAll('h2.group')];
  const groupOf = (s) => groups.filter((h) => h.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING).pop()?.id;
  return [...document.querySelectorAll('main section[aria-labelledby]')].filter((s) => s.querySelector(':scope > h3[id]') && ['content', 'forms', 'components'].includes(groupOf(s))).map((s) => ({
    id: s.getAttribute('aria-labelledby'),
    boxes: s.querySelectorAll('input[data-part]').length,
    notes: [...s.querySelectorAll('.custom-build__note')].filter((n) => n.closest('.custom-build__row')?.querySelector(':scope > .snippet > summary') && !n.querySelector('a, button, input')).map((n) => n.textContent),
  }));
});
const uncovered = cover.filter((c) => (c.boxes > 0) === (c.notes.length > 0) || c.notes.length > 1);
check(!uncovered.length, `each of the ${cover.length} components has its box, or one note by its HTML key (${cover.filter((c) => c.notes[0] === 'Works without JS').length} say "Works without JS")`, `no box or note, or both: ${JSON.stringify(uncovered)}`);
check(!shown.checked.length && !shown.fab, 'they all start off, and the Download key is not shown', `start: ${JSON.stringify(shown)}`);
// By keyboard, on the knob's demo: Space checks the same part in the form, and the Download key appears.
await page.focus('input[data-part="knob"]');
await page.keyboard.press('Space');
shown = await demo();
state = await form();
check(JSON.stringify(shown.form) === '["knob"]' && state.status === `1 of ${ids.length} parts chosen` && shown.fab && shown.fabName === 'Download build (1 part)',
  `Space on the knob demo's box picks Knob in the form (${state.status}) and shows "${shown.fabName}"`, `after the demo box: ${JSON.stringify(shown)} ${state.status}`);
// A part's box in the form and its box by the demo are the same choice, both ways.
await page.click('#custom-build-form input[value="calendar"]');
shown = await demo();
check(shown.checked.join() === 'knob,calendar' || shown.checked.sort().join() === 'calendar,knob', 'checking Calendar in the form checks its box by the Calendar demo', `calendar box: ${JSON.stringify(shown.checked)}`);
await page.click('section[aria-labelledby="calendars"] input[data-part="calendar"]');
shown = await demo();
check(!shown.form.includes('calendar') && !shown.checked.includes('calendar'), 'unchecking it by the demo clears it in the form', `after unchecking: ${JSON.stringify(shown)}`);
// A part that serves several components: picking one puts the script in the build, and the others show a dash.
const dialogBoxes = () => page.evaluate(() => Object.fromEntries(['dialogs', 'confirms', 'bottom-sheets'].map((id) => {
  const b = document.querySelector(`section[aria-labelledby="${id}"] input[data-part="dialog"]`);
  return [id, b.checked ? 'checked' : b.indeterminate ? 'mixed' : 'off'];
})));
await page.focus('section[aria-labelledby="bottom-sheets"] input[data-part="dialog"]');
await page.keyboard.press('Space');
let dlg = await dialogBoxes();
shown = await demo();
check(dlg['bottom-sheets'] === 'checked' && dlg.dialogs === 'mixed' && dlg.confirms === 'mixed' && shown.form.includes('dialog'), 'picking Bottom sheet adds the dialog part; Dialog and Confirmation dialog show a dash (already in the build)', `after Bottom sheet: ${JSON.stringify(dlg)} ${shown.form}`);
await page.click('section[aria-labelledby="dialogs"] input[data-part="dialog"]');
await page.click('section[aria-labelledby="bottom-sheets"] input[data-part="dialog"]');
dlg = await dialogBoxes();
shown = await demo();
check(dlg.dialogs === 'checked' && dlg['bottom-sheets'] === 'mixed' && shown.form.includes('dialog'), 'unpicking Bottom sheet keeps the part while Dialog needs it, and leaves a dash', `after unpicking: ${JSON.stringify(dlg)} ${shown.form}`);
await page.click('section[aria-labelledby="dialogs"] input[data-part="dialog"]');
dlg = await dialogBoxes();
shown = await demo();
check(Object.values(dlg).every((v) => v === 'off') && !shown.form.includes('dialog'), 'unpicking the last one takes the part out, and every dialog box clears', `after the last: ${JSON.stringify(dlg)} ${shown.form}`);
// Select all reaches every demo box (the part's own component checked, the others a dash); clearing it clears them.
await page.click('#custom-build-form .checklist__all input');
shown = await demo();
check(shown.checked.length === ids.length && shown.mixed.length === components - ids.length && shown.fabName === `Download build (${ids.length} parts)`, 'Select all checks every component\'s box, with a dash on those that share a part', `after Select all: ${shown.checked.length} checked, mixed ${shown.mixed}`);
await page.click('#custom-build-form .checklist__all input');
shown = await demo();
check(!shown.checked.length && !shown.mixed.length && !shown.fab, 'clearing Select all clears them and hides the Download key', `after clearing: ${JSON.stringify(shown)}`);
// The floating key downloads from anywhere: from the top of the page, by keyboard, with the result in a toast.
await page.click('input[data-part="fader"]');
await page.evaluate(() => {
  scrollTo(0, 0);
  window.caught = null;
  HTMLAnchorElement.prototype.click = function click() {
    const name = this.download;
    window.caught = fetch(this.href).then((r) => r.text()).then((text) => ({ name, text }));
  };
});
await page.focus('#custom-build-fab button');
await page.keyboard.press('Enter');
await wait(500);
const fromFab = await page.evaluate(async () => ({
  file: await window.caught,
  toast: document.querySelector('.toasts .toast')?.textContent.trim(),
  done: document.getElementById('custom-build-done').textContent,
}));
check(fromFab.file?.text.startsWith(`/*! simar-ui ${pkg.version} custom build: core, fader.`) && fromFab.toast?.includes(`Downloaded simar-ui-${pkg.version}-custom.min.js: core and 1 part`) && !fromFab.done,
  'Enter on the floating key downloads the build and says so in a toast', `from the key: ${JSON.stringify({ ...fromFab, file: fromFab.file?.text.slice(0, 80) })}`);

// The "View" link by each part: the box and its words only tick; the link jumps to the demo, and there is a way back.
await open(null);
const links = await page.evaluate(() => [...document.querySelectorAll('#custom-build-form input[name="part"]')].map((box) => {
  const label = box.closest('label'), link = label.parentElement.querySelector('.custom-build__view'), r = link?.getBoundingClientRect();
  return { id: box.value, ok: !!link && !label.contains(link) && link.textContent.trim() === `View the ${label.textContent.trim()} demo` && !!document.querySelector(`h3${link.getAttribute('href')}`) && r.height >= 24 && r.width >= 24 };
}));
const badLinks = links.filter((l) => !l.ok).map((l) => l.id);
check(links.length === ids.length && !badLinks.length, `each of the ${ids.length} parts has a named View link to its demo, beside its label and 24px or larger`, `View links: ${badLinks}`);
const place = () => page.evaluate(() => {
  const key = document.querySelector('.custom-build__back'), head = document.getElementById('dpads').getBoundingClientRect();
  return { y: Math.round(scrollY), hash: location.hash, back: !!key?.getClientRects().length, demo: head.top >= 0 && head.top < innerHeight, picked: document.querySelector('#custom-build-form input[value="dpad"]').checked, focus: document.activeElement.getAttribute('href') ?? document.activeElement.value, text: document.activeElement.textContent.trim() };
});
await page.$eval('#custom-build-form input[value="dpad"]', (n) => n.closest('label').scrollIntoView({ block: 'center' }));
const before = await place();
const words = await page.$('.custom-build__part:has(input[value="dpad"]) .check__text');
await words.click();
let at = await place();
check(at.picked && at.y === before.y && at.hash === before.hash && !at.back, 'pressing a part\'s words ticks it and the page stays where it is', `after ticking: ${JSON.stringify([before, at])}`);
await page.focus('.custom-build__view[href="#dpads"]');
await page.keyboard.press('Enter');
await wait(300);
at = await place();
check(at.demo && at.back && at.picked, 'Enter on View goes to the demo, keeps the pick and shows "Back to list"', `after View: ${JSON.stringify(at)}`);
await page.keyboard.press('Tab');
at = await place();
check(at.text.startsWith('Back to list'), '"Back to list" is the next Tab stop at the demo', `after Tab: ${JSON.stringify(at)}`);
await page.keyboard.press('Enter');
await wait(300);
at = await place();
check(at.focus === '#dpads' && !at.back && at.picked && Math.abs(at.y - before.y) < 400, 'it returns to the same row, with focus on the link that was followed, and hides', `after Back: ${JSON.stringify(at)}`);
await page.click('.custom-build__view[href="#dpads"]');
await wait(300);
await page.evaluate(() => document.getElementById('custom-build-form').scrollIntoView());
await wait(300);
check(!(await place()).back, 'scrolling back to the list by hand hides it too', 'Back to list still shows beside the list');

// Narrow screens: no sideways scroll, and the two floating keys don't overlap: Download in the corner, Turn JS off above it.
await page.setViewport({ width: 320, height: 800 });
await open(null);
await page.click('input[data-part="fader"]');
const wide = await page.evaluate(() => {
  const a = document.getElementById('custom-build-fab').getBoundingClientRect();
  const b = document.getElementById('js-toggle').closest('.well').getBoundingClientRect();
  return [document.documentElement.scrollWidth, document.getElementById('custom-build-form').getBoundingClientRect().right, b.bottom <= a.top && innerHeight - a.bottom < 40, a.right <= 320 && a.left >= 0];
});
check(wide[0] <= 320 && wide[1] <= 320, 'at 320px the form fits with no sideways scroll', `at 320px: page ${wide[0]}px, form right edge ${wide[1]}px`);
check(wide[2] && wide[3], 'at 320px the Download key takes the bottom corner, with Turn JS off above it', `at 320px: ${JSON.stringify(wide)}`);
await page.click('.custom-build__view[href="#dpads"]');
await wait(300);
const corners = await page.evaluate(() => {
  const r = ['.custom-build__back', '#custom-build-fab', '.well:has(> #js-toggle)'].map((s) => document.querySelector(s).getBoundingClientRect());
  const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  return { shown: r[0].width > 0, over: over(r[0], r[1]) || over(r[0], r[2]), wide: document.documentElement.scrollWidth };
});
check(corners.shown && !corners.over && corners.wide <= 320, 'at 320px "Back to list" overlaps neither of them', `at 320px: ${JSON.stringify(corners)}`);
await page.setViewport({ width: 1280, height: 900 });

// Without JavaScript: the form is hidden (it can't join files) and the whole-script link is there.
await page.setJavaScriptEnabled(false);
swap = null;
await page.goto(url, { waitUntil: 'networkidle0' });
const off = await page.evaluate(() => ({
  form: !!document.getElementById('custom-build-form').getClientRects().length,
  link: document.querySelector('a[download][href="dist/simar-ui.min.js"]')?.getClientRects().length > 0,
  demo: document.querySelectorAll('input[data-part], .custom-build__note').length,
  fab: !!document.getElementById('custom-build-fab').getClientRects().length,
}));
check(!off.form && off.link && !off.demo && !off.fab, 'without JavaScript the form, the demo boxes and notes, and the Download key are gone and the whole-script link stays', `JavaScript off: ${JSON.stringify(off)}`);

await browser.close();
server.close();
console.log(failed ? `\n${failed} check(s) failed` : '\nAll custom build checks passed');
process.exit(failed ? 1 : 0);
