import { register } from '../core.js';
import { addMenuKey } from '../menu-key.js';

// Top navigation on a small screen: script adds a hamburger key that discloses the list of links (see ../menu-key.js).
// The stylesheet decides when they fold: below md, or the breakpoint named in data-menu, or "always"; data-menu="never"
// adds no key. Without script the links just wrap in the bar.
const enhanceTopNavs = (claim) => {
  for (const nav of claim('.top-nav:not([data-menu="never"])')) {
    const list = nav.querySelector('.top-nav__list');
    if (!list) continue;
    // Right before the list, so Tab goes from the key straight into the links it shows.
    list.before(addMenuKey(nav, list, { className: 'top-nav__menu', iconOnly: true, closeOnLeave: true }));
    nav.classList.add('is-enhanced');
  }
};

register('top-nav', enhanceTopNavs);
