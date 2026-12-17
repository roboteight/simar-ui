import { register } from '../core.js';

// A refreshable list (data-refresh): the visible Refresh key (data-refresh-key) is the real control; pulling the body
// down from the top on a touch screen does the same and is only a convenience. The page does the loading: listen for
// "refresh" on the element, call event.detail.wait() if it will finish later, then event.detail.done("message") (or
// done() for "Updated at ..."). While it works the status says "Refreshing..." and the body is aria-busy. A press during
// a refresh is ignored. Without script the bar is hidden and the content is just a list.
const enhanceRefresh = (claim) => {
  for (const root of claim('[data-refresh]')) {
    const key = root.querySelector('[data-refresh-key]');
    const body = root.querySelector('.refresh__body');
    const status = root.querySelector('.refresh__status');
    if (!key || !body || !status) continue;
    root.classList.add('is-enhanced');
    let busy = false;
    const finish = (message) => {
      busy = false;
      body.removeAttribute('aria-busy');
      status.textContent = message || `Updated at ${new Date().toLocaleTimeString(document.documentElement.lang || undefined, { hour: 'numeric', minute: '2-digit' })}`;
    };
    const start = () => {
      if (busy) return;
      busy = true;
      body.setAttribute('aria-busy', 'true');
      status.textContent = 'Refreshing...';
      let waiting = false;
      root.dispatchEvent(new CustomEvent('refresh', { bubbles: true, detail: { wait: () => { waiting = true; }, done: finish } }));
      if (!waiting) finish();
    };
    key.addEventListener('click', start);

    let from = null;
    let pull = 0;
    const settle = () => { body.classList.remove('is-pulling'); body.style.setProperty('--pull', '0px'); };
    body.addEventListener('touchstart', (e) => { from = body.scrollTop === 0 && e.touches.length === 1 ? e.touches[0].clientY : null; pull = 0; }, { passive: true });
    body.addEventListener('touchmove', (e) => {
      if (from === null) return;
      const dy = e.touches[0].clientY - from;
      if (dy <= 0 || body.scrollTop > 0) { from = null; settle(); return; }
      pull = Math.min(dy * 0.5, 72);
      body.classList.add('is-pulling');
      body.style.setProperty('--pull', `${pull}px`);
    }, { passive: true });
    const release = () => {
      const pulled = pull;
      from = null;
      pull = 0;
      settle();
      if (pulled >= 56) start();
    };
    body.addEventListener('touchend', release);
    body.addEventListener('touchcancel', release);
  }
};

register('refresh', enhanceRefresh);
