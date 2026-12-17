/* Self-contained: Chrome executes this function in the active page. */
function extractOdds() {
  const books = [ ['bet365','B3'], ['Betfair','FB'], ['Boyles','BY'],
    ['Coral','CE'], ['Hills','WH'], ['Lads','LD'], ['Power','PP'] ];
  const visible = el => el.getClientRects().length > 0 && !['hidden','collapse'].includes(getComputedStyle(el).visibility);
  const tidy = s => String(s ?? '').replace(/\s+/g, ' ').trim();
  const modernRows = [...document.querySelectorAll('[data-testid="odds-grid-bet-row"]')].filter(visible);
  const legacyGrids = [...document.querySelectorAll('table.eventTable')].map(table => ({
    table,
    rows: [...table.querySelectorAll('tbody tr[data-bname][data-bid]')].filter(row => row.closest('table') === table && visible(row))
  })).filter(grid => grid.rows.length);
  // A single-market export must not silently combine several markets or races.
  const modernRoots = new Set(modernRows.map(row => row.closest('[data-testid="odds-grid-desktop"], [data-testid="odds-grid"]')));
  if (modernRoots.size + legacyGrids.length > 1) return {
    error: 'Multiple odds grids found. Open a single comparison market before copying.',
    code: 'multiple-grids'
  };
  const legacy = legacyGrids.length === 1;
  const rows = legacy ? legacyGrids[0].rows : modernRows;
  if (!rows.length) return {
    error: 'No visible odds rows found. Open an Oddschecker comparison market and wait for the odds to load.',
    code: 'no-grid'
  };

  const result = [], names = new Set(), present = new Set(), missing = {}, invalid = [];
  books.forEach(([name]) => { missing[name] = 0; });
  function normalize(raw) {
    const s = raw.replace(/\s+/g, '');
    if (/^(evs|even|evens)$/i.test(s)) return '1';
    // Legacy cells also represent whole-number fractional odds as bare integers.
    if (legacy && /^\d+$/.test(s) && Number(s) > 0) return s;
    const m = /^(\d+)\/(\d+)$/.exec(s);
    if (m && Number(m[2]) > 0) return Number(m[2]) === 1 ? m[1] : m[1] + '/' + m[2];
    return null;
  }
  const legacyBlank = raw => /^(?:0|sp|nr|n\/a|suspended|[-–—])$/i.test(raw);
  for (const row of rows) {
    const name = tidy(legacy ? row.getAttribute('data-bname') : row.querySelector('[data-testid="grid-bet"]')?.textContent);
    if (!name) return {error: 'An odds row has no selection name. Export stopped to avoid incomplete data.'};
    if (/^[=+\-@]/.test(name)) return {error: 'An unexpected selection name was found. Export stopped for spreadsheet safety.'};
    if (names.has(name)) return {error: 'Duplicate selection found: ' + name + '. Open a single market before exporting.'};
    names.add(name);
    const values = [name];
    for (const [label, id] of books) {
      // FB is the Betfair Sportsbook. BF is the exchange and is never substituted.
      const cells = legacy
        ? [...row.cells].filter(c => c.getAttribute('data-bk') === id)
        : [...row.querySelectorAll(`[data-bk="${id}"][data-testid="odds-cell"], [data-bk="${id}"][data-testid="odds-cell-empty"]`)];
      if (cells.length) present.add(id);
      const oddsCells = legacy ? cells : cells.filter(c => c.getAttribute('data-testid') === 'odds-cell');
      const rawValues = [...new Set(oddsCells.map(c => {
        // data-o is the current legacy fractional price; do not read the row's initial odds snapshot.
        const raw = tidy(legacy ? (c.getAttribute('data-o') ?? c.textContent) : c.textContent);
        return legacy && legacyBlank(raw) ? '' : raw;
      }).filter(Boolean))];
      if (rawValues.length > 1) return {error: `Conflicting ${label} odds for ${name}. Export stopped.`};
      const raw = rawValues[0] || '';
      const value = raw ? normalize(raw) : null;
      if (raw && value === null) invalid.push(`${name} / ${label}: ${raw}`);
      if (value === null) missing[label]++;
      values.push(value ?? '');
    }
    result.push(values);
  }
  if (!present.size) return {error: 'No supported bookmaker cells were found. The website layout may have changed.'};
  if (invalid.length) return {error: 'Unrecognised odds: ' + invalid.slice(0, 3).join('; ') + '. Switch the site to fractional odds or check the market.'};
  // Keep the original first-column heading for existing spreadsheet parsers.
  const headers = ['Player', ...books.map(([label]) => label)];
  const absent = books.filter(([,id]) => !present.has(id)).map(([label]) => label);
  const blankCount = Object.values(missing).reduce((a,b) => a+b, 0);
  if (blankCount === rows.length * books.length) return {error: 'All required prices are blank. Wait for odds to load or check the market.'};
  return { headers, rows: result, found: present.size, absent, missing, blankCount,
    tsv: [headers, ...result].map(r => r.join('\t')).join('\n') };
}
