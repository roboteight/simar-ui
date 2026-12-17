import { el, num, metrics, readout, snap, register } from '../core.js';

// Faders need --frac for the lit track and an LCD readout. data-marks draws a tick at every
// step (or at N evenly spaced points) the cap can snap to.
const enhanceFaders = (claim) => {
  for (const input of claim('input.fader')) {
    if (input.closest('[data-range]')) continue;
    const head = input.closest('.field')?.querySelector('.field__head');
    const out = head && el('output', 'lcd', head);
    out?.setAttribute('aria-hidden', 'true'); // the input announces its own value
    const sync = () => {
      const { min, span } = metrics(input);
      input.style.setProperty('--frac', (input.value - min) / span);
      if (out) out.value = readout(input);
    };
    input.addEventListener('input', sync);
    sync();

    if ('marks' in input.dataset) {
      const { step, span } = metrics(input);
      const count = num(input.dataset.marks, Math.round(span / step) + 1);
      const marks = el('div', 'marks', input.closest('.field'));
      for (let i = 0; i < count; i++) el('i', '', marks).style.setProperty('--f', i / (count - 1));
    }
  }
};

register('fader', enhanceFaders);
