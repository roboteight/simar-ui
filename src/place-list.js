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

export { placeList };
