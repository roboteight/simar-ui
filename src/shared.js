// What both cores are made of: the full one (./core.js) and the small one (./core-small.js). Small helpers, and the list
// of parts with the order they run in. Nothing here touches the page until a core asks it to. Components import from
// ./core.js, never from here, so a part built on its own works with whichever core is on the page.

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

// The Dismiss key of an alert or a toast.
const closeButton = (label = 'Dismiss') => {
  const button = el('button', 'alert__close');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.innerHTML = icon('x');
  return button;
};

// The order the parts run in, which is the order they always ran in: tags first, since they write the
// markup the rest enhance, and form validation last, once every control inside a form is built.
const ORDER = [
  'tags', 'fader', 'range', 'range-knob', 'knob', 'dpad', 'dialog', 'daterange', 'calendar', 'timepicker', 'code', 'check',
  'checklist', 'chip', 'searchbar', 'appbar', 'top-nav', 'carousel', 'gallery', 'tabs', 'speed-dial', 'swipe-list',
  'wizard', 'refresh', 'side-menu', 'embed', 'menu', 'alert', 'table', 'toast', 'suggest', 'stepper',
  'reveal', 'color', 'picker', 'form'
];
const parts = new Map();

const addPart = (id, enhance) => {
  if (!ORDER.includes(id)) throw new Error(`[simar-ui] unknown part "${id}"`);
  parts.set(id, enhance);
};

// Each control is claimed once, so this can run again on new markup.
const runParts = (scope) => {
  document.documentElement.dataset.js = 'on'; // lets CSS style the with-JS and without-JS cases
  const claim = (selector) => [...scope.querySelectorAll(selector)].filter((node) => {
    if (node.hasAttribute('data-simar')) return false;
    node.setAttribute('data-simar', '');
    return true;
  });
  for (const id of ORDER) parts.get(id)?.(claim, scope);
};

export { ARC, START, el, num, pointerAngle, metrics, readout, snap, setValue, pad, icon, closeButton, addPart, runParts };
