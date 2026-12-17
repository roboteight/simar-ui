import { register } from '../core.js';

// A checkbox's mixed state exists only as a property, never an attribute, so data-indeterminate
// sets it. Pressing the box clears it, as a native checkbox does.
const enhanceChecks = (claim) => {
  for (const box of claim('input[type="checkbox"][data-indeterminate]')) box.indeterminate = true;
};

register('check', enhanceChecks);
