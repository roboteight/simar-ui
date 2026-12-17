import { el, icon, register } from '../core.js';

// Validation. <form data-validate> swaps the browser's pop-up bubbles for messages in the page:
// words with an icon under each field, linked to it with aria-describedby and aria-invalid, a
// summary announced at the top, and focus sent to the first problem (WCAG 3.3.1 and 3.3.3). The
// text is the control's data-error, or the browser's own validationMessage. Without JavaScript
// the browser's native validation still applies.
const CHECKABLE = 'input:not([type="hidden"]):not([type="submit"]):not([type="reset"]):not([type="button"]):not([type="image"]):not([type="radio"]), select, textarea';

let errorCount = 0;

const enhanceForms = (claim) => {
  for (const form of claim('form[data-validate]')) {
    form.noValidate = true;
    let summary = form.querySelector('.form__summary');
    if (!summary) {
      summary = el('div', 'form__summary');
      summary.hidden = true;
      summary.setAttribute('role', 'alert');
      summary.tabIndex = -1;
      form.prepend(summary);
    }

    const nameOf = (control) => control.labels?.[0]?.textContent.replace(/\s+/g, ' ').trim() || control.getAttribute('aria-label') || control.name;

    const errorNode = (control) => {
      if (!control.id) control.id = `simar-field-${++errorCount}`;
      let node = document.getElementById(`${control.id}-error`);
      if (!node) {
        node = el('p', 'field__error');
        node.id = `${control.id}-error`;
        node.hidden = true;
        node.innerHTML = `${icon('circle-alert')}<span></span>`;
        const check = !control.closest('.field') && control.closest('.check');
        if (check) check.after(node);
        else (control.closest('.field') ?? control.parentElement).append(node);
      }
      return node;
    };

    const setError = (control, message) => {
      const node = errorNode(control);
      const ids = (control.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== node.id);
      if (message) {
        node.querySelector('span').textContent = message;
        node.hidden = false;
        control.setAttribute('aria-invalid', 'true');
        control.setAttribute('aria-describedby', [...ids, node.id].join(' '));
      } else {
        node.hidden = true;
        control.removeAttribute('aria-invalid');
        if (ids.length) control.setAttribute('aria-describedby', ids.join(' '));
        else control.removeAttribute('aria-describedby');
      }
    };

    const check = (control) => {
      setError(control, control.validity.valid ? '' : control.dataset.error || control.validationMessage);
      return control.validity.valid;
    };

    const controls = () => [...form.elements].filter((c) => c.matches(CHECKABLE) && c.willValidate);

    const refreshSummary = () => {
      const bad = controls().filter((c) => !c.validity.valid && c.getAttribute('aria-invalid') === 'true');
      if (!bad.length) { summary.hidden = true; summary.textContent = ''; return; }
      summary.textContent = `${bad.length} ${bad.length === 1 ? 'field needs' : 'fields need'} attention: ${bad.map(nameOf).join(', ')}.`;
      summary.hidden = false;
    };

    form.addEventListener('submit', (e) => {
      const bad = controls().filter((c) => !check(c));
      if (!bad.length) { summary.hidden = true; return; }
      e.preventDefault();
      refreshSummary();
      bad[0].focus();
    });
    form.addEventListener('change', (e) => { if (e.target.matches?.(CHECKABLE)) { check(e.target); refreshSummary(); } });
    // while fixing a field that is flagged, clear the flag as soon as it is valid
    form.addEventListener('input', (e) => {
      if (e.target.matches?.(CHECKABLE) && e.target.getAttribute('aria-invalid') === 'true') { check(e.target); refreshSummary(); }
    });
    form.addEventListener('reset', () => { controls().forEach((c) => setError(c, '')); summary.hidden = true; });
  }
};

register('form', enhanceForms);
