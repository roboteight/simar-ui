import { ARC, START, el, num, pointerAngle, metrics, readout, snap, setValue, register } from '../core.js';

// Knobs: drag up or right to turn up (Shift for fine), double-click to reset, wheel when
// focused. data-labels makes a stepped selector; data-ticks sets the tick count.
const enhanceKnobs = (claim) => {
  for (const root of claim('[data-knob]')) {
    const input = root.querySelector('input[type="range"]');
    const label = root.querySelector('label');
    const bounds = metrics(input);
    const { min, step, span } = bounds;
    const labels = input.dataset.labels?.split(',');
    const count = labels ? labels.length : num(input.dataset.ticks, 11);
    const stepped = Boolean(labels);

    root.classList.add('is-enhanced');
    root.classList.toggle('is-stepped', stepped);

    const dial = el('div', 'knob__dial');
    dial.setAttribute('aria-hidden', 'true');
    const ticks = [];
    const tickLabels = [];
    for (let i = 0; i < count; i++) {
      const angle = START + (ARC * i) / (count - 1);
      const tick = el('span', 'knob__tick', dial);
      tick.style.setProperty('--t', `${angle}deg`);
      ticks.push(tick);
      if (labels) {
        const text = el('span', 'knob__tick-label', dial);
        text.style.setProperty('--t', `${angle}deg`);
        text.textContent = labels[i];
        tickLabels.push(text);
      }
    }
    const well = el('div', 'knob__well', dial);
    const cap = el('div', 'knob__cap', well);
    el('div', 'knob__face', cap);
    el('div', 'knob__dish', cap);

    const out = el('output', 'lcd');
    out.setAttribute('aria-hidden', 'true'); // the input announces its own value (aria-valuetext)
    label.before(dial, out);

    const render = () => {
      const frac = (input.value - min) / span;
      dial.style.setProperty('--a', `${START + ARC * frac}deg`);
      const text = readout(input, labels);
      out.value = text;
      if (labels || input.dataset.unit || input.dataset.prefix) input.setAttribute('aria-valuetext', text);
      ticks.forEach((tick, i) => {
        const at = i / (count - 1);
        tick.classList.toggle('is-lit', stepped ? Math.abs(at - frac) < 1e-6 : at <= frac + 1e-6);
      });
      tickLabels.forEach((tickLabel, i) => {
        tickLabel.classList.toggle('is-active', Math.abs(i / (count - 1) - frac) < 1e-6);
      });
    };

    const set = (raw) => setValue(input, snap(bounds, raw));

    // Drag distance that covers the full range, in px.
    const travel = stepped ? 50 * (count - 1) : 220;
    let drag = null;

    dial.addEventListener('pointerdown', (e) => {
      // Clicking a label turns the knob straight to it.
      const picked = tickLabels.indexOf(e.target.closest('.knob__tick-label'));
      if (picked >= 0) {
        input.focus({ preventScroll: true });
        set(min + picked * step);
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return;
      }
      // WCAG 2.5.7: a click on the ring around the cap sets the value at that angle, no dragging.
      if (!e.target.closest('.knob__well')) {
        const angle = pointerAngle(dial, e);
        if (Math.abs(angle) <= ARC / 2) {
          input.focus({ preventScroll: true });
          set(min + ((angle - START) / ARC) * span);
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        return;
      }
      dial.setPointerCapture(e.pointerId);
      input.focus({ preventScroll: true });
      drag = { x: e.clientX, y: e.clientY, from: +input.value };
    });
    dial.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const pixels = e.clientX - drag.x - (e.clientY - drag.y);
      set(drag.from + (pixels / (travel * (e.shiftKey ? 4 : 1))) * span);
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    dial.addEventListener('pointerup', end);
    dial.addEventListener('pointercancel', end);
    dial.addEventListener('dblclick', () => set(num(input.defaultValue, min)));
    dial.addEventListener('wheel', (e) => {
      if (document.activeElement !== input) return;
      e.preventDefault();
      set(+input.value + (e.deltaY < 0 ? step : -step));
    }, { passive: false });

    input.addEventListener('input', render);
    render();
  }
};

register('knob', enhanceKnobs);
