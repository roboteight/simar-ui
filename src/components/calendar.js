import { el, num, pad, icon, enhanceTooltips, tipState, register } from '../core.js';

// Calendar: month grids shown in the page for picking one day, with optional events.
// A native <input type="date"> stays the source of truth, so typing, min/max and form submission all work
// without the script, and the events are a plain list of <time datetime> items that reads fine on its own.
// The grid follows the date picker pattern of the WAI-ARIA Authoring Practices: one day is tabbable, the arrow
// keys move between days, Home and End go to the week's ends, Page Up and Page Down change the month, and Shift
// with Page Up or Page Down changes the year. Days are native buttons; the chosen day is aria-pressed, today is
// aria-current="date", and a day's events are counted in its name. Picking a day with events opens a native
// modal <dialog> listing them, which a Show key under the grid reopens.
// In the dialog, data-event-check gives each event a checkbox (its state kept on the list item as data-checked)
// and data-event-delete a Delete key, which fires a cancelable calendar:delete event and then removes the item.
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const parseISO = (text) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? '')) return null;
  const [y, m, d] = text.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const monthStart = (d, offset = 0) => new Date(d.getFullYear(), d.getMonth() + offset, 1);

// The same day in another month, kept inside that month (31 January plus a month is 28 or 29 February).
const shiftMonths = (d, n) => {
  const last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
};

const plural = (n) => `${n} ${n === 1 ? 'event' : 'events'}`;

let calendars = 0;

const enhanceCalendars = (claim) => {
  for (const root of claim('[data-calendar]')) {
    const input = root.querySelector('input[type="date"]');
    if (!input) continue;
    const index = calendars++;
    const months = Math.max(1, num(root.dataset.months, 1));
    const firstDay = num(root.dataset.firstDay, 0);
    const minDate = parseISO(input.min);
    const maxDate = parseISO(input.max);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const lang = document.documentElement.lang || undefined;
    const monthName = new Intl.DateTimeFormat(lang, { month: 'long', year: 'numeric' });
    const weekday = new Intl.DateTimeFormat(lang, { weekday: 'short' });
    const fullDate = new Intl.DateTimeFormat(lang, { dateStyle: 'full' });
    const list = root.querySelector('.calendar__events');
    const canCheck = root.hasAttribute('data-event-check');
    const canDelete = root.hasAttribute('data-event-delete');

    const inBounds = (d) => (!minDate || d >= minDate) && (!maxDate || d <= maxDate);
    const clamp = (d) => (minDate && d < minDate ? minDate : maxDate && d > maxDate ? maxDate : d);

    // Events by day, read from the list. The list stays the source: add or remove an item and the grid follows.
    let events = new Map();
    const readEvents = () => {
      events = new Map();
      for (const item of list?.querySelectorAll(':scope > li') ?? []) {
        const key = item.querySelector('time[datetime]')?.getAttribute('datetime').slice(0, 10);
        if (!parseISO(key)) continue;
        if (!events.has(key)) events.set(key, []);
        events.get(key).push(item);
      }
      // Sorted by time, so the dialog reads in order however the list was written.
      for (const items of events.values()) items.sort((a, b) => a.querySelector('time').getAttribute('datetime').localeCompare(b.querySelector('time').getAttribute('datetime')));
    };

    let chosen = parseISO(input.value);
    let view = monthStart(chosen ?? clamp(today));

    root.classList.add('is-enhanced');
    const cal = el('div', 'calendar__cal cal', root);
    const body = el('div', 'cal__months', cal);
    // One status for the months shown, so Previous and Next are heard.
    const shown = el('span', 'visually-hidden', cal);
    shown.setAttribute('aria-live', 'polite');

    let note = null;
    let dialog = null;
    let dialogList = null;
    let dialogTitle = null;
    let dialogStatus = null;
    if (list) {
      list.hidden = true;
      note = el('div', 'calendar__note', cal);
      note.setAttribute('role', 'status');
      dialog = el('dialog', 'sheet calendar__dialog', root);
      dialog.setAttribute('closedby', 'any');
      dialog.setAttribute('aria-labelledby', `calendar-${index}-title`);
      // No <form method="dialog"> here: the calendar is often inside a form already, and forms can't nest.
      // Focus starts on the heading, so the day and its count are read first and one Esc closes it.
      dialog.innerHTML = `<div class="calendar__sheet"><header class="sheet__head"><h2 id="calendar-${index}-title" tabindex="-1" autofocus>Events</h2>
        <span class="well"><button type="button" class="key key--sq" data-close aria-label="Close">${icon('x')}</button></span></header>
        <ul class="calendar__list" role="list"></ul><p class="visually-hidden" role="status"></p>
        <footer class="sheet__actions"><span class="well"><button type="button" class="key key--accent" data-close>Done</button></span></footer></div>`;
      dialogList = dialog.querySelector('.calendar__list');
      dialogStatus = dialog.querySelector('[role="status"]');
      dialogTitle = dialog.querySelector('h2');
      dialog.addEventListener('click', (e) => {
        // A click on a close key, or on the backdrop (the dialog box itself has no padding).
        if (e.target.closest('[data-close]') || e.target === dialog) dialog.close();
      });
    }

    const day = (d) => {
      const key = iso(d);
      const count = events.get(key)?.length ?? 0;
      const isChosen = chosen && +d === +chosen;
      const classes = ['day', isChosen && 'is-start is-end', +d === +today && 'is-today', count && 'has-events'].filter(Boolean).join(' ');
      return `<button type="button" class="${classes}" data-date="${key}" tabindex="-1" aria-pressed="${Boolean(isChosen)}"${
        +d === +today ? ' aria-current="date"' : ''}${count ? ` data-events="${count}"` : ''} aria-label="${fullDate.format(d)}${
        count ? `, ${plural(count)}` : ''}"${inBounds(d) ? '' : ' disabled'}>${d.getDate()}</button>`;
    };

    const nav = (dir) => {
      const off = dir < 0 ? minDate && view <= monthStart(minDate) : maxDate && monthStart(view, months - 1) >= monthStart(maxDate);
      return `<span class="well"><button type="button" class="key key--sq" data-nav="${dir}" aria-label="${dir < 0 ? 'Previous' : 'Next'} month"
        aria-disabled="${Boolean(off)}">${icon(dir < 0 ? 'chevron-left' : 'chevron-right')}</button></span>`;
    };

    const cell = (key) => key && body.querySelector(`[data-date="${key}"]:not(:disabled)`);

    let tips = [];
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
        for (let n = 1; n <= length; n++) cells += day(new Date(first.getFullYear(), first.getMonth(), n));
        const title = monthName.format(first);
        parts.push(`<div class="cal__month"><div class="cal__head">${m === 0 ? nav(-1) : '<span></span>'}
          <span class="cal__title">${title}</span>${m === months - 1 ? nav(1) : '<span></span>'}</div>
          <div class="cal__grid" role="group" aria-label="${title}">${cells}</div></div>`);
      }
      body.innerHTML = parts.join('');
      const span = months === 1 ? monthName.format(view) : `${monthName.format(view)} to ${monthName.format(monthStart(view, months - 1))}`;
      if (shown.textContent !== span) shown.textContent = span;
      // The keys were rebuilt, so their tooltips are too.
      for (const old of tips) {
        if (tipState.showing === old) tipState.showing = null;
        old.remove();
      }
      tips = enhanceTooltips(body);
      // One day is tabbable: the focused one, else the chosen day, today, or the first open day shown.
      const target = cell(focusKey) ?? cell(chosen && iso(chosen)) ?? cell(iso(today)) ?? body.querySelector('.day:not(:disabled)');
      if (target) {
        target.tabIndex = 0;
        if (focusKey) target.focus();
      }
    };

    // Under the grid: how many events the chosen day holds, with a key to list them.
    const showNote = () => {
      if (!note) return;
      const items = chosen ? events.get(iso(chosen)) ?? [] : [];
      note.replaceChildren();
      if (!chosen) return;
      const when = fullDate.format(chosen);
      if (!items.length) {
        el('p', 'calendar__note-text', note).textContent = `No events on ${when}.`;
        return;
      }
      el('p', 'calendar__note-text', note).textContent = `${plural(items.length)} on ${when}.`;
      const well = el('span', 'well', note);
      const key = el('button', 'key', well);
      key.type = 'button';
      key.dataset.showEvents = '';
      key.textContent = `Show ${plural(items.length)}`;
    };

    // One event in the dialog: its own words, with a checkbox (the words are its label) and a Delete key if asked for.
    const BOX = `<span class="well"><input type="checkbox"><span class="key key--box">${icon('check')}${icon('minus')}</span></span>`;
    const words = (item) => item.textContent.replace(/\s+/g, ' ').trim();
    const eventRow = (item) => {
      const row = el('li', 'calendar__event');
      row.source = item;
      const body = el(canCheck ? 'label' : 'div', canCheck ? 'check calendar__event-body' : 'calendar__event-body', row);
      if (canCheck) {
        body.innerHTML = BOX;
        const box = body.querySelector('input');
        box.checked = item.hasAttribute('data-checked');
        box.addEventListener('change', () => item.toggleAttribute('data-checked', box.checked));
      }
      el('span', 'calendar__event-text', body).innerHTML = item.innerHTML;
      if (canDelete) {
        const well = el('span', 'well', row);
        const key = el('button', 'key key--sq calendar__event-delete', well);
        key.type = 'button';
        key.setAttribute('aria-label', `Delete ${words(item)}`);
        key.dataset.tooltip = 'Delete';
        key.innerHTML = icon('trash');
      }
      return row;
    };

    const titleDialog = (count) => { dialogTitle.textContent = `${fullDate.format(chosen)}: ${plural(count)}`; };

    let rowTips = [];
    const openDialog = () => {
      const items = chosen && events.get(iso(chosen));
      if (!dialog || !items?.length) return;
      titleDialog(items.length);
      dialogStatus.textContent = '';
      for (const old of rowTips) {
        if (tipState.showing === old) tipState.showing = null;
        old.remove();
      }
      dialogList.replaceChildren(...items.map(eventRow));
      rowTips = enhanceTooltips(dialogList);
      dialog.showModal();
    };

    // Delete: the page may cancel it (to confirm first, or to delete on a server), else the item goes from the
    // list, and focus moves to the next event's Delete key, the one before, or the heading when none are left.
    dialog?.addEventListener('click', (e) => {
      const key = e.target.closest('.calendar__event-delete');
      if (!key) return;
      const row = key.closest('.calendar__event');
      const item = row.source;
      const go = root.dispatchEvent(new CustomEvent('calendar:delete', { bubbles: true, cancelable: true, detail: { item, date: iso(chosen) } }));
      if (!go) return;
      const next = row.nextElementSibling ?? row.previousElementSibling;
      const name = words(item);
      if (tipState.showing?.matches(':popover-open')) tipState.showing.hidePopover();
      row.remove();
      item.remove();
      if (!dialogList.children.length) {
        dialog.close();
        return;
      }
      titleDialog(dialogList.children.length);
      dialogStatus.textContent = `Deleted ${name}.`;
      (next?.querySelector('.calendar__event-delete') ?? dialogTitle).focus();
    });

    // Back on the chosen day when the dialog closes, even if the grid was redrawn while it was open.
    dialog?.addEventListener('close', () => setTimeout(() => {
      if (!root.contains(document.activeElement) || document.activeElement === dialog) cell(chosen && iso(chosen))?.focus();
    }));

    const write = (d) => {
      chosen = d;
      input.value = iso(d);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };

    cal.addEventListener('click', (e) => {
      const key = e.target.closest('[data-nav]');
      if (key) {
        if (key.getAttribute('aria-disabled') === 'true') return;
        view = monthStart(view, +key.dataset.nav);
        render();
        body.querySelector(`[data-nav="${key.dataset.nav}"]`)?.focus();
        return;
      }
      if (e.target.closest('[data-show-events]')) {
        openDialog();
        return;
      }
      const button = e.target.closest('.day');
      if (!button || button.disabled) return;
      write(parseISO(button.dataset.date));
      render(button.dataset.date);
      showNote();
      openDialog();
    });

    body.addEventListener('keydown', (e) => {
      const button = e.target.closest('.day');
      if (!button) return;
      const d = parseISO(button.dataset.date);
      const offset = (d.getDay() - firstDay + 7) % 7;
      const years = e.shiftKey ? 12 : 1;
      const moves = {
        ArrowLeft: addDays(d, -1),
        ArrowRight: addDays(d, 1),
        ArrowUp: addDays(d, -7),
        ArrowDown: addDays(d, 7),
        Home: addDays(d, -offset),
        End: addDays(d, 6 - offset),
        PageUp: shiftMonths(d, -years),
        PageDown: shiftMonths(d, years),
      };
      const target = moves[e.key];
      if (!target) return;
      e.preventDefault();
      // At min or max, stop at the last day that can be picked.
      const land = clamp(target);
      if (+land === +d) return;
      if (land < view) view = monthStart(land);
      else if (land >= monthStart(view, months)) view = monthStart(land, 1 - months);
      render(iso(land));
    });

    // Typing in the field, or a script setting it, moves the grid to match.
    const read = () => {
      const typed = parseISO(input.value);
      if (typed && chosen && +typed === +chosen) return;
      chosen = typed;
      if (typed && (typed < view || typed >= monthStart(view, months))) view = monthStart(typed);
      render();
      showNote();
    };
    input.addEventListener('input', read);
    input.addEventListener('change', read);

    if (list) {
      new MutationObserver(() => {
        readEvents();
        const focused = body.contains(document.activeElement) ? document.activeElement : null;
        render(focused?.dataset.date);
        if (focused?.dataset.nav) body.querySelector(`[data-nav="${focused.dataset.nav}"]`)?.focus();
        showNote();
      }).observe(list, { childList: true, subtree: true, characterData: true, attributes: true });
    }

    readEvents();
    render();
    showNote();
  }
};

register('calendar', enhanceCalendars);
