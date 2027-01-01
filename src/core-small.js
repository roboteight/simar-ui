// The small core: only what the parts need to run, for a page that wants a few of them and none of the page-wide extras.
// Use it in place of the full core (dist/parts/core.min.js), followed by the parts, all from the same version. Left out:
// tooltips, toasts, haptics, the accessibility audit and the icon sprite. Two things work differently:
//   - It doesn't start itself. Load the parts, then call SimarUI.init(element) for each piece of the page that should be
//     enhanced, or SimarUI.init() for all of it. Nothing outside that element is claimed.
//   - The parts draw icons from the page's own sprite (dist/simar-ui-icons.svg, or one with the same ids). One that is
//     missing is named in the console, as a key would otherwise be blank.
// Icon-only keys keep their accessible names, but have no tooltip to show them to mouse users.

import { ARC, START, el, num, pointerAngle, metrics, readout, snap, setValue, pad, icon as drawIcon, closeButton as drawCloseButton, addPart, runParts } from './shared.js';

const warned = new Set();
const needIcon = (name) => {
  if (warned.has(name) || document.getElementById(`i-${name}`)) return;
  warned.add(name);
  console.warn(`[simar-ui] the page has no icon "i-${name}". The small core brings none: put dist/simar-ui-icons.svg in the page.`);
};
const icon = (name) => { needIcon(name); return drawIcon(name); };
const closeButton = (label) => { needIcon('x'); return drawCloseButton(label); };

const init = (scope = document) => runParts(scope);

if (window.SimarUI) console.error('[simar-ui] a core is already on this page, so the small core was not used. Load one core, not both.');
else {
  window.SimarUI = {
    init,
    internal: {
      small: true,
      ARC, START, el, num, pointerAngle, metrics, readout, snap, setValue, pad, icon, closeButton,
      register: addPart,
      // The calendar and the date range ask for tooltips on their month keys, and do without.
      enhanceTooltips: () => [],
      tipState: { showing: null },
      haptic: () => {},
      report: () => {},
      // Read when the toast part loads, which is the time to say it can't work here.
      get toast() {
        console.error('[simar-ui] the toast part needs the full core (dist/parts/core.min.js): the small core has no toasts.');
        return () => {};
      },
    },
  };
}
