import { register } from '../core.js';

// Input chips (a list with data-chips): the Remove key takes the chip out of the page, says so in a status line, and
// moves focus to the next chip's Remove key (else the previous one, else the list). A Remove key that is a submit
// button is left to the form. Delete and Backspace on a focused Remove key do the same. Fires chip:remove.
const enhanceChips = (claim) => {
  for (const list of claim('[data-chips]')) {
    const status = document.createElement('p');
    status.className = 'chips__status';
    status.setAttribute('role', 'status');
    list.after(status);
    const remove = (button) => {
      const chip = button.closest('.chip');
      if (!chip) return;
      const text = chip.querySelector('.chip__text')?.textContent.trim() ?? '';
      const next = chip.nextElementSibling ?? chip.previousElementSibling;
      chip.remove();
      list.dispatchEvent(new CustomEvent('chip:remove', { bubbles: true, detail: { text } }));
      const left = list.querySelectorAll('.chip').length;
      status.textContent = `${text} removed. ${left} left.`;
      if (next) next.querySelector('.chip__remove')?.focus();
      else { list.tabIndex = -1; list.focus(); }
    };
    list.addEventListener('click', (e) => {
      const button = e.target.closest('.chip__remove');
      if (!button || button.type === 'submit') return;
      e.preventDefault();
      remove(button);
    });
    list.addEventListener('keydown', (e) => {
      const button = e.target.closest?.('.chip__remove');
      if (button && button.type !== 'submit' && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); remove(button); }
    });
  }
};

register('chip', enhanceChips);
