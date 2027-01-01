// The Menu key of a bar whose links fold away (an app bar or a top nav): a disclosure, as in the WAI-ARIA pattern, with
// aria-expanded and aria-controls. Esc closes the menu and returns focus to the key; choosing a link closes it too.
// Whether the links are folded at all is the stylesheet's call: when the key isn't showing, nothing is.
let menuKeys = 0;

// The library's "list" and "x" icons, drawn here rather than pointed at, so the key has its picture in a page
// without the icon sprite.
const MENU = '<path d="M3 12h.01M3 18h.01M3 6h.01M8 12h13M8 18h13M8 6h13"/>';
const BARS = '<path d="M4 6h16M4 12h16M4 18h16"/>';
const CLOSE = '<path d="M18 6 6 18M6 6l12 12"/>';
const draw = (paths, className) => `<svg class="icon ${className}" viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;

// iconOnly draws a hamburger that turns into an X, named by aria-label; otherwise the key shows an icon and its words.
// closeOnLeave closes the menu when focus moves on past the bar, so it never covers what has focus.
const addMenuKey = (bar, folds, { className, iconOnly = false, closeOnLeave = false }) => {
  folds.id ||= `simar-menu-${++menuKeys}`;
  const label = bar.dataset.menuLabel || 'Menu';
  const well = document.createElement('span');
  well.className = `well ${className}`;
  const key = document.createElement('button');
  key.type = 'button';
  key.className = iconOnly ? 'key key--sq' : 'key';
  key.setAttribute('aria-expanded', 'false');
  key.setAttribute('aria-controls', folds.id);
  key.innerHTML = iconOnly ? draw(BARS, 'icon--menu') + draw(CLOSE, 'icon--close') : draw(MENU, 'icon--lead');
  if (iconOnly) key.setAttribute('aria-label', label); else key.append(label);
  well.append(key);

  const isOpen = () => bar.hasAttribute('data-open');
  const isFolded = () => Boolean(key.offsetParent);
  const set = (open) => {
    bar.toggleAttribute('data-open', open);
    key.setAttribute('aria-expanded', String(open));
  };
  key.addEventListener('click', () => set(!isOpen()));
  folds.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !isOpen() || !isFolded()) return;
    set(false);
    key.focus();
  });
  if (closeOnLeave) bar.addEventListener('focusout', (e) => { if (isOpen() && e.relatedTarget && !bar.contains(e.relatedTarget)) set(false); });
  addEventListener('resize', () => { if (isOpen() && !isFolded()) set(false); });
  return well;
};

export { addMenuKey };
