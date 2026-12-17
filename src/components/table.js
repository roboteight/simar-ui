import { el, register } from '../core.js';

// Sortable table: <th data-sort> gets a button; clicking sorts the rows by that column (numbers by
// number, otherwise by text; a cell's data-value overrides what is shown). aria-sort says which
// column is sorted and which way, and only one column carries it.
const enhanceTables = (claim) => {
  for (const table of claim('table[data-sortable]')) {
    const heads = [...table.querySelectorAll('thead th')];
    const body = table.tBodies[0];
    if (!body) continue;
    const value = (row, i) => {
      const cell = row.cells[i];
      const raw = (cell.dataset.value ?? cell.textContent).trim();
      const number = parseFloat(raw.replace(/[^0-9.\-]/g, ''));
      return raw !== '' && !Number.isNaN(number) && /^[-+$€£]?[0-9.,\s]+%?$/.test(raw) ? number : raw.toLowerCase();
    };
    heads.forEach((th, i) => {
      if (!th.hasAttribute('data-sort')) return;
      const button = el('button', 'table__sort');
      button.type = 'button';
      button.append(...th.childNodes);
      th.append(button);
      th.setAttribute('aria-sort', 'none');
      button.addEventListener('click', () => {
        const next = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
        for (const other of heads) if (other.hasAttribute('aria-sort')) other.setAttribute('aria-sort', 'none');
        th.setAttribute('aria-sort', next);
        const sign = next === 'ascending' ? 1 : -1;
        const rows = [...body.rows].sort((a, b) => {
          const x = value(a, i);
          const y = value(b, i);
          return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * sign;
        });
        body.append(...rows);
      });
    });
  }
};

register('table', enhanceTables);
