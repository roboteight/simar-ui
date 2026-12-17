import { readout, register } from '../core.js';

// Color: the readout beside the swatch follows it.
const enhanceColors = (claim) => {
  for (const input of claim('.color input[type="color"]')) {
    const out = input.closest('.color').querySelector('output');
    const sync = () => { if (out) out.value = input.value; };
    input.addEventListener('input', sync);
    sync();
  }
};

register('color', enhanceColors);
