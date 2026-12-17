import { icon, register } from '../core.js';

// A gallery (.gallery): each thumbnail is a link to the full picture, so with no script it opens the picture. This
// opens it in a modal <dialog> instead (native showModal: focus is held inside, Esc closes), with the caption
// (data-caption), Previous and Next keys that wrap round (also the Left and Right arrow keys), a Close key and a
// polite "Photo 2 of 4" status that speaks only when the person moves on. Closing puts focus back on the thumbnail
// of the photo last shown. One dialog per gallery, built here and kept in the page from the start.
const enhanceGalleries = (claim) => {
  const key = (label, icon) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'key key--sq';
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#i-${icon}"/></svg>`;
    return button;
  };
  // A scrolling gallery (.carousel[data-gallery]) uses the same dialog; its track is claimed here, since the carousel
  // script has already claimed the carousel itself.
  for (const root of claim('.gallery, .carousel[data-gallery] .carousel__track')) {
    const links = [...root.querySelectorAll('.gallery__link')];
    const host = root.closest('.carousel') ?? root;
    if (!links.length || typeof HTMLDialogElement === 'undefined') continue;
    const dialog = document.createElement('dialog');
    dialog.className = 'sheet sheet--photo';
    dialog.setAttribute('aria-label', host.getAttribute('aria-label') || 'Photos');
    const box = document.createElement('div');
    box.className = 'photo';
    const bar = document.createElement('div');
    bar.className = 'photo__bar';
    const close = key('Close', 'x');
    const nav = document.createElement('div');
    nav.className = 'photo__nav';
    const prev = key('Previous photo', 'chevron-left');
    const next = key('Next photo', 'chevron-right');
    const count = document.createElement('p');
    count.className = 'photo__count';
    count.setAttribute('role', 'status');
    nav.append(prev, count, next);
    bar.append(close, nav);
    const figure = document.createElement('figure');
    figure.className = 'photo__figure';
    const image = document.createElement('img');
    image.className = 'photo__image';
    const caption = document.createElement('figcaption');
    caption.className = 'photo__caption';
    figure.append(image, caption);
    box.append(bar, figure);
    dialog.append(box);
    host.after(dialog);

    let index = 0;
    const show = (i) => {
      index = (i + links.length) % links.length;
      const link = links[index];
      image.src = link.href;
      image.alt = link.querySelector('img')?.alt ?? '';
      caption.textContent = link.dataset.caption ?? '';
      prev.disabled = next.disabled = links.length < 2;
      // Set quietly before the dialog opens; a change after that is read out.
      count.textContent = `Photo ${index + 1} of ${links.length}`;
    };
    links.forEach((link, i) => link.addEventListener('click', (e) => {
      e.preventDefault();
      show(i);
      dialog.showModal();
    }));
    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || links.length < 2) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
    });
    // The dialog box has no padding of its own around the content, so a click straight on it hit the backdrop.
    dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => links[index].focus());
  }
};

register('gallery', enhanceGalleries);
