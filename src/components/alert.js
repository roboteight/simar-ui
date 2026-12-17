import { closeButton, register } from '../core.js';

const enhanceAlerts = (claim) => {
  for (const alert of claim('.alert[data-dismissible]')) {
    const button = closeButton();
    alert.append(button);
    button.addEventListener('click', () => {
      const stack = alert.closest('.alert-stack') ?? alert.parentElement;
      alert.remove();
      stack.tabIndex = -1; // focus has to go somewhere when the focused button disappears
      stack.focus({ preventScroll: true });
    });
  }
};

register('alert', enhanceAlerts);
