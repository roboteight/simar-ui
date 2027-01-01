// simar-ui core. Everything the components share: small helpers, the icon sprite, haptics, tooltips,
// toasts and the accessibility audit, plus init(). Each component is a part in ./components/ that
// registers its enhancer here; simar-ui.js imports the core and every part, and the docs page's custom
// build joins the core with only the parts a site picks. Every control is built on a native element,
// so the page still works if this never runs.
//
// It starts itself once the script that holds it has run. Call SimarUI.init(element) after inserting
// new markup dynamically.

import sprite from './icons.svg';
import { audit, report } from './audit.js';

const ARC = 270; // degrees of knob travel, centred on straight up

const START = -ARC / 2;

const el = (tag, className, parent) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (parent) parent.append(node);
  return node;
};

const num = (value, fallback) => (value === '' || Number.isNaN(+value) ? fallback : +value);

// Angle of the pointer around a dial's centre, in degrees clockwise from straight up.
const pointerAngle = (dial, e) => {
  const box = dial.getBoundingClientRect();
  const dx = e.clientX - (box.left + box.width / 2);
  const dy = e.clientY - (box.top + box.height / 2);
  return (Math.atan2(dx, -dy) * 180) / Math.PI;
};

const metrics = (input) => {
  const min = num(input.min, 0);
  const max = num(input.max, 100);
  const step = num(input.step, 1);
  return { min, max, step, span: max - min };
};

const readout = (input, labels) => {
  const { min, step } = metrics(input);
  const value = +input.value;
  const text = labels ? labels[Math.round((value - min) / step)] : value;
  return `${input.dataset.prefix || ''}${text}${labels ? '' : input.dataset.unit || ''}`;
};

// Snap a raw value to the input's step and bounds.
const snap = ({ min, max, step }, raw) => {
  const clamped = Math.min(max, Math.max(min, raw));
  return +(Math.round((clamped - min) / step) * step + min).toFixed(6);
};

// Change a value the way a user would, so listeners (readouts, haptics, forms) hear it.
const setValue = (input, value) => {
  if (String(value) === input.value) return;
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
};

const pad = (n) => String(n).padStart(2, '0');

const icon = (name) => `<svg class="icon" aria-hidden="true"><use href="#i-${name}"/></svg>`;

// Alerts and toasts. A dismissible alert (data-dismissible) gets a close button. A toast is an alert
// shown in a live region: SimarUI.toast("Saved", { variant: "success" }), or put data-toast="Saved" on
// a button. It disappears after a few seconds (data-duration / the duration option, in ms; 0 keeps it),
// waits while the pointer or focus is on it, and can always be dismissed. Esc dismisses the toast with focus.
// An action key (the action option, or data-toast-action="Undo" on the button) runs onAction and closes the
// toast; a toast with an action stays until it is used or dismissed, so there is time to reach it (WCAG 2.2.1).
// When a toast closes with focus inside it, focus goes back to where it was when the toast appeared.
const ALERT_ICONS = { info: 'info', success: 'circle-check', warning: 'triangle-alert', danger: 'circle-alert' };

const closeButton = (label = 'Dismiss') => {
  const button = el('button', 'alert__close');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.innerHTML = icon('x');
  return button;
};

const toastRegion = () => {
  let region = document.querySelector('.toasts');
  if (!region) {
    region = el('div', 'toasts', document.body);
    region.setAttribute('role', 'region');
    region.setAttribute('aria-label', 'Notifications');
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-relevant', 'additions');
  }
  return region;
};

const toast = (message, { variant = 'info', title = '', duration = 6000, action = '', onAction } = {}) => {
  const before = document.activeElement;
  const kind = ALERT_ICONS[variant] ? variant : 'info';
  const node = el('div', `alert alert--${kind} toast`, toastRegion());
  if (kind === 'danger') node.setAttribute('role', 'alert'); // errors interrupt; the rest wait their turn
  node.innerHTML = `${icon(ALERT_ICONS[kind]).replace('class="icon"', 'class="icon alert__icon"')}<div class="alert__body"></div>`;
  const body = node.querySelector('.alert__body');
  const label = { info: 'Information', success: 'Success', warning: 'Warning', danger: 'Error' }[kind];
  el('p', 'alert__title', body).textContent = title || label;
  if (message) el('p', 'alert__text', body).textContent = message;
  let key;
  if (action) {
    key = el('button', 'alert__action', node);
    key.type = 'button';
    key.textContent = action;
    duration = 0;
  }
  const button = closeButton();
  node.append(button);

  let timer;
  let waiting = false;
  const remove = () => {
    clearTimeout(timer);
    const hadFocus = node.contains(document.activeElement);
    node.remove();
    if (hadFocus && before?.isConnected && before !== document.body) before.focus();
  };
  key?.addEventListener('click', () => { remove(); onAction?.(); });
  const start = () => {
    clearTimeout(timer);
    if (duration > 0) timer = setTimeout(() => { if (!waiting) remove(); else start(); }, duration);
  };
  button.addEventListener('click', remove);
  node.addEventListener('keydown', (e) => { if (e.key === 'Escape') remove(); });
  for (const type of ['pointerenter', 'focusin']) node.addEventListener(type, () => { waiting = true; });
  for (const type of ['pointerleave', 'focusout']) node.addEventListener(type, () => { waiting = false; start(); });
  start();
  return node;
};

// data-tooltip="Text" on a button, link or radio key. The text becomes a popover shown on mouse
// hover (after a short wait) and on keyboard focus. It follows WCAG 1.4.13: Esc dismisses it, the
// pointer can move onto it without it vanishing, and it stays until you leave or dismiss it. It is
// connected with aria-describedby unless it only repeats the control's own name, and an icon-only
// control with no name is named from the tooltip text.
const tipped = new WeakSet();

let tipCount = 0;

const tipState = { showing: null }; // the tooltip currently open

const enhanceTooltips = (scope) => {
  // A key with no visible words gets its label as a tooltip, so mouse users aren't left guessing.
  // data-tooltip="" on a control opts it out.
  for (const control of scope.querySelectorAll('button.key, input[type="radio"]')) {
    if (control.hasAttribute('data-tooltip')) continue;
    const face = control.matches('input') ? control.nextElementSibling : control;
    const label = control.getAttribute('aria-label')?.trim();
    if (label && face && !face.textContent.trim()) control.dataset.tooltip = label;
  }

  const created = [];
  for (const trigger of scope.querySelectorAll('[data-tooltip]')) {
    const text = trigger.dataset.tooltip.trim();
    if (tipped.has(trigger) || !text) continue;
    tipped.add(trigger);

    // Inside a modal dialog (or another popover) the tooltip has to live there too: the rest of
    // the page is inert, and an inert tooltip could not be hovered.
    // Otherwise it goes in the nearest landmark or region, so it is never page content outside one.
    const host = trigger.closest('dialog, [popover], main, nav, aside, header, footer, section[aria-label], section[aria-labelledby]') ?? document.body;
    const tip = el('span', 'tooltip', host);
    created.push(tip);
    tip.id = `simar-tip-${++tipCount}`;
    tip.setAttribute('role', 'tooltip');
    tip.setAttribute('popover', 'manual');
    tip.textContent = text;

    // Named already: by aria-label, aria-labelledby, its own words, or (for a form control) its <label>.
    const labelled = trigger.getAttribute('aria-labelledby')?.split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ');
    const name = (trigger.getAttribute('aria-label') || labelled || trigger.textContent || [...(trigger.labels ?? [])].map((l) => l.textContent).join(' ') || '').trim();
    if (!name) {
      // Still named, but only while this script runs. Without it the control has no name.
      trigger.setAttribute('aria-label', text);
      report(trigger, 'is named only by its tooltip, which needs JavaScript. Add an aria-label in the markup so it is named without it.');
    }
    else if (name.toLowerCase() !== text.toLowerCase()) {
      trigger.setAttribute('aria-describedby', [trigger.getAttribute('aria-describedby'), tip.id].filter(Boolean).join(' '));
    }

    // A radio key's input is hidden, so measure and listen on the visible key instead.
    const anchor = trigger.matches('input') ? trigger.nextElementSibling ?? trigger : trigger;
    const hoverArea = anchor.closest('.well') ?? anchor;
    let timer;
    const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

    const place = () => {
      if (!tip.matches(':popover-open')) return;
      const a = anchor.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      const gap = 10;
      const above = a.top - t.height - gap >= 8;
      const left = Math.max(8, Math.min(a.left + a.width / 2 - t.width / 2, innerWidth - t.width - 8));
      tip.style.top = `${above ? a.top - t.height - gap : a.bottom + gap}px`;
      tip.style.left = `${left}px`;
      tip.style.setProperty('--arrow', `${a.left + a.width / 2 - left}px`);
      tip.dataset.side = above ? 'above' : 'below';
    };
    const show = () => {
      clearTimeout(timer);
      if (tipState.showing && tipState.showing !== tip) tipState.showing.hidePopover();
      if (!tip.matches(':popover-open')) tip.showPopover();
      tipState.showing = tip;
      tip.place = place;
      place();
    };
    const hide = () => {
      clearTimeout(timer);
      if (tip.matches(':popover-open')) tip.hidePopover();
      if (tipState.showing === tip) tipState.showing = null;
    };

    hoverArea.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') later(show, 450); });
    hoverArea.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') later(hide, 150); });
    tip.addEventListener('pointerenter', () => clearTimeout(timer)); // hoverable
    tip.addEventListener('pointerleave', () => later(hide, 150));
    // One tick later: focus often lands while a dialog or the calendar is itself opening, and a
    // browser refuses to show one popover in the middle of another's show.
    trigger.addEventListener('focus', () => { if (trigger.matches(':focus-visible')) later(show, 0); });
    trigger.addEventListener('blur', hide);
    trigger.addEventListener('pointerdown', hide);
  }
  return created;
};

// Registered once: Esc dismisses the open tooltip (a second Esc then closes a dialog), and an
// open tooltip stays attached to its key as the page moves.
const listenForTooltips = () => {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !tipState.showing) return;
    tipState.showing.hidePopover();
    tipState.showing = null;
    e.preventDefault();
  }, true);
  const follow = () => tipState.showing?.place?.();
  addEventListener('scroll', follow, { passive: true });
  addEventListener('resize', follow);
};

// Haptics use the built-in Vibration API, so there is nothing to install. It works on
// Android browsers; iOS Safari doesn't implement it, so the calls are skipped there.
// Configure with data-haptic on any element (it applies to everything inside it):
// on, off, tick, click, heavy, or milliseconds such as "10,30,10".
const BUZZ = { tick: 8, click: 14, heavy: 28 };

let lastBuzz = 0;

const haptic = (target, kind) => {
  if (!('vibrate' in navigator)) return;
  const setting = target.closest('[data-haptic]')?.dataset.haptic || 'on';
  if (setting === 'off') return;
  const now = performance.now();
  if (now - lastBuzz < 25) return;
  lastBuzz = now;
  const custom = /^[\d,\s]+$/.test(setting) ? setting.split(',').map(Number) : null;
  navigator.vibrate(custom ?? BUZZ[setting] ?? BUZZ[kind]);
};

// Registered once, on the document, so they also cover markup added later.
const listenForHaptics = () => {
  document.addEventListener('click', (e) => {
    // Buttons and summaries, and links drawn as keys (a floating button, a page link).
    if (e.target.closest('button, summary, a.key')) haptic(e.target, 'click');
  });
  document.addEventListener('change', (e) => {
    // Radios, checkboxes and switches click; choosing from a select ticks.
    if (e.target.matches('input[type="radio"], input[type="checkbox"]')) haptic(e.target, 'click');
    else if (e.target.matches('select')) haptic(e.target, 'tick');
  });
  document.addEventListener('input', (e) => {
    if (e.target.matches('input[type="range"]')) haptic(e.target, 'tick');
  });
};

// Icons the page doesn't already define are injected (a page can carry its own sprite so its
// icons also show with JavaScript off).
const injectIcons = () => {
  const holder = el('div');
  holder.innerHTML = sprite;
  const svg = holder.querySelector('svg');
  const missing = [...svg.querySelectorAll('symbol')].filter((symbol) => !document.getElementById(symbol.id));
  if (!missing.length) return;
  svg.replaceChildren(...missing); // only the icons the page doesn't already define
  document.body.prepend(svg);
};

let started = false;

// ---- Parts and start-up -----------------------------------------------------------------

// The order the parts run in, which is the order they always ran in: tags first, since they write the
// markup the rest enhance, and form validation last, once every control inside a form is built.
const ORDER = [
  'tags', 'fader', 'range', 'range-knob', 'knob', 'dpad', 'dialog', 'daterange', 'calendar', 'timepicker', 'code', 'check',
  'checklist', 'chip', 'searchbar', 'appbar', 'top-nav', 'carousel', 'gallery', 'tabs', 'speed-dial', 'swipe-list',
  'wizard', 'refresh', 'side-menu', 'embed', 'menu', 'alert', 'table', 'toast', 'suggest', 'stepper',
  'reveal', 'color', 'picker', 'form'
];
const parts = new Map();

// Each control is claimed once, so init() can be called again on new markup.
const init = (scope = document) => {
  document.documentElement.dataset.js = 'on'; // lets CSS style the with-JS and without-JS cases
  if (!started) {
    started = true;
    injectIcons();
    listenForHaptics();
    listenForTooltips();
  }
  const claim = (selector) => [...scope.querySelectorAll(selector)].filter((node) => {
    if (node.hasAttribute('data-simar')) return false;
    node.setAttribute('data-simar', '');
    return true;
  });
  for (const id of ORDER) parts.get(id)?.(claim, scope);
  enhanceTooltips(scope);
  audit(scope);
};

// A part registers its enhancer under its id. One that arrives after the page has started (loaded
// in a later script) is run on the page straight away.
const register = (id, enhance) => {
  if (!ORDER.includes(id)) throw new Error(`[simar-ui] unknown part "${id}"`);
  parts.set(id, enhance);
  if (started) init();
};

// `internal` is how a separately built part reaches the core. It is not a public API and may change.
window.SimarUI = { init, audit, toast, internal: { ARC, START, el, num, pointerAngle, metrics, readout, snap, setValue, pad, icon, closeButton, toast, enhanceTooltips, tipState, haptic, report, register } };

// Start once the rest of this script has run, so every part in the same file is registered first.
queueMicrotask(() => {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init());
  else init();
});

export { ARC, START, el, num, pointerAngle, metrics, readout, snap, setValue, pad, icon, closeButton, toast, enhanceTooltips, tipState, haptic, report, register };
