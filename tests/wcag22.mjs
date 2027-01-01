// WCAG 2.2 AA checks that axe doesn't cover. Run with `npm run test:a11y`.
//   1.4.10 Reflow           no horizontal page scroll at 320px wide, axe clean at that width
//   1.4.11 / forced colours controls stay visible and distinguishable with forced-colors: active
//   2.3.3  Reduced motion   nothing transitions when prefers-reduced-motion is set
//   2.5.8  Target size      every interactive target is at least 24x24 CSS px
//   2.5.7  Dragging         knobs and two-handle ranges can be set with a plain click
//   4.1.2  Name, role, value the accessibility tree describes each control the way a screen reader would
// Exits non-zero on any failure.

import { PNG } from 'pngjs';
import puppeteer from 'puppeteer-core';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const url = (q = '') => pathToFileURL(path.join(root, 'index.html')).href + q;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: 'new',
  args: ['--no-sandbox'],
});
const page = await browser.newPage();
let failures = 0;
const fail = (msg) => { failures++; console.log(`  ✗ ${msg}`); };
const pass = (msg) => console.log(`  ✓ ${msg}`);

const open = async (width, query = '') => {
  await page.setViewport({ width, height: 900 });
  await page.goto(url(query));
  // Smooth scrolling makes a click land mid-scroll now and then, which made some checks intermittent.
  await page.addStyleTag({ content: 'html { scroll-behavior: auto !important; }' });
  await wait(600);
};

// ---- 1.4.10 Reflow -----------------------------------------------------------------------
console.log('\nReflow at 320px (a 1280px screen at 400% zoom)');
await open(320);
const reflow = await page.evaluate(() => {
  const limit = document.documentElement.clientWidth;
  const scrollers = (n) => n.closest('pre, .ref-scroll, .table-wrap, .code__body, .snippet__tabs, .daterange__pop, .map__canvas, .carousel__track'); // may scroll, or are clipped, on their own
  const wide = [...document.body.querySelectorAll('*')]
    .filter((n) => !n.closest('svg, [hidden], .needs-js:not(:root *)') && !scrollers(n) && n.getBoundingClientRect().width)
    .filter((n) => n.getBoundingClientRect().right > limit + 1)
    .map((n) => `${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]} (right edge ${Math.round(n.getBoundingClientRect().right)}px)`);
  return { pageOverflow: document.documentElement.scrollWidth - limit, wide: [...new Set(wide)].slice(0, 8) };
});
reflow.pageOverflow > 1 ? fail(`page scrolls sideways by ${reflow.pageOverflow}px`) : pass('no horizontal page scroll');
reflow.wide.length ? fail(`content wider than the screen: ${reflow.wide.join('; ')}`) : pass('nothing wider than the screen');
await page.evaluate(axeSource);
const axe320 = await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] }));
axe320.violations.length ? fail(`axe at 320px: ${axe320.violations.map((v) => `${v.id} (${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join('; ')})`).join(', ')}`) : pass('axe is clean at 320px');

// ---- 2.5.8 Target size -------------------------------------------------------------------
console.log('\nTarget size (minimum 24x24 CSS px)');
await open(1000);
const small = await page.evaluate(() => {
  const visible = (n) => { const r = n.getBoundingClientRect(); const s = getComputedStyle(n); return r.width && s.visibility !== 'hidden' && s.display !== 'none' && !n.closest('[hidden], dialog:not([open]), .needs-js:not(:root *)'); };
  // Hidden native inputs are operated through their visible stand-in (the key, the dial), which is measured instead.
  const targets = [...document.querySelectorAll('button, a[href], summary, input:not([type="radio"]):not([type="checkbox"]):not(.fader):not(.knob input):not(.rknob input):not(.range2 input), .key, .day, label.well, .knob__dial, .rknob__handle')]
    .filter(visible).filter((n) => !n.closest('.knob__tick-label'))
    // A link inside a sentence is exempt (WCAG 2.5.8, "inline"): its size is set by the text around it.
    .filter((n) => !(n.matches('a') && [...n.parentElement.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())));
  return targets.map((n) => { const r = n.getBoundingClientRect(); return { n: `${n.tagName.toLowerCase()}${n.className ? '.' + String(n.className).split(' ')[0] : ''} "${(n.textContent || n.getAttribute('aria-label') || '').trim().slice(0, 18)}"`, w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter((t) => t.w < 24 || t.h < 24);
});
small.length ? fail(`too small: ${small.slice(0, 6).map((s) => `${s.n} ${s.w}x${s.h}`).join('; ')}`) : pass('every interactive target is at least 24x24');

// ---- reduced motion ----------------------------------------------------------------------
console.log('\nReduced motion');
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await open(1000);
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.reload();
await wait(600);
const moving = await page.evaluate(() => {
  const dur = (v) => v.split(',').some((d) => parseFloat(d) > 0.001 * (d.includes('ms') ? 1 : 1000) && parseFloat(d) > 0);
  const found = new Set();
  for (const n of document.querySelectorAll('*')) for (const pseudo of [null, '::before', '::after', '::details-content', '::backdrop']) {
    let cs; try { cs = getComputedStyle(n, pseudo); } catch { continue; }
    if (cs.transitionDuration && cs.transitionDuration.split(',').some((d) => parseFloat(d) > 0)) found.add(`${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]}${pseudo ?? ''}: ${cs.transitionDuration}`);
    if (cs.animationName !== 'none' && cs.animationDuration.split(',').some((d) => parseFloat(d) > 0)) found.add(`${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]} animation`);
  }
  return [...found].slice(0, 8);
});
moving.length ? fail(`still animating with reduced motion: ${moving.join('; ')}`) : pass('no transitions or animations');
await page.emulateMediaFeatures([]);

// ---- forced colours ----------------------------------------------------------------------
console.log('\nForced colours (Windows High Contrast)');
await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }]);
await page.reload();
await wait(600);
const forced = await page.evaluate(() => {
  const issues = [];
  const edge = (n) => { const s = getComputedStyle(n); return ['Top', 'Right', 'Bottom', 'Left'].some((side) => s[`border${side}Style`] !== 'none' && parseFloat(s[`border${side}Width`]) > 0); };
  for (const key of document.querySelectorAll('button.key:not(:disabled), a.key')) if (!edge(key)) issues.push(`key has no border: "${key.textContent.trim().slice(0, 14)}"`);
  // A gradient behind text makes the browser paint a plate behind it (a white box over the label).
  for (const node of document.querySelectorAll('.key, .lcd, .code pre, .daterange__field input')) {
    if (getComputedStyle(node).backgroundImage !== 'none') { issues.push(`gradient still painted in forced colours: ${node.className || node.tagName}`); break; }
  }
  for (const panel of [...document.querySelectorAll('.panel')].slice(0, 3)) if (!edge(panel)) { issues.push('a panel has no visible edge'); break; }
  for (const field of [...document.querySelectorAll('.input:not(:disabled)')].slice(0, 6)) if (!edge(field)) { issues.push('a form field has no visible edge'); break; }
  // A switch says on or off by where its cap sits, so the well it slides in has to show too.
  const switches = [...document.querySelectorAll('.switch')];
  if (!switches.length) issues.push('no switch on the page to check');
  for (const well of switches) { const s = getComputedStyle(well); if (!edge(well) && (s.outlineStyle === 'none' || !parseFloat(s.outlineWidth))) { issues.push('a switch has no visible well'); break; } }
  const checked = document.querySelector('input[name="mode"]:checked + .key');
  const unchecked = document.querySelector('input[name="mode"]:not(:checked):not(:disabled) + .key');
  if (checked && unchecked && getComputedStyle(checked).backgroundColor === getComputedStyle(unchecked).backgroundColor) issues.push('the selected key looks the same as an unselected one');
  return issues;
});
forced.length ? forced.forEach(fail) : pass('keys keep a border and the selected state is distinguishable');
await page.screenshot({ path: path.join(process.env.TMPDIR ?? '/tmp', 'simar-ui-forced-colors.png') });
// The fader cap is a pseudo-element, which getComputedStyle reports unreliably under forced colours,
// so look at the pixels: the middle of the cap must not be the page's own background.
await page.$eval('#bright', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await wait(200);
const capPoint = await page.$eval('#bright', (n) => { const r = n.getBoundingClientRect(); const f = (n.value - n.min) / (n.max - n.min); return { x: r.left + scrollX + 22 + f * (r.width - 44), y: r.top + scrollY + r.height / 2, bgY: r.top + scrollY - 6 }; });
const capShot = PNG.sync.read(await page.screenshot({ clip: { x: Math.round(capPoint.x) - 1, y: Math.round(capPoint.y) - 1, width: 3, height: 3 } }));
const bgShot = PNG.sync.read(await page.screenshot({ clip: { x: Math.round(capPoint.x) - 1, y: Math.max(0, Math.round(capPoint.bgY) - 1), width: 3, height: 3 } }));
const capPx = [...capShot.data.slice(0, 3)];
const bgPx = [...bgShot.data.slice(0, 3)];
capPx.some((c, k) => Math.abs(c - bgPx[k]) > 40) ? pass('the fader cap is filled (not the same as the page) under forced colours') : fail(`fader cap pixel ${capPx} matches the background ${bgPx}`);
await page.emulateMediaFeatures([]);

// ---- 1.4.11 Non-text contrast ------------------------------------------------------------
console.log('\nNon-text contrast of the preloader (3:1 or better), in both themes');
for (const theme of ['light', 'dark']) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  await open(1000);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }, { name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.reload();
  await wait(700);
  const ratios = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    ctx.canvas.width = ctx.canvas.height = 1;
    const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data; return [r, g, b]; };
    const lum = ([r, g, b]) => { const [x, y, z] = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
    const ratio = (a, b) => { const [hi, lo] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };
    const root = getComputedStyle(document.querySelector('#progress-demo'));
    const bar = getComputedStyle(document.querySelector('#upload'));
    const lit = bar.color;                                           // the fill and the spinner's lit tick
    const get = (name) => root.getPropertyValue(name).trim();
    return {
      'bar fill vs groove (top)': ratio(lit, get('--groove-top')),
      'bar fill vs groove (bottom)': ratio(lit, get('--groove-bottom')),
      'lit spinner tick vs panel (top)': ratio(lit, get('--surface-top')),
      'lit spinner tick vs panel (bottom)': ratio(lit, get('--surface-bottom')),
    };
  });
  for (const [label, value] of Object.entries(ratios)) value >= 3 ? pass(`${theme}: ${label} ${value.toFixed(1)}:1`) : fail(`${theme}: ${label} is only ${value.toFixed(1)}:1`);
}
await page.emulateMediaFeatures([]);

// ---- 1.4.13 Content on hover or focus (tooltips) -----------------------------------------
console.log('\nTooltips (dismissible, hoverable, persistent, keyboard, described)');
await open(1000);
const shownTip = () => page.evaluate(() => { const t = document.querySelector('[role="tooltip"]:popover-open'); return t ? t.textContent : null; });
const keyboardFocus = async (selector) => {
  await page.$eval(selector, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.keyboard.press('Tab'); // puts the page in keyboard mode, so :focus-visible applies
  await page.$eval(selector, (n) => n.focus());
  await wait(200);
};
const save = '#tooltip-demo button[data-tooltip="Saves a copy to this device"]';
const gear = '#tooltip-demo button[data-tooltip="Settings"]';

await keyboardFocus(save);
(await shownTip()) === 'Saves a copy to this device' ? pass('appears on keyboard focus') : fail(`no tooltip on keyboard focus (got ${await shownTip()})`);
const wiring = await page.evaluate((sel) => { const b = document.querySelector(sel); const ids = (b.getAttribute('aria-describedby') ?? '').split(' ').filter(Boolean); const t = ids.map((id) => document.getElementById(id)).find((n) => n?.getAttribute('role') === 'tooltip'); return { linked: !!t, text: t?.textContent }; }, save);
wiring.linked && wiring.text === 'Saves a copy to this device' ? pass('linked to its key with aria-describedby') : fail('the tooltip is not linked with aria-describedby');
const described = await page.accessibility.snapshot({ interestingOnly: true });
const flat = []; (function w(n) { flat.push(n); (n.children ?? []).forEach(w); })(described);
const saveNode = flat.find((n) => n.role === 'button' && n.name === 'Save');
saveNode?.description === 'Saves a copy to this device' ? pass('a screen reader gets it as the key\'s description') : fail(`the accessibility tree description is ${JSON.stringify(saveNode?.description)}`);
const dup = await page.$eval(gear, (b) => ({ label: b.getAttribute('aria-label'), described: b.hasAttribute('aria-describedby') }));
dup.label === 'Settings' && !dup.described ? pass('an icon-only key keeps its aria-label, and is not described twice') : fail(`icon-only key: ${JSON.stringify(dup)}`);

await page.keyboard.press('Escape');
await wait(150);
const afterEsc = await page.evaluate((sel) => ({ shown: !!document.querySelector('[role="tooltip"]:popover-open'), stillFocused: document.activeElement === document.querySelector(sel) }), save);
!afterEsc.shown && afterEsc.stillFocused ? pass('Esc dismisses it and focus stays where it was') : fail(`after Esc: ${JSON.stringify(afterEsc)}`);

await page.$eval(save, (n) => n.blur());
await wait(150);
(await shownTip()) === null ? pass('goes away when focus leaves') : fail('stays after focus leaves');

// mouse: waits a moment, can be reached, and stays
await page.$eval(save, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await wait(200);
const rectOf = (selector) => page.$eval(selector, (n) => { const r = n.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const key = await rectOf(save);
await page.mouse.move(key.x + key.w / 2, key.y + key.h / 2);
await wait(120);
const early = await shownTip();
await wait(700);
const later = await shownTip();
early === null && later ? pass('mouse hover waits a moment, then shows') : fail(`hover timing: after 120ms ${early}, after 820ms ${later}`);
const tipRect = await page.evaluate(() => { const r = document.querySelector('[role="tooltip"]:popover-open')?.getBoundingClientRect(); return r && { x: r.x, y: r.y, w: r.width, h: r.height }; });
if (tipRect) {
  await page.mouse.move(tipRect.x + tipRect.w / 2, tipRect.y + tipRect.h / 2, { steps: 8 });
  await wait(600);
  (await shownTip()) ? pass('stays when the pointer moves onto it (hoverable)') : fail('it vanished as the pointer moved onto it');
  await wait(1800);
  (await shownTip()) ? pass('stays as long as the pointer is on it (persistent)') : fail('it timed out while hovered');
}
await page.mouse.move(5, 5);
await wait(600);
(await shownTip()) === null ? pass('goes away when the pointer leaves') : fail('stays after the pointer leaves');

// at the edge of the screen it stays on screen (the appearance control is top right)
await keyboardFocus('#appearance');
const edge = await page.evaluate(() => { const r = document.querySelector('[role="tooltip"]:popover-open')?.getBoundingClientRect(); return r && { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: innerWidth, h: innerHeight }; });
edge && edge.l >= 0 && edge.r <= edge.w && edge.t >= 0 && edge.b <= edge.h ? pass(`stays on screen at the page edge (${edge.l}-${edge.r} of ${edge.w})`) : fail(`off screen: ${JSON.stringify(edge)}`);
await page.keyboard.press('Escape');

for (const theme of ['light', 'dark']) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await page.reload();
  await wait(500);
  const ratio = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); ctx.canvas.width = ctx.canvas.height = 1;
    const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const lum = (c) => { const [x, y, z] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
    const cs = getComputedStyle(document.querySelector('[role="tooltip"]'));
    const [hi, lo] = [lum(rgb(cs.color)), lum(rgb(cs.backgroundColor))].sort((a, b) => b - a);
    return (hi + 0.05) / (lo + 0.05);
  });
  ratio >= 4.5 ? pass(`${theme}: text contrast ${ratio.toFixed(1)}:1`) : fail(`${theme}: tooltip text contrast is only ${ratio.toFixed(1)}:1`);
}
await page.emulateMediaFeatures([]);

// ---- table of contents ----------------------------------------------------------------------
console.log('\nTable of contents');
await open(1280);
const toc = await page.evaluate(() => {
  const heads = [...document.querySelectorAll('main > section[aria-labelledby] > h3[id]')].map((h) => h.id);
  const links = [...document.querySelectorAll('.toc a[href^="#"]')].map((a) => a.getAttribute('href').slice(1));
  const nav = document.querySelector('nav.toc');
  const r = nav.getBoundingClientRect(); const m = document.querySelector('main').getBoundingClientRect();
  return { missing: heads.filter((id) => !links.includes(id)), dead: links.filter((id) => !document.getElementById(id)), landmark: nav.getAttribute('aria-label'), fixed: getComputedStyle(nav).position, right: Math.round(r.right), left: Math.round(r.left), mainLeft: Math.round(m.left) };
});
toc.missing.length ? fail(`sections with no link: ${toc.missing.join(', ')}`) : pass('every section is linked');
toc.dead.length ? fail(`links to nothing: ${toc.dead.join(', ')}`) : pass('every link goes somewhere');
toc.landmark ? pass(`is a navigation landmark ("${toc.landmark}")`) : fail('the contents has no label');
toc.fixed === 'fixed' && toc.left >= 0 && toc.right <= toc.mainLeft ? pass(`floats on the left, clear of the content (${toc.left}-${toc.right}px, page starts at ${toc.mainLeft}px)`) : fail(`placement: ${JSON.stringify(toc)}`);
await page.$eval('#knobs', (n) => n.scrollIntoView({ behavior: 'instant' }));
await wait(500);
const current = await page.$$eval('.toc a[aria-current="location"]', (n) => n.map((a) => a.getAttribute('href')));
current.length === 1 && current[0] === '#knobs' ? pass('marks the section being read (aria-current)') : fail(`current: ${JSON.stringify(current)}`);
await page.evaluate(() => scrollTo(0, 0));
await page.click('.toc a[href="#spinners"]');
let last = -1;
for (let i = 0; i < 40; i++) { await wait(100); const y = await page.evaluate(() => scrollY); if (y === last) break; last = y; } // wait for the smooth scroll to finish
const landed = await page.evaluate(() => ({ hash: location.hash, top: Math.round(document.getElementById('spinners').getBoundingClientRect().top) }));
landed.hash === '#spinners' && landed.top >= 0 && landed.top < 120 ? pass(`a link takes you to its section (heading ${landed.top}px from the top)`) : fail(`link landed at ${JSON.stringify(landed)}`);
await open(1280, '?js=off');
await page.click('.toc a[href="#tooltips"]');
await wait(500);
(await page.evaluate(() => location.hash)) === '#tooltips' ? pass('the links work with JavaScript off') : fail('the contents does not work without JavaScript');

// ---- checkboxes and switches ------------------------------------------------------------------
console.log('\nCheckboxes and switches');
await open(1000);
const state = (name) => page.$eval(`input[name="${name}"]`, (i) => ({ checked: i.checked, indeterminate: i.indeterminate }));
await page.$eval('input[name="reminders"]', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.keyboard.press('Tab');
await page.$eval('input[name="reminders"]', (n) => n.focus());
await page.keyboard.press('Space');
(await state('reminders')).checked ? pass('Space toggles a checkbox') : fail('Space did not toggle the checkbox');
await page.click('label.check:has(input[name="reminders"]) .check__text');
!(await state('reminders')).checked ? pass('clicking the label toggles it') : fail('clicking the label did not toggle it');
const mixed = await page.$eval('input[name="everything"]', (i) => i.indeterminate);
mixed ? pass('data-indeterminate gives the mixed state') : fail('the mixed state was not set');
await page.click('label.check:has(input[name="everything"]) .key');
const afterClick = await state('everything');
!afterClick.indeterminate && afterClick.checked ? pass('pressing a mixed box resolves it to checked') : fail(`mixed box after a press: ${JSON.stringify(afterClick)}`);
await page.$eval('input[name="notify"]', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const cap = () => page.$eval('input[name="notify"] + .key', (k) => Math.round(k.getBoundingClientRect().left));
const before = await cap();
await page.keyboard.press('Tab'); await page.$eval('input[name="notify"]', (n) => n.focus());
await page.keyboard.press('Space');
await wait(500);
const after = await cap();
Math.abs(after - before) > 12 ? pass(`a switch's cap slides (${before}px -> ${after}px), so the state is not color alone`) : fail(`the switch cap did not move (${before} -> ${after})`);
const a11y = await page.accessibility.snapshot({ interestingOnly: true });
const all = []; (function w(n) { all.push(n); (n.children ?? []).forEach(w); })(a11y);
const news = all.find((n) => n.role === 'checkbox' && /newsletter/i.test(n.name ?? ''));
const notify = all.find((n) => n.role === 'switch' && /notifications/i.test(n.name ?? ''));
news && news.checked === true ? pass('a screen reader gets a checked checkbox named "Newsletter"') : fail(`checkbox in the tree: ${JSON.stringify(news)}`);
notify ? pass(`a screen reader gets a switch named "Notifications" (${notify.checked ? 'on' : 'off'})`) : fail('the switch is not a switch in the accessibility tree');
const mix = all.find((n) => n.role === 'checkbox' && /everything/i.test(n.name ?? ''));
mix ? pass(`mixed state reported to assistive technology: checked=${JSON.stringify(mix.checked)}`) : fail('the "Everything" checkbox is missing from the tree');

// ---- form controls ----------------------------------------------------------------------------
console.log('\nForm controls');
await open(1000);
const visibleText = (sel) => page.$eval(sel, (n) => n.textContent.trim());

// validation: submit the empty sign-up form
await page.$eval('#signup', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.click('#signup button[type="submit"]');
await wait(300);
const v = await page.evaluate(() => {
  const form = document.querySelector('#signup');
  const summary = form.querySelector('.form__summary');
  const bad = [...form.querySelectorAll('[aria-invalid="true"]')];
  return {
    summaryShown: !summary.hidden, summaryRole: summary.getAttribute('role'), summaryText: summary.textContent,
    focused: document.activeElement.name,
    fields: bad.map((c) => { const id = (c.getAttribute('aria-describedby') ?? '').split(' ').find((i) => i.endsWith('-error')); const e = id && document.getElementById(id); return { name: c.name, text: e?.textContent.trim(), visible: e && !e.hidden, hasIcon: !!e?.querySelector('svg') }; }),
  };
});
v.summaryShown && v.summaryRole === 'alert' ? pass(`a summary is announced (role=alert): "${v.summaryText}"`) : fail(`summary: ${JSON.stringify(v)}`);
v.fields.length === 4 && v.fields.every((f) => f.visible && f.text && f.hasIcon) ? pass('each invalid field has a visible message with an icon, linked by aria-describedby') : fail(`field errors: ${JSON.stringify(v.fields)}`);
v.focused === 'name' ? pass('focus goes to the first problem') : fail(`focus went to "${v.focused}"`);
v.fields.find((f) => f.name === 'email')?.text === 'Enter an email like name@chrissimari.com' ? pass('uses the author\'s own message when there is one') : fail('custom message not used');

await page.type('#v-name', 'Ellen');
const cleared = await page.evaluate(() => ({ invalid: document.querySelector('#v-name').getAttribute('aria-invalid'), summary: document.querySelector('#signup .form__summary').textContent }));
cleared.invalid === null ? pass('an error clears as soon as the field is valid') : fail('the error stayed after fixing the field');
/3 fields/.test(cleared.summary) ? pass('and the summary count follows') : fail(`summary after fixing one: "${cleared.summary}"`);

await page.type('#v-email', 'ripley@chrissimari.com');
await page.type('#v-age', '36');
await page.focus('input[name="terms"]');
await page.keyboard.press('Space');
await page.click('#signup button[type="submit"]');
await wait(300);
const done = await page.evaluate(() => ({ formHidden: document.querySelector('#signup').hidden, sentShown: !document.querySelector('#signup-sent').hidden, focus: document.activeElement.className, anyInvalid: document.querySelectorAll('#signup [aria-invalid="true"]').length }));
done.formHidden && done.sentShown && done.focus === 'sent__title' && !done.anyInvalid ? pass('a valid form is replaced by the "sent" message, which takes focus so it is announced') : fail(`valid submit: ${JSON.stringify(done)}`);
await page.click('[data-sent-again]');
await wait(100);
const backName = await page.evaluate(() => document.activeElement.name);
!(await page.$eval('#signup', (f) => f.hidden)) && backName === 'name' ? pass('"Send another" brings the form back with focus on the first field') : fail(`send another: form hidden or focus on "${backName}"`);
await page.click('#signup button[type="reset"]');
const afterReset = await page.evaluate(() => ({ errors: [...document.querySelectorAll('#signup .field__error')].filter((e) => !e.hidden).length, value: document.querySelector('#v-name').value }));
afterReset.errors === 0 && afterReset.value === '' ? pass('Reset clears the values and any errors') : fail(`after reset: ${JSON.stringify(afterReset)}`);

// stepper keyboard: synthetic key events are not stepped by the browser itself, so a pass here means the script does it
console.log('\nNumber stepper keyboard');
await open(1280);
const stepKeys = await page.evaluate(() => {
  const input = document.querySelector('#g-qty');
  const press = (key, extra = {}) => { const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...extra }); input.dispatchEvent(e); return { value: input.value, prevented: e.defaultPrevented }; };
  input.value = '5';
  const events = []; input.addEventListener('change', () => events.push(input.value));
  const out = {};
  out.up = press('ArrowUp'); out.down = press('ArrowDown'); out.down2 = press('ArrowDown');
  input.value = '5'; out.pageUp = press('PageUp');            // 5 + 10 clamps to max 10
  input.value = '5'; out.pageDown = press('PageDown');        // 5 - 10 clamps to min 1
  input.value = '10'; out.atMax = press('ArrowUp');
  input.value = '1'; out.atMin = press('ArrowDown');
  input.value = '5'; out.withCtrl = press('ArrowUp', { ctrlKey: true });
  out.changes = events.length;
  input.value = '2';
  return out;
});
const sk = stepKeys;
sk.up.value === '6' && sk.down.value === '5' && sk.down2.value === '4' && sk.up.prevented ? pass('Up and Down arrows step by one, and fire input and change events') : fail(`stepper arrows: ${JSON.stringify(sk)}`);
sk.pageUp.value === '10' && sk.pageDown.value === '1' ? pass('Page Up and Page Down step by ten and stop at max and min') : fail(`stepper page keys: ${JSON.stringify(sk)}`);
sk.atMax.value === '10' && sk.atMin.value === '1' ? pass('the arrows do not go past max or below min') : fail(`stepper limits: ${JSON.stringify(sk)}`);
sk.withCtrl.value === '5' && !sk.withCtrl.prevented ? pass('a key with Ctrl held is left alone') : fail(`stepper modifiers: ${JSON.stringify(sk)}`);
await page.$eval('#g-qty', (i) => { i.scrollIntoView({ block: 'center', behavior: 'instant' }); i.focus(); });
const realBefore = await page.$eval('#g-qty', (i) => +i.value);
await page.keyboard.press('ArrowUp');
(await page.$eval('#g-qty', (i) => +i.value)) === realBefore + 1 ? pass('a real arrow key press steps exactly once (no double step)') : fail('a real arrow key press stepped the wrong amount');
await page.$eval('#g-qty', (i) => { i.value = '2'; });

// stepper
await page.$eval('#g-qty', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const qtyBefore = +(await page.$eval('#g-qty', (i) => i.value));
await page.click('.stepper button[data-step="1"]');
const afterInc = await page.evaluate(() => ({ value: +document.querySelector('#g-qty').value, said: document.querySelector('.stepper__status')?.textContent }));
afterInc.value === qtyBefore + 1 && /Quantity: 3/.test(afterInc.said ?? '') ? pass(`the + key steps the number and announces it ("${afterInc.said}")`) : fail(`stepper: ${JSON.stringify(afterInc)}`);
await page.$eval('#g-qty', (i) => { i.value = 10; });
await page.click('.stepper button[data-step="1"]');
(+(await page.$eval('#g-qty', (i) => i.value))) === 10 ? pass('and stops at max') : fail('the stepper went past max');

// password reveal
await page.click('[data-reveal]');
const rev = await page.evaluate(() => ({ type: document.querySelector('#g-pass').type, pressed: document.querySelector('[data-reveal]').getAttribute('aria-pressed'), label: document.querySelector('[data-reveal]').getAttribute('aria-label') }));
rev.type === 'text' && rev.pressed === 'true' && rev.label === 'Hide password' ? pass('the reveal button shows the password and says so (aria-pressed, label)') : fail(`reveal: ${JSON.stringify(rev)}`);
await page.click('[data-reveal]');

// color readout
await page.$eval('#f-color', (i) => { i.value = '#ff4d6d'; i.dispatchEvent(new Event('input', { bubbles: true })); });
(await visibleText('.color output')) === '#ff4d6d' ? pass('the color readout follows the swatch') : fail('the color readout did not update');

// the three meter states look different, not only a different color
await page.$eval('#m-good', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await wait(200);
const PNGlib = (await import('pngjs')).PNG;
const looks = [];
for (const id of ['m-good', 'm-mid', 'm-low']) {
  const handle = await page.$(`#${id}`);
  await handle.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const png = PNGlib.sync.read(await handle.screenshot());
  const colors = new Set();
  for (let y = Math.floor(png.height * 0.35); y < Math.floor(png.height * 0.65); y++) for (let x = 4; x < Math.min(png.width * 0.1, 40); x++) {
    const i = (y * png.width + x) * 4; colors.add(`${png.data[i] >> 4},${png.data[i + 1] >> 4},${png.data[i + 2] >> 4}`);
  }
  looks.push(colors.size);
}
looks[0] <= 3 && looks[1] > looks[0] && looks[2] > looks[0] ? pass(`good is solid, middling and poor have a pattern (${looks.join(' / ')} distinct tones)`) : fail(`meter fills: ${looks.join(' / ')} distinct tones`);
// The fill is as tall as the meter, and shows in forced colors (both found in Vector Run).
const fillTones = async () => {
  const meter = await page.$('meter.meter[value]');
  const value = await meter.evaluate((n) => n.value);
  await meter.evaluate((n) => { n.value = n.max; n.scrollIntoView({ block: 'center', behavior: 'instant' }); });
  const shot = PNG.sync.read(Buffer.from(await meter.screenshot()));
  const at = (x, y) => [...shot.data.subarray((y * shot.width + x) * 4, (y * shot.width + x) * 4 + 3)];
  const x = Math.floor(shot.width / 2), middle = at(x, Math.floor(shot.height / 2));
  const near = (c) => c.every((v, i) => Math.abs(v - middle[i]) < 24);
  let rows = 0;
  for (let y = 0; y < shot.height; y++) if (near(at(x, y))) rows++;
  await meter.evaluate((n) => { n.value = n.min; });
  const empty = PNG.sync.read(Buffer.from(await meter.screenshot()));
  await meter.evaluate((n, v) => { n.value = v; }, value);
  const i = (Math.floor(shot.height / 2) * shot.width + x) * 4;
  return { share: rows / shot.height, shows: Math.max(...middle.map((v, k) => Math.abs(v - empty.data[i + k]))) };
};
const normalFill = await fillTones();
await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }]);
const forcedFill = await fillTones();
await page.emulateMediaFeatures([]);
normalFill.share >= 0.8 && normalFill.shows > 40 ? pass('a meter\'s fill is as tall as the meter') : fail(`meter fill: ${JSON.stringify(normalFill)}`);
forcedFill.share >= 0.7 && forcedFill.shows > 40 ? pass('a meter\'s fill shows in forced colors') : fail(`meter fill in forced colors: ${JSON.stringify(forcedFill)}`);

// a screen reader gets names and roles for the new controls
const formTree = await page.accessibility.snapshot({ interestingOnly: false });
const formNodes = []; (function w(n) { formNodes.push(n); (n.children ?? []).forEach(w); })(formTree);
const named = (role, re) => formNodes.find((n) => n.role === role && re.test(n.name ?? ''));
named('textbox', /^name$/i) && named('textbox', /message/i) ? pass('text fields and the textarea are textboxes with names') : fail('textbox names missing');
named('combobox', /^size$/i) ? pass('a select is a combobox named "Size"') : fail('select not found in the tree');
(named('listbox', /devices/i) || named('combobox', /devices/i)) ? pass('a multiple select is a list box named "Input devices"') : fail('multiple select not found');
const meterNode = formNodes.find((n) => n.role === 'meter' && /battery, good/i.test(n.name ?? ''));
meterNode ? pass(`a meter is a meter named "Battery, good" (value ${meterNode.value})`) : fail('meter not found in the tree');
formNodes.find((n) => n.role === 'progressbar' && /uploading/i.test(n.name ?? '')) ? pass('a progress bar is a progressbar named "Uploading"') : fail('progress bar not found');

// ---- the settings tab -------------------------------------------------------------------------
console.log('\nSettings tab (an icon-only disclosure)');
await open(1280);
const tabState = () => page.evaluate(() => ({ shown: !document.querySelector('#settings-menu').hidden, open: !document.querySelector('#settings-drawer').hidden }));
const tabAtTop = await tabState();
!tabAtTop.shown ? pass('hidden while the Page settings panel is on screen') : fail('the tab is showing at the top of the page');
await page.evaluate(() => scrollTo({ top: 1400, behavior: 'instant' }));
await wait(300);
(await tabState()).shown ? pass('appears once the panel has scrolled past') : fail('the tab did not appear after scrolling past');
const toggleInfo = await page.$eval('#settings-toggle', (b) => ({ text: b.textContent.trim(), name: b.getAttribute('aria-label'), expanded: b.getAttribute('aria-expanded'), controls: b.getAttribute('aria-controls'), w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height }));
toggleInfo.text === '' && toggleInfo.name === 'Page settings' && toggleInfo.controls === 'settings-drawer' && toggleInfo.w >= 24 && toggleInfo.h >= 24
  ? pass(`has no visible word but is named "${toggleInfo.name}", with aria-controls and a ${Math.round(toggleInfo.w)}x${Math.round(toggleInfo.h)}px target`) : fail(`toggle: ${JSON.stringify(toggleInfo)}`);
await page.click('#settings-toggle');
await wait(200);
const opened = await page.$eval('#settings-toggle', (b) => b.getAttribute('aria-expanded'));
(await tabState()).open && opened === 'true' ? pass('opens, and aria-expanded says so') : fail('the drawer did not open');
await page.select('#lit-select-tab', 'violet');
await wait(200);
const synced = await page.evaluate(() => ({ lit: document.documentElement.dataset.lit, top: document.querySelector('input[name="lit"]:checked').value, stillOpen: !document.querySelector('#settings-drawer').hidden }));
synced.lit === 'violet' && synced.top === 'violet' && synced.stillOpen ? pass('the highlight dropdown changes it, and the panel at the top follows') : fail(`swatch: ${JSON.stringify(synced)}`);
await page.keyboard.press('Escape');
await wait(150);
const afterEsc2 = await page.evaluate(() => ({ open: !document.querySelector('#settings-drawer').hidden, onToggle: document.activeElement.id === 'settings-toggle' }));
!afterEsc2.open && afterEsc2.onToggle ? pass('Esc closes it and returns focus to the tab') : fail(`after Esc: ${JSON.stringify(afterEsc2)}`);
await page.keyboard.press('Enter');
await wait(150);
(await tabState()).open ? pass('the keyboard opens it too') : fail('Enter did not open the drawer');
for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
await wait(200);
!(await tabState()).open ? pass('closes when focus moves on, so it never covers the control you are on') : fail('the drawer stayed open after focus left it');
await page.evaluate(() => { delete document.documentElement.dataset.lit; });
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
await wait(300);
!(await tabState()).shown ? pass('goes away again at the top') : fail('the tab stayed after returning to the top');

// ---- the contents drawer ------------------------------------------------------------------------
console.log('\nContents side menu (below 75rem)');
await open(1024);
const tocState = () => page.evaluate(() => ({ drawer: getComputedStyle(document.querySelector('#toc-toggle')).display !== 'none', shown: !document.querySelector('.toc').hidden, expanded: document.querySelector('#toc-toggle').getAttribute('aria-expanded'), onToggle: document.activeElement.id === 'toc-toggle' }));
const t0 = await tocState();
t0.drawer && !t0.shown && t0.expanded === 'false' ? pass('folds into an icon with the list closed') : fail(`start: ${JSON.stringify(t0)}`);
const tInfo = await page.$eval('#toc-toggle', (b) => ({ text: b.textContent.trim(), name: b.getAttribute('aria-label'), controls: b.getAttribute('aria-controls'), w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height, left: b.getBoundingClientRect().left }));
tInfo.text === '' && tInfo.name === 'Contents' && tInfo.controls === 'toc-nav' && tInfo.w >= 24 && tInfo.h >= 24 && tInfo.left === 0 ? pass(`floats on the left edge, named "${tInfo.name}", ${Math.round(tInfo.w)}x${Math.round(tInfo.h)}px`) : fail(`toggle: ${JSON.stringify(tInfo)}`);
await page.click('#toc-toggle');
await wait(200);
const t1 = await tocState();
t1.shown && t1.expanded === 'true' ? pass('opens, and aria-expanded says so') : fail(`open: ${JSON.stringify(t1)}`);
await page.keyboard.press('Escape');
await wait(150);
const t2 = await tocState();
!t2.shown && t2.onToggle ? pass('Esc closes it and returns focus to the icon') : fail(`esc: ${JSON.stringify(t2)}`);
await page.focus('#toc-toggle');
await page.keyboard.press('Enter');
await wait(150);
(await tocState()).shown ? pass('the keyboard opens it') : fail('Enter did not open it');
await page.keyboard.press('Tab');
await page.keyboard.press('Enter');
await wait(500);
const t3 = await tocState();
!t3.shown ? pass('choosing a link closes it and goes to the section') : fail(`link: ${JSON.stringify(t3)}`);
await page.setViewport({ width: 1400, height: 800 });
await wait(200);
const t4 = await page.evaluate(() => ({ drawer: getComputedStyle(document.querySelector('#toc-toggle')).display !== 'none', nav: !document.querySelector('.toc').hidden, icon: getComputedStyle(document.querySelector('#toc-toggle')).display }));
!t4.drawer && t4.nav && t4.icon === 'none' ? pass('wide screens keep the list in the margin, with no icon') : fail(`wide: ${JSON.stringify(t4)}`);

// ---- responsive grid ----------------------------------------------------------------------------
console.log('\nResponsive grid and breakpoints');
const gridAt = async (width) => {
  await page.setViewport({ width, height: 800 });
  await wait(150);
  return page.evaluate(() => {
    const items = [...document.querySelector('#layout').closest('section').querySelectorAll('.row')[0].children];
    const rows = new Set(items.map((n) => Math.round(n.getBoundingClientRect().top)));
    const shown = ['d-md-none', 'd-md-inline'].map((c) => [...document.querySelectorAll('#layout ~ * strong, section[aria-labelledby="layout"] strong')].filter((n) => n.classList.contains(c)).some((n) => getComputedStyle(n).display !== 'none'));
    return { rows: rows.size, phoneText: shown[0], overflow: document.documentElement.scrollWidth > innerWidth + 1 };
  });
};
const g375 = await gridAt(375);
const g800 = await gridAt(800);
const g1300 = await gridAt(1300);
g375.rows === 3 && g800.rows === 2 && g1300.rows === 1 ? pass('three columns stack on a phone, pair up from md and sit in one row from lg') : fail(`rows at 375, 800 and 1300px: ${g375.rows}, ${g800.rows}, ${g1300.rows}`);
g375.phoneText && !g800.phoneText ? pass('d-md-none shows below md and hides from md up') : fail(`display helpers: ${JSON.stringify([g375.phoneText, g800.phoneText])}`);
!g375.overflow && !g800.overflow && !g1300.overflow ? pass('no sideways scrolling at any of those widths') : fail('the grid page overflows sideways');
await page.setViewport({ width: 1280, height: 800 });

// ---- tabs -----------------------------------------------------------------------------------------
console.log('\nTabs');
await open(1280);
const tabsNow = () => page.evaluate(() => ({ sel: [...document.querySelectorAll('[role="tab"]')].map((t) => t.getAttribute('aria-selected') === 'true' ? 1 : 0).join(''), shown: [...document.querySelectorAll('[role="tabpanel"]')].map((n) => (n.hidden ? 0 : 1)).join(''), stops: [...document.querySelectorAll('[role="tab"]')].map((t) => t.tabIndex).join(','), named: [...document.querySelectorAll('[role="tabpanel"]')].every((n) => n.getAttribute('aria-labelledby') && document.getElementById(n.getAttribute('aria-labelledby'))) }));
const tab0 = await tabsNow();
tab0.sel === '001' && tab0.shown === '001' && tab0.stops === '-1,-1,0' && tab0.named ? pass('one tab selected and one panel shown, a single tab stop, every panel named by its tab') : fail(`tabs: ${JSON.stringify(tab0)}`);
await page.focus('[role="tab"][aria-selected="true"]');
await page.keyboard.press('ArrowRight');
const tabWrap = await tabsNow();
tabWrap.sel === '100' && tabWrap.shown === '100' ? pass('ArrowRight wraps to the first tab and shows its panel') : fail(`wrap: ${JSON.stringify(tabWrap)}`);
await page.keyboard.press('End');
(await tabsNow()).sel === '001' ? pass('End goes to the last tab, Home to the first') : fail('End did not select the last tab');
await page.keyboard.press('Tab');
(await page.evaluate(() => document.activeElement.getAttribute('role'))) === 'tabpanel' ? pass('Tab moves from the tabs into the panel') : fail('Tab did not reach the panel');

// ---- dropdown menu --------------------------------------------------------------------------------
console.log('\nDropdown menu (ARIA menu button pattern)');
await open(1280);
const menuNow = () => page.evaluate(() => ({ open: document.querySelector('#menu-demo').matches(':popover-open'), expanded: document.querySelector('#menu-demo-button').getAttribute('aria-expanded'), focus: document.activeElement.textContent.trim() }));
const menuAttrs = await page.evaluate(() => { const b = document.querySelector('#menu-demo-button'); const l = document.querySelector('#menu-demo'); return { haspopup: b.getAttribute('aria-haspopup'), controls: b.getAttribute('aria-controls'), role: l.getAttribute('role'), named: !!(l.getAttribute('aria-labelledby') && document.getElementById(l.getAttribute('aria-labelledby'))), items: [...l.querySelectorAll('.menu__item')].every((i) => i.getAttribute('role') === 'menuitem' && i.tabIndex === -1), wrappers: [...l.querySelectorAll(':scope > li')].map((li) => li.getAttribute('role')).join(',') }; });
menuAttrs.haspopup === 'menu' && menuAttrs.role === 'menu' && menuAttrs.named && menuAttrs.items && menuAttrs.wrappers === 'none,none,none,separator,none,none' ? pass('roles are menu, menuitem, none (list items) and separator, and the menu is named by its button') : fail(`menu roles: ${JSON.stringify(menuAttrs)}`);
await page.$eval('#menu-demo-button', (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.focus('#menu-demo-button');
await page.keyboard.press('Enter');
await wait(250);
const m1 = await menuNow();
m1.open && m1.expanded === 'true' && m1.focus === 'Edit' ? pass('Enter opens it with focus on the first item, and aria-expanded follows') : fail(`open: ${JSON.stringify(m1)}`);
await page.keyboard.press('End');
(await menuNow()).focus === 'Delete' ? pass('End goes to the last item') : fail('End did not reach the last item');
await page.keyboard.press('ArrowDown');
(await menuNow()).focus === 'Edit' ? pass('ArrowDown wraps to the first item') : fail('ArrowDown did not wrap');
await page.keyboard.type('d');
(await menuNow()).focus === 'Duplicate' ? pass('typing a letter moves to the next item starting with it') : fail('type-ahead failed');
await page.keyboard.press('Escape');
await wait(200);
const m2 = await menuNow();
!m2.open && m2.expanded === 'false' && m2.focus.startsWith('Actions') ? pass('Esc closes it and returns focus to the button') : fail(`esc: ${JSON.stringify(m2)}`);
await page.keyboard.press('ArrowUp');
await wait(250);
(await menuNow()).focus === 'Delete' ? pass('ArrowUp on the button opens it on the last item') : fail('ArrowUp did not open on the last item');
await page.keyboard.press('Tab');
await wait(200);
!(await menuNow()).open ? pass('Tab closes it and moves on') : fail('Tab left the menu open');

// ---- datalist and autocomplete ----------------------------------------------------------------------
console.log('\nDatalist and autocomplete (ARIA editable combobox)');
await open(1280);
const listsOk = await page.evaluate(() => [...document.querySelectorAll('input[list], input[data-autocomplete]')].every((i) => { const id = i.getAttribute('list') ?? i.getAttribute('aria-controls'); return i.id && document.querySelector(`label[for="${i.id}"]`) && (i.hasAttribute('data-autocomplete') || (document.getElementById(id)?.localName === 'datalist' && document.getElementById(id).options.length)); }));
listsOk ? pass('every datalist field has a label and points at a datalist with options') : fail('a field with suggestions has no label or no datalist');
const acNow = () => page.evaluate(() => { const i = document.querySelector('#ac-country'); const l = document.querySelector('.suggest'); const a = i.getAttribute('aria-activedescendant'); return { open: l.matches(':popover-open'), expanded: i.getAttribute('aria-expanded'), role: i.getAttribute('role'), auto: i.getAttribute('aria-autocomplete'), active: a ? document.getElementById(a)?.textContent : null, count: l.children.length, value: i.value, status: i.parentNode.querySelector('.suggest__status').textContent, focusIn: document.activeElement === i }; });
await page.$eval('#ac-country', (i) => i.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.focus('#ac-country');
await page.keyboard.type('un', { delay: 30 });
await wait(200);
const ac1 = await acNow();
ac1.role === 'combobox' && ac1.auto === 'list' && ac1.open && ac1.expanded === 'true' && ac1.count === 2 && /2 suggestions/.test(ac1.status) && ac1.focusIn ? pass('typing opens a filtered list, focus stays in the field, and the count is announced') : fail(`type: ${JSON.stringify(ac1)}`);
await page.keyboard.press('ArrowDown');
await page.keyboard.press('ArrowDown');
(await acNow()).active === 'United States' ? pass('arrow keys move through the options (aria-activedescendant)') : fail('arrow keys did not move');
await page.keyboard.press('Enter');
await wait(100);
const ac2 = await acNow();
ac2.value === 'United States' && !ac2.open && ac2.expanded === 'false' ? pass('Enter picks the option and closes the list') : fail(`enter: ${JSON.stringify(ac2)}`);
await page.$eval('#ac-country', (i) => { i.value = ''; });
await page.keyboard.type('po', { delay: 30 });
await wait(150);
await page.keyboard.press('Escape');
await wait(100);
const ac3 = await acNow();
!ac3.open && ac3.value === 'po' ? pass('Esc closes the list and keeps what was typed') : fail(`esc: ${JSON.stringify(ac3)}`);

// ---- header and search ----------------------------------------------------------------------------
console.log('\nHeader and in-page search');
for (const width of [1280, 375]) {
  await open(width);
  const head = await page.evaluate(() => { const h = document.querySelector('header.appbar'); const input = document.querySelector('#site-search'); const r = h.getBoundingClientRect(); return { banner: getComputedStyle(h).position, search: !!input.closest('search'), label: !!document.querySelector('label[for="site-search"]'), groups: document.querySelectorAll('#site-index option').length, appearance: (() => { const sel = h.querySelector('select#appearance'); return sel && { opts: [...sel.options].map((o) => o.value).join(), value: sel.value, label: !!h.querySelector('label[for="appearance"]') }; })(), overflow: document.documentElement.scrollWidth > innerWidth + 1, h: r.height }; });
  head.banner === 'sticky' && head.search && head.label && head.groups > 20 && head.appearance?.opts === 'auto,light,dark' && head.appearance.value === 'auto' && head.appearance.label && !head.overflow ? pass(`${width}px: a sticky header holds a labelled search (${head.groups} entries) and an Appearance dropdown (Auto, Light, Dark) that starts on Auto`) : fail(`${width}px header: ${JSON.stringify(head)}`);
}
await open(1280);
await page.waitForFunction(() => document.querySelector('#site-search')?.getAttribute('role') === 'combobox');
await page.keyboard.down('Control');
await page.keyboard.press('KeyK');
await page.keyboard.up('Control');
(await page.evaluate(() => document.activeElement.id)) === 'site-search' ? pass('Ctrl+K focuses the search (a modifier key, so typing never triggers it)') : fail('Ctrl+K did not focus the search');
await page.keyboard.type('dropdo', { delay: 30 });
await wait(250);
const sr = await page.evaluate(() => { const lists = [...document.querySelectorAll('.suggest')]; const l = lists.find((n) => n.matches(':popover-open')); return { items: l ? [...l.children].map((c) => c.textContent) : [], status: document.querySelector('#site-search').parentNode.querySelector('.suggest__status').textContent }; });
sr.items.some((t) => t.startsWith('Dropdown menu')) && /suggestion/.test(sr.status) ? pass('typing lists matching sections and announces the count') : fail(`results: ${JSON.stringify(sr)}`);
await page.keyboard.press('Enter');
await wait(1500);
const nav = await page.evaluate(() => ({ hash: location.hash, focus: document.activeElement.id, value: document.querySelector('#site-search').value }));
nav.hash === '#menus' && nav.focus === 'menus' && nav.value === '' ? pass('Enter goes to the section, moves focus to its heading and clears the search') : fail(`navigate: ${JSON.stringify(nav)}`);

// ---- alerts and toasts -----------------------------------------------------------------------------
console.log('\nAlerts and toasts');
await open(1280);
const alertInfo = await page.evaluate(() => [...document.querySelectorAll('#alerts ~ .panel .alert')].map((a) => ({ role: a.getAttribute('role'), icon: !!a.querySelector('.alert__icon[aria-hidden="true"]'), title: !!a.querySelector('.alert__title')?.textContent.trim() })));
alertInfo.length === 4 && alertInfo.every((a) => a.icon && a.title) && alertInfo.map((a) => a.role).join() === 'status,status,status,alert' ? pass('each alert has an icon and a title (not color alone); errors use role="alert", the rest role="status"') : fail(`alerts: ${JSON.stringify(alertInfo)}`);
await page.$eval('#alerts', (n) => n.scrollIntoView({ block: 'start', behavior: 'instant' }));
await page.focus('.alert .alert__close');
await page.keyboard.press('Enter');
const afterDismiss = await page.evaluate(() => ({ left: document.querySelectorAll('#alerts ~ .panel .alert').length, focusOn: document.activeElement.className }));
afterDismiss.left === 3 && afterDismiss.focusOn.includes('alert-stack') ? pass('dismissing an alert removes it and keeps focus in the list') : fail(`dismiss: ${JSON.stringify(afterDismiss)}`);
const region = await page.evaluate(() => { const r = document.querySelector('.toasts'); return r ? { role: r.getAttribute('role'), live: r.getAttribute('aria-live'), name: r.getAttribute('aria-label') } : null; });
await page.focus('[data-toast-variant="success"]'); // by keyboard: a toast already showing may sit over the button
await page.keyboard.press('Enter');
const region2 = await page.evaluate(() => { const r = document.querySelector('.toasts'); return { role: r.getAttribute('role'), live: r.getAttribute('aria-live'), name: r.getAttribute('aria-label'), n: r.children.length, text: r.textContent }; });
region2.role === 'region' && region2.live === 'polite' && region2.name === 'Notifications' && region2.n === 1 && /Success/.test(region2.text) ? pass('a toast appears in a named, polite live region') : fail(`toast region: ${JSON.stringify(region2)}`);
await page.focus('[data-toast-variant="danger"]'); // by keyboard: a toast already showing may sit over the button
await page.keyboard.press('Enter');
(await page.evaluate(() => document.querySelector('.toast.alert--danger').getAttribute('role'))) === 'alert' ? pass('an error toast is role="alert" so it interrupts') : fail('error toast is not role="alert"');
await page.focus('.toast .alert__close');
await page.keyboard.press('Escape');
(await page.evaluate(() => document.querySelectorAll('.toast').length)) === 1 ? pass('Esc dismisses the toast with focus') : fail('Esc did not dismiss the toast');
await page.evaluate(() => window.SimarUI.toast('Quick one', { duration: 300 }));
await wait(700);
(await page.evaluate(() => !document.body.textContent.includes('Quick one') || ![...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Quick one')))) ? pass('a toast goes away by itself after its duration') : fail('the toast did not time out');
await page.evaluate(() => window.SimarUI.toast('Hold on', { duration: 300 }));
await page.focus('.toast:last-child .alert__close');
await wait(800);
(await page.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Hold on')))) ? pass('a toast waits while it has focus (WCAG 2.2.1)') : fail('the toast left while focused');
await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
// A toast with an action key (Undo)
await page.focus('[data-toast-action]');
await page.keyboard.press('Enter');
const act = await page.evaluate(() => { const k = document.querySelector('.toast .alert__action'); const r = k?.getBoundingClientRect(); return k && { tag: k.localName, type: k.type, name: k.textContent.trim(), w: r.width, h: r.height }; });
act?.tag === 'button' && act.type === 'button' && act.name === 'Undo' && act.w >= 24 && act.h >= 24 ? pass('data-toast-action adds an action key: a native button named by its words, at least 24px (2.5.8)') : fail(`action key: ${JSON.stringify(act)}`);
await page.evaluate(() => window.SimarUI.toast('Retry later', { action: 'Retry', duration: 300 }));
await wait(800);
(await page.evaluate(() => [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Retry later')))) ? pass('a toast with an action stays until it is used or dismissed (WCAG 2.2.1)') : fail('the action toast timed out');
await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => { if (t.textContent.includes('Retry later')) t.remove(); }));
await page.focus('.toast .alert__action');
await page.keyboard.press('Enter');
const undone = await page.evaluate(() => ({ archived: [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Archived')), restored: [...document.querySelectorAll('.toast')].some((t) => t.textContent.includes('Restored')), focus: document.activeElement.matches('[data-toast-action]') }));
!undone.archived && undone.restored && undone.focus ? pass('Enter on the action key closes the toast, fires toast:action on its button, and focus goes back to that button (2.4.3)') : fail(`after Undo: ${JSON.stringify(undone)}`);
const called = await page.evaluate(() => { let n = 0; const t = window.SimarUI.toast('Saved a draft for Laurie Strode.', { action: 'Undo', onAction: () => { n += 1; } }); t.querySelector('.alert__action').click(); return { n, gone: !t.isConnected }; });
called.n === 1 && called.gone ? pass('the action option runs onAction once and closes the toast') : fail(`onAction: ${JSON.stringify(called)}`);
await page.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));

// ---- badge and table -------------------------------------------------------------------------------
console.log('\nBadge and table');
await open(1280);
const badges = await page.evaluate(() => [...document.querySelectorAll('#badges ~ .panel .badge')].map((b) => ({ words: b.textContent.trim().length > 0, count: b.classList.contains('badge--count'), hidden: !!b.querySelector('.visually-hidden') })));
badges.length === 6 && badges.every((b) => b.words) && badges.filter((b) => b.count).every((b) => b.hidden) ? pass('every badge has words, and a count carries hidden words after the number') : fail(`badges: ${JSON.stringify(badges)}`);
const tbl = await page.evaluate(() => { const w = document.querySelector('.table-wrap[aria-labelledby="orders-cap"]'); const t = w.querySelector('table'); return { region: w.getAttribute('role'), focus: w.tabIndex, named: !!document.getElementById(w.getAttribute('aria-labelledby')), caption: !!t.caption, cols: [...t.querySelectorAll('thead th')].every((th) => th.getAttribute('scope') === 'col'), rows: [...t.querySelectorAll('tbody th')].every((th) => th.getAttribute('scope') === 'row'), sort: [...t.querySelectorAll('thead th[aria-sort]')].map((th) => th.getAttribute('aria-sort')).join(), buttons: t.querySelectorAll('thead th .table__sort').length }; });
tbl.region === 'region' && tbl.focus === 0 && tbl.named && tbl.caption && tbl.cols && tbl.rows && tbl.sort === 'none,none,none,none' && tbl.buttons === 4 ? pass('the table has a caption, scoped headers, a focusable named scroll region and a sort button per sortable header') : fail(`table: ${JSON.stringify(tbl)}`);
await page.$eval('.table-wrap[aria-labelledby="orders-cap"] .table', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.focus('.table-wrap[aria-labelledby="orders-cap"] .table th:nth-child(3) .table__sort');
await page.keyboard.press('Enter');
const s1 = await page.evaluate(() => ({ first: document.querySelector('.table-wrap[aria-labelledby="orders-cap"] .table tbody th').textContent, sort: [...document.querySelectorAll('.table-wrap[aria-labelledby="orders-cap"] .table thead th')].map((th) => th.getAttribute('aria-sort')[0]).join('') }));
s1.first === '#1045' && s1.sort === 'nnan' ? pass('Enter on a header sorts ascending by number ($9.99 first) and marks only that column') : fail(`sort asc: ${JSON.stringify(s1)}`);
await page.keyboard.press('Space');
const s2 = await page.evaluate(() => ({ first: document.querySelector('.table-wrap[aria-labelledby="orders-cap"] .table tbody th').textContent, sort: [...document.querySelectorAll('.table-wrap[aria-labelledby="orders-cap"] .table thead th')].map((th) => th.getAttribute('aria-sort')[0]).join('') }));
s2.first === '#1044' && s2.sort === 'nndn' ? pass('pressing again sorts descending') : fail(`sort desc: ${JSON.stringify(s2)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(200);
const narrow = await page.evaluate(() => { const w = document.querySelector('.table-wrap[aria-labelledby="orders-cap"]'); return { scrolls: w.scrollWidth > w.clientWidth, page: document.documentElement.scrollWidth > innerWidth + 1 }; });
narrow.scrolls && !narrow.page ? pass('at 320px the table scrolls inside its wrapper and the page does not') : fail(`320px table: ${JSON.stringify(narrow)}`);
await page.setViewport({ width: 1280, height: 800 });

// ---- pagination ---------------------------------------------------------------------------------------
console.log('\nPagination');
await open(1280);
const pg = await page.evaluate(() => { const nav = document.querySelector('nav.pagination'); const links = [...nav.querySelectorAll('a.key')]; return { label: nav.getAttribute('aria-label'), current: nav.querySelectorAll('[aria-current="page"]').length, rels: [...nav.querySelectorAll('[rel]')].map((a) => a.rel).join(), namesHaveText: links.every((a) => { const name = (a.getAttribute('aria-label') ?? a.textContent).toLowerCase(); return name.includes(a.textContent.trim().toLowerCase()); }), gapHidden: nav.querySelector('.pagination__gap').getAttribute('aria-hidden') === 'true', list: nav.querySelector('ul')?.children.length }; });
pg.label && pg.current === 1 && pg.rels === 'prev,next' && pg.namesHaveText && pg.gapHidden && pg.list === 7 ? pass('a labelled nav with one current page, prev and next, names that contain the visible text, and a hidden gap') : fail(`pagination: ${JSON.stringify(pg)}`);

// ---- footer ---------------------------------------------------------------------------------------
console.log('\nFooter');
await open(1280);
const foot = await page.evaluate(() => { const f = document.querySelector('footer.sitefoot'); const a = f?.querySelector('a[href]'); return { copy: f?.textContent.includes('\u00a9 2026 Chris Simari'), href: a?.href, name: a?.textContent.trim(), h: a?.getBoundingClientRect().height }; });
foot.copy && foot.href === 'https://chrissimari.com/projects/simar-ui' && foot.name === 'simar-ui' && foot.h >= 24 ? pass('the footer has the copyright and links to chrissimari.com/projects/simar-ui (24px target)') : fail(`footer: ${JSON.stringify(foot)}`);

// ---- breadcrumb -----------------------------------------------------------------------------------
console.log('\nBreadcrumb');
await open(1280);
const bc = await page.evaluate(() => { const nav = document.querySelector('nav[aria-label="Breadcrumb"]'); const items = [...nav.querySelectorAll('ol > li')]; const last = items.at(-1); return { list: nav.querySelector('ol') !== null, n: items.length, current: nav.querySelectorAll('[aria-current="page"]').length, lastIsText: last.getAttribute('aria-current') === 'page' && !last.querySelector('a'), links: items.slice(0, -1).every((li) => li.querySelector('a[href]')), heights: [...nav.querySelectorAll('a')].every((a) => a.getBoundingClientRect().height >= 24) }; });
bc.list && bc.n === 4 && bc.current === 1 && bc.lastIsText && bc.links && bc.heights ? pass('an ordered list in a labelled nav: links, then the current page as plain text (24px targets)') : fail(`breadcrumb: ${JSON.stringify(bc)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(200);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('a long breadcrumb wraps at 320px without sideways scrolling') : fail('the breadcrumb overflows at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- media ----------------------------------------------------------------------------------------
console.log('\nMedia');
await open(1280);
const md = await page.evaluate(() => {
  const figs = [...document.querySelectorAll('section[aria-labelledby="media"] figure.media')];
  const imgs = [...document.querySelectorAll('section[aria-labelledby="media"] figure.media img')];
  return {
    figs: figs.length,
    named: imgs.every((i) => i.hasAttribute('alt') && i.alt.trim() !== ''),
    sized: imgs.every((i) => i.hasAttribute('width') && i.hasAttribute('height')),
    captioned: figs.every((f) => f.querySelector('figcaption')),
    audioNamed: [...document.querySelectorAll('section[aria-labelledby="media"] audio')].every((a) => a.hasAttribute('controls') && a.getAttribute('aria-labelledby')),
    square: (() => { const r = document.querySelector('.media--1x1 img').getBoundingClientRect(); return Math.abs(r.width - r.height) <= 1; })(),
    wide: (() => { const r = document.querySelector('.media--16x9 img').getBoundingClientRect(); return Math.abs(r.width / r.height - 16 / 9) < 0.02; })(),
  };
});
md.figs === 3 && md.named && md.sized && md.captioned && md.audioNamed ? pass('each figure has a caption, each image its alt, width and height, and the audio is named and has controls') : fail(`media markup: ${JSON.stringify(md)}`);
md.square && md.wide ? pass('media--1x1 and media--16x9 hold their shape') : fail(`media shapes: ${JSON.stringify(md)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(200);
const mo = await page.evaluate(() => {
  const fig = document.createElement('figure');
  fig.className = 'media';
  fig.innerHTML = '<video controls width="1920" height="1080"></video>';
  document.querySelector('section[aria-labelledby="media"] .panel').append(fig);
  const v = fig.querySelector('video').getBoundingClientRect();
  const out = { page: document.documentElement.scrollWidth <= innerWidth + 1, video: v.right <= innerWidth };
  fig.remove();
  return out;
});
mo.page && mo.video ? pass('a wide image and a 1920px video shrink to fit at 320px without sideways scrolling') : fail(`media at 320px: ${JSON.stringify(mo)}`);
await page.setViewport({ width: 1280, height: 800 });

// ---- card -----------------------------------------------------------------------------------------
console.log('\nCard');
await open(1280);
const cd = await page.evaluate(() => {
  const cards = [...document.querySelectorAll('section[aria-labelledby="cards"] article.card')];
  const linked = cards[0];
  const link = linked.querySelector('.card__link');
  const lr = link.getBoundingClientRect(), cr = linked.getBoundingClientRect();
  const after = getComputedStyle(link, '::after');
  // A footer button added to the linked card must still be clickable above the stretched link.
  const footer = document.createElement('div');
  footer.className = 'card__footer';
  footer.innerHTML = '<button class="key" type="button">Follow</button>';
  linked.append(footer);
  const btn = footer.querySelector('button');
  btn.scrollIntoView({ block: 'center', behavior: 'instant' });
  const br = btn.getBoundingClientRect();
  const top = document.elementFromPoint(br.x + br.width / 2, br.y + br.height / 2);
  return {
    n: cards.length,
    headings: cards.every((c) => c.querySelector('h4.card__title')),
    oneLink: linked.querySelectorAll('a[href]').length === 1 && link.closest('h4') !== null,
    covers: after.position === 'absolute' && cr.height > lr.height,
    imgAlt: linked.querySelector('img').getAttribute('alt') === '',
    footerClickable: top === btn || btn.contains(top),
    done: footer.remove(),
  };
});
cd.n === 3 && cd.headings && cd.oneLink && cd.imgAlt ? pass('each card is an article with a heading; the linked card has one link, inside its heading') : fail(`card markup: ${JSON.stringify(cd)}`);
cd.covers && cd.footerClickable ? pass('the link covers the whole card and footer buttons stay clickable above it') : fail(`card link cover: ${JSON.stringify(cd)}`);
await page.focus('section[aria-labelledby="cards"] .card__link');
await page.keyboard.press('Shift'); // a key press makes the focus count as keyboard focus (:focus-visible)
const ring = await page.evaluate(() => { const l = document.querySelector('.card__link'); const o = getComputedStyle(l, '::after'); return { w: parseFloat(o.outlineWidth), style: o.outlineStyle }; });
ring.w >= 2 && ring.style !== 'none' ? pass('keyboard focus on the card link draws a ring round the card') : fail(`card focus ring: ${JSON.stringify(ring)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(200);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('cards stack at 320px without sideways scrolling') : fail('cards overflow at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- button group ---------------------------------------------------------------------------------
console.log('\nButton group');
await open(1280);
const kg = await page.evaluate(() => {
  const sec = document.querySelector('section[aria-labelledby="key-groups"]');
  const groups = [...sec.querySelectorAll('.key-group')];
  const radii = (g) => [...g.querySelectorAll('.key')].map((k) => getComputedStyle(k));
  const h = groups[0] && radii(groups[0]);
  const r = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--radius'));
  return {
    n: groups.length,
    named: groups.every((g) => ['group', 'radiogroup'].includes(g.getAttribute('role')) && g.getAttribute('aria-label')),
    endsOnly: h && parseFloat(h[0].borderTopLeftRadius) === r && parseFloat(h[0].borderTopRightRadius) === 0 && parseFloat(h.at(-1).borderTopRightRadius) === r && parseFloat(h[1].borderTopLeftRadius) === 0,
    toggles: [...sec.querySelectorAll('[aria-pressed]')].every((b) => b.tagName === 'BUTTON' && ['true', 'false'].includes(b.getAttribute('aria-pressed'))),
    radios: [...sec.querySelectorAll('input[type=radio]')].every((i) => i.closest('label')) && sec.querySelectorAll('input[name="kg-size"]').length === 4,
    heights: [...sec.querySelectorAll('.key')].every((k) => k.getBoundingClientRect().height >= 24),
  };
});
kg.n === 4 && kg.named && kg.toggles && kg.radios && kg.heights ? pass('each group has a role and a name; toggles are buttons with aria-pressed; radios are native in labels (24px targets)') : fail(`key group markup: ${JSON.stringify(kg)}`);
kg.endsOnly ? pass('only the two outer ends of a group are rounded') : fail(`key group radii: ${JSON.stringify(kg)}`);
const tg = await page.evaluate(() => { const b = document.querySelector('[data-toggle-group] [aria-pressed="false"]'); b.click(); return b.getAttribute('aria-pressed'); });
tg === 'true' ? pass('a toggle key flips aria-pressed when clicked') : fail(`toggle: ${tg}`);
await page.focus('input[name="kg-size"][value="m"]');
await page.keyboard.press('ArrowRight');
const arrow = await page.evaluate(() => document.querySelector('input[name="kg-size"]:checked')?.value);
arrow === 'l' ? pass('the arrow keys move the choice through the radio group, skipping the disabled one') : fail(`radio arrows: ${arrow}`);
await page.keyboard.press('ArrowRight');
(await page.evaluate(() => document.querySelector('input[name="kg-size"]:checked')?.value)) === 's' ? pass('and it wraps round') : fail('radio group did not wrap');
await page.setViewport({ width: 320, height: 700 });
await wait(200);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('groups wrap at 320px without sideways scrolling') : fail('a button group overflows at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- styles ---------------------------------------------------------------------------------------
console.log('\nStyles');
await open(1280);
const STYLES = { basic: ['2px', '2px'], brutal: ['0px', '0px'], classic: ['14px', '18px'], crisp: ['8px', '12px'], deep: ['8px', '14px'], flat: ['4px', '4px'], line: ['6px', '10px'], round: ['20px', '28px'], soft: ['12px', '20px'] };
const styleInfo = await page.evaluate(() => ({
  panel: !!document.querySelector('#page-settings select#style-select'),
  label: !!document.querySelector('label[for="style-select"]'),
  options: [...document.querySelector('#style-select').options].map((o) => o.value || 'flat').join(),
  start: document.documentElement.dataset.style ?? '',
}));
styleInfo.panel && styleInfo.label && styleInfo.start === '' && styleInfo.options === 'flat,basic,brutal,classic,crisp,deep,line,round,soft' ? pass('the Page settings panel has a labelled Style select with nine styles, Flat first and the rest alphabetical') : fail(`style select: ${JSON.stringify(styleInfo)}`);
const applied = [];
for (const [name, [radius, large]] of Object.entries(STYLES)) {
  await page.select('#style-select', name === 'flat' ? '' : name);
  const got = await page.evaluate(() => {
    const key = document.querySelector('section[aria-labelledby="buttons"] .key'), panel = document.querySelector('.panel');
    return { attr: document.documentElement.dataset.style ?? '', key: getComputedStyle(key).borderTopLeftRadius, panel: getComputedStyle(panel).borderTopLeftRadius, tab: document.querySelector('#style-select-tab').value };
  });
  if (!(got.attr === (name === 'flat' ? '' : name) && got.key === radius && got.panel === large && got.tab === (name === 'flat' ? '' : name))) applied.push(`${name}: ${JSON.stringify(got)}`);
}
applied.length === 0 ? pass('each style sets its own radius on keys and surfaces, and the settings tab select follows') : fail(`styles: ${applied.join(' | ')}`);
await page.select('#style-select', 'brutal');
const outline = await page.evaluate(() => { const i = document.querySelector('#f-name'); const sh = getComputedStyle(i).boxShadow; const k = getComputedStyle(document.querySelector('.panel')).boxShadow; return { input: sh.includes('2px'), panel: k.includes('2px') }; });
outline.input && outline.panel ? pass('a style with no soft shadows still draws an outline round inputs and panels') : fail(`outline: ${JSON.stringify(outline)}`);
await page.reload();
await wait(400);
(await page.evaluate(() => document.documentElement.dataset.style ?? '')) === 'brutal' ? pass('the chosen style is remembered and applied on reload') : fail('the style was not remembered');
await page.select('#style-select', '');
(await page.evaluate(() => localStorage.getItem('simar-ui:style'))) === null ? pass('choosing Flat clears the remembered style') : fail('Flat left a remembered style');
await page.setViewport({ width: 320, height: 700 });
await wait(200);
await page.select('#style-select', 'round');
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('the roundest style fits at 320px without sideways scrolling') : fail('a style overflows at 320px');
await page.select('#style-select', '');
await page.setViewport({ width: 1280, height: 800 });

// ---- code block gutter ----------------------------------------------------------------------------
console.log('\nCode gutter');
await open(1280);
const gut = await page.evaluate(() => {
  const pre = [...document.querySelectorAll('.code pre')].find((p) => p.querySelector('.code__line') && p.scrollWidth > p.clientWidth);
  if (!pre) return { none: true };
  const line = pre.querySelector('.code__line');
  const b = getComputedStyle(line, '::before'); return { pad: getComputedStyle(pre).paddingLeft, gutter: b.paddingLeft, gap: b.paddingRight, margin: b.marginRight, sticky: b.position };
});
gut.none ? pass('(no code block wide enough to scroll sideways on this page, so the gutter check is skipped)') : gut.pad === '0px' && gut.sticky === 'sticky' && parseFloat(gut.gutter) >= 16 && parseFloat(gut.gap) >= 16 && gut.margin === '0px' ? pass('the sticky line numbers carry the left padding and the gap, so scrolled code cannot show beside them') : fail(`code gutter: ${JSON.stringify(gut)}`);

// ---- switch cap -----------------------------------------------------------------------------------
console.log('\nSwitch cap');
await open(1280);
const swc = await page.evaluate(async () => {
  const sw = document.querySelector('.switch'); const input = sw.querySelector('input'); const key = sw.querySelector('.key');
  sw.scrollIntoView({ block: 'center', behavior: 'instant' });
  const read = () => { const c = getComputedStyle(key); return { w: key.offsetWidth, h: key.offsetHeight, radius: c.borderTopLeftRadius, shadow: c.boxShadow !== 'none', dot: parseFloat(getComputedStyle(key, '::after').width) }; };
  const out = {};
  for (const style of ['', 'classic', 'line', 'brutal']) {
    if (style) document.documentElement.dataset.style = style; else delete document.documentElement.dataset.style;
    for (const on of [false, true]) { input.checked = on; await new Promise((r) => setTimeout(r, 350)); out[`${style || 'flat'}-${on ? 'on' : 'off'}`] = read(); }
  }
  delete document.documentElement.dataset.style;
  return out;
});
const swBad = Object.keys(swc).filter((k) => k.endsWith('-on')).filter((on) => { const off = swc[on.replace('-on', '-off')], o = swc[on]; return !(o.w === off.w && o.h === off.h && o.radius === off.radius && o.shadow && o.w > 14); });
swBad.length === 0 ? pass('the switch cap keeps its size, round shape and raised look when turned on, in four styles (never just the dot)') : fail(`switch cap: ${swBad.join(', ')} ${JSON.stringify(swc)}`);

// ---- confirmation dialog --------------------------------------------------------------------------
console.log('\nConfirmation dialog');
await open(1280);
const confirmUi = async (id) => {
  const trigger = `[data-dialog-open="${id}"]`;
  await page.$eval(trigger, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.click(trigger);
  await wait(350);
  return page.evaluate((id) => {
    const d = document.getElementById(id);
    const ref = (attr) => { const t = document.getElementById(d.getAttribute(attr)); return t ? t.textContent.trim().length > 0 : false; };
    return { open: d.open, role: d.getAttribute('role'), named: ref('aria-labelledby'), described: ref('aria-describedby'), focus: document.activeElement.value, inside: d.contains(document.activeElement) };
  }, id);
};
const cd1 = await confirmUi('confirm-delete');
cd1.open && cd1.role === 'alertdialog' && cd1.named && cd1.described ? pass('the confirmation is an alertdialog named by its title and described by its message') : fail(`confirm markup: ${JSON.stringify(cd1)}`);
cd1.inside && cd1.focus === 'cancel' ? pass('focus starts on the safe action, Cancel') : fail(`confirm focus: ${JSON.stringify(cd1)}`);
const trapped = [];
// The page behind a modal is inert, so Tab either stays in the dialog or goes out to the browser's own UI (focus on <body>); it never lands on the page.
for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); trapped.push(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement.closest('#confirm-delete'))); }
trapped.every(Boolean) ? pass('Tab never reaches the page behind the open confirmation') : fail(`Tab reached the page behind the dialog: ${trapped}`);
await page.focus('#confirm-delete button[value="cancel"]');
await page.keyboard.press('Escape');
await wait(300);
const esc = await page.evaluate(() => ({ open: document.getElementById('confirm-delete').open, how: document.querySelector('output[for="confirm-delete"]').value, back: document.activeElement.getAttribute('data-dialog-open') }));
!esc.open && esc.how === 'dismissed' && esc.back === 'confirm-delete' ? pass('Esc cancels ("dismissed") and focus returns to the button that opened it') : fail(`confirm Esc: ${JSON.stringify(esc)}`);
await confirmUi('confirm-delete');
await page.click('#confirm-delete button[value="deleted"]');
await wait(300);
(await page.$eval('output[for="confirm-delete"]', (o) => o.value)) === 'deleted' ? pass('the destructive action closes it with its own value ("deleted")') : fail('confirm action value');
const cd2 = await confirmUi('confirm-send');
cd2.open && cd2.focus === 'cancel' && cd2.role === 'alertdialog' && cd2.named && cd2.described === false ? pass('a dialog with no separate description is still named, and starts on the safe action') : fail(`confirm 2: ${JSON.stringify(cd2)}`);
await page.keyboard.press('Escape');
await wait(250);
await page.setViewport({ width: 320, height: 700 });
await confirmUi('confirm-delete');
const confirmNarrow = await page.evaluate(() => { const r = document.getElementById('confirm-delete').getBoundingClientRect(); return { fits: r.left >= 0 && r.right <= innerWidth, page: document.documentElement.scrollWidth <= innerWidth + 1 }; });
confirmNarrow.fits && confirmNarrow.page ? pass('the confirmation fits a 320px screen') : fail(`confirm at 320px: ${JSON.stringify(confirmNarrow)}`);
await page.keyboard.press('Escape');
await wait(250);
await page.setViewport({ width: 1280, height: 800 });

// ---- bottom sheet ---------------------------------------------------------------------------------
console.log('\nBottom sheet');
const sheetUi = async (width) => {
  await page.setViewport({ width, height: 700 });
  await page.$eval('[data-dialog-open="share-sheet"]', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.click('[data-dialog-open="share-sheet"]');
  await wait(450);
  return page.evaluate(() => {
    const d = document.getElementById('share-sheet'), r = d.getBoundingClientRect();
    const name = document.getElementById(d.getAttribute('aria-labelledby'));
    return { open: d.open, named: !!name && name.textContent.trim().length > 0, left: r.left, right: r.right, bottom: r.bottom, top: r.top, vw: innerWidth, vh: innerHeight, page: document.documentElement.scrollWidth <= innerWidth + 1, inside: d.contains(document.activeElement) };
  });
};
await open(1280);
const bs1 = await sheetUi(390);
bs1.open && bs1.named && bs1.inside ? pass('the bottom sheet is a modal dialog named by its title, with focus inside') : fail(`bottom sheet: ${JSON.stringify(bs1)}`);
Math.abs(bs1.bottom - bs1.vh) <= 1 && bs1.left <= 0 && bs1.right >= bs1.vw && bs1.page ? pass('on a phone it is docked to the bottom edge at full width') : fail(`bottom sheet phone: ${JSON.stringify(bs1)}`);
await page.keyboard.press('Escape');
await wait(300);
const bsEsc = await page.evaluate(() => ({ open: document.getElementById('share-sheet').open, how: document.querySelector('output[for="share-sheet"]').value, back: document.activeElement.getAttribute('data-dialog-open') }));
!bsEsc.open && bsEsc.how === 'dismissed' && bsEsc.back === 'share-sheet' ? pass('Esc closes it and focus returns to the key that opened it') : fail(`bottom sheet Esc: ${JSON.stringify(bsEsc)}`);
await sheetUi(390);
await page.click('#share-sheet button[aria-label="Close"]');
await wait(300);
(await page.$eval('output[for="share-sheet"]', (o) => o.value)) === 'cancel' ? pass('the Close key closes it') : fail('bottom sheet Close key');
const bs2 = await sheetUi(1280);
bs2.bottom >= bs2.vh - 1 && bs2.left > 100 && bs2.right < bs2.vw - 100 ? pass('from the md breakpoint up it is a centred column on the bottom edge') : fail(`bottom sheet desktop: ${JSON.stringify(bs2)}`);
await page.keyboard.press('Escape');
await wait(250);
const bs3 = await sheetUi(320);
bs3.left >= 0 && bs3.right <= bs3.vw && bs3.page ? pass('it fits a 320px screen') : fail(`bottom sheet 320px: ${JSON.stringify(bs3)}`);
await page.keyboard.press('Escape');
await wait(250);
await page.setViewport({ width: 1280, height: 800 });

// ---- search bar -----------------------------------------------------------------------------------
console.log('\nSearch bar');
await open(1280);
await page.$eval('#crew-q', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const sb1 = await page.evaluate(() => {
  const bar = document.querySelector('section[aria-labelledby="searchbars"] .searchbar'), input = bar.querySelector('input'), clear = bar.querySelector('[data-clear]');
  const box = (n) => { const r = n.getBoundingClientRect(); return r.width >= 24 && r.height >= 24; };
  return { tag: bar.tagName, label: bar.getAttribute('aria-label'), field: document.querySelector('label[for="crew-q"]')?.textContent.trim(), type: input.type, submit: bar.querySelector('button[type="submit"]')?.textContent.trim(), shown: !clear.hidden, clearName: clear.getAttribute('aria-label'), clearBox: box(clear), submitBox: box(bar.querySelector('button[type="submit"]')) };
});
sb1.tag === 'SEARCH' && sb1.label && sb1.field && sb1.type === 'search' && sb1.submit === 'Search' ? pass('a search landmark with a named field of type search and a Search submit key') : fail(`search bar: ${JSON.stringify(sb1)}`);
sb1.shown && sb1.clearName === 'Clear search' && sb1.clearBox && sb1.submitBox ? pass('Clear shows while there is text, is named, and both keys are 24px or larger') : fail(`search clear: ${JSON.stringify(sb1)}`);
await page.focus('#crew-q');
await page.keyboard.press('Tab');
const sbTab = await page.evaluate(() => document.activeElement.getAttribute('data-clear') !== null);
sbTab ? pass('Tab goes from the field to the Clear key') : fail('search: Tab order');
await page.keyboard.press('Enter');
const sb2 = await page.evaluate(() => ({ value: document.getElementById('crew-q').value, focus: document.activeElement.id, hidden: document.querySelector('#crew-q ~ [data-clear]').hidden }));
sb2.value === '' && sb2.focus === 'crew-q' && sb2.hidden ? pass('Clear empties the field, hides itself and returns focus to the field') : fail(`search cleared: ${JSON.stringify(sb2)}`);
await page.keyboard.type('Dallas');
await page.keyboard.press('Escape');
const sb3 = await page.evaluate(() => ({ value: document.getElementById('crew-q').value, focus: document.activeElement.id }));
sb3.value === '' && sb3.focus === 'crew-q' ? pass('Esc clears typed text and keeps focus in the field') : fail(`search Esc: ${JSON.stringify(sb3)}`);
await page.setViewport({ width: 320, height: 700 });
const sb4 = await page.evaluate(() => { const bar = document.querySelector('section[aria-labelledby="searchbars"] .searchbar'), r = bar.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth + 1; });
sb4 ? pass('the search bar fits a 320px screen') : fail('search bar overflows at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- time picker ----------------------------------------------------------------------------------
console.log('\nTime picker');
await open(1280);
await page.$eval('#tp-call', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const tp1 = await page.evaluate(() => {
  const root = document.getElementById('tp-call').closest('.timepicker'), key = root.querySelector('.timepicker__button'), pop = root.querySelector('.timepicker__pop');
  const r = key.getBoundingClientRect();
  return { type: document.getElementById('tp-call').type, name: key.getAttribute('aria-label'), expanded: key.getAttribute('aria-expanded'), controls: key.getAttribute('popovertarget') === pop.id, size: r.width >= 24 && r.height >= 24, role: pop.getAttribute('role'), groups: [...pop.querySelectorAll('fieldset')].map((f) => f.querySelector('legend').textContent), orphans: [...pop.querySelectorAll('input')].every((i) => !i.form) };
});
tp1.type === 'time' && tp1.name === 'Choose time' && tp1.expanded === 'false' && tp1.controls && tp1.size && tp1.role === 'dialog' ? pass('the native time field stays; the clock key is named, 24px or larger, and opens a popover dialog') : fail(`time picker: ${JSON.stringify(tp1)}`);
tp1.groups.join() === 'Hour,Minute,AM or PM' && tp1.orphans ? pass('hour, minute and AM or PM are native radio groups named by legends, outside any form so they never submit') : fail(`time groups: ${JSON.stringify(tp1)}`);
await page.click('#tp-call ~ .timepicker__button');
await wait(300);
const tp2 = await page.evaluate(() => ({ focus: document.activeElement.name, value: document.activeElement.value, checked: document.activeElement.checked, expanded: document.querySelector('#tp-call ~ .timepicker__button').getAttribute('aria-expanded'), minute: document.querySelector('#tp-call ~ .timepicker__pop input[name$="minute"]:checked')?.value, period: document.querySelector('#tp-call ~ .timepicker__pop input[name$="period"]:checked')?.value }));
/hour$/.test(tp2.focus) && tp2.value === '7' && tp2.checked && tp2.expanded === 'true' && tp2.minute === '30' && tp2.period === 'pm' ? pass('opening shows the current time (7, 30, PM) and puts focus on the chosen hour') : fail(`time open: ${JSON.stringify(tp2)}`);
await page.keyboard.press('ArrowRight');
await wait(50);
const tp3 = await page.evaluate(() => document.getElementById('tp-call').value);
tp3 === '20:30' ? pass('an arrow key moves to the next hour and writes the field at once (20:30)') : fail(`time arrow: ${tp3}`);
await page.keyboard.press('Tab');
await page.keyboard.press('ArrowDown');
await wait(50);
const tp4 = await page.evaluate(() => ({ value: document.getElementById('tp-call').value, name: document.activeElement.name }));
/minute$/.test(tp4.name) && /^20:\d\d$/.test(tp4.value) && tp4.value !== '20:30' ? pass('Tab reaches the minutes group, and an arrow changes the minute') : fail(`time minute: ${JSON.stringify(tp4)}`);
await page.keyboard.press('Escape');
await wait(300);
const tp5 = await page.evaluate(() => ({ open: document.querySelector('#tp-call ~ .timepicker__pop').matches(':popover-open'), back: document.activeElement.classList.contains('timepicker__button') }));
!tp5.open && tp5.back ? pass('Esc closes it and focus returns to the clock key') : fail(`time Esc: ${JSON.stringify(tp5)}`);
await page.$eval('#tp-call', (n) => { n.value = '07:07'; n.dispatchEvent(new Event('input', { bubbles: true })); });
await page.click('#tp-call ~ .timepicker__button');
await wait(300);
const tp6 = await page.evaluate(() => ({ minute: document.querySelector('#tp-call ~ .timepicker__pop input[name$="minute"]:checked')?.value, period: document.querySelector('#tp-call ~ .timepicker__pop input[name$="period"]:checked')?.value }));
tp6.minute === '7' && tp6.period === 'am' ? pass('a typed time (07:07) is shown in the choices, with its off-step minute kept') : fail(`time typed: ${JSON.stringify(tp6)}`);
await page.click('#tp-call ~ .timepicker__pop [data-clear]');
const tp7 = await page.evaluate(() => document.getElementById('tp-call').value);
tp7 === '' ? pass('Clear empties the field') : fail(`time clear: ${tp7}`);
await page.keyboard.press('Escape');
await wait(250);
await page.$eval('#tp-24', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.click('#tp-24 ~ .timepicker__button');
await wait(300);
const tp8 = await page.evaluate(() => { const p = document.querySelector('#tp-24 ~ .timepicker__pop'); return { hours: p.querySelectorAll('input[name$="hour"]').length, minutes: p.querySelectorAll('input[name$="minute"]').length, period: p.querySelectorAll('input[name$="period"]').length }; });
tp8.hours === 24 && tp8.minutes === 4 && tp8.period === 0 ? pass('a 24-hour picker offers 24 hours, minutes by 15 and no AM or PM') : fail(`time 24h: ${JSON.stringify(tp8)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(150);
const tp9 = await page.evaluate(() => { const r = document.querySelector('#tp-24 ~ .timepicker__pop').getBoundingClientRect(); return { fits: r.left >= 0 && r.right <= innerWidth, page: document.documentElement.scrollWidth <= innerWidth + 1, key: [...document.querySelectorAll('#tp-24 ~ .timepicker__pop .key')].every((k) => { const b = k.getBoundingClientRect(); return b.width >= 24 && b.height >= 24; }) }; });
tp9.fits && tp9.page && tp9.key ? pass('the picker fits a 320px screen and its keys stay 24px or larger') : fail(`time 320px: ${JSON.stringify(tp9)}`);
await page.keyboard.press('Escape');
await wait(250);
await page.setViewport({ width: 1280, height: 800 });

// ---- calendar -------------------------------------------------------------------------------------
console.log('\nCalendar');
await open(1280);
const calRoot = 'section[aria-labelledby="calendars"] .panel:nth-of-type(1) [data-calendar]';
const calState = () => page.evaluate((sel) => {
  const root = document.querySelector(sel), input = root.querySelector('input'), grid = root.querySelector('.cal__grid');
  const tabbable = [...grid.querySelectorAll('.day')].filter((d) => d.tabIndex === 0);
  return {
    value: input.value, title: root.querySelector('.cal__title').textContent, grid: grid.getAttribute('aria-label'),
    pressed: [...grid.querySelectorAll('[aria-pressed="true"]')].map((d) => d.dataset.date),
    tabbable: tabbable.map((d) => d.dataset.date), focus: document.activeElement.dataset.date ?? document.activeElement.dataset.nav ?? document.activeElement.localName,
    prev: root.querySelector('[data-nav="-1"]').getAttribute('aria-disabled'), next: root.querySelector('[data-nav="1"]').getAttribute('aria-disabled'),
  };
}, calRoot);
await page.$eval(calRoot, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const cal1 = await page.evaluate((sel) => {
  const root = document.querySelector(sel), grid = root.querySelector('.cal__grid'), days = [...grid.querySelectorAll('.day')];
  const keys = [...root.querySelectorAll('.cal__head .key')];
  return {
    type: root.querySelector('input').type, label: root.querySelector('input').labels[0]?.textContent, role: grid.getAttribute('role'),
    buttons: days.every((d) => d.localName === 'button' && d.type === 'button' && /\d{4}/.test(d.getAttribute('aria-label'))),
    count: days.length, dow: [...grid.querySelectorAll('.cal__dow')].every((d) => d.getAttribute('aria-hidden') === 'true'), first: grid.querySelector('.cal__dow').textContent,
    keys: keys.map((k) => k.getAttribute('aria-label')), live: root.querySelector('.cal [aria-live="polite"]')?.textContent,
    big: [...keys, ...days].every((n) => { const r = n.getBoundingClientRect(); return r.width >= 24 && r.height >= 24; }),
  };
}, calRoot);
cal1.type === 'date' && cal1.label === 'Screening night' && cal1.role === 'group' && cal1.buttons && cal1.count === 31 && cal1.dow && cal1.first === 'Mon'
  ? pass('the native date field stays, labelled; the month is a named group of 31 native day buttons, each named with its full date, weeks from Monday') : fail(`calendar structure: ${JSON.stringify(cal1)}`);
cal1.keys.join() === 'Previous month,Next month' && cal1.live === 'October 2026' && cal1.big ? pass('Previous and Next month keys are named, a polite live region says the month shown, and every target is 24px or larger') : fail(`calendar keys: ${JSON.stringify(cal1)}`);
const cal2 = await calState();
cal2.title === 'October 2026' && cal2.grid === 'October 2026' && cal2.pressed.join() === '2026-10-31' && cal2.tabbable.join() === '2026-10-31' && cal2.prev === 'true' && cal2.next === 'false'
  ? pass('it opens on the chosen day (31 October), which is pressed and the only day in the Tab order; Previous is switched off at the min month') : fail(`calendar start: ${JSON.stringify(cal2)}`);
const todayCheck = await page.evaluate(() => {
  const root = document.querySelector('section[aria-labelledby="calendars"] .panel:nth-of-type(2) [data-calendar]'), d = new Date();
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const current = [...root.querySelectorAll('[aria-current]')];
  return { ok: current.length === 1 && current[0].dataset.date === key && current[0].getAttribute('aria-current') === 'date' && current[0].tabIndex === 0, first: root.querySelector('.cal__dow').textContent };
});
todayCheck.ok && todayCheck.first === 'Sun' ? pass('with no value it opens on this month, today is aria-current="date" and is the day in the Tab order; weeks start on Sunday by default') : fail(`calendar today: ${JSON.stringify(todayCheck)}`);
// Keyboard: after the field come Previous, Next, then the one day in the Tab order.
await page.focus(`${calRoot} [data-nav="-1"]`);
for (let i = 0; i < 2; i++) await page.keyboard.press('Tab');
const cal3 = await calState();
cal3.focus === '2026-10-31' ? pass('Tab goes from Previous to Next to the chosen day (Previous stays focusable at the min month)') : fail(`calendar tab: ${JSON.stringify(cal3)}`);
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('ArrowUp');
const cal4 = await calState();
cal4.focus === '2026-10-23' && cal4.tabbable.join() === '2026-10-23' && cal4.value === '2026-10-31' ? pass('Left and Up move a day and a week, carrying the one Tab stop, without changing the value') : fail(`calendar arrows: ${JSON.stringify(cal4)}`);
await page.keyboard.press('Home');
const homeAt = (await calState()).focus;
await page.keyboard.press('End');
const endAt = (await calState()).focus;
homeAt === '2026-10-19' && endAt === '2026-10-25' ? pass('Home and End go to the Monday and Sunday of that week') : fail(`calendar home/end: ${homeAt} ${endAt}`);
await page.$eval(`${calRoot} input`, (n) => { window.__calChanges = 0; n.addEventListener('change', () => window.__calChanges++); });
await page.keyboard.press('Enter');
const cal5 = await calState();
const fired = await page.evaluate(() => window.__calChanges);
cal5.value === '2026-10-25' && cal5.pressed.join() === '2026-10-25' && fired === 1 && cal5.focus === '2026-10-25' ? pass('Enter picks the day: the field gets 2026-10-25, it alone is pressed, one change event fires, focus stays') : fail(`calendar enter: ${JSON.stringify({ ...cal5, fired })}`);
await page.keyboard.press('PageDown');
const cal6 = await calState();
cal6.focus === '2026-11-25' && cal6.title === 'November 2026' && cal6.prev === 'false' ? pass('Page Down goes to the same day next month, and the title says November 2026') : fail(`calendar pagedown: ${JSON.stringify(cal6)}`);
await page.keyboard.down('Shift');
await page.keyboard.press('PageDown');
await page.keyboard.up('Shift');
const cal7 = await calState();
cal7.focus === '2027-03-31' && cal7.title === 'March 2027' && cal7.next === 'true' ? pass('Shift + Page Down goes a year on, stopping at the max (31 March 2027), where Next is switched off') : fail(`calendar year: ${JSON.stringify(cal7)}`);
await page.keyboard.press('ArrowRight');
const cal8 = await calState();
cal8.focus === '2027-03-31' ? pass('an arrow past the max stays on the last day that can be picked') : fail(`calendar max: ${JSON.stringify(cal8)}`);
await page.$eval(`${calRoot} [data-nav="1"]`, (k) => k.click());
const cal9 = await calState();
cal9.title === 'March 2027' ? pass('Next does nothing at the max month') : fail(`calendar next at max: ${JSON.stringify(cal9)}`);
await page.click(`${calRoot} [data-nav="-1"]`);
const cal10 = await calState();
cal10.title === 'February 2027' && cal10.focus === '-1' ? pass('Previous shows the month before, and keeps focus') : fail(`calendar previous: ${JSON.stringify(cal10)}`);
await page.click(`${calRoot} [data-date="2027-02-14"]`);
const cal11 = await calState();
cal11.value === '2027-02-14' && cal11.pressed.join() === '2027-02-14' ? pass('clicking a day picks it') : fail(`calendar click: ${JSON.stringify(cal11)}`);
await page.$eval(`${calRoot} input`, (n) => { n.value = '2026-12-25'; n.dispatchEvent(new Event('input', { bubbles: true })); });
const cal12 = await calState();
cal12.title === 'December 2026' && cal12.pressed.join() === '2026-12-25' && cal12.tabbable.join() === '2026-12-25' ? pass('typing a date in the field moves the grid to it and presses it') : fail(`calendar typed: ${JSON.stringify(cal12)}`);
const calDisabled = await page.evaluate((sel) => { const root = document.querySelector(sel); root.querySelector('input').value = '2026-10-05'; root.querySelector('input').dispatchEvent(new Event('change')); return [...root.querySelectorAll('.day:disabled')].map((d) => d.dataset.date); }, calRoot);
calDisabled.length === 0 ? pass('no day inside min and max is switched off') : fail(`calendar disabled days: ${calDisabled}`);
const calTag = await page.evaluate(() => {
  const host = document.createElement('div');
  host.innerHTML = '<simar-calendar label="Last seen" name="last-seen" value="2027-01-13" min="2027-01-10" first-day="1" lit="red"></simar-calendar>';
  document.querySelector('main').append(host);
  SimarUI.init(host);
  const root = host.querySelector('[data-calendar]'), input = root?.querySelector('input');
  const out = { input: input?.type, name: input?.name, value: input?.value, min: input?.min, label: input?.labels[0]?.textContent, lit: root?.dataset.lit, first: root?.querySelector('.cal__dow')?.textContent,
    off: [...(root?.querySelectorAll('.day:disabled') ?? [])].map((d) => d.textContent).join(), pressed: root?.querySelector('[aria-pressed="true"]')?.dataset.date };
  host.remove();
  return out;
});
calTag.input === 'date' && calTag.name === 'last-seen' && calTag.value === '2027-01-13' && calTag.label === 'Last seen' && calTag.lit === 'red' && calTag.first === 'Mon' && calTag.off === '1,2,3,4,5,6,7,8,9' && calTag.pressed === '2027-01-13'
  ? pass('<simar-calendar> expands to the same markup, with its label, name, value, min, first-day and lit') : fail(`calendar tag: ${JSON.stringify(calTag)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(150);
const cal13 = await page.evaluate(() => [...document.querySelectorAll('[data-calendar]')].map((root) => {
  const r = root.querySelector('.cal').getBoundingClientRect();
  return r.left >= 0 && r.right <= innerWidth && [...root.querySelectorAll('.cal .day, .cal .key')].every((n) => { const b = n.getBoundingClientRect(); return b.width >= 24 && b.height >= 24; });
}).every(Boolean) && document.documentElement.scrollWidth <= innerWidth + 1);
cal13 ? pass('the calendar fits a 320px screen and its days and keys stay 24px or larger') : fail('calendar overflows at 320px');
await page.setViewport({ width: 1280, height: 800 });
const calNoJs = await (async () => {
  await page.setJavaScriptEnabled(false);
  await page.goto(url());
  const out = await page.evaluate(() => { const root = document.querySelector('[data-calendar]'); return { input: root.querySelector('input').type, value: root.querySelector('input').value, grid: !!root.querySelector('.cal') }; });
  await page.setJavaScriptEnabled(true);
  return out;
})();
calNoJs.input === 'date' && calNoJs.value === '2026-10-31' && !calNoJs.grid ? pass('without JavaScript it is the native date field, with its value') : fail(`calendar without JS: ${JSON.stringify(calNoJs)}`);

// Events, several months, the dialog for a day with several, and booking more on the same day.
await open(1280);
const bk = '#booking [data-calendar]';
await page.$eval(bk, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const ev1 = await page.evaluate((sel) => {
  const root = document.querySelector(sel);
  const day = (key) => root.querySelector(`[data-date="${key}"]`);
  return {
    months: [...root.querySelectorAll('.cal__grid')].map((g) => g.getAttribute('aria-label')), live: root.querySelector('.cal [aria-live]').textContent,
    navs: [...root.querySelectorAll('[data-nav]')].map((k) => k.closest('.cal__month') === root.querySelectorAll('.cal__month')[k.dataset.nav === '-1' ? 0 : 1]),
    listHidden: root.querySelector('.calendar__events').hidden,
    d19: [day('2026-12-19')?.dataset.events, day('2026-12-19')?.getAttribute('aria-label'), day('2026-12-19')?.disabled],
    d5: day('2026-12-05')?.getAttribute('aria-label'), d6: day('2026-12-06')?.getAttribute('aria-label'),
    note: root.querySelector('.calendar__note').textContent.trim(), noteRole: root.querySelector('.calendar__note').getAttribute('role'),
  };
}, bk);
ev1.months.join() === 'December 2026,January 2027' && ev1.live === 'December 2026 to January 2027' && ev1.navs.every(Boolean)
  ? pass('data-months="2" shows two named months, Previous on the first and Next on the last, and the live region names both') : fail(`calendar months: ${JSON.stringify(ev1)}`);
ev1.listHidden && ev1.d19[0] === '3' && /December 19, 2026, 3 events$/.test(ev1.d19[1]) && ev1.d19[2] === false && /December 5, 2026, 1 event$/.test(ev1.d5) && !/event/.test(ev1.d6)
  ? pass('the events list becomes marks on the days: a count in each booked day\'s name (3 events, 1 event), and a booked day stays pickable') : fail(`calendar events: ${JSON.stringify(ev1)}`);
ev1.noteRole === 'status' && /^3 events on Saturday, December 19, 2026\.\s*Show 3 events$/.test(ev1.note) ? pass('under the grid, a status says the chosen day holds 3 events, with a key to show them') : fail(`calendar note: ${JSON.stringify(ev1)}`);
await page.focus(`${bk} [data-date="2026-12-19"]`);
await page.keyboard.press('Enter');
await wait(300);
const ev2 = await page.evaluate(() => {
  const dialog = document.querySelector('#booking .calendar__dialog');
  return { open: dialog.open, modal: dialog.matches(':modal'), name: document.getElementById(dialog.getAttribute('aria-labelledby'))?.textContent,
    items: [...dialog.querySelectorAll('.calendar__list > li')].map((li) => li.querySelector('strong').textContent), focus: dialog.contains(document.activeElement) && document.activeElement.tagName };
});
ev2.open && ev2.modal && ev2.name === 'Saturday, December 19, 2026: 3 events' && ev2.items.join() === 'The Damned,X,The Cramps' && ev2.focus === 'H2'
  ? pass('picking a day with several events opens a modal dialog, named for the day, listing them in time order, with focus on its heading') : fail(`calendar dialog: ${JSON.stringify(ev2)}`);
await page.keyboard.press('Escape');
await wait(300);
const ev3 = await page.evaluate(() => ({ open: document.querySelector('#booking .calendar__dialog').open, focus: document.activeElement.dataset.date }));
!ev3.open && ev3.focus === '2026-12-19' ? pass('Esc closes it and focus returns to the day') : fail(`calendar dialog Esc: ${JSON.stringify(ev3)}`);
await page.click('#booking [data-show-events]');
await wait(300);
await page.click('#booking .calendar__dialog .key--accent');
await wait(300);
const ev4 = await page.evaluate(() => ({ open: document.querySelector('#booking .calendar__dialog').open, submitted: location.search }));
!ev4.open && ev4.submitted === '' ? pass('the Show key reopens it, and Done closes it without submitting the form around the calendar') : fail(`calendar dialog Done: ${JSON.stringify(ev4)}`);
await page.click(`${bk} [data-date="2026-12-05"]`);
await wait(300);
const ev5 = await page.evaluate(() => ({ open: document.querySelector('#booking .calendar__dialog').open, title: document.querySelector('#booking .calendar__dialog h2').textContent, items: document.querySelectorAll('#booking .calendar__list > li').length, note: document.querySelector('#booking .calendar__note').textContent.trim() }));
ev5.open && ev5.title === 'Saturday, December 5, 2026: 1 event' && ev5.items === 1 && /^1 event on Saturday, December 5, 2026\.\s*Show 1 event$/.test(ev5.note) ? pass('a day with one event opens the dialog too, and the status under the grid counts it') : fail(`calendar one event: ${JSON.stringify(ev5)}`);
await page.keyboard.press('Escape');
await wait(250);
await page.click(`${bk} [data-date="2026-12-06"]`);
const ev6 = await page.evaluate(() => document.querySelector('#booking .calendar__note').textContent.trim());
ev6 === 'No events on Sunday, December 6, 2026.' ? pass('a day with none says so') : fail(`calendar no events: ${ev6}`);
await page.click(`${bk} [data-date="2026-12-19"]`);
await wait(300);
await page.keyboard.press('Escape');
await wait(250);
await page.select('#booking-time', '18:00');
await page.type('#booking-band', 'Black Flag');
await page.click('#booking button[type="submit"]');
await wait(300);
const ev7 = await page.evaluate(() => ({ count: document.querySelector('#booking [data-date="2026-12-19"]').dataset.events, name: document.querySelector('#booking [data-date="2026-12-19"]').getAttribute('aria-label'),
  note: document.querySelector('#booking .calendar__note').textContent.trim(), search: location.search }));
ev7.count === '4' && /4 events$/.test(ev7.name) && /^4 events on/.test(ev7.note) && ev7.search === '' ? pass('booking a fourth session on 19 December adds it to the list, and the day, its name and the status count 4') : fail(`calendar booking: ${JSON.stringify(ev7)}`);
await page.click('#booking [data-show-events]');
await wait(300);
const ev8 = await page.evaluate(() => [...document.querySelectorAll('#booking .calendar__dialog .calendar__list strong')].map((n) => n.textContent).join());
ev8 === 'The Damned,X,Black Flag,The Cramps' ? pass('the dialog lists the new session in time order (6 PM, between 4 PM and 8 PM)') : fail(`calendar booked order: ${ev8}`);
await page.keyboard.press('Escape');
await wait(250);
await page.click('#booking [data-show-events]');
await wait(300);
const badge = await page.evaluate(() => { const st = getComputedStyle(document.querySelector('#booking [data-date="2026-12-19"]'), '::before'); return { text: st.content, border: parseFloat(st.borderTopWidth), style: st.borderTopStyle }; });
badge.text === '"4"' && badge.border >= 1 && badge.style === 'solid' ? pass('the count sits in an outlined badge at the day\'s corner') : fail(`calendar badge: ${JSON.stringify(badge)}`);
// Each event in the dialog has a checkbox (its words are its label) and a Delete key.
const ck1 = await page.evaluate(() => [...document.querySelectorAll('#booking .calendar__list > li')].map((row) => {
  const box = row.querySelector('input[type="checkbox"]'), del = row.querySelector('.calendar__event-delete');
  return { box: !!box && box.labels[0]?.textContent.replace(/\s+/g, ' ').trim(), del: del?.getAttribute('aria-label'), big: [box?.closest('.well'), del].every((n) => { const r = n?.getBoundingClientRect(); return r && r.width >= 24 && r.height >= 24; }) };
}));
ck1.length === 4 && ck1.every((r) => r.box && r.del === `Delete ${r.box}` && r.big) && /^Sat 19 Dec, 4:00 PM X, mixing/.test(ck1[1].box)
  ? pass('every event in the dialog has a checkbox labelled by its words and a Delete key named "Delete" plus those words, both 24px or larger') : fail(`calendar event controls: ${JSON.stringify(ck1)}`);
await page.click('#booking .calendar__list > li:nth-child(2) input[type="checkbox"]');
const ck2 = await page.evaluate(() => [...document.querySelectorAll('#booking .calendar__events > li[data-checked]')].map((li) => li.querySelector('strong').textContent));
ck2.join() === 'X' ? pass('checking an event sets data-checked on its item in the list') : fail(`calendar check: ${ck2}`);
await page.evaluate(() => document.querySelector('#booking [data-calendar]').addEventListener('calendar:delete', (e) => e.preventDefault(), { once: true }));
await page.click('#booking .calendar__list > li:nth-child(2) .calendar__event-delete');
const ck3 = await page.evaluate(() => document.querySelectorAll('#booking .calendar__events > li').length);
ck3 === 8 ? pass('a page that cancels calendar:delete keeps the event') : fail(`calendar delete cancel: ${ck3} items`);
await page.focus('#booking .calendar__list > li:nth-child(2) .calendar__event-delete');
await page.keyboard.press('Enter');
await wait(100);
const ck4 = await page.evaluate(() => ({
  items: [...document.querySelectorAll('#booking .calendar__events > li strong')].map((n) => n.textContent).join(), rows: [...document.querySelectorAll('#booking .calendar__list strong')].map((n) => n.textContent).join(),
  title: document.querySelector('#booking .calendar__dialog h2').textContent, status: document.querySelector('#booking .calendar__dialog [role="status"]').textContent,
  focus: document.activeElement.getAttribute('aria-label'), count: document.querySelector('#booking [data-date="2026-12-19"]').dataset.events,
}));
!/\bX\b/.test(ck4.items) && ck4.rows === 'The Damned,Black Flag,The Cramps' && ck4.title === 'Saturday, December 19, 2026: 3 events' && /^Deleted Sat 19 Dec, 4:00 PM X/.test(ck4.status) && /^Delete .*Black Flag/.test(ck4.focus) && ck4.count === '3'
  ? pass('Delete removes the event from the list and the dialog, says so in a status, counts 3 again, and moves focus to the next Delete key') : fail(`calendar delete: ${JSON.stringify(ck4)}`);
await page.click('#booking .calendar__dialog .key--accent');
await wait(300);
await page.click(`${bk} [data-date="2026-12-28"]`);
await wait(300);
await page.click('#booking .calendar__list .calendar__event-delete');
await wait(200);
const ck5 = await page.evaluate(() => ({ open: document.querySelector('#booking .calendar__dialog').open, focus: document.activeElement.dataset.date, count: document.querySelector('#booking [data-date="2026-12-28"]').dataset.events ?? null, note: document.querySelector('#booking .calendar__note').textContent.trim() }));
!ck5.open && ck5.focus === '2026-12-28' && ck5.count === null && ck5.note === 'No events on Monday, December 28, 2026.' ? pass('deleting a day\'s last event closes the dialog, returns focus to the day, and the day shows none') : fail(`calendar last delete: ${JSON.stringify(ck5)}`);
await page.focus(`${bk} [data-date="2026-12-31"]`);
await page.keyboard.press('ArrowRight');
const ev9 = await page.evaluate((sel) => ({ focus: document.activeElement.dataset.date, months: [...document.querySelectorAll(`${sel} .cal__grid`)].map((g) => g.getAttribute('aria-label')).join() }), bk);
ev9.focus === '2027-01-01' && ev9.months === 'December 2026,January 2027' ? pass('the arrows cross from one shown month into the next without moving the view') : fail(`calendar cross month: ${JSON.stringify(ev9)}`);
await page.keyboard.press('PageDown');
const ev10 = await page.evaluate((sel) => ({ focus: document.activeElement.dataset.date, months: [...document.querySelectorAll(`${sel} .cal__grid`)].map((g) => g.getAttribute('aria-label')).join() }), bk);
ev10.focus === '2027-02-01' && ev10.months === 'January 2027,February 2027' ? pass('Page Down past the last shown month moves the view on by one') : fail(`calendar view shift: ${JSON.stringify(ev10)}`);
const evTag = await page.evaluate(() => {
  const host = document.createElement('div');
  host.innerHTML = '<simar-calendar label="Night" name="night" value="2027-01-13" months="3"><simar-event date="2027-01-13T21:00" title="Ramones">At CBGB</simar-event><simar-event date="2027-01-13T23:00" title="Blondie"></simar-event></simar-calendar>';
  document.querySelector('main').append(host);
  SimarUI.init(host);
  const root = host.querySelector('[data-calendar]');
  const out = { months: root.querySelectorAll('.cal__grid').length, items: [...root.querySelectorAll('.calendar__events > li')].map((li) => li.textContent.trim()), count: root.querySelector('[data-date="2027-01-13"]').dataset.events };
  host.remove();
  return out;
});
evTag.months === 3 && evTag.count === '2' && evTag.items.length === 2 && /Ramones, At CBGB$/.test(evTag.items[0]) && /Blondie$/.test(evTag.items[1])
  ? pass('<simar-calendar months="3"> with <simar-event> children expands to three months and an events list') : fail(`calendar event tag: ${JSON.stringify(evTag)}`);
await page.setViewport({ width: 320, height: 700 });
await wait(150);
const ev11 = await page.evaluate(() => {
  return document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#booking .cal__month')].every((m) => { const r = m.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; });
});
ev11 ? pass('at 320px the two months stack and fit, with no sideways scroll') : fail('calendar months overflow at 320px');
await page.setViewport({ width: 1280, height: 800 });
const evNoJs = await (async () => {
  await page.setJavaScriptEnabled(false);
  await page.goto(url());
  const out = await page.evaluate(() => { const list = document.querySelector('#booking .calendar__events'); const r = list.getBoundingClientRect(); return { items: list.children.length, shown: r.height > 0 && getComputedStyle(list).visibility !== 'hidden', times: [...list.querySelectorAll('time')].every((t) => t.dateTime) }; });
  await page.setJavaScriptEnabled(true);
  return out;
})();
evNoJs.items === 7 && evNoJs.shown && evNoJs.times ? pass('without JavaScript the events are a visible list of 7 dated items') : fail(`calendar events without JS: ${JSON.stringify(evNoJs)}`);

// ---- what's new (docs page) ------------------------------------------------------------------------
console.log("\nWhat's new dialog");
{
  const version = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')).version;
  // A tab that looks like an ordinary visitor's browser (no automation flag), so the first visit is real.
  const visitor = await browser.newPage();
  await visitor.evaluateOnNewDocument(() => Object.defineProperty(navigator, 'webdriver', { get: () => false }));
  await visitor.setViewport({ width: 1280, height: 900 });
  const state = () => visitor.evaluate(() => {
    const d = document.getElementById('whats-new');
    return { open: d.open, modal: d.matches(':modal'), name: document.getElementById(d.getAttribute('aria-labelledby'))?.textContent, focus: d.contains(document.activeElement) && document.activeElement.localName, seen: localStorage.getItem('simar-ui:seen-version') };
  });
  await visitor.goto(url());
  await visitor.evaluate(() => localStorage.removeItem('simar-ui:seen-version'));
  await visitor.reload();
  await wait(700);
  const wn1 = await state();
  wn1.open && wn1.modal && wn1.name === `What’s new in ${version}` && wn1.focus === 'h2' && wn1.seen === null ? pass(`a first visit opens it as a modal dialog named "What’s new in ${version}", with focus on its heading`) : fail(`what's new first visit: ${JSON.stringify(wn1)}`);
  await visitor.keyboard.press('Escape');
  await wait(300);
  const wn2 = await state();
  !wn2.open && wn2.seen === version ? pass('Esc closes it and the version is remembered') : fail(`what's new Esc: ${JSON.stringify(wn2)}`);
  await visitor.reload();
  await wait(700);
  const wn3 = await state();
  !wn3.open ? pass('it is not shown again for the same version') : fail(`what's new shown twice: ${JSON.stringify(wn3)}`);
  await visitor.evaluate(() => localStorage.setItem('simar-ui:seen-version', '1.0.0'));
  await visitor.reload();
  await wait(700);
  const wn4 = await state();
  wn4.open ? pass('a visitor who saw an older version gets it again') : fail(`what's new after an older version: ${JSON.stringify(wn4)}`);
  // Every link in the notes, whatever this version's news is: it closes the dialog and goes to a section that exists.
  const newsLinks = await visitor.$$eval('#whats-new [data-whats-new-link]', (links) => links.map((link) => link.getAttribute('href')));
  const newsBad = [];
  for (const [i, href] of newsLinks.entries()) {
    await visitor.evaluate(() => localStorage.removeItem('simar-ui:seen-version'));
    await visitor.goto(url('?whats-new'));
    await wait(700);
    await (await visitor.$$('#whats-new [data-whats-new-link]'))[i].click();
    await wait(400);
    const went = await visitor.evaluate((to) => ({ open: document.getElementById('whats-new').open, hash: location.hash, target: to.startsWith('#') && !!document.getElementById(to.slice(1)), seen: localStorage.getItem('simar-ui:seen-version') }), href);
    if (went.open || went.hash !== href || !went.target || went.seen !== version) newsBad.push({ href, ...went });
  }
  newsLinks.length && !newsBad.length ? pass(`each of its ${newsLinks.length} links closes it (remembering the version) and goes to its section`) : fail(`what's new links: ${JSON.stringify(newsBad)} of ${newsLinks.length}`);
  await visitor.goto(url('?whats-new'));
  await wait(700);
  const wn6 = await state();
  await visitor.click('#whats-new .key--accent');
  await wait(300);
  const wn7 = await state();
  wn6.open && !wn7.open ? pass('?whats-new opens it even once seen, and Got it closes it') : fail(`what's new forced: ${JSON.stringify({ wn6, wn7 })}`);
  await visitor.close();
}
await open(1280);
const wn8 = await page.evaluate(() => document.getElementById('whats-new').open);
!wn8 ? pass('a browser driven by tests never gets it unasked, so it cannot cover the page under test') : fail('what\'s new opened under automation');

// ---- speed dial -----------------------------------------------------------------------------------
console.log('\nSpeed dial');
await open(1280);
await page.$eval('#dial-end', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const sd1 = await page.evaluate(() => {
  const d = document.getElementById('dial-end'), sum = d.querySelector('summary'), r = sum.getBoundingClientRect();
  return { tag: d.tagName, open: d.open, name: sum.getAttribute('aria-label'), size: r.width >= 24 && r.height >= 24, listShown: d.querySelector('.speed-dial__list').checkVisibility(), other: document.getElementById('dial-start').querySelector('summary').textContent.trim() };
});
sd1.tag === 'DETAILS' && !sd1.open && sd1.name === 'Add' && sd1.size && !sd1.listShown && sd1.other === 'Share' ? pass('a speed dial is a native details: closed it hides its actions, the round key is named and 24px or larger, an extended one is named by its text') : fail(`speed dial: ${JSON.stringify(sd1)}`);
await page.focus('#dial-end summary');
await page.keyboard.press('Enter');
await wait(150);
const sd2 = await page.evaluate(() => { const d = document.getElementById('dial-end'); const keys = [...d.querySelectorAll('.speed-dial__list .key')]; const box = document.querySelector('section[aria-labelledby="speed-dials"] .fixed-preview').getBoundingClientRect(); const sum = d.querySelector('summary').getBoundingClientRect(); return { open: d.open, count: keys.length, named: keys.every((k) => k.textContent.trim().length > 0), size: keys.every((k) => { const b = k.getBoundingClientRect(); return b.width >= 24 && b.height >= 24; }), above: keys.every((k) => k.getBoundingClientRect().bottom <= sum.top + 1), inside: keys.every((k) => { const b = k.getBoundingClientRect(); return b.top >= box.top && b.bottom <= box.bottom; }) }; });
sd2.open && sd2.count === 3 && sd2.named && sd2.size && sd2.above && sd2.inside ? pass('Enter opens it: three labelled actions, 24px or larger, lined up above the key') : fail(`speed dial open: ${JSON.stringify(sd2)}`);
await page.keyboard.press('Tab');
const sd3 = await page.evaluate(() => document.activeElement.textContent.trim());
sd3 === 'Event' || sd3 === 'Upload' ? pass('Tab goes from the key into the actions') : fail(`speed dial Tab: ${sd3}`);
await page.keyboard.press('Escape');
await wait(100);
const sd4 = await page.evaluate(() => ({ open: document.getElementById('dial-end').open, back: document.activeElement === document.querySelector('#dial-end summary') }));
!sd4.open && sd4.back ? pass('Esc closes it and returns focus to the key') : fail(`speed dial Esc: ${JSON.stringify(sd4)}`);
await page.click('#dial-end summary');
await wait(100);
await page.mouse.click(20, 20);
await wait(100);
(await page.$eval('#dial-end', (d) => !d.open)) ? pass('a click outside closes it') : fail('speed dial outside click');
await page.click('#dial-start summary');
await wait(100);
await page.click('#dial-start .speed-dial__list button');
await wait(100);
(await page.$eval('#dial-start', (d) => !d.open)) ? pass('choosing an action closes it') : fail('speed dial action');
await page.setViewport({ width: 320, height: 700 });
await page.$eval('#dial-end', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.click('#dial-end summary');
await wait(150);
const sd5 = await page.evaluate(() => { const box = document.querySelector('section[aria-labelledby="speed-dials"] .fixed-preview').getBoundingClientRect(); return { fits: [...document.querySelectorAll('#dial-end .speed-dial__list .key')].every((k) => { const b = k.getBoundingClientRect(); return b.left >= box.left && b.right <= box.right; }), page: document.documentElement.scrollWidth <= innerWidth + 1 }; });
sd5.fits && sd5.page ? pass('the open speed dial fits a 320px screen') : fail(`speed dial 320px: ${JSON.stringify(sd5)}`);
await page.keyboard.press('Escape');
await wait(100);
await page.setViewport({ width: 1280, height: 800 });

// ---- avatar ---------------------------------------------------------------------------------------
console.log('\nAvatar');
await open(1280);
const av1 = await page.evaluate(() => {
  const sec = document.querySelector('section[aria-labelledby="avatars"]');
  const sizes = [...sec.querySelectorAll('#avatar-sizes .avatar')].map((a) => { const r = a.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; });
  const initials = sec.querySelector('#avatar-sizes .avatar:nth-child(2)');
  const link = sec.querySelector('a.avatar'), img = sec.querySelector('img.avatar');
  const group = document.getElementById('avatar-watch');
  return {
    sizes, round: getComputedStyle(initials).borderTopLeftRadius, hiddenInitials: initials.querySelector('[aria-hidden="true"]').textContent, name: initials.textContent.replace('ER', '').trim(),
    linkBox: (() => { const r = link.getBoundingClientRect(); return r.width >= 24 && r.height >= 24; })(), imgAlt: img.getAttribute('alt'),
    group: group.getAttribute('aria-label'), role: group.getAttribute('role'), items: group.querySelectorAll('li').length, more: group.querySelector('.avatar--more .visually-hidden').textContent,
    overlap: (() => { const l = [...group.querySelectorAll('li')]; return l[1].getBoundingClientRect().left < l[0].getBoundingClientRect().right; })(),
  };
});
av1.sizes[0][0] === 32 && av1.sizes[1][0] === 40 && av1.sizes[2][0] === 56 && av1.sizes[3][0] === 80 && av1.sizes.every(([w, h]) => w === h) ? pass('avatars come in four sizes (32, 40, 56 and 80px) and are always square boxes') : fail(`avatar sizes: ${JSON.stringify(av1.sizes)}`);
av1.hiddenInitials === 'ER' && av1.name === 'Ellen Ripley' ? pass('initials are hidden from assistive tech and the name is visually hidden text') : fail(`avatar name: ${JSON.stringify(av1)}`);
av1.imgAlt && av1.linkBox ? pass('a photo avatar has alt text and an avatar link is 24px or larger') : fail(`avatar img/link: ${JSON.stringify(av1)}`);
av1.group === 'On watch' && av1.role === 'list' && av1.items === 4 && av1.more === 'and 3 more' && av1.overlap ? pass('an avatar group is a named list, the avatars overlap and the last says how many more') : fail(`avatar group: ${JSON.stringify(av1)}`);
await page.focus('a.avatar');
const avFocus = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('a.avatar')); return s.outlineStyle !== 'none' || /rgb/.test(s.boxShadow); });
avFocus ? pass('an avatar link shows a focus ring') : fail('avatar link focus ring');
await page.setViewport({ width: 320, height: 700 });
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('avatars fit a 320px screen') : fail('avatars overflow at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- tile list, skeleton, empty state ---------------------------------------------------------------
console.log('\nTile list, skeleton and empty state');
await open(1280);
const tl = await page.evaluate(() => {
  const list = document.getElementById('crew-tiles'), tiles = [...list.querySelectorAll('.tile')];
  const keys = [...list.querySelectorAll('.key')].map((k) => { const r = k.getBoundingClientRect(); return r.width >= 24 && r.height >= 24 && k.getAttribute('aria-label'); });
  const sk = document.getElementById('crew-skeleton'), em = document.getElementById('crew-empty');
  return {
    role: list.getAttribute('role'), count: tiles.length, leadHidden: tiles.every((t) => t.querySelector('.avatar').getAttribute('aria-hidden') === 'true'), keys,
    cols: getComputedStyle(tiles[0]).gridTemplateColumns.split(' ').length, link: !!tiles[0].querySelector('a.tile__title[href]'),
    skRole: sk.getAttribute('role'), skText: sk.querySelector('.visually-hidden').textContent, skShapesHidden: [...sk.querySelectorAll('.skeleton__row, .skeleton__shape--block')].every((n) => n.getAttribute('aria-hidden') === 'true'),
    emTitle: em.querySelector('.empty__title').tagName, emIconHidden: em.querySelector('.empty__icon').getAttribute('aria-hidden') === 'true', emKey: (() => { const r = em.querySelector('.key').getBoundingClientRect(); return r.width >= 24 && r.height >= 24; })(),
  };
});
tl.role === 'list' && tl.count === 3 && tl.leadHidden && tl.link && tl.keys.length === 2 && tl.keys.every(Boolean) ? pass('tiles are a list: the avatar is hidden beside its written name, the title is a link, and each trailing key is named and 24px or larger') : fail(`tiles: ${JSON.stringify(tl)}`);
tl.skRole === 'status' && /Loading/.test(tl.skText) && tl.skShapesHidden ? pass('a skeleton is a status with words for assistive tech, and its shapes are hidden') : fail(`skeleton: ${JSON.stringify(tl)}`);
tl.emTitle === 'H4' && tl.emIconHidden && tl.emKey ? pass('an empty state has a heading, a hidden icon and an action that is 24px or larger') : fail(`empty state: ${JSON.stringify(tl)}`);
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
const skMotion = await page.$eval('#crew-skeleton .skeleton__shape', (n) => getComputedStyle(n).animationName);
skMotion === 'none' ? pass('the skeleton shimmer stops under reduced motion') : fail(`skeleton animation: ${skMotion}`);
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
const skMove = await page.$eval('#crew-skeleton .skeleton__shape', (n) => getComputedStyle(n).animationName);
skMove === 'skeleton-shimmer' ? pass('and it shimmers otherwise') : fail(`skeleton animation default: ${skMove}`);
await page.setViewport({ width: 320, height: 700 });
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('tiles, skeleton and empty state fit a 320px screen') : fail('tiles/skeleton/empty overflow at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- rating, steps, wizard, refreshable list ---------------------------------------------------------
console.log('\nRating, steps, wizard and refreshable list');
await open(1280);
await page.$eval('#watch-rating', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const rt1 = await page.evaluate(() => {
  const g = document.getElementById('watch-rating'), radios = [...g.querySelectorAll('input[type="radio"]')];
  const names = radios.map((r) => r.closest('label').textContent.trim());
  const sizes = [...g.querySelectorAll('.rating__star')].every((l) => { const r = l.getBoundingClientRect(); return r.width >= 24 && r.height >= 24; });
  const fill = [...g.querySelectorAll('.rating__star .icon')].map((i) => getComputedStyle(i).fill !== 'none');
  const shown = document.getElementById('rating-shown');
  return { tag: g.tagName, legend: g.querySelector('legend').textContent, names, sizes, fill, checked: radios.findIndex((r) => r.checked), shownText: shown.textContent.trim(), shownHidden: shown.querySelector('.rating-display__stars').getAttribute('aria-hidden') };
});
rt1.tag === 'FIELDSET' && rt1.legend && rt1.names.join() === '1 star,2 stars,3 stars,4 stars,5 stars' && rt1.sizes ? pass('a rating is a fieldset of five radios, each named in words ("3 stars"), 24px or larger') : fail(`rating: ${JSON.stringify(rt1)}`);
rt1.fill.join() === 'true,true,true,false,false' ? pass('the stars up to the choice are solid and the rest are outlines (shape, not only color)') : fail(`rating fill: ${rt1.fill}`);
rt1.shownText === '4 of 5' && rt1.shownHidden === 'true' ? pass('the read-only rating writes the score in words and hides its stars') : fail(`rating display: ${JSON.stringify(rt1)}`);
await page.focus('#watch-rating input:checked');
await page.keyboard.press('ArrowRight');
const rt2 = await page.evaluate(() => ({ v: document.querySelector('#watch-rating input:checked').value, fill: [...document.querySelectorAll('#watch-rating .icon')].filter((i) => getComputedStyle(i).fill !== 'none').length }));
rt2.v === '4' && rt2.fill === 4 ? pass('an arrow key moves the rating to 4 stars and fills four') : fail(`rating arrow: ${JSON.stringify(rt2)}`);
const st1 = await page.evaluate(() => { const o = document.getElementById('static-steps'), items = [...o.querySelectorAll('.steps__item')]; return { tag: o.tagName, name: o.getAttribute('aria-label'), current: items.filter((i) => i.getAttribute('aria-current') === 'step').length, hidden: items.map((i) => i.querySelector('.visually-hidden')?.textContent ?? ''), marks: items.every((i) => i.querySelector('.steps__mark').getAttribute('aria-hidden') === 'true') }; });
st1.tag === 'OL' && st1.name && st1.current === 1 && st1.hidden.join('|') === ', completed|, current step|' && st1.marks ? pass('steps are a named ordered list: one current step, and done and current are said in words, with the marks hidden') : fail(`steps: ${JSON.stringify(st1)}`);

// the wizard
await page.$eval('#manifest-wizard', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const wz1 = await page.evaluate(() => { const f = document.getElementById('manifest-wizard'); const steps = [...f.querySelectorAll('.wizard__step')]; return { shown: steps.map((x) => !x.hidden).join(), list: f.querySelectorAll('.steps__item').length, current: f.querySelector('.steps__item[aria-current="step"] .steps__label').textContent, back: f.querySelector('[data-back-well]').hidden, status: f.querySelector('.wizard__status').textContent }; });
wz1.shown === 'true,false,false' && wz1.list === 3 && wz1.current.startsWith('Crew') && wz1.back && wz1.status === 'Step 1 of 3' ? pass('the wizard shows one step under a list of three, Back is hidden on the first, and the status says "Step 1 of 3"') : fail(`wizard start: ${JSON.stringify(wz1)}`);
await page.click('#manifest-wizard [data-next]');
const wz2 = await page.evaluate(() => ({ stayed: !document.querySelector('#manifest-wizard .wizard__step').hidden, invalid: document.activeElement.id }));
wz2.stayed && wz2.invalid === 'wz-name' ? pass('Next will not move on while a required field is empty, and focus goes to that field') : fail(`wizard validation: ${JSON.stringify(wz2)}`);
await page.type('#wz-name', 'Ellen Ripley');
await page.keyboard.press('Enter');
await wait(100);
const wz3 = await page.evaluate(() => { const f = document.getElementById('manifest-wizard'); return { shown: [...f.querySelectorAll('.wizard__step')].map((x) => !x.hidden).join(), focus: document.activeElement.tagName + ':' + document.activeElement.textContent, current: f.querySelector('.steps__item[aria-current="step"] .steps__label').textContent, done: f.querySelector('.steps__item.is-done .steps__label').textContent, done_mark: f.querySelector('.steps__item.is-done .steps__mark svg') !== null, submitted: document.getElementById('manifest-done').textContent }; });
wz3.shown === 'false,true,false' && wz3.focus === 'LEGEND:Cargo' && wz3.current.startsWith('Cargo') && wz3.done.includes('completed') && wz3.done_mark && wz3.submitted === '' ? pass('Enter in a field goes to the next step (it does not submit), focus lands on the new step\'s heading, and the first step reads "completed"') : fail(`wizard next: ${JSON.stringify(wz3)}`);
await page.click('#manifest-wizard [data-back]');
(await page.evaluate(() => document.activeElement.textContent)) === 'Crew' ? pass('Back returns to the first step and focuses its heading') : fail('wizard back');
await page.click('#manifest-wizard [data-next]');
await page.click('#manifest-wizard [data-next]');
const wz4 = await page.evaluate(() => { const f = document.getElementById('manifest-wizard'); return { next: f.querySelector('[data-next-well]').hidden, status: f.querySelector('.wizard__status').textContent }; });
wz4.next && wz4.status === 'Step 3 of 3' ? pass('on the last step Next gives way to the form\'s own submit key') : fail(`wizard end: ${JSON.stringify(wz4)}`);
await page.click('#manifest-wizard button[type="submit"]');
(await page.$eval('#manifest-done', (n) => n.textContent)) === 'Manifest sent to Mother.' ? pass('the submit key sends the form') : fail('wizard submit');
await page.setViewport({ width: 320, height: 700 });
const wz5 = await page.evaluate(() => ({ page: document.documentElement.scrollWidth <= innerWidth + 1, cols: getComputedStyle(document.querySelector('#manifest-wizard .steps')).gridAutoFlow }));
wz5.page && wz5.cols === 'row' ? pass('the wizard fits 320px and its steps stack') : fail(`wizard 320px: ${JSON.stringify(wz5)}`);
await page.setViewport({ width: 1280, height: 800 });

// refresh
await page.$eval('#watch-refresh', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const rf1 = await page.evaluate(() => { const r = document.getElementById('watch-refresh'), k = r.querySelector('[data-refresh-key]'), b = k.getBoundingClientRect(), body = r.querySelector('.refresh__body'); return { shown: getComputedStyle(r.querySelector('.refresh__bar')).display !== 'none', size: b.width >= 24 && b.height >= 24, region: body.getAttribute('aria-label'), tab: body.tabIndex, live: r.querySelector('.refresh__status').getAttribute('role') }; });
rf1.shown && rf1.size && rf1.region && rf1.tab === 0 && rf1.live === 'status' ? pass('the refresh bar shows a Refresh key (24px or larger) and a status; the scrolling list is a named, focusable region') : fail(`refresh: ${JSON.stringify(rf1)}`);
await page.$eval('#watch-refresh', (r) => { window.__refreshes = 0; r.addEventListener('refresh', (e) => { window.__refreshes++; e.detail.wait(); window.__done = e.detail.done; }); });
await page.click('#watch-refresh [data-refresh-key]');
const rf2 = await page.evaluate(() => ({ n: window.__refreshes, status: document.querySelector('#watch-refresh .refresh__status').textContent, busy: document.querySelector('#watch-refresh .refresh__body').getAttribute('aria-busy') }));
rf2.n === 1 && rf2.status === 'Refreshing...' && rf2.busy === 'true' ? pass('the Refresh key fires "refresh", says "Refreshing..." and marks the list busy') : fail(`refresh start: ${JSON.stringify(rf2)}`);
await page.click('#watch-refresh [data-refresh-key]');
(await page.evaluate(() => window.__refreshes)) === 1 ? pass('a press while it is working is ignored') : fail('refresh double press');
await page.evaluate(() => window.__done('3 on watch'));
const rf3 = await page.evaluate(() => ({ status: document.querySelector('#watch-refresh .refresh__status').textContent, busy: document.querySelector('#watch-refresh .refresh__body').hasAttribute('aria-busy') }));
rf3.status === '3 on watch' && !rf3.busy ? pass('done() clears the busy state and writes the result in the status') : fail(`refresh done: ${JSON.stringify(rf3)}`);
// A pull from the top, sent as touch events (a real finger is not verified).
const pull = (dy) => page.evaluate((dy) => {
  const body = document.querySelector('#watch-refresh .refresh__body'); body.scrollTop = 0;
  const r = body.getBoundingClientRect(), x = r.left + 40, y0 = r.top + 20;
  const touch = (y) => new Touch({ identifier: 1, target: body, clientX: x, clientY: y });
  const fire = (type, y) => body.dispatchEvent(new TouchEvent(type, { touches: type === 'touchend' ? [] : [touch(y)], changedTouches: [touch(y)], bubbles: true, cancelable: true }));
  fire('touchstart', y0); for (let i = 1; i <= 6; i++) fire('touchmove', y0 + (dy * i) / 6); fire('touchend', y0 + dy);
}, dy);
await page.evaluate(() => { window.__refreshes = 0; });
await pull(40);
(await page.evaluate(() => window.__refreshes)) === 0 ? pass('a short pull does nothing') : fail('refresh short pull');
await pull(200);
(await page.evaluate(() => window.__refreshes)) === 1 ? pass('a long pull from the top does the same as the key') : fail('refresh long pull');
await page.evaluate(() => window.__done());
(await page.$eval('#watch-refresh .refresh__status', (n) => n.textContent)).startsWith('Updated at') ? pass('with no message, done() writes "Updated at ..."') : fail('refresh default message');
await page.setViewport({ width: 320, height: 700 });
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('the refreshable list fits a 320px screen') : fail('refresh overflow at 320px');
await page.setViewport({ width: 1280, height: 800 });

// ---- swipe list -----------------------------------------------------------------------------------
console.log('\nSwipe list');
await open(390);
await page.$eval('#crew-swipe', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const sw1 = await page.evaluate(() => {
  const item = document.querySelector('#crew-swipe .swipe-list__item'), t = item.querySelector('.swipe-list__toggle'), a = item.querySelector('.swipe-list__actions'), r = t.getBoundingClientRect();
  return { name: t.getAttribute('aria-label'), expanded: t.getAttribute('aria-expanded'), controls: t.getAttribute('aria-controls') === a.id, size: r.width >= 24 && r.height >= 24, hidden: getComputedStyle(a).visibility === 'hidden', group: a.getAttribute('aria-label'), rows: document.querySelectorAll('#crew-swipe > li').length };
});
sw1.name === 'Actions for Ellen Ripley' && sw1.expanded === 'false' && sw1.controls && sw1.size && sw1.group === 'Actions for Ellen Ripley' ? pass('each row has a named "Actions for ..." key (24px or larger) that is a disclosure for its actions') : fail(`swipe list: ${JSON.stringify(sw1)}`);
sw1.hidden ? pass('closed, the actions are hidden, so out of the tab order') : fail('swipe actions are visible while closed');
await page.focus('#crew-swipe .swipe-list__item .swipe-list__toggle');
await page.keyboard.press('Enter');
await wait(300);
const sw2 = await page.evaluate(() => { const item = document.querySelector('#crew-swipe .swipe-list__item'); const a = item.querySelector('.swipe-list__actions'); return { open: item.classList.contains('is-open'), expanded: item.querySelector('.swipe-list__toggle').getAttribute('aria-expanded'), visible: getComputedStyle(a).visibility === 'visible', shifted: item.querySelector('.swipe-list__main').getBoundingClientRect().right <= item.getBoundingClientRect().right - a.offsetWidth + 2 }; });
sw2.open && sw2.expanded === 'true' && sw2.visible && sw2.shifted ? pass('Enter on the key opens the row: the row slides aside and the actions show') : fail(`swipe open: ${JSON.stringify(sw2)}`);
await page.keyboard.press('Tab');
(await page.evaluate(() => document.activeElement.textContent.trim())) === 'Archive' ? pass('Tab goes from the key to the first action') : fail('swipe Tab order');
await page.keyboard.press('Escape');
await wait(250);
const sw3 = await page.evaluate(() => ({ open: document.querySelector('#crew-swipe .swipe-list__item').classList.contains('is-open'), back: document.activeElement.classList.contains('swipe-list__toggle') }));
!sw3.open && sw3.back ? pass('Esc closes the row and returns focus to its key') : fail(`swipe Esc: ${JSON.stringify(sw3)}`);
// A swipe, sent as touch pointer events (a real finger is not verified).
const swipe = (selector, dx) => page.evaluate(async (selector, dx) => {
  const main = document.querySelector(selector), r = main.getBoundingClientRect(), y = r.top + r.height / 2, x0 = r.left + r.width / 2;
  const fire = (type, x) => main.dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', isPrimary: true, bubbles: true, cancelable: true, clientX: x, clientY: y }));
  fire('pointerdown', x0);
  for (let i = 1; i <= 6; i++) fire('pointermove', x0 + (dx * i) / 6);
  fire('pointerup', x0 + dx);
}, selector, dx);
await swipe('#crew-swipe > li:nth-child(2) .swipe-list__main', -200);
await wait(300);
const sw4 = await page.evaluate(() => ({ open: document.querySelector('#crew-swipe > li:nth-child(2)').classList.contains('is-open'), expanded: document.querySelector('#crew-swipe > li:nth-child(2) .swipe-list__toggle').getAttribute('aria-expanded') }));
sw4.open && sw4.expanded === 'true' ? pass('a leftward touch swipe opens the row and the key reports it') : fail(`swipe touch: ${JSON.stringify(sw4)}`);
await swipe('#crew-swipe > li:nth-child(3) .swipe-list__main', -200);
await wait(300);
const sw5 = await page.evaluate(() => [...document.querySelectorAll('#crew-swipe > li')].map((li) => li.classList.contains('is-open')).join());
sw5 === 'false,false,true' ? pass('only one row is open at a time') : fail(`swipe one at a time: ${sw5}`);
await swipe('#crew-swipe > li:nth-child(3) .swipe-list__main', 200);
await wait(300);
(await page.$eval('#crew-swipe > li:nth-child(3)', (li) => !li.classList.contains('is-open'))) ? pass('swiping back closes it') : fail('swipe back');
await swipe('#crew-swipe > li:nth-child(1) .swipe-list__main', -20);
await wait(300);
(await page.$eval('#crew-swipe > li:nth-child(1)', (li) => !li.classList.contains('is-open'))) ? pass('a short swipe snaps back shut') : fail('short swipe');
await page.click('#crew-swipe > li:nth-child(1) .swipe-list__toggle');
await wait(300);
await page.click('#crew-swipe > li:nth-child(1) .swipe-list__actions button');
await wait(300);
(await page.$eval('#crew-swipe > li:nth-child(1)', (li) => !li.classList.contains('is-open'))) ? pass('choosing an action closes the row') : fail('swipe action');
await page.setViewport({ width: 320, height: 700 });
await page.$eval('#crew-swipe', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.click('#crew-swipe > li:nth-child(2) .swipe-list__toggle');
await wait(300);
const sw6 = await page.evaluate(() => { const a = document.querySelector('#crew-swipe > li:nth-child(2) .swipe-list__actions').getBoundingClientRect(), box = document.querySelector('#crew-swipe').getBoundingClientRect(); return { fits: a.left >= box.left - 1 && a.right <= box.right + 1, page: document.documentElement.scrollWidth <= innerWidth + 1, keys: [...document.querySelectorAll('#crew-swipe > li:nth-child(2) .swipe-list__actions .key')].every((k) => { const b = k.getBoundingClientRect(); return b.width >= 24 && b.height >= 24; }) }; });
sw6.fits && sw6.page && sw6.keys ? pass('the open row fits a 320px screen and its actions stay 24px or larger') : fail(`swipe 320px: ${JSON.stringify(sw6)}`);
await page.keyboard.press('Escape');
await open(1280);
await page.evaluate(() => { document.documentElement.dataset.js = 'on'; });

// ---- design tokens --------------------------------------------------------------------------------
console.log('\nDesign tokens');
await open(1280);
const tk = await page.evaluate(async () => {
  const radius = (el) => getComputedStyle(el).borderTopLeftRadius;
  const box = document.createElement('div');
  box.innerHTML = '<button class="key" type="button">A</button><input class="input" aria-label="x"><article class="card"><div class="card__body">c</div></article>';
  document.body.append(box);
  const key = box.querySelector('.key'), input = box.querySelector('.input'), card = box.querySelector('.card');
  const base = { key: radius(key), input: radius(input), card: radius(card) };
  box.style.setProperty('--key-radius', '0px');
  const one = { key: radius(key), input: radius(input), card: radius(card) };
  box.style.removeProperty('--key-radius');
  box.style.setProperty('--radius', '9px');
  const global = { key: radius(key), input: radius(input), card: radius(card) };
  box.style.removeProperty('--radius');
  box.dataset.style = 'round';
  const nested = { key: radius(key), card: radius(card) };
  box.remove();
  return { base, one, global, nested };
});
tk.one.key === '0px' && tk.one.input === tk.base.input && tk.one.card === tk.base.card ? pass('a component token (--key-radius) changes only that component') : fail(`component token: ${JSON.stringify(tk)}`);
tk.global.key === '9px' && tk.global.input === '9px' && tk.global.card === tk.base.card ? pass('the global --radius moves every control and leaves the surfaces to --radius-lg') : fail(`global token: ${JSON.stringify(tk)}`);
tk.nested.key === '20px' && tk.nested.card === '28px' ? pass('a data-style on one element restyles just that part of the page (it does not inherit the root\'s resolved values)') : fail(`nested style: ${JSON.stringify(tk)}`);
const tb = await page.evaluate(async () => {
  const slider = document.querySelector('#tb-radius'), css = document.querySelector('#tb-css'), preview = document.querySelector('#token-preview');
  const before = css.value;
  slider.value = '12'; slider.dispatchEvent(new Event('input', { bubbles: true }));
  const key = preview.querySelector('.key');
  const during = { css: css.value, radius: getComputedStyle(key).borderTopLeftRadius, page: getComputedStyle(document.querySelector('section[aria-labelledby="buttons"] .key')).borderTopLeftRadius };
  document.querySelector('#tb-reset').click();
  return { before, during, after: css.value, status: document.querySelector('#tb-status').textContent, label: !!document.querySelector('label[for="tb-radius"]'), cssLabel: !!document.querySelector('label[for="tb-css"]') };
});
/No changes/.test(tb.before) && /--radius: 12px/.test(tb.during.css) && tb.during.radius === '12px' && tb.during.page !== '12px' ? pass('the theme builder changes only its preview and writes the CSS for what changed') : fail(`builder: ${JSON.stringify(tb)}`);
/No changes/.test(tb.after) && tb.label && tb.cssLabel ? pass('Reset returns to the current style, and the sliders and CSS box are labelled') : fail(`builder reset: ${JSON.stringify(tb)}`);
// Link color: a preset becomes --link on the preview only, written into the CSS, and Reset clears it.
const tbLink = await page.evaluate(async () => {
  const select = document.querySelector('#tb-link'), css = document.querySelector('#tb-css');
  const link = document.querySelector('#token-preview a'), other = document.querySelector('main p a:not([class])');
  const before = { preview: getComputedStyle(link).color, page: getComputedStyle(other).color };
  select.value = 'indigo';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  const during = { css: css.value, preview: getComputedStyle(link).color, page: getComputedStyle(other).color };
  document.querySelector('#tb-reset').click();
  return { label: select.labels[0]?.textContent, first: select.options[0].text, before, during, after: { value: select.value, css: css.value, preview: getComputedStyle(link).color } };
});
tbLink.label === 'Link color' && tbLink.first === 'Default (follows Highlight)' && /--link: #3f51b5;/.test(tbLink.during.css) && tbLink.during.preview !== tbLink.before.preview && tbLink.during.page === tbLink.before.page
  ? pass('Link color sets --link on the preview\'s link only and writes it into the CSS') : fail(`builder link: ${JSON.stringify(tbLink)}`);
tbLink.after.value === '' && /No changes/.test(tbLink.after.css) && tbLink.after.preview === tbLink.before.preview ? pass('Reset puts Link color back to Default') : fail(`builder link reset: ${JSON.stringify(tbLink)}`);

// ---- tabs, traditional ----------------------------------------------------------------------------
console.log('\nTabs, traditional');
await open(1280);
const tb2 = await page.evaluate(() => {
  const root = document.querySelector('.tabs'); const list = root.querySelector('.tabs__list');
  const tabs = [...list.querySelectorAll('[role="tab"]')], panel = root.querySelector('[role="tabpanel"]:not([hidden])');
  const sel = tabs.find((t) => t.getAttribute('aria-selected') === 'true');
  const r = tabs.map((t) => t.getBoundingClientRect());
  const cs = getComputedStyle(sel), pc = getComputedStyle(panel);
  const pr = panel.getBoundingClientRect(), sr = sel.getBoundingClientRect();
  return {
    gaps: r.slice(1).map((b, i) => Math.round(b.left - r[i].right)),
    topOnly: cs.borderBottomLeftRadius === '0px' && parseFloat(cs.borderTopLeftRadius) >= 0 && cs.borderBottomWidth === '0px',
    joined: Math.round(sr.bottom) >= Math.round(pr.top) && getComputedStyle(sel).marginBottom === '-1px',
    panelBorder: parseFloat(pc.borderTopWidth) >= 1,
    heights: r.every((b) => b.height >= 24),
    roles: list.getAttribute('role') === 'tablist' && sel.getAttribute('aria-controls') === panel.id && panel.getAttribute('aria-labelledby') === sel.id,
  };
});
tb2.gaps.every((g) => g <= 3) ? pass(`the tabs sit close together (${tb2.gaps.join(', ')}px apart)`) : fail(`tab gaps: ${JSON.stringify(tb2)}`);
tb2.topOnly && tb2.joined && tb2.panelBorder ? pass('traditional tabs: rounded on top only, the selected one joined to its bordered panel') : fail(`tab shape: ${JSON.stringify(tb2)}`);
tb2.heights && tb2.roles ? pass('tabs keep 24px targets and the tablist, tab and tabpanel roles and links') : fail(`tab roles: ${JSON.stringify(tb2)}`);

// ---- charts ---------------------------------------------------------------------------------------
console.log('\nCharts');
await open(1280);
const ch = await page.evaluate(() => {
  const figs = [...document.querySelectorAll('figure.chart')];
  const text = (id) => document.getElementById(id)?.textContent.trim() ?? '';
  return figs.map((f) => {
    const canvas = f.querySelector('.chart__canvas'), details = f.querySelector('details.chart__table'), table = details?.querySelector('table');
    return {
      type: f.dataset.chart,
      img: canvas?.getAttribute('role') === 'img' && !!canvas.querySelector('svg'),
      named: !!text(canvas?.getAttribute('aria-labelledby')),
      described: text(canvas?.getAttribute('aria-describedby')).length > 20,
      legend: f.querySelectorAll('.chart__legend li').length,
      table: !!table && !!table.querySelector('caption') && [...table.querySelectorAll('thead th')].every((th) => th.scope === 'col') && [...table.querySelectorAll('tbody th')].every((th) => th.scope === 'row'),
      rows: table?.querySelectorAll('tbody tr').length,
      region: details?.querySelector('.table-wrap')?.getAttribute('role') === 'region' && details.querySelector('.table-wrap').tabIndex === 0,
      summary: details?.querySelector('summary')?.textContent,
    };
  });
});
const expectLegend = { line: 2, bar: 1, donut: 3 };
ch.length === 3 && ch.every((c) => c.img && c.named && c.described) ? pass('each chart is an image named by its title and described by a summary, drawn as SVG') : fail(`chart naming: ${JSON.stringify(ch)}`);
ch.every((c) => c.legend === expectLegend[c.type] && c.table && c.region && c.summary === 'Data table') ? pass('each has a legend entry per series or slice, and its data as a real table in a Data table disclosure') : fail(`chart legend and table: ${JSON.stringify(ch)}`);
await page.$eval('figure.chart .chart__table summary', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.keyboard.press('Tab');
await page.$eval('figure.chart .chart__table summary', (n) => n.focus());
await page.keyboard.press('Enter');
const tableOpened = await page.$eval('figure.chart .chart__table', (d) => ({ open: d.open, visible: d.querySelector('table').getBoundingClientRect().height > 0 }));
tableOpened.open && tableOpened.visible ? pass('the Data table opens from the keyboard (Enter on its summary)') : fail(`data table: ${JSON.stringify(tableOpened)}`);
await page.$eval('figure.chart .chart__table', (d) => { d.open = false; });
// series colors against the panel, both themes (WCAG 1.4.11, 3:1)
const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const theme of ['light', 'dark']) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await page.reload();
  await wait(500);
  const colors = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); ctx.canvas.width = ctx.canvas.height = 1;
    const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const fig = document.querySelector('figure.chart'); const cs = getComputedStyle(fig);
    return { series: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => rgb(cs.getPropertyValue(`--chart-${n}`).trim())), panel: [rgb(cs.getPropertyValue('--sheet-top').trim()), rgb(cs.getPropertyValue('--sheet-bottom').trim())] };
  });
  const low = colors.series.map((c, i) => [i + 1, Math.min(...colors.panel.map((p) => ratio(c, p)))]).filter(([, r]) => r < 3);
  low.length === 0 ? pass(`all eight series colors are at least 3:1 against the panel in ${theme}`) : fail(`${theme} series below 3:1: ${low.map(([i, r]) => `chart-${i} ${r.toFixed(2)}`).join(', ')}`);
}
// the colors follow the theme: every highlight and palette keeps all eight series at 3:1, in light and dark
const themeLow = [];
for (const theme of ['light', 'dark']) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await page.reload();
  await wait(400);
  const sets = await page.evaluate(async (names) => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); ctx.canvas.width = ctx.canvas.height = 1;
    const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const fig = document.querySelector('figure.chart'); const out = [];
    for (const [kind, name] of names) {
      const root = document.documentElement;
      if (kind === 'lit') root.dataset.lit = name; else root.dataset.palette = name;
      await new Promise((r) => setTimeout(r, 30));
      const cs = getComputedStyle(fig);
      out.push({ name: `${kind} ${name}`, series: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => rgb(cs.getPropertyValue(`--chart-${n}`).trim())), panel: [rgb(cs.getPropertyValue('--sheet-top').trim()), rgb(cs.getPropertyValue('--sheet-bottom').trim())] });
      delete root.dataset.lit; delete root.dataset.palette;
    }
    return out;
  }, [['lit', 'blue'], ['lit', 'amber'], ['lit', 'red'], ['lit', 'violet'], ['lit', 'yellow'], ['lit', 'lime'], ['lit', 'cyan'], ['lit', 'pink'], ['lit', 'brown'], ['lit', 'blue-grey'], ['palette', 'indigo'], ['palette', 'teal'], ['palette', 'rose'], ['palette', 'amber'], ['palette', 'forest'], ['palette', 'ocean']]);
  for (const set of sets) {
    const worst = Math.min(...set.series.flatMap((c) => set.panel.map((p) => ratio(c, p))));
    if (worst < 3) themeLow.push(`${theme} ${set.name} ${worst.toFixed(2)}`);
  }
}
themeLow.length === 0 ? pass('chart colors follow the highlight and palette and stay at least 3:1 against the panel for every preset, in light and dark') : fail(`chart colors under 3:1: ${themeLow.join(', ')}`);
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
await open(1280, '?js=off');
const plain = await page.evaluate(() => ({ svg: document.querySelectorAll('figure.chart svg').length, tables: [...document.querySelectorAll('figure.chart table')].every((t) => t.getBoundingClientRect().height > 0) }));
plain.svg === 0 && plain.tables ? pass('with JavaScript off each chart is just its table, in full view') : fail(`no-JS charts: ${JSON.stringify(plain)}`);
await open(320);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('the charts fit a 320px screen without sideways scrolling') : fail('a chart overflows at 320px');

// ---- stylesheet sanity ----------------------------------------------------------------------------
console.log('\nStylesheet sanity');
await open(1280);
const leaked = await page.evaluate(() => {
  const out = [];
  for (const sheet of document.styleSheets) { try { for (const r of sheet.cssRules) if (/(^|[^-\w])(grad|tone|shade|tint)\(/.test(r.cssText)) out.push(r.cssText.slice(0, 80)); } catch { /* cross-origin sheet */ } }
  return out;
});
leaked.length === 0 ? pass('no Sass function is left unevaluated in the compiled CSS (it once made the range handles see-through)') : fail(`Sass call left in CSS: ${leaked.join(' | ')}`);
const thumbBg = await page.evaluate(() => getComputedStyle(document.querySelector('.range2 > .fader')).getPropertyValue('--thumb-bg'));
/linear-gradient\(/.test(thumbBg) && !/(^|[^-\w])grad\(/.test(thumbBg) ? pass('the range handle background is a real gradient') : fail(`range handle background: ${thumbBg}`);

// ---- check list -----------------------------------------------------------------------------------
console.log('\nCheck list');
await open(1280);
const cl = 'section[aria-labelledby="checklists"] fieldset.checklist';
const clState = () => page.evaluate((sel) => {
  const set = document.querySelector(sel);
  const all = set.querySelector('.checklist__all input');
  const items = [...set.querySelectorAll('.check-list input')];
  const ids = (all.getAttribute('aria-controls') ?? '').split(' ');
  return {
    legend: set.querySelector('legend')?.textContent,
    allName: all.closest('label').textContent.trim(),
    allNamed: !all.hasAttribute('name'),
    controls: ids.length === items.filter((i) => !i.disabled).length && ids.every((id) => items.some((i) => i.id === id)),
    checked: all.checked, mixed: all.indeterminate,
    status: set.querySelector('.checklist__status')?.textContent,
    live: set.querySelector('.checklist__status')?.getAttribute('role'),
    boxes: items.map((i) => `${i.disabled ? 'x' : ''}${i.checked ? 1 : 0}`).join(','),
  };
}, cl);
let c0 = await clState();
c0.legend && c0.allName === 'Select all' && c0.allNamed && c0.controls && c0.live === 'status' ? pass('a named fieldset with a Select all box that is not submitted, aria-controls pointing at the items, and a status region') : fail(`check list markup: ${JSON.stringify(c0)}`);
c0.mixed && !c0.checked && c0.status === '1 of 3 done' && c0.boxes === '1,0,0,x0' ? pass('with one of three items checked, select all is mixed and the status reads "1 of 3 done" (the disabled item is not counted)') : fail(`check list start: ${JSON.stringify(c0)}`);
await page.focus(`${cl} .checklist__all input`);
await page.keyboard.press('Space');
c0 = await clState();
c0.checked && !c0.mixed && c0.boxes === '1,1,1,x0' && c0.status === '3 of 3 done' ? pass('Space on a mixed select all checks every enabled item and leaves the disabled one alone') : fail(`check list select all: ${JSON.stringify(c0)}`);
await page.keyboard.press('Space');
c0 = await clState();
!c0.checked && !c0.mixed && c0.boxes === '0,0,0,x0' && c0.status === '0 of 3 done' ? pass('Space again clears every enabled item') : fail(`check list clear: ${JSON.stringify(c0)}`);
await page.$eval(`${cl} .check-list input[value="boots"]`, (i) => i.focus());
await page.keyboard.press('Space');
c0 = await clState();
c0.mixed && c0.status === '1 of 3 done' ? pass('checking one item by keyboard makes select all mixed and updates the status') : fail(`check list one item: ${JSON.stringify(c0)}`);
await open(320);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('the check list fits a 320px screen without sideways scrolling') : fail('the check list overflows at 320px');
await open(1280, '?js=off');
const clOff = await page.evaluate((sel) => { const set = document.querySelector(sel); return { boxes: set.querySelectorAll('input[type="checkbox"]').length, all: !!set.querySelector('.checklist__all'), status: !!set.querySelector('.checklist__status') }; }, cl);
clOff.boxes === 4 && !clOff.all && !clOff.status ? pass('with JavaScript off it is just the plain checkboxes (select all and the status need script, so they are not shown)') : fail(`check list without JavaScript: ${JSON.stringify(clOff)}`);
await open(1280);

// ---- app bars and sticky tables -------------------------------------------------------------------
console.log('\nApp bars and sticky tables');
await open(1280);
const bars = await page.evaluate(() => {
  const frame = document.querySelector('.demo-scroll');
  const head = frame.querySelector('header.appbar'), foot = frame.querySelector('footer.appbar');
  const at = (el) => { const r = el.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; };
  const out = { named: !!frame.getAttribute('aria-label'), focusable: frame.tabIndex === 0, scrolls: frame.scrollHeight > frame.clientHeight + 40 };
  const f = at(frame);
  out.start = { head: at(head).top - f.top, foot: f.bottom - at(foot).bottom };
  frame.scrollTop = frame.scrollHeight;
  out.end = { head: at(head).top - f.top, foot: f.bottom - at(foot).bottom };
  frame.scrollTop = 0;
  // landmarks: a bar inside a section is a plain group, so the page keeps one banner and one footer landmark
  out.banners = document.querySelectorAll('header.appbar').length;
  return out;
});
bars.named && bars.focusable && bars.scrolls ? pass('the example scrolls, is named, and can be focused to scroll with the keyboard') : fail(`app bar example: ${JSON.stringify(bars)}`);
Math.abs(bars.start.head) <= 1 && Math.abs(bars.start.foot) <= 1 && Math.abs(bars.end.head) <= 1 && Math.abs(bars.end.foot) <= 1 ? pass('the top bar stays at the top and the bottom bar at the bottom, both before and after scrolling to the end') : fail(`app bars not sticky: ${JSON.stringify(bars)}`);
const clear = [];
for (const index of [0, 1]) {
  const r = await page.evaluate((i) => {
    const frame = document.querySelector('.demo-scroll');
    frame.scrollTop = i === 0 ? frame.scrollHeight : 0;
    const link = [...frame.querySelectorAll('.demo-scroll__body a')][i === 0 ? 0 : 1];
    link.focus();
    const l = link.getBoundingClientRect(), h = frame.querySelector('header.appbar').getBoundingClientRect(), f = frame.querySelector('footer.appbar').getBoundingClientRect();
    return { top: Math.round(l.top - h.bottom), bottom: Math.round(f.top - l.bottom) };
  }, index);
  if (r.top < 0 || r.bottom < 0) clear.push(`link ${index + 1}: ${JSON.stringify(r)}`);
}
clear.length === 0 ? pass('a link focused from either direction is scrolled clear of both bars (Focus Not Obscured)') : fail(`focus hidden under a bar: ${clear.join('; ')}`);
for (const scheme of ['light', 'dark']) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: scheme }]);
  const sticky = await page.evaluate(() => {
    const wrap = document.querySelector('.table-wrap--scroll');
    const th = wrap.querySelector('thead th'), tf = wrap.querySelector('tfoot th');
    wrap.scrollTop = 60;
    const w = wrap.getBoundingClientRect();
    const solid = (el) => { const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/)?.[1].split(',').map(Number); return !!m && (m.length === 3 || m[3] === 1); };
    return { scrolls: wrap.scrollHeight > wrap.clientHeight + 20, head: Math.round(th.getBoundingClientRect().top - w.top), foot: Math.round(w.bottom - tf.getBoundingClientRect().bottom), solid: solid(th) && solid(tf) };
  });
  sticky.scrolls && Math.abs(sticky.head) <= 1 && Math.abs(sticky.foot) <= 1 && sticky.solid ? pass(`${scheme}: the table header and footer stay in view while rows scroll, on a solid color`) : fail(`sticky table (${scheme}): ${JSON.stringify(sticky)}`);
}
// the collapsible menu
await open(1280);
const mseq = async () => page.evaluate(() => {
  const bar = document.querySelector('.demo-scroll--short .appbar');
  const key = bar.querySelector('.appbar__menu .key'), nav = bar.querySelector('.appbar__nav');
  return { key: !!key, name: key?.textContent.trim(), expanded: key?.getAttribute('aria-expanded'), controls: key?.getAttribute('aria-controls') === nav.id, navShown: getComputedStyle(nav).display !== 'none', focusOnKey: document.activeElement === key, named: !!nav.getAttribute('aria-label'), current: nav.querySelectorAll('[aria-current="page"]').length };
});
let m0 = await mseq();
m0.key && m0.name === 'Menu' && m0.expanded === 'false' && m0.controls && !m0.navShown && m0.named && m0.current === 1 ? pass('the folded menu is a named Menu key (aria-expanded false, aria-controls the nav) with the links hidden from view and from the tab order') : fail(`menu start: ${JSON.stringify(m0)}`);
await page.focus('.demo-scroll--short .appbar__menu .key');
await page.keyboard.press('Enter');
m0 = await mseq();
m0.expanded === 'true' && m0.navShown ? pass('Enter on Menu opens it: aria-expanded true and the links show') : fail(`menu open: ${JSON.stringify(m0)}`);
await page.keyboard.press('Tab');
(await page.evaluate(() => document.activeElement.textContent.trim())) === 'Tonight' ? pass('Tab goes straight from the Menu key into the links') : fail('Tab from Menu did not reach the first link');
await page.keyboard.press('Escape');
m0 = await mseq();
m0.expanded === 'false' && !m0.navShown && m0.focusOnKey ? pass('Esc closes the menu and puts focus back on the Menu key') : fail(`menu esc: ${JSON.stringify(m0)}`);
// the default folds below md only: add a bar and look at it at both widths
const inject = () => page.evaluate(() => {
  document.querySelector('main').insertAdjacentHTML('beforeend', '<header class="appbar" id="probe-bar" data-menu style="position:static"><a class="appbar__brand" href="#">Probe</a><nav class="appbar__nav" aria-label="Probe"><ul><li><a href="#">One</a></li><li><a href="#">Two</a></li></ul></nav></header>');
  window.SimarUI?.init?.();
  const bar = document.querySelector('#probe-bar');
  return { key: !!bar.querySelector('.appbar__menu .key') && getComputedStyle(bar.querySelector('.appbar__menu')).display !== 'none', nav: getComputedStyle(bar.querySelector('.appbar__nav')).display !== 'none' };
});
for (const [width, folded] of [[1280, false], [375, true]]) {
  await open(width);
  const r = await inject();
  r.key === folded && r.nav === !folded ? pass(`${width}px: the default bar ${folded ? 'folds its links behind the Menu key' : 'shows its links inline, with no Menu key'}`) : fail(`probe bar at ${width}px: ${JSON.stringify(r)}`);
}
await open(1280, '?js=off');
const noJs = await page.evaluate(() => { const nav = document.querySelector('.demo-scroll--short .appbar__nav'); return { shown: getComputedStyle(nav).display !== 'none', key: !!document.querySelector('.demo-scroll--short .appbar__menu') }; });
noJs.shown && !noJs.key ? pass('with JavaScript off the links just show in the bar and there is no Menu key') : fail(`menu without JavaScript: ${JSON.stringify(noJs)}`);
await open(1280);
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
await open(320);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('the app bars and sticky table fit a 320px screen without sideways scrolling') : fail('app bars or the sticky table overflow at 320px');
await open(1280);

// ---- bottom navigation ---------------------------------------------------------------------------------
console.log('\nBottom navigation');
await open(1280);
const bn = await page.evaluate(() => {
  const nav = document.querySelector('.demo-scroll nav.bottom-nav');
  const links = [...nav.querySelectorAll('a')];
  return {
    label: !!nav.getAttribute('aria-label'), n: links.length, current: nav.querySelectorAll('[aria-current="page"]').length,
    keys: links.every((a) => a.classList.contains('key')),
    names: links.every((a) => a.textContent.trim().length > 1 && !a.hasAttribute('aria-label')),
    icons: links.every((a) => a.querySelector('svg')?.getAttribute('aria-hidden') === 'true'),
    sticky: getComputedStyle(nav).position === 'sticky',
    tall: links.every((a) => a.getBoundingClientRect().height >= 44 && a.getBoundingClientRect().width >= 44),
  };
});
bn.label && bn.n >= 3 && bn.n <= 5 && bn.current === 1 && bn.keys && bn.names && bn.icons && bn.sticky && bn.tall ? pass('a labelled nav of 3 to 5 key links, one current, named by their visible words, hidden icons, sticky, targets at least 44px') : fail(`bottom nav: ${JSON.stringify(bn)}`);
await page.evaluate(() => { const b = document.createElement('div'); b.innerHTML = '<simar-bottom-nav label="Tag test" mobile><simar-link href="#a" icon="eye" current>One</simar-link><simar-link href="#b">Two</simar-link></simar-bottom-nav>'; document.body.append(b); window.SimarUI.init(b); });
await wait(200);
const bnTag = await page.evaluate(() => { const n = document.querySelector('nav[aria-label="Tag test"]'); return n && { cls: n.className, current: n.querySelectorAll('[aria-current="page"]').length, links: n.querySelectorAll('a.key').length }; });
bnTag && bnTag.cls.includes('bottom-nav--mobile') && bnTag.current === 1 && bnTag.links === 2 ? pass('<simar-bottom-nav> expands to the same markup') : fail(`bottom nav tag: ${JSON.stringify(bnTag)}`);
await page.evaluate(() => document.querySelector('nav[aria-label="Tag test"]')?.parentElement.remove());
await page.focus('.demo-scroll nav.bottom-nav a[aria-current]');
await page.keyboard.press('Tab');
const bnFocus = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return a.closest('.bottom-nav') && getComputedStyle(a).outlineStyle !== 'none' && r.top < innerHeight && r.bottom > 0; });
bnFocus ? pass('a focused bottom-navigation key shows a focus ring and is on screen') : fail('bottom navigation focus ring');
await open(320);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('.bottom-nav a')].every((a) => a.scrollWidth <= a.clientWidth + 1))) ? pass('bottom navigation fits a 320px screen, labels included') : fail('bottom navigation overflows at 320px');
await open(1280);

// ---- top navigation and its hamburger ------------------------------------------------------------------
console.log('\nTop navigation');
await open(1280);
const TN = '.demo-scroll nav.top-nav:not([data-menu])', TNF = '.demo-scroll nav.top-nav[data-menu="always"]';
const tnState = (selector) => page.evaluate((s) => {
  const nav = document.querySelector(s), key = nav.querySelector('.top-nav__menu .key'), list = nav.querySelector('.top-nav__list');
  const links = [...list.querySelectorAll('a')], shown = (n) => n.getClientRects().length > 0, k = key.getBoundingClientRect();
  return {
    label: nav.getAttribute('aria-label'), sticky: getComputedStyle(nav).position === 'sticky', current: list.querySelectorAll('[aria-current="page"]').length,
    named: links.every((a) => a.classList.contains('key') && a.textContent.trim().length > 1), links: shown(links[0]), key: shown(key), name: key.getAttribute('aria-label'),
    expanded: key.getAttribute('aria-expanded'), controls: key.getAttribute('aria-controls') === list.id, size: Math.min(k.width, k.height), focusOnKey: document.activeElement === key,
    icons: [...key.querySelectorAll('svg')].filter(shown).map((n) => n.getAttribute('class').match(/icon--(\w+)/)[1]).join(), hiddenIcons: [...key.querySelectorAll('svg')].every((n) => n.getAttribute('aria-hidden') === 'true'),
  };
}, selector);
let tn = await tnState(TN);
tn.label && tn.sticky && tn.current === 1 && tn.named && tn.links && !tn.key ? pass('a wide screen shows a labelled, sticky nav of key links, one current, and no hamburger') : fail(`top nav: ${JSON.stringify(tn)}`);
tn = await tnState(TNF);
tn.key && !tn.links && tn.name === 'Menu' && tn.expanded === 'false' && tn.controls && tn.size >= 24 && tn.icons === 'menu' && tn.hiddenIcons ? pass('folded, the links are hidden behind a hamburger: a button named "Menu", collapsed, 24px or larger, its icon hidden from screen readers') : fail(`hamburger: ${JSON.stringify(tn)}`);
await page.focus(`${TNF} .top-nav__menu .key`);
await page.keyboard.press('Enter');
tn = await tnState(TNF);
tn.links && tn.expanded === 'true' && tn.icons === 'close' ? pass('Enter opens it: aria-expanded is true, the links show and the hamburger turns into an X') : fail(`hamburger open: ${JSON.stringify(tn)}`);
await page.keyboard.press('Tab');
(await page.evaluate(() => document.activeElement.textContent.trim())) === 'Crew' ? pass('Tab goes from the hamburger straight into the links') : fail('Tab from the hamburger did not reach the first link');
await page.keyboard.press('Escape');
tn = await tnState(TNF);
!tn.links && tn.expanded === 'false' && tn.focusOnKey ? pass('Esc closes it and returns focus to the hamburger') : fail(`hamburger Esc: ${JSON.stringify(tn)}`);
await page.keyboard.press('Enter');
await page.evaluate((s) => [...document.querySelectorAll(`${s} .top-nav__list a`)].at(-1).focus(), TNF);
await page.keyboard.press('Tab');
tn = await tnState(TNF);
!tn.links && tn.expanded === 'false' && !tn.focusOnKey ? pass('tabbing past the last link closes it, so it never covers what has focus') : fail(`hamburger left open: ${JSON.stringify(tn)}`);
await page.click(`${TNF} .top-nav__menu .key`);
await page.click(`${TNF} .top-nav__list li:nth-child(2) a`);
(await tnState(TNF)).links === false ? pass('choosing a link closes it') : fail('the hamburger menu stayed open after a link was chosen');
await page.evaluate(() => { const b = document.createElement('div'); b.id = 'tn-probe'; b.innerHTML = '<simar-top-nav label="Tag test" brand="Nostromo" href="#home" menu="never"><simar-link href="#a" icon="eye" current>One</simar-link><simar-link href="#b">Two</simar-link></simar-top-nav>'; document.body.append(b); window.SimarUI.init(b); });
const tnTag = await page.evaluate(() => { const n = document.querySelector('nav[aria-label="Tag test"]'); return n && { brand: n.querySelector('.top-nav__brand')?.getAttribute('href'), links: n.querySelectorAll('.top-nav__list a.key').length, current: n.querySelectorAll('[aria-current="page"]').length, key: !!n.querySelector('button') }; });
tnTag?.brand === '#home' && tnTag.links === 2 && tnTag.current === 1 && !tnTag.key ? pass('<simar-top-nav> expands to the same markup, and menu="never" adds no hamburger') : fail(`top nav tag: ${JSON.stringify(tnTag)}`);
await open(320);
tn = await tnState(TN);
tn.key && !tn.links ? pass('320px: the default nav folds its links behind the hamburger') : fail(`top nav at 320px: ${JSON.stringify(tn)}`);
const tnOrder = await page.evaluate((s) => { const nav = document.querySelector(s); const k = nav.querySelector('.top-nav__menu').getBoundingClientRect(), a = nav.querySelector('.top-nav__actions').getBoundingClientRect(); return k.bottom <= a.top || (k.top < a.bottom && k.right <= a.left); }, TN); // in the row above, or to the left
tnOrder ? pass('the hamburger sits before the actions, the order Tab reaches them') : fail('the hamburger is drawn after the actions but focused before them');
await page.click(`${TN} .top-nav__menu .key`);
(await page.evaluate((s) => document.documentElement.scrollWidth <= innerWidth + 1 && document.querySelector(s).scrollWidth <= document.querySelector(s).clientWidth + 1, TN)) ? pass('320px: the open menu fits without sideways scrolling') : fail('the top nav overflows at 320px');
await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }]);
const tnForced = await page.evaluate((s) => { const nav = document.querySelector(s), cs = getComputedStyle(nav), a = (sel) => getComputedStyle(nav.querySelector(sel)).backgroundColor; return { edge: parseFloat(cs.borderBottomWidth) > 0, current: a('[aria-current]') !== a('li:nth-child(2) a') }; }, TN);
tnForced.edge && tnForced.current ? pass('forced colors: the bar keeps an edge and the current page stands out') : fail(`top nav forced colors: ${JSON.stringify(tnForced)}`);
await page.emulateMediaFeatures([]);
await open(320, '?js=off');
(await page.evaluate((s) => document.querySelector(`${s} .top-nav__list a`).getClientRects().length > 0 && !document.querySelector('.top-nav__menu') && document.documentElement.scrollWidth <= innerWidth + 1, TNF)) ? pass('without JavaScript the links show and wrap, with no hamburger') : fail('top nav without JavaScript');
await open(1280);

// ---- D-pad -----------------------------------------------------------------------------------------------
console.log('\nD-pad');
const PAD = '.dpad-demo .dpad';
const padOpen = async () => {
  await open(1000);
  await page.$eval(PAD, (pad) => {
    pad.scrollIntoView({ block: 'center', behavior: 'instant' });
    window.padLog = [];
    for (const type of ['dpad:move', 'dpad:center', 'dpad:end']) pad.addEventListener(type, (e) => padLog.push({ type: type.slice(5), ...e.detail }));
  });
  await wait(150);
};
const padLog = () => page.evaluate(() => window.padLog.splice(0));
const ONE = (x, y) => JSON.stringify([{ type: 'move', x, y, source: 'key' }, { type: 'end', source: 'key' }]);
const spot = (selector) => page.$eval(selector, (n) => { const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
await padOpen();
const padTree = await page.accessibility.snapshot({ root: await page.$(PAD), interestingOnly: false });
const padNodes = [];
(function walk(n) { if (n) { padNodes.push(n); (n.children ?? []).forEach(walk); } })(padTree);
const padButtons = padNodes.filter((n) => n.role === 'button').map((n) => n.name);
padNodes[0]?.role === 'group' && padNodes[0].name === 'Move the tracker' && padButtons.join() === 'Up,Right,Down,Left,Recenter' && padNodes.every((n) => ['group', 'button', 'generic', 'none'].includes(n.role)) ? pass('a group named "Move the tracker" of five buttons (Up, Right, Down, Left, Recenter); the thumb mark is not announced') : fail(`D-pad tree: ${JSON.stringify(padNodes.map((n) => [n.role, n.name]))}`);
const STEPS = { up: [0, -20], right: [20, 0], down: [0, 20], left: [-20, 0] };
const padKeys = [];
for (const [direction, [x, y]] of Object.entries(STEPS)) for (const key of ['Enter', 'Space']) {
  await page.focus(`${PAD} [data-direction="${direction}"]`);
  await page.keyboard.press(key);
  const got = JSON.stringify(await padLog());
  if (got !== ONE(x, y)) padKeys.push(`${key} on ${direction}: ${got}`);
}
const scrolledFrom = await page.evaluate(() => scrollY);
for (const [direction, [x, y]] of Object.entries(STEPS)) {
  await page.keyboard.press(`Arrow${direction[0].toUpperCase()}${direction.slice(1)}`);
  const got = JSON.stringify(await padLog());
  if (got !== ONE(x, y)) padKeys.push(`Arrow ${direction}: ${got}`);
}
await wait(100);
padKeys.length ? padKeys.forEach(fail) : pass('Enter, Space and each arrow key send one move of data-distance, then one end');
(await page.evaluate(() => scrollY)) === scrolledFrom ? pass('the arrow keys do not scroll the page') : fail('an arrow key on the D-pad scrolled the page');
await page.keyboard.down('Control'); await page.keyboard.press('ArrowUp'); await page.keyboard.up('Control');
(await padLog()).length === 0 ? pass('an arrow with Ctrl held is left to the browser') : fail('Ctrl+Arrow moved the D-pad');
const padClicks = [];
const padTouch = await page.createCDPSession();
const touch = (type, ...points) => padTouch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y, id = 0]) => ({ x, y, id })) });
for (const [direction, [x, y]] of Object.entries(STEPS)) {
  const at = await spot(`${PAD} [data-direction="${direction}"]`);
  await page.mouse.click(at.x, at.y);
  await wait(50);
  let got = JSON.stringify(await padLog());
  if (got !== ONE(x, y)) padClicks.push(`click ${direction}: ${got}`);
  await touch('touchStart', [at.x, at.y]); await touch('touchEnd');
  await wait(50);
  got = JSON.stringify(await padLog());
  if (got !== ONE(x, y)) padClicks.push(`tap ${direction}: ${got}`);
}
padClicks.length ? padClicks.forEach(fail) : pass('a click or a tap on an arrow sends exactly one move');
// The middle key: one dpad:center however it is pressed, and a slide that starts on it only slides.
const MIDDLE = JSON.stringify([{ type: 'center', source: 'key' }, { type: 'end', source: 'key' }]);
const midAt = await spot(`${PAD} [data-direction="center"]`);
const middle = [];
const midTry = async (name, act) => { await act(); await wait(50); const got = JSON.stringify(await padLog()); if (got !== MIDDLE) middle.push(`${name}: ${got}`); };
await midTry('click', () => page.mouse.click(midAt.x, midAt.y));
await midTry('tap', async () => { await touch('touchStart', [midAt.x, midAt.y]); await touch('touchEnd'); });
await page.focus(`${PAD} [data-direction="center"]`);
await midTry('Enter', () => page.keyboard.press('Enter'));
await midTry('Space', () => page.keyboard.press('Space'));
middle.length ? fail(`middle key: ${middle.join('; ')}`) : pass('the middle key sends one dpad:center, then one end, by click, tap, Enter and Space');
(await page.evaluate(() => document.querySelector('.dpad-demo__place').textContent === 'In the middle' && ['none', '0px', ''].includes(document.querySelector('.dpad-demo__dot').style.translate))) ? pass('and the demo puts its dot back and says so') : fail('the D-pad demo did not recenter');
await page.mouse.move(midAt.x, midAt.y); await page.mouse.down(); await page.mouse.move(midAt.x + 30, midAt.y, { steps: 5 }); await page.mouse.up(); await wait(50);
const midSlide = await padLog();
midSlide.some((e) => e.type === 'move') && !midSlide.some((e) => e.type === 'center') && midSlide.at(-1).type === 'end' ? pass('a slide that starts on the middle key never recenters') : fail(`slide from the middle: ${JSON.stringify(midSlide)}`);
const padTags = await page.evaluate(() => { const b = document.createElement('div'); b.innerHTML = '<simar-dpad label="A"></simar-dpad><simar-dpad label="B" center="Back to base"></simar-dpad>'; document.body.append(b); window.SimarUI.init(b); const r = [...b.querySelectorAll('.dpad')].map((n) => [...n.querySelectorAll('button')].map((k) => k.getAttribute('aria-label')).join()); b.remove(); return r; });
padTags[0] === 'Up,Right,Down,Left' && padTags[1] === 'Up,Right,Down,Left,Back to base' ? pass('<simar-dpad> has no middle key unless center names one') : fail(`D-pad tags: ${JSON.stringify(padTags)}`);
const slid = (log) => log.length > 1 && log.slice(0, -1).every((e) => e.type === 'move' && e.source === 'slide') && log.at(-1).type === 'end' && log.at(-1).source === 'slide';
const upAt = await spot(`${PAD} [data-direction="up"]`);
await page.mouse.move(upAt.x, upAt.y); await page.mouse.down(); await page.mouse.move(upAt.x + 30, upAt.y + 30, { steps: 5 });
const sliding = await page.$eval(PAD, (n) => n.classList.contains('is-sliding'));
await page.mouse.up(); await wait(50);
let padGot = await padLog();
slid(padGot) && sliding && !(await page.$eval(PAD, (n) => n.classList.contains('is-sliding'))) ? pass('a slide that starts on an arrow sends slide moves and one end, and never presses the arrow') : fail(`mouse slide: ${JSON.stringify(padGot)}`);
await touch('touchStart', [upAt.x, upAt.y]); await touch('touchMove', [upAt.x + 10, upAt.y + 12]); await touch('touchMove', [upAt.x + 20, upAt.y + 24]);
await touch('touchCancel'); await wait(50);
padGot = await padLog();
slid(padGot) ? pass('a slide the browser cancels still sends one end') : fail(`cancelled slide: ${JSON.stringify(padGot)}`);
await touch('touchStart', [upAt.x, upAt.y]); await touch('touchCancel'); await wait(50);
padGot = await padLog();
padGot.length === 0 ? pass('a tap the browser cancels does nothing') : fail(`cancelled tap: ${JSON.stringify(padGot)}`);
const downAt = await spot(`${PAD} [data-direction="down"]`);
await touch('touchStart', [upAt.x, upAt.y, 0]); await touch('touchMove', [upAt.x + 15, upAt.y, 0]);
await padLog();
await touch('touchStart', [upAt.x + 15, upAt.y, 0], [downAt.x, downAt.y, 1]);
await touch('touchMove', [upAt.x + 15, upAt.y, 0], [downAt.x + 20, downAt.y, 1]);
await touch('touchMove', [upAt.x + 15, upAt.y, 0]); await wait(50); // the second finger lifts
const second = await padLog();
await touch('touchEnd'); await wait(50);
padGot = await padLog();
second.every((e) => e.type === 'move' && !e.x && !e.y) && padGot.length === 1 && padGot[0].type === 'end' ? pass('a second finger is ignored while the first is sliding') : fail(`second finger: ${JSON.stringify(second)} then ${JSON.stringify(padGot)}`);
await page.$eval(`${PAD} [data-direction="left"]`, (b) => { b.disabled = true; });
const leftAt = await spot(`${PAD} [data-direction="left"]`);
await page.mouse.click(leftAt.x, leftAt.y);
await page.focus(`${PAD} [data-direction="up"]`);
await page.keyboard.press('ArrowLeft');
padGot = await padLog();
await page.keyboard.press('ArrowRight');
!padGot.some((e) => e.type === 'move') && JSON.stringify(await padLog()) === ONE(20, 0) ? pass('a disabled arrow does nothing by mouse or key, and the others still work') : fail(`disabled arrow: ${JSON.stringify(padGot)}`);
const padLook = await page.evaluate((s) => {
  const keys = [...document.querySelectorAll(`${s} .dpad__key`)];
  return { size: Math.min(...keys.map((k) => Math.min(k.getBoundingClientRect().width, k.getBoundingClientRect().height))), ring: getComputedStyle(document.activeElement).outlineStyle !== 'none' && document.activeElement.matches('.dpad__key') };
}, PAD);
padLook.size >= 44 && padLook.ring ? pass(`each arrow is ${Math.round(padLook.size)}px and shows a focus ring`) : fail(`D-pad look: ${JSON.stringify(padLook)}`);
(await page.$eval('.dpad-demo__place', (n) => n.getAttribute('role') === 'status' && /left|right|up|down|middle/i.test(n.textContent))) ? pass('the demo says where the dot ended up in a status line') : fail('the D-pad demo announced nothing');
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'forced-colors', value: 'active' }]);
const padForced = await page.evaluate((s) => { const pad = document.querySelector(s), mark = getComputedStyle(pad, '::after'); return { still: mark.transitionDuration.split(',').every((d) => !parseFloat(d)), edge: parseFloat(getComputedStyle(pad).borderTopWidth) > 0, mark: parseFloat(mark.borderTopWidth) > 0 }; }, PAD);
padForced.still && padForced.edge && padForced.mark ? pass('forced colors keep an edge on the pad and its thumb mark; reduced motion stops the mark gliding') : fail(`D-pad modes: ${JSON.stringify(padForced)}`);
await page.emulateMediaFeatures([]);
// The first pixels of a slide count, and a slow, tiny slide is not a tap (found in Vector Run).
await padOpen();
const fineAt = await spot(`${PAD} [data-direction="up"]`);
const fine = async (px, ms) => {
  await touch('touchStart', [fineAt.x, fineAt.y]);
  for (let i = 1; i <= px; i++) { await wait(ms / Math.max(1, px)); await touch('touchMove', [fineAt.x + i, fineAt.y]); }
  if (!px) await wait(ms);
  await touch('touchEnd'); await wait(50);
  const log = await padLog();
  return { log, x: log.filter((e) => e.type === 'move').reduce((n, e) => n + e.x, 0) };
};
const tenPx = await fine(10, 500), threePx = await fine(3, 420), wobble = await fine(3, 60), resting = await fine(0, 500);
slid(tenPx.log) && tenPx.x >= 8.4 && tenPx.x <= 11 ? pass(`a slow slide of 10px moves ${tenPx.x.toFixed(1)}px: its first pixels are not lost`) : fail(`slow 10px slide: ${JSON.stringify(tenPx)}`);
slid(threePx.log) && threePx.x >= 2.4 && threePx.x <= 4 ? pass('a slow slide of 3px is a slide, not a press of the arrow') : fail(`slow 3px slide: ${JSON.stringify(threePx)}`);
JSON.stringify(wobble.log) === ONE(0, -20) && JSON.stringify(resting.log) === ONE(0, -20) ? pass('a quick tap that wobbles, and a long press that stays put, still press the arrow') : fail(`wobbly tap and long press: ${JSON.stringify([wobble.log, resting.log])}`);

// The extras, each on a pad of its own: diagonals, hold to repeat and joystick.
await open(1000);
await page.evaluate(() => {
  const box = document.createElement('div');
  box.id = 'pad-extras';
  box.innerHTML = `<simar-dpad id="px-eight" label="Eight" distance="20" directions="8" center="Recenter"></simar-dpad>
    <simar-dpad id="px-repeat" label="Repeat" distance="10" repeat="100" center="Recenter"></simar-dpad>
    <simar-dpad id="px-stick" label="Stick" distance="20" joystick="200"></simar-dpad><simar-dpad id="px-plain" label="Plain" distance="10"></simar-dpad>`;
  document.querySelector('main').prepend(box);
  window.SimarUI.init(box);
  window.padLog = [];
  for (const type of ['dpad:move', 'dpad:center', 'dpad:end']) box.addEventListener(type, (e) => padLog.push({ type: type.slice(5), ...e.detail }));
});
const padShow = async (id) => { await page.$eval(id, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' })); await wait(80); };
await padShow('#px-eight');
const eightBad = [];
for (const [direction, x, y] of [['up-right', 20, -20], ['down-right', 20, 20], ['down-left', -20, 20], ['up-left', -20, -20], ['up', 0, -20]]) {
  const at = await spot(`#px-eight [data-direction="${direction}"]`);
  for (const [how, act] of [['click', () => page.mouse.click(at.x, at.y)], ['tap', async () => { await touch('touchStart', [at.x, at.y]); await touch('touchEnd'); }], ['Enter', async () => { await page.focus(`#px-eight [data-direction="${direction}"]`); await page.keyboard.press('Enter'); }]]) {
    await act(); await wait(40);
    const got = JSON.stringify(await padLog());
    if (got !== ONE(x, y)) eightBad.push(`${how} ${direction}: ${got}`);
  }
}
eightBad.length ? fail(`eight directions: ${eightBad.join('; ')}`) : pass('eight directions: each diagonal moves both ways at once, by click, tap and Enter');
const eightRing = await page.$eval('#px-eight', (pad) => {
  const keys = [...pad.querySelectorAll('.dpad__key')].map((k) => [k.getAttribute('aria-label'), k.getBoundingClientRect()]), p = pad.getBoundingClientRect();
  const apart = (a, b) => a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5 || Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2) >= (a.width + b.width) / 2;
  return { names: keys.map(([n]) => n).join(), size: Math.min(...keys.map(([, r]) => Math.min(r.width, r.height))), clash: keys.some(([, a], i) => keys.some(([, b], j) => j > i && !apart(a, b))), inside: keys.every(([, r]) => Math.hypot(r.x + r.width / 2 - p.x - p.width / 2, r.y + r.height / 2 - p.y - p.height / 2) + r.width / 2 <= p.width / 2 + 1) };
});
eightRing.names === 'Up,Up and right,Right,Down and right,Down,Down and left,Left,Up and left,Recenter' && eightRing.size >= 44 && !eightRing.clash && eightRing.inside ? pass(`eight directions: nine named keys of ${Math.round(eightRing.size)}px or more, none overlapping, all inside the pad`) : fail(`eight directions layout: ${JSON.stringify(eightRing)}`);

// hold to repeat
await padShow('#px-repeat');
const holdAt = await spot('#px-repeat [data-direction="right"]');
const repeats = (log) => log.length > 3 && log.slice(0, -1).every((e) => e.type === 'move' && e.x === 10 && e.y === 0 && e.source === 'key') && log.at(-1).type === 'end' && log.at(-1).source === 'key';
await page.mouse.move(holdAt.x, holdAt.y); await page.mouse.down(); await wait(900); await page.mouse.up(); await wait(60);
const heldMouse = await padLog();
await wait(300);
const heldAfter = await padLog();
await touch('touchStart', [holdAt.x, holdAt.y]);
for (let i = 0; i < 8; i++) { await wait(100); await touch('touchMove', [holdAt.x + (i % 2) * 2, holdAt.y]); } // a finger trembles
await touch('touchEnd'); await wait(60);
const heldTouch = await padLog();
repeats(heldMouse) && repeats(heldTouch) && !heldAfter.length ? pass('hold to repeat: a held arrow steps again and again, by mouse and by a trembling finger, then sends one end and stops') : fail(`hold to repeat: ${JSON.stringify([heldMouse, heldTouch, heldAfter])}`);
await page.mouse.click(holdAt.x, holdAt.y); await wait(60);
const quick = JSON.stringify(await padLog());
quick === ONE(10, 0) ? pass('hold to repeat: a quick press is still one step') : fail(`hold to repeat, quick press: ${quick}`);
await touch('touchStart', [holdAt.x, holdAt.y]); await wait(650); await touch('touchCancel'); await wait(60); await padLog(); await wait(250);
const afterCancel = await padLog();
await page.mouse.down(); await wait(650);
await page.$eval('#px-repeat [data-direction="right"]', (b) => { b.disabled = true; }); await padLog(); await wait(250);
const afterOff = await padLog();
await page.mouse.up(); await wait(60); await padLog();
const holdMid = await spot('#px-repeat [data-direction="center"]');
await page.mouse.move(holdMid.x, holdMid.y); await page.mouse.down(); await wait(700); await page.mouse.up(); await wait(60);
const heldMid = JSON.stringify(await padLog());
!afterCancel.length && !afterOff.some((e) => e.type === 'move') && heldMid === MIDDLE ? pass('hold to repeat: it stops when the touch is cancelled or the arrow is switched off, and the middle key never repeats') : fail(`hold to repeat, stopping: ${JSON.stringify([afterCancel, afterOff, heldMid])}`);
await padShow('#px-plain');
const plainAt = await spot('#px-plain [data-direction="right"]');
await page.mouse.move(plainAt.x, plainAt.y); await page.mouse.down(); await wait(800); await page.mouse.up(); await wait(60);
const plainHold = JSON.stringify(await padLog());
plainHold === ONE(10, 0) ? pass('without data-repeat or data-joystick, a held arrow is still one step') : fail(`plain hold: ${plainHold}`);

// joystick
await padShow('#px-stick');
const stick = await page.$eval('#px-stick', (n) => { const r = n.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, r: r.width / 2 }; });
const total = (log) => log.filter((e) => e.type === 'move').reduce((n, e) => [n[0] + e.x, n[1] + e.y], [0, 0]);
const push = async (reach) => {
  await page.mouse.move(stick.x, stick.y); await page.mouse.down(); await page.mouse.move(stick.x + stick.r * reach, stick.y, { steps: 3 });
  await wait(100); await padLog(); await wait(600);
  const log = await padLog();
  await page.mouse.up(); await wait(60);
  return { log, sum: total(log), last: await padLog() };
};
const rim = await push(0.95), half = await push(0.4), rest = await push(0.1);
await wait(200);
const still = await padLog();
rim.sum[0] > 60 && Math.abs(rim.sum[1]) < 3 && rim.log.every((e) => e.type === 'move' && e.source === 'slide') && half.sum[0] > 15 && half.sum[0] < rim.sum[0] * 0.75 && !rest.log.length
  ? pass('joystick: a thumb held still off center keeps things moving, faster toward the rim, and not near the middle') : fail(`joystick: ${JSON.stringify([rim.sum, half.sum, rest.log])}`);
rim.last.at(-1)?.type === 'end' && rim.last.filter((e) => e.type === 'end').length === 1 && !still.length ? pass('joystick: letting go stops it, with one end') : fail(`joystick release: ${JSON.stringify([rim.last, still])}`);
const stickUp = await spot('#px-stick [data-direction="up"]');
await page.mouse.click(stickUp.x, stickUp.y); await wait(60);
const stickTap = JSON.stringify(await padLog());
await page.focus('#px-stick [data-direction="up"]'); await page.keyboard.press('ArrowRight');
const stickKey = JSON.stringify(await padLog());
stickTap === ONE(0, -20) && stickKey === ONE(20, 0) ? pass('joystick: nothing needs a drag, as a click on an arrow and the arrow keys still step') : fail(`joystick steps: ${stickTap} ${stickKey}`);
await touch('touchStart', [stickUp.x, stickUp.y]); await wait(700); await touch('touchCancel'); await wait(60);
const stickHold = await padLog(); await wait(150);
total(stickHold)[1] < -10 && stickHold.at(-1).type === 'end' && !(await padLog()).length ? pass('joystick: resting a finger on an arrow starts it too, and a cancelled touch stops it') : fail(`joystick hold: ${JSON.stringify(stickHold)}`);
await page.mouse.move(stick.x, stick.y); await page.mouse.down(); await page.mouse.move(stick.x + stick.r * 0.9, stick.y, { steps: 3 }); await wait(100);
await page.evaluate(() => { const n = document.getElementById('px-stick'); window.padOrphan = 0; n.addEventListener('dpad:move', () => { window.padOrphan++; }); n.remove(); });
await wait(60); const orphan = await page.evaluate(() => window.padOrphan); await wait(250);
(await page.evaluate(() => window.padOrphan)) === orphan ? pass('joystick: taking the pad off the page stops it') : fail('the joystick kept going after the pad was removed');
await page.mouse.up();

await open(1000, '?js=off');
(await page.$eval(PAD, (n) => getComputedStyle(n).display)) === 'none' ? pass('without JavaScript the pad, which could do nothing, is hidden') : fail('the D-pad shows without JavaScript');

// ---- picker: following its select -------------------------------------------------------------------------
console.log('\nPicker (select with a drawn list)');
await open(1000);
const pickErrors = [];
const onPickError = (e) => pickErrors.push(e.message);
page.on('pageerror', onPickError);
await page.evaluate(() => {
  const box = document.createElement('form');
  box.id = 'pick-probe';
  box.innerHTML = `<label for="pp">Crew member</label><p id="pp-hint">Who is on watch.</p>
    <select class="input" id="pp" name="pp" data-picker aria-describedby="pp-hint" required>
      <option value="ripley">Ellen Ripley</option><option value="strode">Laurie Strode</option><option value="voorhees" disabled>Jason Voorhees</option><option value="jones">Jones</option></select>`;
  document.querySelector('main').prepend(box);
  document.getElementById('pp').value = 'nobody'; // matches no option, so selectedIndex is -1
  window.SimarUI.init(box);
});
const pick = () => page.evaluate(() => {
  const box = document.getElementById('pick-probe'), select = document.getElementById('pp'), button = box.querySelector('.picker__button');
  return { value: select.value, index: select.selectedIndex, hidden: select.hidden, button: !!button, text: button?.querySelector('.picker__text').textContent, art: !!box.querySelector('.picker__art'),
    describedby: button?.getAttribute('aria-describedby'), invalid: button?.getAttribute('aria-invalid'), required: button?.getAttribute('aria-required'), disabled: button?.disabled,
    open: !!box.querySelector('.picker__list:popover-open'), options: [...box.querySelectorAll('[role="option"]')].map((o) => o.textContent), selected: box.querySelectorAll('[aria-selected="true"]').length,
    active: document.getElementById(button?.getAttribute('aria-activedescendant'))?.textContent, focus: document.activeElement === button, label: document.querySelector('#pick-probe label').htmlFor };
});
let pk = await pick();
pk.button && pk.index === -1 && pk.text === '' && pk.selected === 0 && !pickErrors.length ? pass('a select whose value matches no option gets a picker that shows nothing, and no script error') : fail(`picker with no value: ${JSON.stringify(pk)} ${pickErrors}`);
pk.art === false ? pass('with no icons there is no empty space kept before the words') : fail('the picker keeps an empty icon space');
pk.describedby === 'pp-hint' && pk.required === 'true' && pk.invalid === null && pk.disabled === false ? pass('the button carries the select\'s description and required state') : fail(`picker states: ${JSON.stringify(pk)}`);
await page.focus('#pick-probe .picker__button');
await page.keyboard.press('ArrowDown'); await wait(100);
pk = await pick();
pk.open && pk.active === 'Ellen Ripley' ? pass('opened with no value, it starts at the first option') : fail(`picker open with no value: ${JSON.stringify(pk)}`);
await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(100);
pk = await pick();
pk.open && pk.index === -1 ? pass('a disabled option can be read but not chosen') : fail(`picker disabled option: ${JSON.stringify(pk)}`);
await page.keyboard.press('Escape');
await page.evaluate(() => { const s = document.getElementById('pp'); window.pickHeard = 0; s.addEventListener('change', () => window.pickHeard++); s.value = 'strode'; s.dispatchEvent(new Event('picker:refresh')); });
pk = await pick();
pk.text === 'Laurie Strode' && (await page.evaluate(() => window.pickHeard)) === 0 ? pass('picker:refresh shows a value set by code, without a change event') : fail(`picker refresh: ${JSON.stringify(pk)}`);
await page.evaluate(() => { const s = document.getElementById('pp'); s.setAttribute('aria-invalid', 'true'); s.setAttribute('aria-describedby', 'pp-hint pp-more'); s.required = false; s.disabled = true; s.add(new Option('Iggy Pop', 'iggy')); s.options[0].remove(); });
await wait(50);
pk = await pick();
pk.invalid === 'true' && pk.describedby === 'pp-hint pp-more' && pk.required === null && pk.disabled ? pass('later changes to invalid, description, required and disabled reach the button') : fail(`picker state changes: ${JSON.stringify(pk)}`);
pk.options.join() === 'Laurie Strode,Jason Voorhees,Jones,Iggy Pop' && pk.text === 'Laurie Strode' && pk.selected === 1 ? pass('options added to or taken from the select are added to or taken from the list') : fail(`picker options: ${JSON.stringify(pk)}`);
await page.evaluate(() => { const s = document.getElementById('pp'); s.disabled = false; s.required = true; s.prepend(new Option('', '')); s.value = ''; document.activeElement.blur(); });
await wait(50);
await page.evaluate(() => document.getElementById('pick-probe').requestSubmit());
(await pick()).focus ? pass('a required picker left empty takes the focus when the form is sent') : fail('an empty required picker blocks the form without taking focus');
// the list's place: a phone on its side, with more options than fit
await page.setViewport({ width: 640, height: 320 });
await page.evaluate(() => { const s = document.getElementById('pp'); for (let i = 1; i < 30; i++) s.add(new Option(`Pod ${i}`, i)); s.value = '1'; });
await wait(100);
const pickFit = [];
for (const block of ['start', 'center', 'end']) {
  await page.$eval('#pick-probe .picker__button', (n, b) => { n.scrollIntoView({ block: b, behavior: 'instant' }); n.focus({ preventScroll: true }); }, block);
  await page.keyboard.press('Enter'); await wait(100);
  const r = await page.evaluate(() => { const l = document.querySelector('#pick-probe .picker__list').getBoundingClientRect(), b = document.querySelector('#pick-probe .picker__button').getBoundingClientRect(); return { top: l.top, bottom: l.bottom, height: l.height, over: l.top < b.bottom && l.bottom > b.top, window: innerHeight }; });
  if (r.top < 0 || r.bottom > r.window || r.over || r.height < 60) pickFit.push(`${block}: ${JSON.stringify(r)}`);
  await page.keyboard.press('Escape'); await wait(50);
}
pickFit.length ? fail(`the picker list does not fit: ${pickFit.join('; ')}`) : pass('in a short window the list stays on screen, clear of its button, and scrolls inside');
await page.keyboard.press('Enter'); await wait(100);
const gap = () => page.evaluate(() => { const l = document.querySelector('#pick-probe .picker__list').getBoundingClientRect(), b = document.querySelector('#pick-probe .picker__button').getBoundingClientRect(); return { y: b.top, gap: Math.round(Math.min(Math.abs(l.top - b.bottom), Math.abs(b.top - l.bottom))) }; });
const gapBefore = await gap();
await page.evaluate(() => scrollBy({ top: 40, behavior: 'instant' })); await wait(100);
const gapAfter = await gap();
gapBefore.y !== gapAfter.y && gapBefore.gap === gapAfter.gap ? pass('the open list follows its button when the page scrolls') : fail(`picker list on scroll: ${JSON.stringify([gapBefore, gapAfter])}`);
await page.keyboard.press('Escape');
await page.evaluate(() => document.getElementById('pp').removeAttribute('data-picker')); await wait(50);
pk = await pick();
!pk.button && !pk.hidden && pk.label === 'pp' ? pass('taking data-picker off gives the plain select back, with its label') : fail(`picker removed: ${JSON.stringify(pk)}`);
await page.evaluate(() => { document.getElementById('pp').setAttribute('data-picker', ''); window.SimarUI.init(); });
(await pick()).button ? pass('and putting it back builds the picker again') : fail('the picker was not built again');
const pickSummary = await page.evaluate(() => {
  const form = document.createElement('form');
  form.setAttribute('data-validate', '');
  form.innerHTML = '<label for="pv">Ship\'s cat</label><select class="input" id="pv" name="pv" data-picker required><option value=""></option><option>Jones</option></select>';
  document.querySelector('main').prepend(form);
  window.SimarUI.init();
  form.requestSubmit();
  return { summary: form.querySelector('.form__summary').textContent, focus: document.activeElement.matches('.picker__button') };
});
pickSummary.summary.includes("Ship's cat") && pickSummary.focus ? pass('a validated form names an empty picker by its label and sends focus to it') : fail(`picker in a validated form: ${JSON.stringify(pickSummary)}`);
pickErrors.length ? fail(`picker script errors: ${pickErrors.join('; ')}`) : pass('no script errors through all of it');
page.off('pageerror', onPickError);

// ---- menu and suggestions: the picker's placement -----------------------------------------------------------
console.log('\nDropdown menu and suggestions: placed like the picker\'s list');
const NAMES = ['Ellen Ripley', 'Laurie Strode', 'Jason Voorhees', 'Darby Crash', 'Deborah Harry', 'Iggy Pop', 'Joey Ramone', 'Poly Styrene', 'Joan Jett', 'Freddy Krueger', 'Nancy Thompson', 'Ash Williams'];
const placeProbe = () => page.evaluate((names) => {
  const box = document.createElement('div');
  box.id = 'place-probe';
  box.style.paddingLeft = '45%'; // toward the right edge, where a list would run off the side
  box.innerHTML = `<div class="menu"><button type="button" class="key" id="pm-key" popovertarget="pm-list">Crew</button>
      <ul class="menu__list" id="pm-list" popover>${names.map((n) => `<li><button type="button" class="menu__item">${n}</button></li>`).join('')}</ul></div>
    <div><label for="ps-field">Who is on watch</label><input class="input" id="ps-field" list="ps-names" data-autocomplete>
      <datalist id="ps-names">${names.map((n) => `<option value="${n}" label="Crew member of the towing vessel"></option>`).join('')}</datalist></div>`;
  document.querySelector('main').prepend(box);
  window.SimarUI.init(box);
}, NAMES);
const PLACED = [
  { name: 'dropdown menu', anchor: '#pm-key', list: () => document.querySelector('#pm-list'), count: NAMES.length, current: () => document.activeElement },
  { name: 'suggestions', anchor: '#ps-field', list: () => document.getElementById(document.querySelector('#ps-field').getAttribute('aria-controls')), count: 8, current: () => document.getElementById(document.querySelector('#ps-field').getAttribute('aria-activedescendant')) },
];
const placed = ({ anchor, list, current }) => page.evaluate((anchorSelector, listFn, currentFn) => {
  const l = Function(`return (${listFn})()`)(), c = Function(`return (${currentFn})()`)();
  const b = document.querySelector(anchorSelector).getBoundingClientRect(), r = l.getBoundingClientRect(), i = l.contains(c) ? c.getBoundingClientRect() : null;
  return {
    open: l.matches(':popover-open'), y: Math.round(b.top), height: Math.round(r.height), item: i && c.textContent, focus: document.activeElement === document.querySelector(anchorSelector),
    gap: Math.round(r.top >= b.bottom ? r.top - b.bottom : b.top - r.bottom), // below zero when the list covers its button or field
    fits: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
    itemShows: !!i && i.top >= Math.max(0, r.top) - 1 && i.bottom <= Math.min(innerHeight, r.bottom) + 1,
    rect: [r.left, r.top, r.right, r.bottom].map(Math.round).join(), window: `${innerWidth}x${innerHeight}`,
  };
}, anchor, String(list), String(current));
for (const probe of PLACED) {
  // a phone on its side, a small phone and a 320px one, a tablet and a desktop: button or field at the top, middle and bottom
  const misfits = [], unreached = [];
  for (const [width, height] of [[640, 320], [320, 480], [375, 667], [768, 1024], [1280, 720]]) {
    await open(width);
    await page.setViewport({ width, height });
    await placeProbe();
    for (const block of ['start', 'center', 'end']) {
      await page.$eval(probe.anchor, (n, b) => { n.scrollIntoView({ block: b, behavior: 'instant' }); n.focus({ preventScroll: true }); }, block);
      await page.keyboard.press('ArrowDown'); await wait(120);
      const seen = new Set();
      for (let i = 0; i < probe.count; i++) {
        const r = await placed(probe);
        if (i === 0 && (!r.open || !r.fits || r.gap < 0 || r.height < 60)) misfits.push(`${block}: ${JSON.stringify(r)}`);
        if (r.itemShows) seen.add(r.item);
        await page.keyboard.press('ArrowDown');
      }
      if (seen.size !== probe.count) unreached.push(`${width}x${height} ${block}: ${seen.size} of ${probe.count}`);
      await page.keyboard.press('Escape'); await wait(60);
    }
  }
  misfits.length ? fail(`${probe.name} does not fit the window: ${misfits.join('; ')}`) : pass(`${probe.name}: the list stays inside the window, clear of its button or field, from 320px to 1280px wide and in a short window`);
  unreached.length ? fail(`${probe.name}: the arrow keys reach options that are out of sight: ${unreached.join('; ')}`) : pass(`${probe.name}: the arrow keys bring every option into view`);

  // scrolling the page with the list open
  await open(1000);
  await page.setViewport({ width: 1000, height: 600 });
  await placeProbe();
  await page.$eval(probe.anchor, (n) => { n.scrollIntoView({ block: 'center', behavior: 'instant' }); n.focus({ preventScroll: true }); });
  await page.keyboard.press('ArrowDown'); await wait(120);
  const before = await placed(probe);
  await page.evaluate(() => scrollBy({ top: 60, behavior: 'instant' })); await wait(120);
  const after = await placed(probe);
  after.open && before.y - after.y === 60 && before.gap === 4 && after.gap === 4 ? pass(`${probe.name}: the open list follows when the page scrolls`) : fail(`${probe.name} on scroll: ${JSON.stringify([before, after])}`);
  after.item === before.item && after.item ? pass(`${probe.name}: and the current option stays current`) : fail(`${probe.name} lost its place on scroll: ${JSON.stringify([before, after])}`);
  await page.setViewport({ width: 700, height: 420 }); await wait(150);
  const resized = await placed(probe);
  resized.open && resized.gap === 4 && resized.fits ? pass(`${probe.name}: it follows when the window changes size`) : fail(`${probe.name} on resize: ${JSON.stringify(resized)}`);
  await page.evaluate(() => scrollBy({ top: 1500, behavior: 'instant' })); await wait(150);
  const gone = await placed(probe);
  const expanded = await page.$eval(probe.anchor, (n) => n.getAttribute('aria-expanded'));
  !gone.open && gone.focus && expanded === 'false' && gone.y < 0 ? pass(`${probe.name}: it closes once its button or field is scrolled out of the window, which keeps the focus`) : fail(`${probe.name} scrolled away: ${JSON.stringify({ ...gone, expanded })}`);
}
// new suggestions start at the top of the list, even when the old ones were scrolled to the end
await open(640);
await page.setViewport({ width: 640, height: 320 });
await placeProbe();
await page.$eval('#ps-field', (n) => { n.scrollIntoView({ block: 'center', behavior: 'instant' }); n.focus({ preventScroll: true }); });
await page.keyboard.press('ArrowUp'); await wait(120);
const scrolledTo = () => page.evaluate(() => Math.round(document.getElementById(document.querySelector('#ps-field').getAttribute('aria-controls')).scrollTop));
const oldScroll = await scrolledTo();
await page.keyboard.type('r'); await wait(120);
const newScroll = await scrolledTo();
oldScroll > 0 && newScroll === 0 && (await placed(PLACED[1])).fits ? pass('suggestions: typing more starts the new list at its top') : fail(`suggestions kept the old scroll: ${oldScroll} then ${newScroll}`);

// ---- date range and time picker: where the popover goes ------------------------------------------------------
console.log('\nDate range and time picker: the popover stays in the window and with its field');
const popProbe = (nested = false) => page.evaluate((inBox) => {
  const box = document.createElement('div');
  box.id = 'pop-probe';
  if (inBox) box.style.cssText = 'height: 500px; overflow: auto';
  box.innerHTML = `<div style="height: ${inBox ? 100 : 1200}px"></div>
    <div class="daterange" id="pp-date" data-daterange><label class="daterange__field">Laurie Strode arrives<input type="date" value="2026-02-10"></label>
      <label class="daterange__field">Laurie Strode leaves<input type="date" value="2026-02-12"></label></div>
    <label for="pp-time-field">Call Joey Ramone at</label><div class="timepicker" id="pp-time" data-timepicker data-hour12="true"><input class="input" id="pp-time-field" type="time" value="19:30"></div>
    <div style="height: 1200px"></div>`;
  document.querySelector('main').prepend(box);
  window.SimarUI.init(box);
}, nested);
const popState = (id) => page.evaluate((sel) => {
  const root = document.querySelector(sel), pop = root.querySelector('[popover]'), key = root.querySelector('[popovertarget]'), f = document.activeElement;
  const a = root.getBoundingClientRect(), r = pop.getBoundingClientRect(), b = f.getBoundingClientRect();
  return {
    open: pop.matches(':popover-open'), expanded: key.getAttribute('aria-expanded'), back: f === key, y: Math.round(a.top), height: Math.round(r.height),
    gap: Math.round(r.top >= a.bottom ? r.top - a.bottom : a.top - r.bottom), // below zero when the popover covers its field
    room: Math.round(Math.max(a.top, innerHeight - a.bottom) - r.height), // what is left on the roomier side
    fits: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
    focusShows: pop.contains(f) && b.top >= r.top - 1 && b.bottom <= r.bottom + 1, window: `${innerWidth}x${innerHeight}`,
  };
}, id);
const popOpen = async (id, block) => {
  await page.$eval(id, (n, b) => { n.scrollIntoView({ block: b, behavior: 'instant' }); n.querySelector('[popovertarget]').focus({ preventScroll: true }); }, block);
  await page.keyboard.press('Enter'); await wait(250);
};
const POPS = [['date range', '#pp-date'], ['time picker', '#pp-time']];
const popMisfits = { 'date range': [], 'time picker': [] }, popCovers = { 'date range': [], 'time picker': [] };
for (const [width, height] of [[640, 320], [320, 480], [375, 667], [768, 1024], [1280, 720]]) {
  await open(width);
  await page.setViewport({ width, height });
  await popProbe();
  for (const [name, id] of POPS) for (const block of ['start', 'center', 'end']) {
    await popOpen(id, block);
    const r = await popState(id);
    await page.$eval(`${id} [data-done]`, (n) => n.focus());
    const last = await popState(id);
    if (!r.open || !r.fits || !r.focusShows || !last.focusShows) popMisfits[name].push(`${block}: ${JSON.stringify([r, last])}`);
    if (r.room >= 16 && r.gap < 0) popCovers[name].push(`${block}: ${JSON.stringify(r)}`);
    await page.keyboard.press('Escape'); await wait(200);
  }
}
for (const [name, id] of POPS) {
  popMisfits[name].length ? fail(`${name} popover does not fit the window: ${popMisfits[name].join('; ')}`) : pass(`${name}: the popover stays inside the window and its first and last keys can be reached, from 320px to 1280px wide and in a short window`);
  popCovers[name].length ? fail(`${name} popover covers its field though there is room beside it: ${popCovers[name].join('; ')}`) : pass(`${name}: the popover goes under its field, or over it when only that side has room, and doesn't cover it`);

  await open(1000);
  await page.setViewport({ width: 1000, height: 1100 }); // room for either popover under its field
  await popProbe();
  await popOpen(id, 'center');
  const before = await popState(id);
  await page.evaluate(() => scrollBy({ top: 40, behavior: 'instant' })); await wait(120);
  const after = await popState(id);
  after.open && before.y - after.y === 40 && before.gap === 8 && after.gap === 8 ? pass(`${name}: the open popover follows when the page scrolls`) : fail(`${name} on scroll: ${JSON.stringify([before, after])}`);
  await page.evaluate(() => scrollBy({ top: 1500, behavior: 'instant' })); await wait(250);
  const gone = await popState(id);
  !gone.open && gone.back && gone.expanded === 'false' && gone.y < 0 ? pass(`${name}: it closes once its field is scrolled out of the window, and the focus returns to its key`) : fail(`${name} scrolled away: ${JSON.stringify(gone)}`);

  await open(1000);
  await popProbe(true);
  await page.$eval('#pop-probe', (n) => n.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await page.$eval(`${id} [popovertarget]`, (n) => n.focus({ preventScroll: true }));
  await page.keyboard.press('Enter'); await wait(250);
  const inBox = await popState(id);
  await page.$eval('#pop-probe', (n) => { n.scrollTop = 40; }); await wait(120);
  const moved = await popState(id);
  moved.open && inBox.y - moved.y === 40 && inBox.gap === 8 && moved.gap === 8 ? pass(`${name}: it follows inside a scrolling box too`) : fail(`${name} in a scrolling box: ${JSON.stringify([inBox, moved])}`);
}
// turning a phone, or making the window smaller, can move the field out of the window: the popover stays open
for (const [name, id] of POPS) {
  await open(1000);
  await popProbe();
  // text above the field that gets much taller in a narrow window
  await page.$eval('#pop-probe > div', (n) => { document.documentElement.style.overflowAnchor = 'none'; n.style.height = 'auto'; n.textContent = 'Laurie Strode calls Joey Ramone. '.repeat(150); });
  await popOpen(id, 'center');
  await page.setViewport({ width: 320, height: 640 }); await wait(300);
  const turned = await popState(id);
  turned.y > 640 && turned.open && turned.fits && turned.focusShows ? pass(`${name}: it stays open and in the window when a resize moves its field out of view`) : fail(`${name} after a resize: ${JSON.stringify(turned)}`);
}
// arrow keys through the days in a window too short for the calendar
await open(640);
await page.setViewport({ width: 640, height: 320 });
await popProbe();
await popOpen('#pp-date', 'center');
const hiddenDays = [];
for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp', 'PageDown', 'End']) {
  await page.keyboard.press(key); await wait(40);
  if (!(await popState('#pp-date')).focusShows) hiddenDays.push(key);
}
hiddenDays.length ? fail(`date range: the focused day is out of sight in a short window after ${hiddenDays.join(', ')}`) : pass('date range: in a short window the arrow keys bring each day into view');
// a month with more weeks makes the calendar taller: May 2026 has six rows, February five or fewer
await open(1000);
await popProbe();
await popOpen('#pp-date', 'start');
const shortMonth = await popState('#pp-date');
await page.evaluate((h) => scrollBy({ top: document.querySelector('#pp-date').getBoundingClientRect().bottom + h + 16 - innerHeight, behavior: 'instant' }), shortMonth.height); await wait(150);
for (let i = 0; i < 3; i++) { await page.click('#pp-date [data-nav="1"]'); await wait(80); }
const tallMonth = await popState('#pp-date');
tallMonth.height > shortMonth.height && tallMonth.fits && tallMonth.gap >= 0 ? pass('date range: a month with more weeks still fits the window') : fail(`date range on a taller month: ${JSON.stringify([shortMonth, tallMonth])}`);

// ---- forced colors: floating surfaces and ticks; a wide table in an accordion ----------------------------
console.log('\nFloating surfaces and ticks in forced colors, in a light and a dark system theme');
for (const scheme of ['light', 'dark']) {
  await open(1000);
  await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }, { name: 'prefers-color-scheme', value: scheme }]);
  await wait(900); // the keys' colors fade into place
  const r = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.forcedColorAdjust = 'none';
    const system = (name) => { probe.style.color = name; return getComputedStyle(probe).color; };
    const see = [...document.querySelectorAll('.picker__list, .menu__list, .sheet, .daterange__pop, .timepicker__pop')];
    const through = see.filter((n) => { const s = getComputedStyle(n); return s.backgroundColor !== system('Canvas') || s.borderTopStyle === 'none'; }).map((n) => n.className);
    for (const [selector, side] of [['.appbar:not(.appbar--bottom)', 'Bottom'], ['.appbar--bottom', 'Top'], ['.bottom-nav', 'Top'], ['.top-nav', 'Bottom']]) {
      const bars = [...document.querySelectorAll(selector)];
      if (!bars.length || bars.some((n) => { const s = getComputedStyle(n); return s.backgroundColor !== system('Canvas') || s[`border${side}Style`] === 'none'; })) through.push(selector);
    }
    const ticks = [...document.querySelectorAll('.check input:checked:not(:disabled) + .key--box, .well > input:checked:not(:disabled) + .key--sq')];
    const faint = ticks.filter((n) => getComputedStyle(n).color !== system('HighlightText') || getComputedStyle(n).backgroundColor !== system('Highlight')).map((n) => n.className);
    probe.remove();
    return { n: see.length, through: [...new Set(through)], ticks: ticks.length, faint: [...new Set(faint)] };
  });
  r.n > 5 && !r.through.length ? pass(`${scheme}: all ${r.n} floating lists, popovers and dialogs, and the sticky bars, are solid and have an edge`) : fail(`${scheme}: see-through or edgeless in forced colors: ${r.through.join(', ')}`);
  r.ticks && !r.faint.length ? pass(`${scheme}: ticks and lit icons use the system's text-on-highlight color`) : fail(`${scheme}: hard to see in forced colors: ${r.faint.join(', ')}`);
}
await page.emulateMediaFeatures([]);
await open(375);
const wideTable = await page.evaluate(() => {
  const body = document.querySelector('.accordion__item[open] .accordion__body') ?? document.querySelector('.accordion__body');
  body.closest('details').open = true;
  body.innerHTML = `<div class="table-wrap" tabindex="0" role="region" aria-label="Crew"><table class="table"><tr>${'<td>Nostromo&nbsp;crew&nbsp;manifest</td>'.repeat(12)}</tr></table></div>`;
  const wrap = body.querySelector('.table-wrap');
  return { page: document.documentElement.scrollWidth - innerWidth, scrolls: wrap.scrollWidth > wrap.clientWidth, fits: wrap.getBoundingClientRect().right <= innerWidth };
});
wideTable.page <= 1 && wideTable.scrolls && wideTable.fits ? pass('a wide table in an accordion scrolls in its own box, not the page') : fail(`wide table in an accordion: ${JSON.stringify(wideTable)}`);
await open(1280);
const menuIcon = await page.evaluate(() => [...document.querySelectorAll('.appbar__menu svg, .top-nav__menu svg')].map((n) => !!n.querySelector('path') && !n.querySelector('use')));
menuIcon.length && menuIcon.every(Boolean) ? pass('a bar\'s Menu key draws its own icon, so it needs no icon sprite in the page') : fail('a Menu key has no picture without the icon sprite');

// ---- chips -----------------------------------------------------------------------------------------------
console.log('\nChips');
await open(1280);
const chipInfo = await page.evaluate(() => {
  const sec = document.querySelector('section[aria-labelledby="chips"]');
  const [f, c, i] = [...sec.querySelectorAll('.chips')];
  const named = (el) => !!(el.getAttribute('aria-label') || document.getElementById(el.getAttribute('aria-labelledby'))?.textContent.trim());
  return {
    f: f.getAttribute('role') === 'group' && named(f) && [...f.querySelectorAll('input')].every((x) => x.type === 'checkbox'),
    c: c.getAttribute('role') === 'radiogroup' && named(c) && [...c.querySelectorAll('input')].every((x) => x.type === 'radio' && x.name === 'cc-watch'),
    i: named(i) && [...i.querySelectorAll('.chip__remove')].every((b) => b.getAttribute('aria-label') === `Remove ${b.closest('.chip').querySelector('.chip__text').textContent.trim()}`),
    keys: [...sec.querySelectorAll('.chip > .key')].every((k) => k.classList.contains('key')),
    names: [...sec.querySelectorAll('.chip > input')].every((x) => x.labels[0].textContent.trim().length > 1),
    iconsHidden: [...sec.querySelectorAll('.chip__remove svg')].every((v) => v.getAttribute('aria-hidden') === 'true'),
    small: [...sec.querySelectorAll('.chip > .key, .chip__remove')].every((k) => { const r = k.getBoundingClientRect(); return r.width >= 24 && r.height >= 24; }),
  };
});
Object.values(chipInfo).every(Boolean) ? pass('filter chips are checkboxes in a named group, choice chips are radios in a named radiogroup, input chips have a named list and "Remove <name>" keys, all drawn as keys, 24px or larger') : fail(`chips: ${JSON.stringify(chipInfo)}`);
await page.$eval('section[aria-labelledby="chips"] .chips input[value="science"]', (x) => x.click());
const chipsOn = await page.evaluate(() => {
  const x = document.querySelector('section[aria-labelledby="chips"] input[value="science"]');
  return { checked: x.checked, latched: getComputedStyle(x.nextElementSibling).transform !== 'none' };
});
chipsOn.checked && chipsOn.latched ? pass('pressing a filter chip turns it on and latches the key') : fail(`filter chip: ${JSON.stringify(chipsOn)}`);
await page.$eval('section[aria-labelledby="chips"] input[value="third"]', (x) => x.click());
const radioOn = await page.evaluate(() => [...document.querySelectorAll('input[name="cc-watch"]')].map((x) => x.checked).join());
radioOn === 'false,false,true' ? pass('choosing a choice chip clears the other (native radios)') : fail(`choice chip: ${radioOn}`);
await page.focus('section[aria-labelledby="chips"] .chip__remove');
await page.keyboard.press('Enter');
await wait(100);
const rm = await page.evaluate(() => {
  const sec = document.querySelector('section[aria-labelledby="chips"]');
  const list = sec.querySelector('ul.chips');
  return { left: list.querySelectorAll('.chip').length, status: list.nextElementSibling.textContent, focus: document.activeElement.getAttribute('aria-label') };
});
rm.left === 2 && rm.status === 'Ellen Ripley removed. 2 left.' && rm.focus === 'Remove Dallas' ? pass('Remove takes the chip out, says "Ellen Ripley removed. 2 left." and moves focus to the next chip') : fail(`remove chip: ${JSON.stringify(rm)}`);
await page.keyboard.press('Backspace');
await page.keyboard.press('Delete');
await wait(100);
const rm2 = await page.evaluate(() => { const list = document.querySelector('section[aria-labelledby="chips"] ul.chips'); return { left: list.querySelectorAll('.chip').length, onList: document.activeElement === list }; });
rm2.left === 0 && rm2.onList ? pass('Backspace and Delete remove too, and focus lands on the list when it is empty') : fail(`remove chips: ${JSON.stringify(rm2)}`);
await page.evaluate(() => { const b = document.createElement('div'); b.innerHTML = '<simar-chips label="Tag test" type="choice" name="tt"><simar-chip value="a">A</simar-chip><simar-chip value="b" checked>B</simar-chip></simar-chips><simar-chips label="Tag input" type="input"><simar-chip>One</simar-chip></simar-chips>'; document.body.append(b); window.SimarUI.init(b); });
await wait(200);
const chipTag = await page.evaluate(() => { const r = document.querySelector('[aria-label="Tag test"]'); const i = document.querySelector('ul[aria-label="Tag input"]'); return r && i && r.getAttribute('role') === 'radiogroup' && r.querySelectorAll('input[type="radio"]').length === 2 && i.querySelector('.chip__remove').getAttribute('aria-label') === 'Remove One'; });
chipTag ? pass('<simar-chips> expands to the same markup for choice and input') : fail('chips tag');
await page.evaluate(() => { document.querySelector('[aria-label="Tag test"]').parentElement.remove(); });
await open(320);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('chips wrap and fit a 320px screen') : fail('chips overflow at 320px');
await open(1280, '?js=off');
(await page.evaluate(() => { const x = document.querySelector('section[aria-labelledby="chips"] input[value="engineering"]'); x.click(); return x.checked; })) ? pass('with JavaScript off, filter chips still toggle') : fail('chips without JavaScript');
await open(1280);

// ---- carousel and gallery -------------------------------------------------------------------------
console.log('\nCarousel and gallery');
await open(1280);
const cInfo = await page.evaluate(() => [...document.querySelectorAll('section[aria-labelledby="carousels"] .carousel')].map((c) => {
  const slides = [...c.querySelectorAll('.carousel__slide')];
  const links = [...c.querySelectorAll('.carousel__nav a')];
  const track = c.querySelector('.carousel__track');
  return {
    label: !!c.getAttribute('aria-label'), desc: c.getAttribute('aria-roledescription'),
    track: track.tabIndex === 0 && track.getAttribute('role') === 'group' && !!track.getAttribute('aria-label'),
    n: slides.length,
    slides: slides.every((s, i) => s.getAttribute('role') === 'group' && s.getAttribute('aria-roledescription') === 'slide' && s.getAttribute('aria-label') === `${i + 1} of ${slides.length}`),
    links: links.length === slides.length && links.every((a, i) => a.getAttribute('href') === `#${slides[i].id}` && a.textContent.trim() === `Slide ${i + 1}`),
    alts: slides.every((s) => (s.querySelector('img')?.getAttribute('alt') ?? '').length > 10),
  };
}));
cInfo.length === 3 && cInfo.every((c) => c.label && c.desc === 'carousel' && c.track && c.slides && c.links && c.alts) ? pass('three carousels, each a named carousel region with a focusable named row, slides named "1 of N", jump links that point at real slides, and alt text on every picture') : fail(`carousel markup: ${JSON.stringify(cInfo)}`);

const cState = (index = 0) => page.evaluate((i) => {
  const c = document.querySelectorAll('section[aria-labelledby="carousels"] .carousel')[i];
  const track = c.querySelector('.carousel__track');
  const slides = [...c.querySelectorAll('.carousel__slide')];
  const at = slides.map((s) => Math.abs(s.offsetLeft - slides[0].offsetLeft - track.scrollLeft));
  return {
    shown: at.indexOf(Math.min(...at)),
    current: [...c.querySelectorAll('.carousel__nav a')].findIndex((a) => a.getAttribute('aria-current') === 'true'),
    status: c.querySelector('[role="status"]')?.textContent ?? null,
    keys: [...c.querySelectorAll('.carousel__bar button')].map((b) => b.getAttribute('aria-label')),
    visible: slides.filter((s) => { const r = s.getBoundingClientRect(), t = track.getBoundingClientRect(); return r.left >= t.left - 2 && r.right <= t.right + 2; }).length,
  };
}, index);
const settle = () => wait(900);

let cs = await cState(0);
const allKeys = await page.evaluate(() => { const c = document.querySelector('section[aria-labelledby="carousels"] .carousel'); return [...c.querySelectorAll('.carousel__nav a, .carousel__bar > button')].every((n) => n.classList.contains('key')); });
allKeys ? pass('the jump links, Previous and Next are all ordinary keys, like pagination') : fail('a carousel control is not drawn as a key');
cs.keys.join() === 'Previous slide,Next slide' && cs.current === 0 && cs.status === '' ? pass('script adds named Previous and Next keys, marks slide 1 current, and starts with an empty status (nothing is announced on load)') : fail(`carousel start: ${JSON.stringify(cs)}`);
await page.$eval('section[aria-labelledby="carousels"] .carousel [aria-label="Next slide"]', (b) => b.click());
await settle();
cs = await cState(0);
cs.shown === 1 && cs.current === 1 && cs.status === 'Slide 2 of 4' ? pass('Next moves to slide 2, marks its link current and says "Slide 2 of 4"') : fail(`carousel next: ${JSON.stringify(cs)}`);
await page.$eval('section[aria-labelledby="carousels"] .carousel [aria-label="Previous slide"]', (b) => b.click());
await page.$eval('section[aria-labelledby="carousels"] .carousel [aria-label="Previous slide"]', (b) => b.click());
await settle();
cs = await cState(0);
cs.shown === 3 && cs.current === 3 ? pass('Previous from the first slide wraps round to the last') : fail(`carousel wrap: ${JSON.stringify(cs)}`);
await page.$eval('section[aria-labelledby="carousels"] .carousel .carousel__nav li:nth-child(1) a', (a) => a.click());
await settle();
cs = await cState(0);
cs.shown === 0 && cs.current === 0 ? pass('a jump link goes to its slide') : fail(`carousel link: ${JSON.stringify(cs)}`);
await page.focus('section[aria-labelledby="carousels"] .carousel .carousel__track');
await page.keyboard.press('ArrowRight');
await settle();
cs = await cState(0);
cs.shown === 1 && cs.current === 1 ? pass('with the row focused, the Right arrow key moves to the next slide and it snaps in place') : fail(`carousel arrow key: ${JSON.stringify(cs)}`);
await page.keyboard.press('End');
await settle();
cs = await cState(0);
cs.shown === 3 ? pass('End goes to the last slide (script adds Home and End, which only scroll the page on a plain row)') : fail(`carousel End: ${JSON.stringify(cs)}`);

// Next walks every position the row can reach, then wraps (3 in view of 4 slides: two positions, not stuck on the second)
await open(1280);
const seen = [];
for (let i = 0; i < 4; i++) { await page.$eval('section[aria-labelledby="carousels"] .carousel--multi [aria-label="Next slide"]', (b) => b.click()); await settle(); seen.push((await cState(1)).shown); }
seen.join() === '1,0,1,0' ? pass('Next in the scrolling gallery moves on, wraps back to the first photo and goes on again (it does not stick on the second)') : fail(`gallery Next sequence: ${seen}`);
await page.$eval('section[aria-labelledby="carousels"] .carousel--multi [aria-label="Previous slide"]', (b) => b.click());
await settle();
(await cState(1)).shown === 1 ? pass('Previous from the first photo wraps to the furthest the row can scroll') : fail('gallery Previous did not wrap');
await open(700);
const seen2 = [];
for (let i = 0; i < 4; i++) { await page.$eval('section[aria-labelledby="carousels"] .carousel--multi [aria-label="Next slide"]', (b) => b.click()); await settle(); seen2.push((await cState(1)).shown); }
seen2.join() === '1,2,0,1' ? pass('with two in view (tablet), Next steps through three positions and wraps') : fail(`gallery Next sequence at 700px: ${seen2}`);
await open(1280);

// the gallery shows 1, 2 or 3 slides by width
const per = [];
for (const [w, want] of [[375, 1], [700, 2], [1280, 3]]) { await open(w); per.push([w, want, (await cState(1)).visible]); }
per.every(([, want, got]) => want === got) ? pass('the gallery shows 1 slide on a phone, 2 on a tablet and 3 on a desktop') : fail(`gallery slides in view: ${JSON.stringify(per)}`);
await open(320);
(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)) ? pass('the carousels fit a 320px screen without sideways page scrolling') : fail('a carousel overflows the page at 320px');

// auto-play: off unless asked for, with a Pause key, and quiet under reduced motion
await open(1280);
await page.evaluate(() => document.querySelectorAll('section[aria-labelledby="carousels"] .carousel')[2].scrollIntoView({ block: 'center' }));
await page.mouse.move(2, 2);
const ap = await cState(2);
ap.keys.includes('Pause slides') ? pass('the auto-play carousel has a Pause key (named "Pause slides") and is running') : fail(`auto-play keys: ${JSON.stringify(ap)}`);
await wait(4800);
const moved = [await cState(0), await cState(1), await cState(2)];
moved[0].shown === 0 && moved[1].shown === 0 && moved[2].shown === 1 ? pass('after one interval only the auto-play carousel has moved on; the others stay put') : fail(`auto-play movement: ${JSON.stringify(moved.map((m) => m.shown))}`);
moved[2].status === '' ? pass('auto-play does not announce itself in the live status') : fail(`auto-play announced: ${moved[2].status}`);
await page.$eval('section[aria-labelledby="carousels"] .carousel [aria-label="Pause slides"]', (b) => b.click());
const frozen = (await cState(2)).shown;
await wait(4800);
(await cState(2)).shown === frozen && (await cState(2)).keys.includes('Play slides') ? pass('Pause stops it and the key becomes "Play slides"') : fail('auto-play kept going after Pause');
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await open(1280);
const calmAp = await cState(2);
await wait(4800);
const calmAfter = await cState(2);
calmAp.keys.includes('Play slides') && calmAfter.shown === 0 ? pass('with reduced motion asked for, auto-play does not start (the key reads "Play slides")') : fail(`auto-play under reduced motion: ${JSON.stringify([calmAp, calmAfter])}`);
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);

// no script: the row, the slides and the jump links still work
await open(1280, '?js=off');
const bare = await page.evaluate(() => { const c = document.querySelector('section[aria-labelledby="carousels"] .carousel'); return { keys: c.querySelectorAll('.carousel__bar button').length, links: c.querySelectorAll('.carousel__nav a').length, scrolls: c.querySelector('.carousel__track').scrollWidth > c.querySelector('.carousel__track').clientWidth + 10 }; });
bare.keys === 0 && bare.links === 4 && bare.scrolls ? pass('with JavaScript off there are no keys, but the row still scrolls and the four jump links are there') : fail(`carousel without JavaScript: ${JSON.stringify(bare)}`);
await page.$eval('section[aria-labelledby="carousels"] .carousel .carousel__nav li:nth-child(3) a', (a) => a.click());
await wait(900);
const jumped = await page.evaluate(() => { const t = document.querySelector('section[aria-labelledby="carousels"] .carousel__track'); const s = t.querySelectorAll('.carousel__slide')[2]; return Math.abs(s.getBoundingClientRect().left - t.getBoundingClientRect().left) < 4; });
jumped ? pass('with JavaScript off, the "Slide 3" link scrolls the row to slide 3') : fail('the jump link did not reach its slide without JavaScript');
await open(1280);

// ---- gallery dialog ---------------------------------------------------------------------------------
console.log('\nGallery dialog');
await open(1280);
const gd = await page.evaluate(() => {
  const g = document.querySelector('.gallery'); const d = g?.nextElementSibling;
  return {
    list: !!g?.getAttribute('aria-label'), n: g?.querySelectorAll('.gallery__link').length,
    hrefs: [...g.querySelectorAll('.gallery__link')].every((a) => /\.svg$/.test(a.getAttribute('href')) && a.querySelector('img')?.alt.length > 10),
    dialog: d?.tagName === 'DIALOG' && d.classList.contains('sheet--photo') && !!d.getAttribute('aria-label') && !d.open,
    keys: [...(d?.querySelectorAll('button') ?? [])].map((b) => b.getAttribute('aria-label')),
    status: d?.querySelector('[role="status"]') !== null,
  };
});
gd.list && gd.n === 4 && gd.hrefs && gd.dialog && gd.keys.join() === 'Close,Previous photo,Next photo' && gd.status ? pass('the gallery is a named list of four links to full pictures (with alt text), plus a closed, named dialog with Close, Previous and Next keys and a status') : fail(`gallery markup: ${JSON.stringify(gd)}`);
const gdState = () => page.evaluate(() => { const d = document.querySelector('.gallery + .sheet--photo'); return { open: d.open, count: d.querySelector('.photo__count').textContent, caption: d.querySelector('.photo__caption').textContent, src: d.querySelector('.photo__image').getAttribute('src'), alt: d.querySelector('.photo__image').alt, focus: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.className, modal: d.matches(':modal') }; });
await page.focus('.gallery__item:nth-child(2) .gallery__link');
await page.keyboard.press('Enter');
await wait(400);
let gs = await gdState();
gs.open && gs.modal && gs.count === 'Photo 2 of 4' && gs.caption === 'The hypersleep bay.' && gs.src.endsWith('hypersleep-bay.svg') && gs.alt.length > 10 ? pass('Enter on a thumbnail opens a modal dialog with that picture, its alt text, caption and "Photo 2 of 4"') : fail(`gallery open: ${JSON.stringify(gs)}`);
gs.focus === 'Close' ? pass('focus starts on the Close key') : fail(`gallery focus on open: ${gs.focus}`);
await page.keyboard.press('ArrowRight');
gs = await gdState();
gs.count === 'Photo 3 of 4' && gs.src.endsWith('ship-corridor.svg') ? pass('the Right arrow key shows the next picture') : fail(`gallery ArrowRight: ${JSON.stringify(gs)}`);
await page.$eval('.gallery + .sheet--photo [aria-label="Next photo"]', (b) => b.click());
await page.$eval('.gallery + .sheet--photo [aria-label="Next photo"]', (b) => b.click());
gs = await gdState();
gs.count === 'Photo 1 of 4' ? pass('Next wraps round from the last picture to the first') : fail(`gallery wrap: ${JSON.stringify(gs)}`);
await page.keyboard.press('ArrowLeft');
gs = await gdState();
gs.count === 'Photo 4 of 4' ? pass('the Left arrow key goes back, wrapping to the last') : fail(`gallery ArrowLeft: ${JSON.stringify(gs)}`);
const tabbed = [];
// A modal dialog makes the page behind it inert. Chrome on Linux lets Tab pass from the last key to the browser's
// own toolbar before it wraps (the page then reports <body> as focused); that is the browser, not page content.
// What must never happen is focus landing on anything in the page outside the dialog.
for (let i = 0; i < 5; i++) {
  await page.keyboard.press('Tab');
  tabbed.push(await page.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'browser' : a.closest('.gallery + .sheet--photo') ? 'dialog' : 'page'; }));
}
!tabbed.includes('page') && tabbed.filter((where) => where === 'dialog').length >= 3 ? pass('Tab stays inside the open dialog (never reaching the page behind it)') : fail(`gallery focus escaped: ${tabbed}`);
// Where those Tabs end depends on whether the browser's toolbar takes a stop. If they end on a key, its tooltip
// is open, and the first Esc dismisses the tooltip (WCAG 1.4.13); the next one closes the dialog.
await wait(100);
if (await page.evaluate(() => !!document.querySelector('.tooltip:popover-open'))) {
  await page.keyboard.press('Escape');
  await wait(100);
  const tipOnly = await page.evaluate(() => ({ tip: !!document.querySelector('.tooltip:popover-open'), open: document.querySelector('.gallery + .sheet--photo').open }));
  !tipOnly.tip && tipOnly.open ? pass('with a key\'s tooltip open, the first Esc dismisses only the tooltip') : fail(`gallery tooltip Esc: ${JSON.stringify(tipOnly)}`);
}
await page.keyboard.press('Escape');
await wait(400);
gs = await gdState();
const back = await page.evaluate(() => document.activeElement.classList.contains('gallery__link') && document.activeElement.closest('.gallery__item') === document.querySelectorAll('.gallery__item')[3]);
!gs.open && back ? pass('Esc closes it and focus returns to the thumbnail of the picture last shown') : fail(`gallery close: ${JSON.stringify(gs)}, focus back: ${back}`);
await page.click('.gallery__item:nth-child(1) .gallery__link');
await wait(400);
await page.mouse.click(4, 4);
await wait(400);
(await gdState()).open === false ? pass('a click outside the dialog closes it') : fail('a click on the backdrop did not close the gallery dialog');
// phone: the dialog fits the screen and the page does not scroll sideways
await open(320);
await page.click('.gallery__item:nth-child(1) .gallery__link');
await wait(400);
const fit = await page.evaluate(() => { const r = document.querySelector('.gallery + .sheet--photo').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight && document.documentElement.scrollWidth <= innerWidth + 1; });
fit ? pass('at 320px the open dialog fits the screen with no sideways scrolling') : fail('the gallery dialog overflows at 320px');
await page.keyboard.press('Escape');
await wait(300);
// no script: the thumbnails are links to the pictures and no dialog is built
await open(1280, '?js=off');
const gBare = await page.evaluate(() => ({ dialogs: document.querySelectorAll('.sheet--photo').length, hrefs: [...document.querySelectorAll('.gallery .gallery__link')].map((a) => a.getAttribute('href')) }));
gBare.dialogs === 0 && gBare.hrefs.length === 4 && gBare.hrefs.every((h) => h.endsWith('.svg')) ? pass('with JavaScript off there is no dialog, and each thumbnail is still a link that opens its picture') : fail(`gallery without JavaScript: ${JSON.stringify(gBare)}`);
await open(1280);

// the scrolling gallery opens the same dialog
await open(1280);
await page.evaluate(() => document.querySelector('.carousel[data-gallery]').scrollIntoView({ block: 'center' }));
const sg = await page.evaluate(() => { const c = document.querySelector('.carousel[data-gallery]'); const d = c.nextElementSibling; return { links: c.querySelectorAll('.carousel__slide .gallery__link').length, dialog: d?.matches('dialog.sheet--photo') && d.getAttribute('aria-label') === 'Gallery' }; });
sg.links === 4 && sg.dialog ? pass('each picture in the scrolling gallery is a link to the full picture, and the gallery has its own named dialog') : fail(`scrolling gallery: ${JSON.stringify(sg)}`);
await page.focus('.carousel[data-gallery] .carousel__slide:nth-child(1) .gallery__link');
await page.keyboard.press('Enter');
await wait(400);
const sd = await page.evaluate(() => { const d = document.querySelector('.carousel[data-gallery]').nextElementSibling; return { open: d.open, modal: d.matches(':modal'), count: d.querySelector('.photo__count').textContent, caption: d.querySelector('.photo__caption').textContent, alt: d.querySelector('.photo__image').alt.length > 10 }; });
sd.open && sd.modal && sd.count === 'Photo 1 of 4' && sd.caption === 'LV-426, the landing site.' && sd.alt ? pass('Enter on a picture in the scrolling gallery opens it in the dialog with its alt text and caption') : fail(`scrolling gallery open: ${JSON.stringify(sd)}`);
await page.keyboard.press('ArrowRight');
// the first Esc dismisses the tooltip on the focused key, the second closes the dialog
for (let i = 0; i < 2; i++) { await page.keyboard.press('Escape'); await wait(300); }
const sb = await page.evaluate(() => document.activeElement.classList.contains('gallery__link') && document.activeElement.closest('.carousel__slide')?.id === 'gal-2');
sb ? pass('after Next and Esc, focus is on the second picture in the row') : fail('focus did not return to the picture last shown in the scrolling gallery');
await open(1280, '?js=off');
(await page.evaluate(() => document.querySelectorAll('.carousel[data-gallery] .gallery__link[href$=".svg"]').length)) === 4 ? pass('with JavaScript off, each picture in the scrolling gallery is still a link to the full picture') : fail('scrolling gallery links missing without JavaScript');
await open(1280);

// ---- select with icons ----------------------------------------------------------------------------
console.log('\nSelect with icons');
await open(1280);
const iconPick = await page.evaluate(() => {
  const select = document.querySelector('#si-appearance');
  const box = document.querySelector('.field:has(#si-appearance) .picker');
  const button = box?.querySelector('[role="combobox"]');
  return {
    kept: select?.closest('.select')?.hidden === true,
    button: !!button, haspopup: button?.getAttribute('aria-haspopup'), expanded: button?.getAttribute('aria-expanded'),
    named: (button?.getAttribute('aria-labelledby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent.trim()).join(' ').startsWith('Appearance'),
    shownText: button?.querySelector('.picker__text')?.textContent, shownIcon: !!button?.querySelector('.picker__art svg.icon'), decorative: button?.querySelector('.picker__art')?.getAttribute('aria-hidden') === 'true',
    options: [...(box?.querySelectorAll('[role="option"]') ?? [])].map((o) => ({ name: o.querySelector('.picker__text')?.textContent, icon: !!o.querySelector('.picker__art svg'), selected: o.getAttribute('aria-selected') })),
    value: select?.value,
  };
});
iconPick.kept === true && iconPick.button && iconPick.haspopup === 'listbox' && iconPick.expanded === 'false' && iconPick.named ? pass('the icon select is a named combobox over the real <select> (kept in the form, hidden from view)') : fail(`icon select: ${JSON.stringify(iconPick)}`);
iconPick.shownText === 'Auto' && iconPick.shownIcon && iconPick.decorative && iconPick.options.length === 3 && iconPick.options.every((o) => o.icon && o.name) && iconPick.options[0].selected === 'true' ? pass('each choice has an icon beside its words, the icon is hidden from screen readers, and the current one is selected') : fail(`icon select options: ${JSON.stringify(iconPick)}`);
await page.focus('.field:has(#si-appearance) .picker__button');
await page.keyboard.press('ArrowDown');
await wait(150); // the popover's toggle event sets aria-expanded a moment after it opens
const iconOpen = await page.evaluate(() => { const b = document.querySelector('.field:has(#si-appearance) .picker__button'); return { expanded: b.getAttribute('aria-expanded'), controls: !!document.getElementById(b.getAttribute('aria-controls') ?? ''), active: b.getAttribute('aria-activedescendant') && document.getElementById(b.getAttribute('aria-activedescendant'))?.textContent.trim() }; });
iconOpen.expanded === 'true' && iconOpen.controls && iconOpen.active === 'Auto' ? pass('Down opens the list, aria-controls points at it and the current option is the active descendant') : fail(`icon select open: ${JSON.stringify(iconOpen)}`);
await page.keyboard.press('ArrowDown');
await page.keyboard.press('Enter');
await wait(150);
const iconPicked = await page.evaluate(() => ({ value: document.querySelector('#si-appearance').value, text: document.querySelector('.field:has(#si-appearance) .picker__button .picker__text').textContent, expanded: document.querySelector('.field:has(#si-appearance) .picker__button').getAttribute('aria-expanded'), focused: document.activeElement.classList.contains('picker__button') }));
iconPicked.value === 'light' && iconPicked.text === 'Light' && iconPicked.expanded === 'false' && iconPicked.focused ? pass('arrow and Enter choose "Light": the select holds it, the button shows it, the list closes and focus stays on the button') : fail(`icon select pick: ${JSON.stringify(iconPicked)}`);
await page.keyboard.press('ArrowDown');
await wait(150);
await page.keyboard.press('Escape');
await wait(150);
(await page.evaluate(() => document.querySelector('.field:has(#si-appearance) .picker__button').getAttribute('aria-expanded'))) === 'false' ? pass('Esc closes the list') : fail('Esc did not close the icon list');
await open(1280, '?js=off');
const iconPlain = await page.evaluate(() => { const s = document.querySelector('#si-appearance'); return { visible: s.offsetParent !== null, options: [...s.options].map((o) => o.textContent), picker: !!document.querySelector('.field:has(#si-appearance) .picker__button') }; });
iconPlain.visible && iconPlain.options.join() === 'Auto,Light,Dark' && !iconPlain.picker ? pass('with JavaScript off it is the plain native select, every choice named by its words') : fail(`icon select without JavaScript: ${JSON.stringify(iconPlain)}`);
await open(1280);

// ---- timeline -------------------------------------------------------------------------------------
console.log('\nTimeline');
await open(1280);
const tlInfo = await page.evaluate(() => {
  const lists = [...document.querySelectorAll('section[aria-labelledby="timelines"] ol.timeline')];
  const info = lists.map((ol) => {
    const items = [...ol.querySelectorAll(':scope > li.timeline__item')];
    return {
      horizontal: ol.classList.contains('timeline--horizontal'),
      named: !!ol.getAttribute('aria-label'),
      n: items.length,
      times: items.every((li) => li.querySelector('time[datetime]')),
      headings: items.every((li) => li.querySelector('.timeline__title')),
      current: ol.querySelectorAll('[aria-current="step"]').length,
      tops: items.map((li) => Math.round(li.getBoundingClientRect().top)),
      lefts: items.map((li) => Math.round(li.getBoundingClientRect().left)),
      status: items.every((li) => !ol.classList.contains('timeline--horizontal') || li.querySelector('.visually-hidden')),
    };
  });
  return info;
});
const [vt, ht] = tlInfo;
vt && ht && vt.named && ht.named && vt.times && ht.times && vt.headings && ht.headings ? pass('both timelines are named ordered lists, each entry with a time element and a heading') : fail(`timeline markup: ${JSON.stringify(tlInfo)}`);
ht.current === 1 && ht.status ? pass('the progress timeline has exactly one current step and a hidden word for each state') : fail(`timeline states: ${JSON.stringify(ht)}`);
new Set(ht.tops).size === 1 && ht.lefts.every((l, i, a) => i === 0 || l > a[i - 1]) ? pass('at 1280px the horizontal timeline runs left to right on one row') : fail(`timeline horizontal layout: ${JSON.stringify(ht)}`);
vt.tops.every((t, i, a) => i === 0 || t > a[i - 1]) && new Set(vt.lefts).size === 1 ? pass('the vertical timeline stacks its entries down one column') : fail(`timeline vertical layout: ${JSON.stringify(vt)}`);
const dotsOk = [];
const tlLum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const tlRatio = (a, b) => { const [x, y] = [tlLum(a), tlLum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const theme of ['light', 'dark']) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await page.reload();
  await wait(500);
  const dots = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); ctx.canvas.width = ctx.canvas.height = 1;
    const rgb = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = '#000'; ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const ol = document.querySelectorAll('section[aria-labelledby="timelines"] ol.timeline')[1];
    const [done, , now, later] = [...ol.children];
    const panel = rgb(getComputedStyle(ol).getPropertyValue('--sheet-top').trim() || getComputedStyle(document.body).backgroundColor);
    const bg = rgb(getComputedStyle(ol.closest('.panel')).backgroundColor);
    const edge = (li, prop) => rgb(getComputedStyle(li, '::before')[prop]);
    return { panel: bg, done: edge(done, 'backgroundColor'), now: edge(now, 'borderTopColor'), later: edge(later, 'borderTopColor') };
  });
  for (const k of ['done', 'now', 'later']) if (tlRatio(dots[k], dots.panel) < 3) dotsOk.push(`${theme} ${k} ${tlRatio(dots[k], dots.panel).toFixed(2)}`);
}
dotsOk.length === 0 ? pass('the done, current and upcoming dots are each at least 3:1 against the panel in light and dark') : fail(`timeline dots under 3:1: ${dotsOk.join(', ')}`);
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
await open(375);
const phone = await page.evaluate(() => { const ol = document.querySelectorAll('section[aria-labelledby="timelines"] ol.timeline')[1]; const tops = [...ol.children].map((li) => Math.round(li.getBoundingClientRect().top)); return { stacked: tops.every((t, i, a) => i === 0 || t > a[i - 1]), page: document.documentElement.scrollWidth <= innerWidth + 1 }; });
phone.stacked && phone.page ? pass('on a phone the horizontal timeline stacks, with no sideways scrolling') : fail(`timeline at 375px: ${JSON.stringify(phone)}`);

// ---- links ----------------------------------------------------------------------------------------
console.log('\nLinks');
await open(1280);
const lk = await page.evaluate(() => {
  const a = document.querySelector('section[aria-labelledby="charts"] .note a');
  const cs = getComputedStyle(a);
  return { color: cs.color, weight: +cs.fontWeight, line: cs.textDecorationLine, link: getComputedStyle(document.documentElement).getPropertyValue('--lit-ink') };
});
lk.color !== 'rgb(0, 0, 238)' && lk.weight >= 600 && lk.line === 'none' ? pass('a plain link uses the theme color in a heavier weight, not the default blue, and is not underlined at rest') : fail(`link style: ${JSON.stringify(lk)}`);
await page.$eval('section[aria-labelledby="charts"] .note a', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.hover('section[aria-labelledby="charts"] .note a');
(await page.$eval('section[aria-labelledby="charts"] .note a', (n) => getComputedStyle(n).textDecorationLine)) === 'underline' ? pass('it is underlined on hover') : fail('the link is not underlined on hover');
await page.mouse.move(5, 5);
await keyboardFocus('section[aria-labelledby="charts"] .note a');
const fl = await page.$eval('section[aria-labelledby="charts"] .note a', (n) => ({ line: getComputedStyle(n).textDecorationLine, outline: getComputedStyle(n).outlineStyle }));
fl.line === 'underline' && fl.outline !== 'none' ? pass('and on keyboard focus, along with the focus ring') : fail(`link focus: ${JSON.stringify(fl)}`);
await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'active' }]);
(await page.$eval('section[aria-labelledby="charts"] .note a', (n) => getComputedStyle(n).textDecorationLine)) === 'underline' ? pass('in forced-colors mode links are always underlined') : fail('links are not underlined in forced-colors mode');
await page.emulateMediaFeatures([{ name: 'forced-colors', value: 'none' }]);

// ---- lists ----------------------------------------------------------------------------------------
console.log('\nLists');
await open(1280);
const ls = await page.evaluate(() => {
  const sec = document.querySelector('section[aria-labelledby="lists"]');
  const dl = sec.querySelector('dl.list:not(.list--stacked)'), st = sec.querySelector('dl.list--stacked');
  const dt = dl.querySelector('dt').getBoundingClientRect(), dd = dl.querySelector('dd').getBoundingClientRect();
  const sdt = st.querySelector('dt').getBoundingClientRect(), sdd = st.querySelector('dd').getBoundingClientRect();
  const plain = sec.querySelector('.list--divided');
  return {
    inline: Math.abs(dt.top - dd.top) < 4 && dd.left > dt.right,
    stacked: sdd.top >= sdt.bottom - 1 && Math.abs(sdd.left - sdt.left) < 2,
    divided: getComputedStyle(plain.querySelectorAll('li')[1]).borderTopWidth === '1px' && plain.getAttribute('role') === 'list' && getComputedStyle(plain).listStyleType === 'none',
    marker: getComputedStyle(sec.querySelector('ul.list > li'), '::marker').color !== getComputedStyle(sec.querySelector('ul.list > li')).color,
    items: ['ul', 'ol', 'dl'].every((t) => sec.querySelector(`${t}.list`)),
  };
});
ls.items && ls.inline && ls.stacked ? pass('a description list puts each term beside its detail, and list--stacked puts the detail underneath') : fail(`list layout: ${JSON.stringify(ls)}`);
ls.divided && ls.marker ? pass('a divided list draws a line between items and keeps role="list"; the markers use the theme color') : fail(`list parts: ${JSON.stringify(ls)}`);

// ---- floating button and side menu ----------------------------------------------------------------
console.log('\nFloating button and side menu');
await open(1280);
const fb = await page.evaluate(() => {
  const real = document.querySelector('.jsbar .fab .key');
  const demo = [...document.querySelectorAll('section[aria-labelledby="fabs"] .fixed-preview .fab')];
  const box = document.querySelector('section[aria-labelledby="fabs"] .fixed-preview').getBoundingClientRect();
  return {
    real: getComputedStyle(real.closest('.fab')).position === 'fixed',
    n: demo.length,
    inside: demo.every((f) => { const r = f.getBoundingClientRect(); return r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom; }),
    corners: demo.map((f) => f.className.replace('well fab', '').trim()).join('|'),
    named: demo.every((f) => { const k = f.querySelector('.key'); return k.textContent.trim() || k.getAttribute('aria-label'); }),
    size: demo.every((f) => { const r = f.querySelector('.key').getBoundingClientRect(); return r.width >= 24 && r.height >= 24; }),
    space: getComputedStyle(document.querySelector('main')).paddingBottom,
  };
});
fb.real && fb.n === 3 && fb.inside && fb.named && fb.size ? pass('a floating button is fixed to its corner, named, at least 24px, and stays inside its box in the demo') : fail(`floating button: ${JSON.stringify(fb)}`);
parseFloat(fb.space) >= 80 ? pass('the page keeps room at the bottom (fab-space) so a floating button never covers the last content') : fail(`fab-space: ${fb.space}`);
await page.$eval('section[aria-labelledby="side-menus"] .fixed-preview', (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
const sm = '#demo-menu-end';
const smToggle = 'section[aria-labelledby="side-menus"] [aria-controls="demo-menu-end"]';
const smState = () => page.evaluate((sel, panel) => ({ expanded: document.querySelector(sel).getAttribute('aria-expanded'), hidden: document.querySelector(panel).hidden }), smToggle, sm);
const menu0 = await smState();
menu0.expanded === 'false' && menu0.hidden ? pass('a side menu starts closed, with aria-expanded="false" on its tab') : fail(`side menu start: ${JSON.stringify(menu0)}`);
await page.click(smToggle);
const menu1 = await smState();
menu1.expanded === 'true' && !menu1.hidden ? pass('pressing the tab opens the panel and aria-expanded says so') : fail(`side menu open: ${JSON.stringify(menu1)}`);
await page.keyboard.press('Escape');
const menu2 = await page.evaluate((sel, panel) => ({ hidden: document.querySelector(panel).hidden, onTab: document.activeElement === document.querySelector(sel) }), smToggle, sm);
menu2.hidden && menu2.onTab ? pass('Esc closes it and returns focus to the tab') : fail(`side menu Esc: ${JSON.stringify(menu2)}`);
await page.focus(smToggle);
await page.keyboard.press('Enter');
for (let i = 0; i < 3; i++) { await page.keyboard.press('Tab'); await wait(80); } // a pause lets each focus change settle
await wait(150);
const menuAfter = await smState();
menuAfter.hidden ? pass('it closes when focus moves out of it') : fail(`the side menu stayed open after focus left: ${JSON.stringify({ ...menuAfter, active: await page.evaluate(() => `${document.activeElement.tagName}#${document.activeElement.id}.${String(document.activeElement.className).slice(0, 40)} inMenu=${!!document.activeElement.closest('[data-side-menu]')}`) })}`);
await open(1280, '?js=off');
const nojs = await page.evaluate(() => { const m = document.querySelector('section[aria-labelledby="side-menus"] [data-side-menu]'); return { panel: m.querySelector('.side-menu__panel').getBoundingClientRect().height > 0, toggle: getComputedStyle(m.querySelector('.side-menu__toggle')).display === 'none', static: getComputedStyle(m).position !== 'fixed' }; });
nojs.panel && nojs.toggle && nojs.static ? pass('with JavaScript off a side menu is just its content in the page, with no tab') : fail(`side menu without JS: ${JSON.stringify(nojs)}`);
await open(1400);
const docked = await page.evaluate(() => ({ nav: !document.querySelector('#toc-nav').hidden, toggle: getComputedStyle(document.querySelector('#toc-toggle')).display }));
await page.setViewport({ width: 1100, height: 800 });
await wait(250);
const folded = await page.evaluate(() => ({ nav: !document.querySelector('#toc-nav').hidden, toggle: getComputedStyle(document.querySelector('#toc-toggle')).display, expanded: document.querySelector('#toc-toggle').getAttribute('aria-expanded') }));
docked.nav && docked.toggle === 'none' && !folded.nav && folded.toggle !== 'none' && folded.expanded === 'false' ? pass('a docked side menu is an open column at xl and up, and a tab with a closed panel below') : fail(`docked: ${JSON.stringify({ docked, folded })}`);

// ---- embed, divider, table footer -----------------------------------------------------------------
console.log('\nEmbed and divider');
await open(1280);
const em = await page.evaluate(() => {
  const e = document.querySelector('section[aria-labelledby="embeds"] .embed'); const r = e.getBoundingClientRect(); const f = e.querySelector('iframe').getBoundingClientRect();
  return { ratio: +(r.width / r.height).toFixed(2), filled: Math.abs(f.width - r.width) < 2 && Math.abs(f.height - r.height) < 2, title: !!e.querySelector('iframe').title, hr: document.querySelector('section[aria-labelledby="dividers"] hr.divider').tagName === 'HR' };
});
Math.abs(em.ratio - 1.78) < 0.02 && em.filled && em.title ? pass('an embed holds 16:9, its iframe fills it and has a title') : fail(`embed: ${JSON.stringify(em)}`);
em.hr ? pass('the divider is a real <hr>') : fail('the divider is not an hr');
await open(320);
const emNarrow = await page.evaluate(() => { const e = document.querySelector('section[aria-labelledby="embeds"] .embed').getBoundingClientRect(); return { fits: e.right <= innerWidth, page: document.documentElement.scrollWidth <= innerWidth + 1 }; });
emNarrow.fits && emNarrow.page ? pass('an embed shrinks to a 320px screen') : fail(`embed at 320px: ${JSON.stringify(emNarrow)}`);

// ---- map ------------------------------------------------------------------------------------------
console.log('\nMap');
await open(1280);
await wait(800);
const mp = await page.evaluate(() => {
  const fig = document.querySelector('figure.map'); const canvas = fig.querySelector('.map__canvas');
  const text = (id) => document.getElementById(id)?.textContent.trim() ?? '';
  const pins = [...fig.querySelectorAll('.map__pin')];
  const btns = [...fig.querySelectorAll('.map__controls button')];
  return {
    region: canvas.getAttribute('role') === 'region' && !!canvas.getAttribute('aria-label'),
    help: text(canvas.getAttribute('aria-describedby')).length > 20,
    pins: pins.length,
    pinsNamed: pins.every((p) => p.getAttribute('aria-label') && p.tabIndex === 0 && p.getAttribute('role') === 'button'),
    controls: btns.length >= 7 && btns.every((b) => b.getAttribute('aria-label')),
    groups: [...fig.querySelectorAll('.map__controls [role="group"]')].every((g) => g.getAttribute('aria-label')),
    show: [...fig.querySelectorAll('.map__places button')].length === 3,
    links: [...fig.querySelectorAll('.map__places a')].every((a) => /openstreetmap\.org/.test(a.href)),
    wheel: fig.simarMap.scrollWheelZoom.enabled(),
    credit: !!fig.querySelector('.leaflet-control-attribution a[href*="openstreetmap.org/copyright"]'),
    sizes: btns.every((b) => { const r = b.getBoundingClientRect(); return r.width >= 24 && r.height >= 24; }),
  };
});
mp.region && mp.help && mp.pins === 3 && mp.pinsNamed ? pass('the map is a named region with a hidden description; its three pins are named buttons and tab stops') : fail(`map structure: ${JSON.stringify(mp)}`);
mp.controls && mp.groups && mp.sizes ? pass('zoom, show-all and the four pan keys are named buttons (24px or larger), in named groups') : fail(`map controls: ${JSON.stringify(mp)}`);
mp.show && mp.links && !mp.wheel && mp.credit ? pass('each place has a link out and a Show on map button; the wheel does not zoom; the OpenStreetMap credit is shown') : fail(`map places: ${JSON.stringify(mp)}`);
const zoomBefore = await page.evaluate(() => { const m = document.querySelector('figure.map').simarMap; const c = m.getCenter(); return { z: m.getZoom(), lat: c.lat }; });
await page.$eval('figure.map [aria-label="Zoom in"]', (b) => b.scrollIntoView({ block: 'center', behavior: 'instant' }));
await page.click('figure.map [aria-label="Zoom in"]');
await wait(500);
await page.click('figure.map [aria-label="Move up"]');
await wait(500);
const zoomAfter = await page.evaluate(() => { const m = document.querySelector('figure.map').simarMap; const c = m.getCenter(); return { z: m.getZoom(), lat: c.lat, said: document.querySelector('figure.map [role="status"]').textContent }; });
zoomAfter.z === zoomBefore.z + 1 && zoomAfter.lat > zoomBefore.lat && /Zoom level/.test(zoomAfter.said) ? pass('the zoom and pan keys move the map without dragging, and the new zoom level is announced') : fail(`map keys: ${JSON.stringify({ zoomBefore, zoomAfter })}`);
await page.click('figure.map .map__places li:nth-child(2) button');
await wait(500);
const mapShown = await page.evaluate(() => ({ popup: !!document.querySelector('figure.map .leaflet-popup'), onPin: document.activeElement.classList.contains('map__pin') && document.activeElement.getAttribute('aria-label') === 'Bray Studios' }));
mapShown.popup && mapShown.onPin ? pass('Show on map opens the place and puts focus on its pin') : fail(`show on map: ${JSON.stringify(mapShown)}`);
await page.keyboard.press('Escape');
await wait(250);
(await page.evaluate(() => !document.querySelector('figure.map .leaflet-popup'))) ? pass('Esc closes the open place') : fail('Esc did not close the popup');
// An example that contains a closing script tag would end early and leave real script elements in the page.
const stray = await page.evaluate(() => ({ scripts: [...document.querySelectorAll('main script[src]')].map((n) => n.src), maps: document.querySelectorAll('main figure.map').length, charts: document.querySelectorAll('main figure.chart').length }));
stray.scripts.length === 0 && stray.maps === 1 && stray.charts === 3 ? pass('no code example leaks real script tags or extra components into the page') : fail(`leaked example markup: ${JSON.stringify(stray)}`);
await open(1280, '?js=off');
const nomap = await page.evaluate(() => ({ canvas: document.querySelectorAll('figure.map .leaflet-container').length, places: [...document.querySelectorAll('figure.map .map__places li')].every((li) => li.getBoundingClientRect().height > 0 && li.querySelector('a[href]')) }));
nomap.canvas === 0 && nomap.places ? pass('with JavaScript off the map is its list of places, each with a link to OpenStreetMap') : fail(`map without JS: ${JSON.stringify(nomap)}`);
await open(320);
await wait(800);
const narrowMap = await page.evaluate(() => { const c = document.querySelector('figure.map .map__canvas').getBoundingClientRect(); return { fits: c.right <= innerWidth && c.left >= 0, page: document.documentElement.scrollWidth <= innerWidth + 1, controlsIn: [...document.querySelectorAll('figure.map .map__controls button')].every((b) => { const r = b.getBoundingClientRect(); return r.right <= c.right + 1 && r.bottom <= c.bottom + 1; }) }; });
narrowMap.fits && narrowMap.page && narrowMap.controlsIn ? pass('the map and its controls fit a 320px screen') : fail(`map at 320px: ${JSON.stringify(narrowMap)}`);

// ---- fonts ---------------------------------------------------------------------------------------
console.log('\nFont choices');
await open(1280);
const fontOf = (selector) => page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).fontFamily, selector);
const sysBody = await fontOf('body');
for (const choice of ['sans', 'serif', 'both']) {
  await page.evaluate((value) => { document.documentElement.dataset.font = value; }, choice);
  const fam = { body: await fontOf('body'), heading: await fontOf('h3'), code: await fontOf('.code pre') };
  const monoOk = /mono|ui-monospace|Menlo|Consolas/i.test(fam.code);
  const bodyOk = choice === 'serif' ? /serif/i.test(fam.body) && !/sans/i.test(fam.body) : /Inter/.test(fam.body);
  const headOk = choice === 'sans' ? /Inter/.test(fam.heading) : /Source Serif/.test(fam.heading);
  monoOk && bodyOk && headOk ? pass(`"${choice}": body, headings and code take the right families (code stays monospace)`) : fail(`"${choice}": ${JSON.stringify(fam)}`);
  for (const width of [320, 768]) {
    await page.setViewport({ width, height: 800 });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
    !wide ? pass(`"${choice}" fits ${width}px without sideways scrolling`) : fail(`"${choice}" overflows at ${width}px`);
  }
  await page.setViewport({ width: 1280, height: 800 });
}
await page.evaluate(() => { delete document.documentElement.dataset.font; });
(await fontOf('body')) === sysBody ? pass('Default returns to the visitor\'s own fonts') : fail('Default did not restore the system fonts');

// ---- 2.5.7 Dragging alternatives ---------------------------------------------------------
console.log('\nSetting a draggable control with a plain click (WCAG 2.5.7)');
await open(1000);
const clickAt = async (selector, dx, dy, from = 'center') => {
  await page.$eval(selector, (n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await wait(150);
  const box = await (await page.$(selector)).boundingBox();
  await page.mouse.click(box.x + (from === 'center' ? box.width / 2 : 0) + dx, box.y + (from === 'center' ? box.height / 2 : 0) + dy);
  await wait(150);
};
// knob: 70px to the right of the centre is 90 degrees clockwise, so about 83% of the range
const knob0 = +(await page.$eval('#volume', (i) => i.value));
await clickAt('.knob:has(#volume) .knob__dial', 70, -8);
const knob1 = +(await page.$eval('#volume', (i) => i.value));
knob1 !== knob0 && knob1 >= 8 ? pass(`clicking the knob ring set Volume ${knob0} -> ${knob1}`) : fail(`clicking the knob ring did not set Volume (${knob0} -> ${knob1})`);
// two-handle fader: click near the right end of the groove
const hi0 = +(await page.$eval('[aria-label="Maximum price"]', (i) => i.value));
const priceRange = '.range2:has([aria-label="Maximum price"])';
await clickAt(priceRange, 0, 0);                // centre of the groove, between the handles
await clickAt(priceRange, 250, 0);              // right of the upper handle
const hi1 = +(await page.$eval('[aria-label="Maximum price"]', (i) => i.value));
hi1 > hi0 ? pass(`clicking the groove moved the upper handle ${hi0} -> ${hi1}`) : fail(`clicking the groove did not move a handle (${hi0} -> ${hi1})`);
// rotary range: click the arc on the right side
const rhi0 = +(await page.$eval('[aria-label="Band high"]', (i) => i.value));
await clickAt('.rknob:has([aria-label="Band high"]) .rknob__dial', 66, 0);
const rhi1 = +(await page.$eval('[aria-label="Band high"]', (i) => i.value));
rhi1 > rhi0 ? pass(`clicking the arc moved the high handle ${rhi0} -> ${rhi1}`) : fail(`clicking the arc did not move a handle (${rhi0} -> ${rhi1})`);

// ---- 4.1.2 Name, role, value -------------------------------------------------------------
console.log('\nWhat a screen reader is told (accessibility tree)');
await open(1000);
const tree = await page.accessibility.snapshot({ interestingOnly: true });
const nodes = [];
(function walk(n) { nodes.push(n); (n.children ?? []).forEach(walk); })(tree);
// Chrome builds names from rendered text, so labels styled in capitals read "VOLUME" here;
// compare without case. Screen readers still speak them as words.
const find = (role, name) => nodes.find((n) => (role instanceof RegExp ? role.test(n.role) : n.role === role)
  && (name instanceof RegExp ? name.test(n.name ?? '') : (n.name ?? '').toLowerCase() === name.toLowerCase()));
const expect = (label, node, check = () => true) => (node && check(node) ? pass(label) : fail(`${label} — ${node ? JSON.stringify({ role: node.role, name: node.name, value: node.value, checked: node.checked, expanded: node.expanded }) : 'not found'}`));
// (the Declarative tags demo has a Volume knob too, so look at all of them)
expect('Volume knob is a slider named "Volume" reading "7"', nodes.find((n) => n.role === 'slider' && n.name?.toLowerCase() === 'volume' && String(n.value ?? n.valuetext) === '7'));
// Chrome's automation interface never reports aria-valuetext (not even for a plain div slider),
// so check the standard attribute itself. Confirm the spoken result with a real screen reader.
(await page.$eval('#tone', (i) => i.getAttribute('aria-valuetext'))) === 'Warm' ? pass('Tone knob has aria-valuetext "Warm" (a label, not a number)') : fail('aria-valuetext missing on the Tone knob');
expect('Brightness fader is a named slider', find('slider', 'Brightness'));
expect('range handles are two named sliders', find('slider', 'Minimum price') && find('slider', 'Maximum price'), Boolean);
expect('radio key "Auto" is checked', find('radio', 'Auto'), (n) => n.checked === true);
expect('icon-only key has a name ("Align left")', find('radio', 'Align left'));
expect('calendar toggle is a named button, collapsed', find('button', 'Choose dates'), (n) => n.expanded === false);
expect('accordion item is a button that reports expanded', find(/disclosure|button/i, /What is simar-ui/), (n) => typeof n.expanded === 'boolean');
expect('date fields are named', find('Date', 'Check in') && find('Date', 'Check out'), Boolean);
expect('the dialog is closed, so not in the tree', nodes.find((n) => n.role === 'dialog' && n.name === 'Output settings') ? null : { role: 'none' }, Boolean);
// The components added most recently: roles, names and states as the tree reports them (a screen reader pass is still needed).
expect('the search bar is a "Crew" search landmark holding a search box named "Search the crew"', find('search', 'Crew') && find('searchbox', 'Search the crew'), Boolean);
expect('the search bar\'s Clear key is a named button', find('button', 'Clear search'));
expect('the time picker\'s clock key is a named button, collapsed', find('button', 'Choose time'), (n) => n.expanded === false);
expect('a closed time picker keeps its hour and minute choices out of the tree', nodes.find((n) => n.role === 'radio' && /^(AM|PM)$/.test(n.name ?? '')) ? null : { role: 'none' }, Boolean);
expect('the speed dial\'s key is a disclosure named "Add", collapsed', find(/disclosure|button/i, 'Add'), (n) => n.expanded === false);
expect('a closed speed dial keeps its actions out of the tree', nodes.find((n) => n.name === 'Upload') ? null : { role: 'none' }, Boolean);
expect('each swipe-list row has a button "Actions for ..." that reports collapsed', find('button', 'Actions for Ellen Ripley'), (n) => n.expanded === false);
expect('a closed swipe-list row keeps its Archive and Delete out of the tree', nodes.find((n) => n.role === 'button' && /^(Archive|Delete)$/.test(n.name ?? '')) ? null : { role: 'none' }, Boolean);
expect('filter chips are checkboxes in a named group', find('checkbox', 'Command'), (n) => typeof n.checked === 'boolean');
expect('the closed bottom sheet is not in the tree', nodes.find((n) => n.role === 'dialog' && n.name === 'Share manifest') ? null : { role: 'none' }, Boolean);
expect('an initials avatar is read as the person\'s name, not the letters', find('StaticText', 'Ellen Ripley') ?? nodes.find((n) => /Ellen Ripley/.test(n.name ?? '') && !/ER/.test(n.name ?? '')), Boolean);
expect('rating stars are radios named in words ("3 stars")', find('radio', '3 stars'), (n) => n.checked === true);
expect('the refresh key is a named button', find('button', 'Refresh'));
expect('the calendar\'s date field is named "Screening night"', find('Date', 'Screening night'));
expect('the chosen day is a pressed button named with its full date', find(/button/i, /October 31, 2026/), (n) => n.pressed === true);
expect('the calendar\'s Previous month key is a named button', find('button', 'Previous month'));
// Chrome leaves plain groups out of the filtered tree, so read the calendar's full tree for its month.
const calTree = await page.accessibility.snapshot({ root: await page.$('[data-calendar] .cal'), interestingOnly: false });
const calNodes = [];
(function walk(n) { if (n) { calNodes.push(n); (n.children ?? []).forEach(walk); } })(calTree);
expect('the calendar\'s month is a group named "October 2026"', calNodes.find((n) => n.role === 'group' && n.name === 'October 2026'));
expect('a day with events is named with its count ("Saturday, December 19, 2026, 3 events")', find(/button/i, /December 19, 2026, 3 events/));
const unnamed = nodes.filter((n) => ['button', 'slider', 'radio', 'checkbox', 'combobox', 'textbox', 'spinbutton'].includes(n.role) && !(n.name ?? '').trim());
unnamed.length ? fail(`${unnamed.length} control(s) with no name: ${unnamed.slice(0, 4).map((n) => n.role).join(', ')}`) : pass('no control is nameless');

await browser.close();
console.log(failures ? `\n✗ ${failures} WCAG 2.2 check(s) failed` : '\n✓ WCAG 2.2 checks passed');
process.exit(failures ? 1 : 0);
