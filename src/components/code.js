import { el, icon, register } from '../core.js';

// The Clipboard API needs a secure context and permission; fall back to a hidden textarea and
// the older copy command where it refuses.
const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* fall through */ }
  const area = el('textarea', '', document.body);
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  area.select();
  try {
    return document.execCommand('copy');
  } finally {
    area.remove();
  }
};

// .code blocks get an icon-only copy button (leave it off with data-nocopy).
const enhanceCode = (claim) => {
  for (const block of claim('.code')) {
    const body = block.querySelector('.code__body');
    const pre = block.querySelector('pre');
    if (!body || !pre) continue;

    // Line numbers: one span per line, with the newlines kept between them so the text is unchanged.
    const code = pre.querySelector('code');
    if (code && !block.hasAttribute('data-nolines') && !code.querySelector('.code__line')) {
      const lines = code.textContent.split('\n');
      if (lines.length > 1) {
        code.replaceChildren(...lines.flatMap((text, i) => {
          const line = el('span', 'code__line');
          line.textContent = text;
          return i < lines.length - 1 ? [line, document.createTextNode('\n')] : [line];
        }));
        pre.style.setProperty('--code-gutter', `${String(lines.length).length}ch`);
      }
    }

    if (block.hasAttribute('data-nocopy')) continue;

    const button = el('button', 'code__copy', body);
    button.type = 'button';
    button.setAttribute('aria-label', 'Copy code');
    button.dataset.tooltip = 'Copy code';
    const status = el('span', 'code__status', body);
    status.setAttribute('role', 'status');

    const show = (name) => { button.innerHTML = icon(name); };
    show('copy');
    button.addEventListener('click', async () => {
      const ok = await copyText(pre.textContent);
      status.textContent = ok ? 'Copied' : 'Press Command or Control C to copy';
      if (!ok) return;
      show('check');
      setTimeout(() => { show('copy'); status.textContent = ''; }, 1500);
    });
  }
};

register('code', enhanceCode);
