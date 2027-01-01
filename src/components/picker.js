import { el, icon, register } from '../core.js';

// Picker: a <select data-picker> whose list can show more than text, such as a moving spinner. The
// select stays in the form and keeps the value; a select-only combobox (the ARIA pattern) is built
// over it. An option points at a <template> with data-art, or names a library icon with data-icon, and that is
// drawn beside its words (the icon is decoration: the words are the option's name).
// Keys: Down/Up/Enter/Space open it; arrows, Home, End and letters move; Enter or Space picks;
// Esc closes. Focus stays on the button and aria-activedescendant names the current option.
//
// It follows its select: options added, removed or changed, disabled, required, aria-describedby and aria-invalid
// are all picked up by themselves. A browser says nothing when a script sets select.value, so after that send the
// select a "picker:refresh" event (or "change", if the page's own listeners should hear it too). Take data-picker off
// the select to remove the picker and get the plain select back.
let pickers = 0;

const GAP = 4; // px between the button and its list
const EDGE = 8; // px kept clear at the edge of the window

const enhancePickers = (claim) => {
  for (const select of claim('select[data-picker]')) {
    const id = `simar-picker-${++pickers}`;
    const label = select.id ? document.querySelector(`label[for="${CSS.escape(select.id)}"]`) : null;
    const gone = new AbortController(); // ends every listener outside the picker's own elements when it is removed
    const { signal } = gone;
    const art = (option) => {
      // data-icon="sun" draws that library icon beside the words; data-art points at a <template> instead.
      if (option.dataset.icon) {
        const holder = document.createElement('template');
        holder.innerHTML = icon(option.dataset.icon);
        return holder.content;
      }
      const template = option.dataset.art && document.getElementById(option.dataset.art);
      return template ? template.content.cloneNode(true) : null;
    };
    const fill = (target, option) => {
      // Room for the picture only when some option has one, so the words still line up with each other.
      if (options.some((o) => o.dataset.icon || o.dataset.art)) {
        const holder = el('span', 'picker__art', target);
        holder.setAttribute('aria-hidden', 'true');
        holder.append((option && art(option)) ?? '');
      }
      el('span', 'picker__text', target).textContent = option?.textContent ?? '';
    };

    const wrap = el('div', 'picker');
    const button = el('button', 'input picker__button', wrap);
    button.type = 'button';
    button.id = `${id}-button`;
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    const list = el('ul', 'picker__list');
    list.id = `${id}-list`;
    if (label) {
      label.setAttribute('for', button.id);
      label.id ||= `${id}-label`;
      button.setAttribute('aria-labelledby', `${label.id} ${button.id}`);
      list.setAttribute('aria-labelledby', label.id);
    }
    // The label now points at the button, so the select keeps its name for whatever asks it (a form's error summary).
    const named = label && !select.hasAttribute('aria-label');
    if (named) select.setAttribute('aria-label', label.textContent.replace(/\s+/g, ' ').trim());
    const shown = el('span', 'picker__shown', button);
    button.insertAdjacentHTML('beforeend', icon('chevron-down').replace('class="icon"', 'class="icon picker__icon"'));
    wrap.append(list);
    list.setAttribute('role', 'listbox');
    list.setAttribute('popover', 'auto');

    let options = [];
    let items = [];
    let active = -1;
    const isOpen = () => list.matches(':popover-open');
    const highlight = (i) => {
      if (!items.length) return;
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((item, n) => item.classList.toggle('is-active', n === active));
      button.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    };
    // The button and the ticked option say what the select holds: nothing, when its value matches no option.
    const render = () => {
      shown.replaceChildren();
      fill(shown, options[select.selectedIndex]);
      items.forEach((item, n) => item.setAttribute('aria-selected', String(n === select.selectedIndex)));
    };
    const build = () => {
      options = [...select.options];
      items = options.map((option, i) => {
        const item = el('li', 'picker__option');
        item.id = `${id}-option-${i}`;
        item.setAttribute('role', 'option');
        if (option.disabled || option.parentElement.disabled) item.setAttribute('aria-disabled', 'true');
        fill(item, option);
        item.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus on the button
        item.addEventListener('click', () => { if (choose(i)) close(); });
        item.addEventListener('pointermove', () => highlight(i));
        return item;
      });
      list.replaceChildren(...items);
      render();
      if (!isOpen()) return;
      if (!items.length) { close(); return; }
      place();
      highlight(Math.min(active, items.length - 1));
    };
    // What the select says about itself, said by the button that stands in for it.
    const describe = () => {
      button.disabled = select.disabled;
      const copy = (from, to, value) => (value ? button.setAttribute(to, value) : button.removeAttribute(to));
      copy('aria-describedby', 'aria-describedby', select.getAttribute('aria-describedby'));
      copy('aria-invalid', 'aria-invalid', select.getAttribute('aria-invalid'));
      copy('required', 'aria-required', select.required ? 'true' : select.getAttribute('aria-required'));
      if (label) return;
      copy('aria-label', 'aria-label', select.getAttribute('aria-label'));
      const name = select.getAttribute('aria-label');
      if (name) list.setAttribute('aria-label', name); else list.removeAttribute('aria-label');
    };
    // False when the option can't be chosen, so the list stays open.
    const choose = (i) => {
      if (items[i]?.getAttribute('aria-disabled') === 'true') return false;
      if (i < 0 || select.selectedIndex === i) return true;
      select.selectedIndex = i;
      render();
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    };
    // Under the button, or over it when there is more room there, and never taller than that room.
    const place = () => {
      const box = button.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight) { close(); return; } // the page scrolled the button away
      const { scrollTop } = list;
      list.style.minWidth = `${box.width}px`;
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
    const open = () => {
      if (isOpen() || button.disabled || !items.length) return;
      render(); // the value may have been set by code since
      list.showPopover();
      place();
      highlight(select.selectedIndex);
    };
    const close = () => { if (isOpen()) list.hidePopover(); };
    list.addEventListener('toggle', () => {
      button.setAttribute('aria-expanded', String(isOpen()));
      // aria-controls only while the list is showing: a pointer to a hidden element is invalid.
      if (isOpen()) button.setAttribute('aria-controls', list.id);
      else { button.removeAttribute('aria-controls'); button.removeAttribute('aria-activedescendant'); }
    });
    // The list is fixed to the window, so it has to be moved with its button. (Its own scrolling doesn't count.)
    addEventListener('scroll', (e) => { if (isOpen() && e.target !== list) place(); }, { capture: true, passive: true, signal });
    addEventListener('resize', () => { if (isOpen()) place(); }, { signal });

    button.addEventListener('click', () => (isOpen() ? close() : open()));
    button.addEventListener('keydown', (e) => {
      const key = e.key;
      const letter = key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
      const startsWith = (from) => options.findIndex((o, n) => n > from && o.textContent.trim().toLowerCase().startsWith(key.toLowerCase()));
      if (!isOpen()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { e.preventDefault(); open(); }
        else if (letter) {
          const next = startsWith(select.selectedIndex);
          if (next >= 0) { e.preventDefault(); choose(next); }
        }
        return;
      }
      if (key === 'ArrowDown') highlight(active + 1);
      else if (key === 'ArrowUp') highlight(active - 1);
      else if (key === 'Home') highlight(0);
      else if (key === 'End') highlight(items.length - 1);
      else if (key === 'Enter' || key === ' ') { if (choose(active)) close(); }
      else if (key === 'Tab') { choose(active); close(); return; }
      else if (key === 'Escape') { close(); }
      else if (letter) {
        const next = startsWith(active);
        if (next >= 0) highlight(next);
      } else return;
      e.preventDefault();
    });

    for (const type of ['change', 'picker:refresh']) select.addEventListener(type, render, { signal }); // the value was set from outside
    select.form?.addEventListener('reset', () => setTimeout(render), { signal }); // a reset sets the value after its event
    // Validation sends focus to the select, which is hidden: the button takes it, so a required one is never a dead end.
    select.focus = (...args) => button.focus(...args);
    select.addEventListener('invalid', () => {
      if (select.form?.querySelector(':invalid:not(fieldset)') === select) button.focus();
    }, { signal });

    const host = select.closest('.select') ?? select; // the chevron wrapper goes too: the picker has its own
    const watch = new MutationObserver((changes) => {
      if (!select.hasAttribute('data-picker')) { remove(); return; }
      if (changes.some((c) => c.target !== select || c.type === 'childList')) build();
      describe();
    });
    const remove = () => {
      const focused = button === document.activeElement;
      watch.disconnect();
      gone.abort();
      close();
      wrap.remove();
      delete select.focus;
      host.hidden = false;
      if (label) label.setAttribute('for', select.id);
      if (named) select.removeAttribute('aria-label');
      select.removeAttribute('data-simar'); // so init() can build it again if data-picker comes back
      if (focused) select.focus();
    };
    watch.observe(select, { childList: true, subtree: true, characterData: true, attributes: true });

    host.hidden = true;
    host.after(wrap);
    describe();
    build();
  }
};

register('picker', enhancePickers);
