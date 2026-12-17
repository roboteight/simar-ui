import { toast, register } from '../core.js';

const enhanceToastTriggers = (claim) => {
  for (const trigger of claim('[data-toast]')) {
    trigger.addEventListener('click', () => toast(trigger.dataset.toast, {
      variant: trigger.dataset.toastVariant,
      title: trigger.dataset.toastTitle,
      duration: trigger.dataset.duration === undefined ? undefined : +trigger.dataset.duration,
    }));
  }
};

register('toast', enhanceToastTriggers);
