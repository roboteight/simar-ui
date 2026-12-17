import { ARC, START, el, pointerAngle, metrics, snap, setValue, register } from '../core.js';

// Rotary ranges: two handles on a 270-degree arc. Dragging follows the pointer's angle
// around the dial; the gap at the bottom is a dead zone the handle can't cross.
const enhanceRangeKnobs = (claim) => {
  for (const root of claim('[data-range-knob]')) {
    const [lower, upper] = root.querySelectorAll('input[type="range"]');
    const label = root.querySelector('.rknob__label');
    const bounds = metrics(lower);
    const { min, span } = bounds;
    const { prefix = '', unit = '' } = root.dataset;
    const fmt = (value) => `${prefix}${value}${unit}`;
    root.classList.add('is-enhanced');

    const arc = 'M43.43 156.57A80 80 0 1 1 156.57 156.57';
    const dial = el('div', 'rknob__dial');
    dial.setAttribute('aria-hidden', 'true');
    dial.innerHTML = `<svg class="rknob__arc" viewBox="0 0 200 200">
      <path class="rknob__lip" d="${arc}"/><path class="rknob__groove" d="${arc}"/>
      <path class="rknob__floor" d="${arc}"/><path class="rknob__lit" pathLength="270" d="${arc}"/>
    </svg>`;
    const lit = dial.querySelector('.rknob__lit');
    const out = el('output', 'lcd', dial); // inside the dial, which is already aria-hidden
    [fmt(min), fmt(bounds.max)].forEach((text, i) => {
      const bound = el('span', 'rknob__bound', dial);
      bound.style.left = i ? '78.3%' : '21.7%';
      bound.textContent = text;
    });
    const handles = [lower, upper].map((input, i) => {
      const handle = el('div', `rknob__handle rknob__handle--${i ? 'hi' : 'lo'}`, dial);
      el('div', 'rknob__cap', handle);
      return handle;
    });
    label.before(dial);

    // WCAG 2.5.7: a click on the arc moves the nearest handle, no dragging needed.
    dial.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.rknob__handle')) return; // the handles drag themselves
      const angle = pointerAngle(dial, e);
      if (Math.abs(angle) > ARC / 2) return; // the gap at the bottom
      const raw = min + ((angle - START) / ARC) * span;
      const [lo, hi] = [+lower.value, +upper.value];
      const target = lo === hi ? (raw > lo ? upper : lower) : Math.abs(raw - lo) <= Math.abs(raw - hi) ? lower : upper;
      const held = target === lower ? Math.min(raw, hi) : Math.max(raw, lo);
      setValue(target, snap(bounds, held));
      target.focus({ preventScroll: true });
      target.dispatchEvent(new Event('change', { bubbles: true }));
    });

    const render = () => {
      const lo = (lower.value - min) / span;
      const hi = (upper.value - min) / span;
      [lo, hi].forEach((frac, i) => handles[i].style.setProperty('--a', `${START + ARC * frac}deg`));
      lit.style.strokeDasharray = `${ARC * (hi - lo)} 1000`;
      lit.style.strokeDashoffset = -ARC * lo;
      // Whichever handle has room to move stays on top when they meet.
      handles[0].style.zIndex = lo > 0.5 ? 2 : 1;
      handles[1].style.zIndex = lo > 0.5 ? 1 : 2;
      out.value = `${fmt(lower.value)}–${fmt(upper.value)}`;
      lower.setAttribute('aria-valuetext', fmt(lower.value));
      upper.setAttribute('aria-valuetext', fmt(upper.value));
    };

    const moveTo = (input, raw) => {
      const held = input === lower ? Math.min(raw, +upper.value) : Math.max(raw, +lower.value);
      setValue(input, snap(bounds, held));
    };

    [lower, upper].forEach((input, i) => {
      const handle = handles[i];
      let angle = null;
      input.addEventListener('input', () => {
        // Keyboard changes can cross; hold the handles at the same value instead.
        if (+lower.value > +upper.value) (input === lower ? upper : lower).value = input.value;
        render();
      });
      handle.addEventListener('pointerdown', (e) => {
        handle.setPointerCapture(e.pointerId);
        handle.classList.add('is-active');
        input.focus({ preventScroll: true });
        angle = START + ARC * ((input.value - min) / span);
      });
      handle.addEventListener('pointermove', (e) => {
        if (angle === null) return;
        const pointer = pointerAngle(dial, e);
        // In the dead zone, stay on whichever end the handle was last on.
        angle = Math.abs(pointer) <= ARC / 2 ? pointer : Math.sign(angle) * (ARC / 2);
        moveTo(input, min + ((angle - START) / ARC) * span);
      });
      const end = () => {
        if (angle === null) return;
        angle = null;
        handle.classList.remove('is-active');
        input.dispatchEvent(new Event('change', { bubbles: true }));
      };
      handle.addEventListener('pointerup', end);
      handle.addEventListener('pointercancel', end);
    });

    render();
  }
};

register('range-knob', enhanceRangeKnobs);
