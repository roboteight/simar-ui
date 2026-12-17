import { toast, register } from '../core.js';

const enhanceToastTriggers = (claim) => {
  for (const trigger of claim('[data-toast]')) {
    trigger.addEventListener('click', () => toast(trigger.dataset.toast, {
      variant: trigger.dataset.toastVariant,
      title: trigger.dataset.toastTitle,
      duration: trigger.dataset.duration === undefined ? undefined : +trigger.dataset.duration,
      action: trigger.dataset.toastAction,
      // data-toast-action: the action key fires toast:action on the button that showed the toast.
      onAction: () => trigger.dispatchEvent(new CustomEvent('toast:action', { bubbles: true, detail: { action: trigger.dataset.toastAction } })),
    }));
  }
};

register('toast', enhanceToastTriggers);
