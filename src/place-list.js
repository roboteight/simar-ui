// Places an open list (the picker's, a dropdown menu's or the autocomplete suggestions) by the button or field it
// belongs to, and keeps it there. The list is a popover fixed to the window, so it has to be moved with its anchor
// whenever the page scrolls or the window changes size. Each part that uses this carries its own copy, like ./menu-key.js.
const GAP = 4; // px between the anchor and its list
const EDGE = 8; // px kept clear at the edge of the window

// close() is called when the page scrolls the anchor out of the window. matchWidth makes the list at least as wide as
// the anchor. signal ends the listeners. Returns place(), to call each time the list opens or its contents change.
const placeList = (anchor, list, { close, matchWidth = false, signal } = {}) => {
  // Under the anchor, or over it when there is more room there, and never taller than that room.
  const place = () => {
    const box = anchor.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) { close(); return; } // the page scrolled the anchor away
    const { scrollTop } = list;
    if (matchWidth) list.style.minWidth = `${box.width}px`;
    list.style.maxHeight = '';
    const height = list.offsetHeight;
    const below = innerHeight - box.bottom - GAP - EDGE;
    const above = box.top - GAP - EDGE;
    const under = below >= height || below >= above;
    const fits = Math.min(height, Math.max(0, under ? below : above));
    if (fits < height) list.style.maxHeight = `${fits}px`;
    list.style.left = `${Math.max(EDGE, Math.min(box.left, innerWidth - list.offsetWidth - EDGE))}px`;
    list.style.top = `${under ? box.bottom + GAP : box.top - fits - GAP}px`;
    list.scrollTop = scrollTop;
  };
  const isOpen = () => list.matches(':popover-open');
  // The list's own scrolling doesn't count.
  addEventListener('scroll', (e) => { if (isOpen() && e.target !== list) place(); }, { capture: true, passive: true, signal });
  addEventListener('resize', () => { if (isOpen()) place(); }, { signal });
  return place;
};

// Places an open panel (the date range's calendar or the time picker's choices) by its field and keeps it there. A panel
// is no use squeezed, so it keeps its height: under the field, over it when only that side has room, and when neither
// has, over the field but inside the window (its own max-height makes it scroll). It closes when the page scrolls the
// field away, but not when a resize does (turning a phone mid-choice): then it stays at the window's edge. Returns place(), to call when the panel opens or its contents change.
const PANEL_GAP = 8; // px between the field and its panel

const placePanel = (anchor, panel) => {
  const place = () => {
    if (!panel.matches(':popover-open')) return;
    const box = anchor.getBoundingClientRect();
    const height = panel.offsetHeight;
    const lowest = innerHeight - height - EDGE;
    const under = box.bottom + PANEL_GAP;
    const over = box.top - height - PANEL_GAP;
    panel.style.top = `${Math.max(EDGE, Math.min(under > lowest && over >= EDGE ? over : under, lowest))}px`;
    panel.style.left = `${Math.max(EDGE, Math.min(box.left, innerWidth - panel.offsetWidth - EDGE))}px`;
  };
  // Capture hears scrolling boxes as well as the page; the panel's own scrolling doesn't count.
  addEventListener('scroll', (e) => {
    if (e.target === panel || !panel.matches(':popover-open')) return;
    const box = anchor.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) panel.hidePopover();
    else place();
  }, { capture: true, passive: true });
  addEventListener('resize', place);
  return place;
};

export { placeList, placePanel };
