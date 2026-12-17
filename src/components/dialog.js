import { register } from '../core.js';

// <button command="show-modal" commandfor="id"> opens a dialog natively where supported;
// data-dialog-open covers browsers without invoker commands. <output for="id"> shows how
// the dialog was closed.
const enhanceDialogs = (claim) => {
  if (!('command' in HTMLButtonElement.prototype)) {
    for (const trigger of claim('[data-dialog-open]')) {
      trigger.addEventListener('click', () => document.getElementById(trigger.dataset.dialogOpen).showModal());
    }
  }

  for (const dialog of claim('dialog')) {
    const out = dialog.id && document.querySelector(`output[for="${dialog.id}"]`);
    // The dialog box has no padding, so a click that lands on it directly hit the backdrop.
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close('dismissed');
    });
    dialog.addEventListener('cancel', () => { dialog.returnValue = 'dismissed'; });
    dialog.addEventListener('close', () => {
      if (!out) return;
      // Esc straight after opening closes it without a cancel event (browsers only send one once you have
      // interacted with the dialog), so no button ever set a value: that is a dismissal too.
      const how = dialog.returnValue || 'dismissed';
      const form = dialog.querySelector('form');
      const values = form && !['', 'cancel', 'dismissed'].includes(how) ? [...new FormData(form).values()] : [];
      out.value = values.length ? `${how}: ${values.join(', ')}` : how;
    });
  }
};

register('dialog', enhanceDialogs);
