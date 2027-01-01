import { num, register } from '../core.js';

// D-pad: a round pad of four arrow buttons that moves something else on the page. It holds no value and has no opinion
// about what moves; listen for its events:
//   dpad:move  { x, y, source }  how far to move, in CSS px (right and down are positive). source is "key" for one
//                                press of an arrow (data-distance px, 40 by default) or "slide" while a finger slides
//   dpad:center { source }       the optional middle key was pressed: put the thing back where it started
//   dpad:end   { source }        that press or slide is over: the time to save, or to announce where things ended up
// The middle key is one more button, data-direction="center". Leave it out and the middle only slides.
// Sliding works like a trackpad: it starts anywhere on the pad, follows the finger, and goes further when it is quick.
// Dragging is never required (WCAG 2.5.7): each arrow is a native button with its own name, and the arrow keys work
// while any of them has focus. A press counts when it is let go, so sliding away from an arrow doesn't trigger it.
const DIRECTIONS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };
const SLOP = 5; // px a finger may wander and still be pressing, not sliding

const enhanceDpads = (claim) => {
  for (const root of claim('[data-dpad]')) {
    const distance = num(root.dataset.distance ?? '', 40);
    const send = (type, detail) => root.dispatchEvent(new CustomEvent(`dpad:${type}`, { bubbles: true, detail }));
    const buttonFor = (direction) => root.querySelector(`[data-direction="${direction}"]`);

    const press = (button) => {
      const direction = button?.dataset.direction;
      if (!button || button.disabled || (direction !== 'center' && !DIRECTIONS[direction])) return;
      if (direction === 'center') send('center', { source: 'key' });
      else {
        const [x, y] = DIRECTIONS[direction];
        send('move', { x: x * distance, y: y * distance, source: 'key' });
      }
      send('end', { source: 'key' });
    };

    // The thumb mark follows the finger as far as the rim. It is decoration, drawn by the stylesheet from --x and --y.
    const mark = (e) => {
      const box = root.getBoundingClientRect();
      const x = e ? ((e.clientX - box.left) / box.width - 0.5) * 2 : 0;
      const y = e ? ((e.clientY - box.top) / box.height - 0.5) * 2 : 0;
      const reach = Math.max(1, Math.hypot(x, y));
      root.style.setProperty('--x', x / reach);
      root.style.setProperty('--y', y / reach);
      root.classList.toggle('is-sliding', Boolean(e));
    };

    let slide = null;
    let handled = -Infinity; // when a pointer press was last dealt with, so the click that follows it isn't a second one

    // Otherwise a phone holds back the first few pixels of a slide while it decides whether it is a tap.
    root.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('contextmenu', (e) => { if (slide) e.preventDefault(); });

    root.addEventListener('pointerdown', (e) => {
      if (slide || e.button !== 0) return;
      slide = { id: e.pointerId, button: e.target.closest('[data-direction]'), x: e.clientX, y: e.clientY, at: e.timeStamp, far: 0, moving: false };
      root.setPointerCapture(e.pointerId);
    });
    root.addEventListener('pointermove', (e) => {
      if (e.pointerId !== slide?.id) return;
      const x = e.clientX - slide.x;
      const y = e.clientY - slide.y;
      const length = Math.hypot(x, y);
      if (!length) return;
      slide.far += length;
      const speed = length / Math.max(4, e.timeStamp - slide.at);
      Object.assign(slide, { x: e.clientX, y: e.clientY, at: e.timeStamp });
      slide.moving ||= slide.far > SLOP;
      if (!slide.moving) return;
      // A little less than the finger when it is slow and careful, up to 2.6 times as far when it is quick.
      const gain = 0.85 + 1.75 * Math.min(1, Math.max(0, (speed - 0.1) / 0.8));
      mark(e);
      send('move', { x: x * gain, y: y * gain, source: 'slide' });
    });
    const release = (e) => {
      if (e.pointerId !== slide?.id) return;
      const { button, moving } = slide;
      slide = null;
      mark();
      handled = e.timeStamp;
      if (moving) send('end', { source: 'slide' });
      else if (e.type === 'pointerup') press(button);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(type, release);

    // The keyboard, a screen reader and switch or voice control press the buttons themselves.
    root.addEventListener('click', (e) => {
      if (e.detail && e.timeStamp - handled < 500) return;
      press(e.target.closest('[data-direction]'));
    });
    root.addEventListener('keydown', (e) => {
      if (!e.key.startsWith('Arrow') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      e.preventDefault(); // or the page scrolls too
      press(buttonFor(e.key.slice(5).toLowerCase()));
    });

    root.classList.add('is-enhanced');
  }
};

register('dpad', enhanceDpads);
