import { icon, register } from '../core.js';

// Password reveal: toggles the field between password and text. aria-pressed and the label say which.
const enhanceReveal = (claim) => {
  for (const button of claim('[data-reveal]')) {
    const input = document.getElementById(button.getAttribute('aria-controls'));
    if (!input) continue;
    button.closest('.input-reveal')?.classList.add('is-enhanced');
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.setAttribute('aria-pressed', String(show));
      button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      button.innerHTML = icon(show ? 'eye-off' : 'eye');
    });
  }
};

register('reveal', enhanceReveal);
