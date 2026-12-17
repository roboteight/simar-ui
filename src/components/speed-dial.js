import { register } from '../core.js';

// A speed dial is a native <details> (the floating key is its summary), so it opens and closes without script. The
// script adds what a disclosure does not: Esc closes it and returns focus to the key, a click or focus moving outside
// closes it, and choosing an action closes it (the action itself still runs).
const enhanceSpeedDials = (claim) => {
  for (const dial of claim('.speed-dial')) {
    const toggle = dial.querySelector(':scope > summary');
    if (!toggle) continue;
    const close = (refocus) => {
      if (!dial.open) return;
      dial.open = false;
      if (refocus) toggle.focus();
    };
    dial.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !dial.open) return;
      e.preventDefault();
      e.stopPropagation();
      close(true);
    });
    dial.addEventListener('click', (e) => { if (e.target.closest('.speed-dial__list a, .speed-dial__list button')) close(false); });
    dial.addEventListener('focusout', (e) => { if (e.relatedTarget && !dial.contains(e.relatedTarget)) close(false); });
    document.addEventListener('pointerdown', (e) => { if (!dial.contains(e.target)) close(false); });
  }
};

register('speed-dial', enhanceSpeedDials);
