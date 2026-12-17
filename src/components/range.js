import { el, metrics, snap, setValue, register } from '../core.js';

// Dual-handle ranges: the handles may touch but never cross.
const enhanceRanges = (claim) => {
  for (const root of claim('[data-range]')) {
    const [lower, upper] = root.querySelectorAll('input[type="range"]');
    const head = root.closest('.field')?.querySelector('.field__head');
    const out = head && el('output', 'lcd', head);
    out?.setAttribute('aria-hidden', 'true'); // the inputs announce their own values
    const { prefix = '', unit = '' } = root.dataset;
    root.classList.add('is-enhanced');

    const sync = (changed) => {
      const { min, span } = metrics(lower);
      if (+lower.value > +upper.value) changed.value = (changed === lower ? upper : lower).value;
      const lo = (lower.value - min) / span;
      root.style.setProperty('--lo', lo);
      root.style.setProperty('--hi', (upper.value - min) / span);
      // Whichever handle has room to move stays on top when they meet.
      lower.style.zIndex = lo > 0.5 ? 2 : 1;
      upper.style.zIndex = lo > 0.5 ? 1 : 2;
      if (out) out.value = `${prefix}${lower.value}${unit} – ${prefix}${upper.value}${unit}`;
    };
    lower.addEventListener('input', () => sync(lower));
    upper.addEventListener('input', () => sync(upper));
    sync(lower);

    // WCAG 2.5.7: dragging is never the only way. A click on the groove moves the nearest handle.
    root.addEventListener('pointerdown', (e) => {
      if (e.target !== root) return; // the caps drag themselves
      const bounds = metrics(lower);
      const box = root.getBoundingClientRect();
      const cap = 30; // matches --thumb-w
      const frac = Math.min(1, Math.max(0, (e.clientX - box.left - cap / 2) / (box.width - cap)));
      const raw = bounds.min + frac * bounds.span;
      const [lo, hi] = [+lower.value, +upper.value];
      // When the handles are together, the click's side decides which one moves.
      const target = lo === hi ? (raw > lo ? upper : lower) : Math.abs(raw - lo) <= Math.abs(raw - hi) ? lower : upper;
      const held = target === lower ? Math.min(raw, hi) : Math.max(raw, lo);
      setValue(target, snap(bounds, held));
      target.focus({ preventScroll: true });
      target.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
};

register('range', enhanceRanges);
