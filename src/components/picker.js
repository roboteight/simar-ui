import { el, icon, register } from '../core.js';

// Picker: a <select data-picker> whose list can show more than text, such as a moving spinner. The
// select stays in the form and keeps the value; a select-only combobox (the ARIA pattern) is built
// over it. An option points at a <template> with data-art, or names a library icon with data-icon, and that is
// drawn beside its words (the icon is decoration: the words are the option's name).
// Keys: Down/Up/Enter/Space open it; arrows, Home, End and letters move; Enter or Space picks;
// Esc closes. Focus stays on the button and aria-activedescendant names the current option.
let pickers = 0;

const enhancePickers = (claim) => {
  for (const select of claim('select[data-picker]')) {
    const id = `simar-picker-${++pickers}`;
    const label = select.id ? document.querySelector(`label[for="${select.id}"]`) : null;
    const options = [...select.options];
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
      const holder = el('span', 'picker__art', target);
      holder.setAttribute('aria-hidden', 'true');
      holder.append(art(option) ?? '');
      el('span', 'picker__text', target).textContent = option.textContent;
    };

    const wrap = el('div', 'picker');
    const button = el('button', 'input picker__button', wrap);
    button.type = 'button';
    button.id = `${id}-button`;
    button.setAttribute('role', 'combobox');
    button.setAttribute('aria-haspopup', 'listbox');
    button.setAttribute('aria-expanded', 'false');
    if (label) {
      label.setAttribute('for', button.id);
      label.id ||= `${id}-label`;
      button.setAttribute('aria-labelledby', `${label.id} ${button.id}`);
    } else if (select.getAttribute('aria-label')) {
      button.setAttribute('aria-label', select.getAttribute('aria-label'));
    }
    const shown = el('span', 'picker__shown', button);
    button.insertAdjacentHTML('beforeend', icon('chevron-down').replace('class="icon"', 'class="icon picker__icon"'));

    const list = el('ul', 'picker__list', wrap);
    list.id = `${id}-list`;
    list.setAttribute('role', 'listbox');
    list.setAttribute('popover', 'auto');
    if (label) list.setAttribute('aria-labelledby', label.id);
    const items = options.map((option, i) => {
      const item = el('li', 'picker__option', list);
      item.id = `${id}-option-${i}`;
      item.setAttribute('role', 'option');
      fill(item, option);
      item.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus on the button
      item.addEventListener('click', () => { choose(i); close(); });
      item.addEventListener('pointermove', () => highlight(i));
      return item;
    });

    let active = select.selectedIndex;
    const isOpen = () => list.matches(':popover-open');
    const highlight = (i) => {
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach((item, n) => item.classList.toggle('is-active', n === active));
      button.setAttribute('aria-activedescendant', items[active].id);
      items[active].scrollIntoView({ block: 'nearest' });
    };
    const render = () => {
      shown.replaceChildren();
      fill(shown, select.options[select.selectedIndex]);
      items.forEach((item, n) => item.setAttribute('aria-selected', String(n === select.selectedIndex)));
    };
    const choose = (i) => {
      if (select.selectedIndex === i) return;
      select.selectedIndex = i;
      render();
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const open = () => {
      if (isOpen() || button.disabled) return;
      const box = button.getBoundingClientRect();
      list.style.minWidth = `${box.width}px`;
      list.style.left = `${box.left}px`;
      list.showPopover();
      const below = innerHeight - box.bottom;
      const height = list.offsetHeight;
      list.style.top = `${below >= height + 8 || box.top < height ? box.bottom + 4 : box.top - height - 4}px`;
      highlight(select.selectedIndex);
    };
    const close = () => { if (isOpen()) list.hidePopover(); };
    list.addEventListener('toggle', () => {
      button.setAttribute('aria-expanded', String(isOpen()));
      // aria-controls only while the list is showing: a pointer to a hidden element is invalid.
      if (isOpen()) button.setAttribute('aria-controls', list.id);
      else { button.removeAttribute('aria-controls'); button.removeAttribute('aria-activedescendant'); }
    });

    button.addEventListener('click', () => (isOpen() ? close() : open()));
    button.addEventListener('keydown', (e) => {
      const key = e.key;
      if (!isOpen()) {
        if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { e.preventDefault(); open(); }
        else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          const next = options.findIndex((o, n) => n > select.selectedIndex && o.textContent.toLowerCase().startsWith(key.toLowerCase()));
          if (next >= 0) { e.preventDefault(); choose(next); }
        }
        return;
      }
      if (key === 'ArrowDown') highlight(active + 1);
      else if (key === 'ArrowUp') highlight(active - 1);
      else if (key === 'Home') highlight(0);
      else if (key === 'End') highlight(items.length - 1);
      else if (key === 'Enter' || key === ' ') { choose(active); close(); }
      else if (key === 'Tab') { choose(active); close(); return; }
      else if (key === 'Escape') { close(); }
      else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const next = options.findIndex((o, n) => n > active && o.textContent.toLowerCase().startsWith(key.toLowerCase()));
        if (next >= 0) highlight(next);
      } else return;
      e.preventDefault();
    });
    select.addEventListener('change', render); // the value was set from outside

    const host = select.closest('.select') ?? select; // the chevron wrapper goes too: the picker has its own
    host.hidden = true;
    host.after(wrap);
    render();
  }
};

register('picker', enhancePickers);
