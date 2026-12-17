// Docs page only: the Custom build form. It joins the core with the parts the reader picks
// (dist/parts/, built by scripts/build-parts.mjs) into one file and downloads it. The core comes first,
// so it is on the page before any part registers; the parts then run in the library's own order,
// whatever order they are joined in.
//
// The checkboxes and Select all are the library's own check list (data-checklist). Without JavaScript
// the form is hidden and the link to the whole script is still there.
//
// Each component's demo section also gets an "Add to custom build" checkbox for its part (or parts). It is
// the same choice as the box in the form: changing either changes the other. They are added here, so
// without JavaScript (when there is no form to build with) they are not there at all.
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
    range: ['ranges'], knob: ['knobs'], 'range-knob': ['knobs'], stepper: ['input-group'],
    reveal: ['input-group'], searchbar: ['searchbars'], picker: ['selects'], timepicker: ['timepickers'],
    form: ['validation'], wizard: ['wizards'], alert: ['alerts'], toast: ['alerts'], appbar: ['appbars'],
    chip: ['chips'], dialog: ['dialogs', 'confirms', 'bottom-sheets'], menu: ['menus'],
    'side-menu': ['side-menus'], table: ['tables'], 'speed-dial': ['speed-dials'], tabs: ['tabs'],
  };
  // What each part enhances (the selector in its claim() call), so a demo's box is only offered for the parts
  // that demo uses. Tags have no selector of their own: every demo in their section is written with them.
  const USES = {
    alert: '.alert[data-dismissible]', appbar: '.appbar[data-menu]', calendar: '[data-calendar]', carousel: '.carousel',
    check: 'input[type="checkbox"][data-indeterminate]', checklist: '[data-checklist]', chip: '[data-chips]', code: '.code',
    color: '.color input[type="color"]', daterange: '[data-daterange]', dialog: 'dialog, [data-dialog-open]', embed: '.embed',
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

  // One box for each part, beside the HTML key of the first demo that uses it. The key and its boxes share a row.
  const rowFor = (snippet) => {
    if (snippet.parentElement.classList.contains('custom-build__row')) return snippet.parentElement;
    const row = document.createElement('div');
    row.className = 'custom-build__row';
    snippet.before(row);
    row.append(snippet);
    return row;
  };
  for (const [id, headings] of Object.entries(SECTIONS)) {
    const source = inForm(id);
    if (!source) continue;
    const name = source.closest('label').textContent.trim();
    const snippets = headings.flatMap((headingId) => {
      const section = document.getElementById(headingId)?.closest('section');
      return section ? [...section.querySelectorAll('.snippet')].map((snippet) => [section, snippet]) : [];
    });
    for (const [section, snippet] of snippets) {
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
      box.checked = source.checked;
      // The form's box is the one that counts: set it and let it tell everyone (Select all, the size, the
      // other demo boxes for the same part).
      box.addEventListener('change', () => {
        source.checked = box.checked;
        source.dispatchEvent(new Event('change', { bubbles: true }));
      });
      rowFor(snippet).append(label);
      pickers.push(box);
      break;
    }
  }
  // Give the new boxes their tooltips (init on each box alone, so no other part runs again).
  for (const box of pickers) window.SimarUI?.init(box.closest('label'));
  const syncPickers = () => { for (const box of pickers) box.checked = inForm(box.dataset.part).checked; };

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
