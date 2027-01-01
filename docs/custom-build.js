// Docs page only: the Custom build form. It joins the core with the parts the reader picks
// (dist/parts/, built by scripts/build-parts.mjs) into one file and downloads it. The core comes first,
// so it is on the page before any part registers; the parts then run in the library's own order,
// whatever order they are joined in.
//
// The checkboxes and Select all are the library's own check list (data-checklist). Without JavaScript
// the form is hidden and the link to the whole script is still there.
//
// Each scripted component's demo also gets an "Add to custom build" checkbox, kept in step with the form. A dash
// in it means the component's script is already in the build through another pick (Bottom sheet, once Dialog is
// picked). Components with no script say "Works without JS" there instead. They are added here, so without
// JavaScript (when there is no form to build with) they are not there at all.
//
// Once a part is picked, a floating Download key (in the corner, with Turn JS off above it) submits the same form from anywhere
// on the page. Its result is shown as a toast, since the form's own status line may be far off screen.

(() => {
  const form = document.getElementById('custom-build-form');
  if (!form) return;
  const sizeLine = document.getElementById('custom-build-size');
  const errorLine = document.getElementById('custom-build-error');
  const doneLine = document.getElementById('custom-build-done');
  const fab = document.getElementById('custom-build-fab');
  const fabKey = fab?.querySelector('button');
  const base = 'dist/parts/';
  let manifest = null;

  // Which demo sections show each part (by the id of the section's heading).
  const SECTIONS = {
    tags: ['tags'], carousel: ['carousels'], gallery: ['carousels'], code: ['code'], embed: ['embeds'],
    refresh: ['refreshes'], 'swipe-list': ['swipe-lists'], suggest: ['datalist'], check: ['checks'],
    checklist: ['checklists'], calendar: ['calendars'], color: ['form-control'], daterange: ['dates'], fader: ['ranges'],
    range: ['ranges'], knob: ['knobs'], dpad: ['dpads'], 'range-knob': ['knobs'], stepper: ['input-group'],
    reveal: ['input-group'], searchbar: ['searchbars'], picker: ['selects'], timepicker: ['timepickers'],
    form: ['validation'], wizard: ['wizards'], alert: ['alerts'], toast: ['alerts'], appbar: ['appbars'], 'top-nav': ['top-navs'],
    chip: ['chips'], dialog: ['dialogs', 'confirms', 'bottom-sheets'], menu: ['menus'],
    'side-menu': ['side-menus'], table: ['tables'], 'speed-dial': ['speed-dials'], tabs: ['tabs'],
  };
  // What each part enhances (the selector in its claim() call), so a demo's box is only offered for the parts
  // that demo uses. Tags have no selector of their own: every demo in their section is written with them.
  const USES = {
    alert: '.alert[data-dismissible]', appbar: '.appbar[data-menu]', 'top-nav': '.top-nav', calendar: '[data-calendar]', carousel: '.carousel',
    check: 'input[type="checkbox"][data-indeterminate]', checklist: '[data-checklist]', chip: '[data-chips]', code: '.code',
    color: '.color input[type="color"]', daterange: '[data-daterange]', dialog: 'dialog, [data-dialog-open]', embed: '.embed', dpad: '[data-dpad]',
    fader: 'input.fader', form: 'form[data-validate]', gallery: '.gallery, .carousel[data-gallery]', knob: '[data-knob]',
    menu: '.menu', picker: 'select[data-picker]', 'range-knob': '[data-range-knob]', range: '[data-range]',
    refresh: '[data-refresh]', reveal: '[data-reveal]', searchbar: '.searchbar', 'side-menu': '[data-side-menu]',
    'speed-dial': '.speed-dial', stepper: '[data-step]', suggest: 'input[data-autocomplete]', 'swipe-list': '[data-swipe-list]',
    table: 'table[data-sortable]', tabs: '[data-tabs]', timepicker: '[data-timepicker]', toast: '[data-toast]', wizard: '[data-wizard]',
    tags: null,
  };
  const BOX = '<span class="well"><input type="checkbox"><span class="key key--box"><svg class="icon icon--check" aria-hidden="true"><use href="#i-check"/></svg><svg class="icon icon--minus" aria-hidden="true"><use href="#i-minus"/></svg></span></span><span class="visually-hidden"></span>';
  const inForm = (id) => form.querySelector(`input[name="part"][value="${id}"]`);
  const pickers = [];

  // One box for each component, beside the HTML key of the first demo in its section that uses its part. A part
  // can serve more than one component (the dialog part runs Dialog, Confirmation dialog and Bottom sheet): the
  // first section in SECTIONS takes the part's own name, the others their heading. A box is checked when the reader
  // picked that component, and mixed (a dash) when its script is already in the build through another pick.
  const rowFor = (snippet) => {
    if (snippet.parentElement.classList.contains('custom-build__row')) return snippet.parentElement;
    const row = document.createElement('div');
    row.className = 'custom-build__row';
    snippet.before(row);
    row.append(snippet);
    return row;
  };
  const components = []; // { part, home, box }
  const picked = new Set(); // the components the reader picked
  const render = () => {
    for (const c of components) {
      const on = inForm(c.part).checked;
      c.box.checked = on && picked.has(c);
      c.box.indeterminate = on && !picked.has(c);
    }
  };
  const boxed = new Set();
  for (const [id, headings] of Object.entries(SECTIONS)) {
    const source = inForm(id);
    if (!source) continue;
    headings.forEach((headingId, i) => {
      const heading = document.getElementById(headingId);
      const section = heading?.closest('section');
      if (!section) return;
      const name = i === 0 ? source.closest('label').textContent.trim() : heading.textContent.trim();
      for (const snippet of section.querySelectorAll('.snippet')) {
        if (snippet.closest('dialog, .side-menu')) continue;
        // The demo a key shows: the panel just before it, or the whole section when it has no panels.
        const before = (snippet.parentElement.classList.contains('custom-build__row') ? snippet.parentElement : snippet).previousElementSibling;
        const demo = before?.classList.contains('panel') ? before : section;
        const uses = USES[id];
        if (uses && !demo.matches(uses) && !demo.querySelector(uses)) continue;
        const label = document.createElement('label');
        label.className = 'check custom-build__pick';
        label.innerHTML = BOX;
        label.querySelector('.visually-hidden').textContent = `Add ${name} to custom build`;
        const box = label.querySelector('input');
        box.dataset.part = id;
        box.dataset.tooltip = `Add ${name} to custom build`;
        const component = { part: id, home: i === 0, box };
        components.push(component);
        // The form's box is the one that counts: set it and let it tell everyone (Select all, the size, the
        // other boxes). Unpicking a component takes its part out only if no other picked component needs it.
        box.addEventListener('change', () => {
          if (box.checked) picked.add(component);
          else picked.delete(component);
          const needed = [...picked].some((c) => c.part === id);
          if (source.checked !== needed) {
            source.checked = needed;
            source.dispatchEvent(new Event('change', { bubbles: true }));
          } else render();
        });
        rowFor(snippet).append(label);
        pickers.push(box);
        boxed.add(section);
        break;
      }
    });
  }
  // Sections with no script of their own say so, by the same HTML key.
  const groups = [...document.querySelectorAll('h2.group')];
  const groupOf = (section) => groups.filter((h) => h.compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).pop()?.id;
  const NOTES = { tooltips: 'In every build', charts: 'Uses the charts add-on', maps: 'Uses the maps add-on' };
  for (const section of document.querySelectorAll('main section[aria-labelledby]')) {
    if (!section.querySelector(':scope > h3[id]')) continue; // a component's section, not a tab panel inside one
    if (boxed.has(section) || !['content', 'forms', 'components'].includes(groupOf(section))) continue;
    const snippet = [...section.querySelectorAll('.snippet')].find((s) => !s.closest('dialog, .side-menu'));
    if (!snippet) continue;
    const note = document.createElement('p');
    note.className = 'custom-build__note';
    note.textContent = NOTES[section.getAttribute('aria-labelledby')] ?? 'Works without JS';
    rowFor(snippet).append(note);
  }
  // Give the new boxes their tooltips (init on each box alone, so no other part runs again).
  for (const box of pickers) window.SimarUI?.init(box.closest('label'));
  // The form changed (a part's box, Select all, or a demo box through it): a part switched on there picks its own
  // component, and a part switched off unpicks every component that uses it.
  const syncPickers = () => {
    for (const source of form.querySelectorAll('input[name="part"]')) {
      const users = components.filter((c) => c.part === source.value);
      if (source.checked && !users.some((c) => picked.has(c))) { const home = users.find((c) => c.home); if (home) picked.add(home); }
      if (!source.checked) for (const c of users) picked.delete(c);
    }
    render();
  };
  syncPickers();

  // Each part in the list gets a "View" link to its demo. It sits beside the label, not in it, so ticking a box or
  // pressing its words never moves the page. After a jump, a "Back to list" key shows until it is used or the list is
  // on screen again; it returns focus to the link that was followed. It is put right after the demo's heading, so it
  // is the next Tab stop there, and the picks are kept either way.
  const back = document.createElement('span');
  back.className = 'well fab fab--start custom-build__back';
  back.hidden = true;
  back.innerHTML = '<a class="key" href="#custom-build">Back to list<span class="visually-hidden"> of parts in Custom build</span></a>';
  let cameFrom = null;
  const leaveBack = () => { back.hidden = true; cameFrom = null; };
  back.querySelector('a').addEventListener('click', (e) => {
    if (!cameFrom) return;
    e.preventDefault();
    const link = cameFrom;
    leaveBack();
    link.focus({ preventScroll: true });
    link.scrollIntoView({ block: 'center' });
  });
  for (const [id, [headingId]] of Object.entries(SECTIONS)) {
    const label = inForm(id)?.closest('label');
    const heading = document.getElementById(headingId);
    if (!label || !heading) continue;
    const row = document.createElement('div');
    row.className = 'custom-build__part';
    label.before(row);
    const view = document.createElement('a');
    view.className = 'custom-build__view';
    view.href = `#${headingId}`;
    view.innerHTML = 'View<span class="visually-hidden"></span>';
    view.querySelector('span').textContent = ` the ${label.textContent.trim()} demo`;
    view.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // opening it elsewhere: nobody left the list
      cameFrom = view;
      heading.after(back);
      back.hidden = false;
      left = false;
    });
    row.append(label, view);
  }
  let left = false; // the list has scrolled out of view since the link was followed
  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) left = true;
    else if (left && cameFrom) leaveBack();
  }).observe(form);

  const chosen = () => [...form.querySelectorAll('input[name="part"]:checked')].map((box) => box.value);
  const kB = (bytes) => `${(bytes / 1000).toFixed(1)} kB`;
  const describe = (parts) => (parts.length ? `Core and ${parts.length} ${parts.length === 1 ? 'part' : 'parts'}` : 'Core only');

  const showSize = () => {
    const parts = chosen();
    if (fab) {
      fab.hidden = !parts.length;
      fabKey.textContent = `Download build (${parts.length} ${parts.length === 1 ? 'part' : 'parts'})`;
    }
    if (!manifest) { sizeLine.textContent = `${describe(parts)}.`; return; }
    const total = ['core', ...parts].reduce((sum, id) => sum + (manifest.parts[id] ?? 0), 0);
    sizeLine.textContent = `${describe(parts)}: ${kB(total)} minified (the whole script is ${kB(manifest.whole)}).`;
  };

  fetch(`${base}manifest.json`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => { manifest = data; showSize(); })
    .catch(() => {}); // sizes are a nicety; the download still works without them

  form.addEventListener('change', () => {
    syncPickers();
    doneLine.textContent = '';
    errorLine.textContent = '';
    showSize();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    doneLine.textContent = '';
    errorLine.textContent = '';
    const fromFab = e.submitter === fabKey;
    const say = (message, line, variant) => {
      if (fromFab && window.SimarUI?.toast) window.SimarUI.toast(message, { variant });
      else line.textContent = message;
    };
    const parts = chosen();
    let files;
    try {
      files = await Promise.all(['core', ...parts].map(async (id) => {
        const response = await fetch(`${base}${id}.min.js`);
        if (!response.ok) throw new Error(id);
        return response.text();
      }));
    } catch {
      say('The download didn’t work: some files couldn’t be fetched. Check your connection, then choose Download again.', errorLine, 'danger');
      return;
    }
    const version = manifest?.version ?? '';
    const name = `simar-ui${version ? `-${version}` : ''}-custom.min.js`;
    const header = `/*! simar-ui${version ? ` ${version}` : ''} custom build: core${parts.map((id) => `, ${id}`).join('')}. MIT License. https://github.com/roboteight/simar-ui */\n`;
    const blob = new Blob([header, files.join('\n')], { type: 'text/javascript' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    say(`Downloaded ${name}: ${describe(parts).toLowerCase()}, ${kB(blob.size)}.`, doneLine, 'success');
  });

  showSize();
})();
