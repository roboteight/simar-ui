import { el, num, pad, icon, enhanceTooltips, tipState, register } from '../core.js';

// Two native date inputs stay the source of truth; the calendar is a popover.
// Dates are handled as local-time Date objects and ISO strings (YYYY-MM-DD).
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseISO = (text) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const [y, m, d] = text.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const monthStart = (d, offset = 0) => new Date(d.getFullYear(), d.getMonth() + offset, 1);

const daysBetween = (a, b) => Math.round((b - a) / 864e5);

let dateRanges = 0;

const enhanceDateRanges = (claim) => {
  for (const root of claim('[data-daterange]')) {
    const index = dateRanges++;
    const [startInput, endInput] = root.querySelectorAll('input[type="date"]');
    const months = num(root.dataset.months, 1);
    const firstDay = num(root.dataset.firstDay, 0);
    const maxSpan = num(root.dataset.maxSpan, Infinity);
    const minDate = parseISO(startInput.min);
    const maxDate = parseISO(endInput.max) ?? parseISO(startInput.max);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const lang = document.documentElement.lang || undefined;
    const monthName = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' });
    const shortDate = new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric' });
    const weekday = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    const fullDate = new Intl.DateTimeFormat(lang, { dateStyle: 'full' });

    let start = parseISO(startInput.value);
    let end = parseISO(endInput.value);
    let pending = Boolean(start && !end);
    let view = monthStart(start ?? (minDate && minDate > today ? minDate : today));

    root.classList.add('is-enhanced');
    const tools = el('div', 'daterange__tools', root);
    const toggleWell = el('span', 'well', tools);
    const toggle = el('button', 'key key--sq', toggleWell);
    toggle.type = 'button';
    toggle.setAttribute('aria-label', 'Choose dates');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.dataset.tooltip = 'Choose dates';
    toggle.innerHTML = icon('calendar');
    const summary = el('output', 'lcd', tools);

    const pop = el('div', 'daterange__pop cal', root);
    pop.id = `daterange-${index}`;
    pop.setAttribute('popover', '');
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', 'Choose dates');
    toggle.setAttribute('popovertarget', pop.id);
    const body = el('div', 'cal__months', pop);
    const foot = el('div', 'cal__foot', pop);
    foot.innerHTML = `<span class="well"><button type="button" class="key" data-clear>Clear</button></span>
      <span class="well"><button type="button" class="key key--accent" data-done>Done</button></span>`;

    const inBounds = (d) => (!minDate || d >= minDate) && (!maxDate || d <= maxDate);
    // While choosing an end date, days past the maximum span are unavailable.
    const allowed = (d) => inBounds(d) && (!pending || d < start || daysBetween(start, d) < maxSpan);

    const describe = () => {
      if (!start) return 'no dates';
      if (!end) return `${shortDate.format(start)} – …`;
      const days = daysBetween(start, end) + 1;
      return `${shortDate.format(start)} – ${shortDate.format(end)} · ${days} ${days === 1 ? 'day' : 'days'}`;
    };

    const writeInputs = () => {
      startInput.value = start ? iso(start) : '';
      endInput.value = end ? iso(end) : '';
      endInput.min = start ? iso(start) : startInput.min;
      summary.value = describe();
      for (const input of [startInput, endInput]) input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    const dayButton = (d) => {
      const isStart = start && +d === +start;
      const isEnd = end && +d === +end;
      const inRange = start && end && d > start && d < end;
      // The ends of a multi-day range sit flush against the band between them.
      const multiDay = start && end && +start !== +end;
      const classes = ['day', isStart && 'is-start', isEnd && 'is-end', inRange && 'is-range',
        isStart && multiDay && 'is-range-start', isEnd && multiDay && 'is-range-end', +d === +today && 'is-today']
        .filter(Boolean)
        .join(' ');
      return `<button type="button" class="${classes}" data-date="${iso(d)}" tabindex="-1"
        aria-pressed="${Boolean(isStart || isEnd)}" aria-label="${fullDate.format(d)}"${allowed(d) ? '' : ' disabled'}>${d.getDate()}</button>`;
    };

    const nav = (dir) => `<span class="well"><button type="button" class="key key--sq" data-nav="${dir}"
      aria-label="${dir < 0 ? 'Previous' : 'Next'} month">${icon(dir < 0 ? 'chevron-left' : 'chevron-right')}</button></span>`;

    const cell = (key) => body.querySelector(`[data-date="${key}"]:not(:disabled)`);

    let navTips = [];
    const render = (focusKey) => {
      const parts = [];
      for (let m = 0; m < months; m++) {
        const first = monthStart(view, m);
        const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
        let cells = '';
        for (let i = 0; i < 7; i++) {
          cells += `<span class="cal__dow" aria-hidden="true">${weekday.format(new Date(2023, 0, 1 + ((firstDay + i) % 7)))}</span>`;
        }
        cells += '<span></span>'.repeat((first.getDay() - firstDay + 7) % 7);
        for (let n = 1; n <= length; n++) cells += dayButton(new Date(first.getFullYear(), first.getMonth(), n));
        const title = monthName.format(first);
        parts.push(`<div class="cal__month"><div class="cal__head">${m === 0 ? nav(-1) : '<span></span>'}
          <span class="cal__title">${title}</span>${m === months - 1 ? nav(1) : '<span></span>'}</div>
          <div class="cal__grid" role="group" aria-label="${title}">${cells}</div></div>`);
      }
      body.innerHTML = parts.join('');
      for (const old of navTips) {
        if (tipState.showing === old) tipState.showing = null;
        old.remove();
      }
      navTips = enhanceTooltips(body);
      // One day is tabbable; the arrow keys move between days.
      const target = cell(focusKey) ?? cell(start && iso(start)) ?? cell(iso(today)) ?? body.querySelector('.day:not(:disabled)');
      if (target) {
        target.tabIndex = 0;
        if (focusKey) target.focus({ preventScroll: true });
      }
    };

    const choose = (d) => {
      if (!pending) {
        start = d;
        end = null;
        pending = true;
      } else if (d < start) {
        start = d;
      } else {
        end = d;
        pending = false;
      }
      writeInputs();
      render(iso(d));
    };

    const readInputs = () => {
      start = parseISO(startInput.value);
      end = parseISO(endInput.value);
      if (start && end && end < start) end = start;
      if (start && end && daysBetween(start, end) >= maxSpan) end = addDays(start, maxSpan - 1);
      pending = Boolean(start && !end);
      // Show the corrected value if typing produced an end before the start or past the span.
      if (end && endInput.value !== iso(end)) endInput.value = iso(end);
      endInput.min = start ? iso(start) : startInput.min;
      if (start) view = monthStart(start);
      summary.value = describe();
      render();
    };
    startInput.addEventListener('input', readInputs);
    endInput.addEventListener('input', readInputs);

    pop.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.nav) {
        view = monthStart(view, +button.dataset.nav);
        render();
        pop.querySelector(`[data-nav="${button.dataset.nav}"]`)?.focus();
      } else if (button.classList.contains('day')) {
        choose(parseISO(button.dataset.date));
      } else if ('clear' in button.dataset) {
        start = end = null;
        pending = false;
        writeInputs();
        render();
      } else if ('done' in button.dataset) {
        pop.hidePopover();
      }
    });

    const clearPreview = () => body.querySelectorAll('.is-preview').forEach((node) => node.classList.remove('is-preview'));
    body.addEventListener('pointerover', (e) => {
      clearPreview();
      const button = e.target.closest('.day');
      if (!pending || !button) return;
      const hover = parseISO(button.dataset.date);
      for (const day of body.querySelectorAll('.day')) {
        const d = parseISO(day.dataset.date);
        if (d > start && d <= hover) day.classList.add('is-preview');
      }
    });
    body.addEventListener('pointerleave', clearPreview);

    body.addEventListener('keydown', (e) => {
      const button = e.target.closest('.day');
      if (!button) return;
      const d = parseISO(button.dataset.date);
      const offset = (d.getDay() - firstDay + 7) % 7;
      const moves = {
        ArrowLeft: addDays(d, -1),
        ArrowRight: addDays(d, 1),
        ArrowUp: addDays(d, -7),
        ArrowDown: addDays(d, 7),
        PageUp: new Date(d.getFullYear(), d.getMonth() - 1, d.getDate()),
        PageDown: new Date(d.getFullYear(), d.getMonth() + 1, d.getDate()),
        Home: addDays(d, -offset),
        End: addDays(d, 6 - offset),
      };
      const next = moves[e.key];
      if (!next) return;
      e.preventDefault();
      if (!allowed(next)) return;
      if (next < view) view = monthStart(next);
      else if (next >= monthStart(view, months)) view = monthStart(next, 1 - months);
      render(iso(next));
    });

    // The popover is fixed to the viewport, so keep it beneath its component as the page moves.
    const place = () => {
      if (!pop.matches(':popover-open')) return;
      const anchor = root.getBoundingClientRect();
      const size = pop.getBoundingClientRect();
      pop.style.top = `${Math.max(8, Math.min(anchor.bottom + 8, innerHeight - size.height - 8))}px`;
      pop.style.left = `${Math.max(8, Math.min(anchor.left, innerWidth - size.width - 8))}px`;
    };
    pop.addEventListener('toggle', (e) => {
      toggle.setAttribute('aria-expanded', String(e.newState === 'open'));
      if (e.newState !== 'open') return;
      view = monthStart(start ?? (minDate && minDate > today ? minDate : today));
      render(start ? iso(start) : iso(today));
      place();
    });
    addEventListener('scroll', place, { passive: true });
    addEventListener('resize', place);

    summary.value = describe();
    render();
  }
};

register('daterange', enhanceDateRanges);
