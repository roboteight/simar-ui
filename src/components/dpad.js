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
// The first few pixels could be a tap or a slide. They are kept until it is clear which, and then sent, so none are lost.
// Extras, each off unless asked for:
//   diagonal keys                 data-direction="up-right", "down-right", "down-left" and "up-left" move both ways at once
//   data-repeat (or ="120")       holding an arrow with a finger or the mouse repeats it, every so many ms
//   data-joystick (or ="240")     the thumb keeps things moving while it is held off center, faster toward the rim,
//                                 where it goes this many px a second (the moves have the source "slide")
const DIRECTIONS = {
  up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0],
  'up-right': [1, -1], 'down-right': [1, 1], 'down-left': [-1, 1], 'up-left': [-1, -1],
};
const SLOP = 5; // px a finger may wander and still be pressing, not sliding
const TAP = 260; // ms: after this, even a tiny slide is a slide and not a tap
const TINY = 2; // px: less than this is a finger resting, not sliding
const HOLD = 400; // ms before a press counts as held
const REST = 0.15; // how far off center, of the way to the rim, the joystick has to be to move anything

const enhanceDpads = (claim) => {
  for (const root of claim('[data-dpad]')) {
    const distance = num(root.dataset.distance ?? '', 40);
    const repeat = 'repeat' in root.dataset ? Math.max(50, num(root.dataset.repeat, 120)) : 0;
    const joystick = 'joystick' in root.dataset ? num(root.dataset.joystick, 240) : 0;
    const send = (type, detail) => root.dispatchEvent(new CustomEvent(`dpad:${type}`, { bubbles: true, detail }));
    const buttonFor = (direction) => root.querySelector(`[data-direction="${direction}"]`);

    // One step, or the middle key. False when there is nothing there to press.
    const step = (button) => {
      const direction = button?.dataset.direction;
      if (!button || button.disabled || (direction !== 'center' && !DIRECTIONS[direction])) return false;
      if (direction === 'center') send('center', { source: 'key' });
      else {
        const [x, y] = DIRECTIONS[direction];
        send('move', { x: x * distance, y: y * distance, source: 'key' });
      }
      return true;
    };
    const press = (button) => { if (step(button)) send('end', { source: 'key' }); };

    // Where a point is on the pad: 0, 0 in the middle and never further out than 1, the rim.
    const offset = (clientX, clientY) => {
      const box = root.getBoundingClientRect();
      const x = ((clientX - box.left) / box.width - 0.5) * 2;
      const y = ((clientY - box.top) / box.height - 0.5) * 2;
      const reach = Math.max(1, Math.hypot(x, y));
      return [x / reach, y / reach];
    };
    // The thumb mark follows the finger as far as the rim. It is decoration, drawn by the stylesheet from --x and --y.
    const mark = (at) => {
      const [x, y] = at ? offset(at.x, at.y) : [0, 0];
      root.style.setProperty('--x', x);
      root.style.setProperty('--y', y);
      root.classList.toggle('is-sliding', Boolean(at));
    };

    let slide = null;
    let handled = -Infinity; // when a pointer press was last dealt with, so the click that follows it isn't a second one

    // Held still: a joystick starts moving, and an arrow that repeats steps until it is let go or switched off.
    let timer = 0;
    const again = () => {
      if (!slide || slide.moving || !root.isConnected || slide.button?.dataset.direction === 'center' || !step(slide.button)) return;
      slide.held = true;
      timer = setTimeout(again, repeat);
    };
    const drive = (from) => {
      slide.moving = true;
      const mine = slide;
      let last = from;
      const frame = (now) => {
        if (slide !== mine || !root.isConnected) return;
        const [x, y] = offset(slide.x, slide.y);
        const far = Math.min(50, Math.max(0, now - last)) / 1000 * joystick; // a stalled page doesn't make it jump
        last = now;
        if (far && Math.hypot(x, y) > REST) send('move', { x: x * far, y: y * far, source: 'slide' });
        requestAnimationFrame(frame);
      };
      mark(slide);
      requestAnimationFrame(frame);
    };

    // Otherwise a phone holds back the first few pixels of a slide while it decides whether it is a tap.
    root.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    root.addEventListener('contextmenu', (e) => { if (slide) e.preventDefault(); });

    // A slow slide of a few pixels, for fine aiming. Where holding an arrow repeats it, holding wins.
    const tiny = (e) => !repeat && !joystick && e.timeStamp - slide.since > TAP && Math.hypot(e.clientX - slide.from[0], e.clientY - slide.from[1]) >= TINY;
    const sendKept = (from) => {
      const [x, y] = from.kept;
      from.kept = [0, 0];
      send('move', { x, y, source: 'slide' });
    };

    root.addEventListener('pointerdown', (e) => {
      if (slide || e.button !== 0) return;
      slide = { id: e.pointerId, button: e.target.closest('[data-direction]'), x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY], at: e.timeStamp, since: e.timeStamp, far: 0, kept: [0, 0], moving: false, held: false };
      root.setPointerCapture(e.pointerId);
      if (joystick) timer = setTimeout(() => { if (slide && !slide.moving) drive(performance.now()); }, HOLD);
      else if (repeat) timer = setTimeout(again, HOLD);
    });
    root.addEventListener('pointermove', (e) => {
      if (e.pointerId !== slide?.id) return;
      const x = e.clientX - slide.x;
      const y = e.clientY - slide.y;
      const length = Math.hypot(x, y);
      if (!length) return;
      // A held finger trembles, so where holding means something only the distance from where it landed counts.
      slide.far = repeat || joystick ? Math.hypot(e.clientX - slide.from[0], e.clientY - slide.from[1]) : slide.far + length;
      const speed = length / Math.max(4, e.timeStamp - slide.at);
      Object.assign(slide, { x: e.clientX, y: e.clientY, at: e.timeStamp });
      if (joystick) {
        if (slide.moving) mark(slide);
        else if (slide.far > SLOP) drive(performance.now());
        return;
      }
      // A little less than the finger when it is slow and careful, up to 2.6 times as far when it is quick.
      const gain = 0.85 + 1.75 * Math.min(1, Math.max(0, (speed - 0.1) / 0.8));
      slide.kept[0] += x * gain;
      slide.kept[1] += y * gain;
      slide.moving ||= slide.far > SLOP || tiny(e);
      if (!slide.moving) return;
      mark(slide);
      sendKept(slide);
    });
    const release = (e) => {
      if (e.pointerId !== slide?.id) return;
      const { button, held } = slide;
      if (!slide.moving && e.type === 'pointerup' && tiny(e)) {
        slide.moving = true;
        sendKept(slide);
      }
      const { moving } = slide;
      slide = null;
      clearTimeout(timer);
      mark();
      handled = e.timeStamp;
      if (moving) send('end', { source: 'slide' });
      else if (held) send('end', { source: 'key' });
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
