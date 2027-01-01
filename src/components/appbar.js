import { register } from '../core.js';
import { addMenuKey } from '../menu-key.js';

// An app bar with a collapsible menu: data-menu on the bar, a <nav class="appbar__nav"> inside. Script adds a Menu
// key that discloses the links (see ../menu-key.js); the stylesheet decides when they fold (below md, or the breakpoint
// named in data-menu, or "always"). Without script the links just wrap in the bar.
const enhanceAppBars = (claim) => {
  for (const bar of claim('.appbar[data-menu]')) {
    const nav = bar.querySelector('.appbar__nav');
    if (!nav) continue;
    const well = addMenuKey(bar, nav, { className: 'appbar__menu' });
    // After the actions, else after the name, else first: so the key sits where the links would have started.
    const anchor = bar.querySelector('.appbar__actions') ?? bar.querySelector('.appbar__brand, .appbar__title');
    if (anchor) anchor.after(well); else bar.prepend(well);
    bar.classList.add('is-enhanced');
  }
};

register('appbar', enhanceAppBars);
