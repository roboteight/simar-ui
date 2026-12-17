import { register } from '../core.js';

// A frame (an iframe, embed or object) takes keyboard focus as a tab stop, but once focus is inside the frame's
// own page nothing in this page's CSS can tell (:focus, :focus-within and :focus-visible are all false on it), so
// the frame would show no focus ring. Mark the embed while its frame is the active element, and the CSS draws it.
const enhanceEmbeds = (claim) => {
  for (const embed of claim('.embed')) {
    const frame = embed.querySelector(':scope > iframe, :scope > embed, :scope > object');
    if (!frame) continue;
    const sync = () => embed.classList.toggle('is-focused', document.activeElement === frame);
    addEventListener('blur', () => setTimeout(sync));
    addEventListener('focus', sync);
    document.addEventListener('focusin', sync);
    frame.addEventListener('focus', sync);
    frame.addEventListener('blur', sync);
  }
};

register('embed', enhanceEmbeds);
