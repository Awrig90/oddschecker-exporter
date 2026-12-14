/* Self-contained: Chrome executes this function in the active page. */
function extractOdds() {
  const books = [ ['bet365','B3'], ['betfair','FB'], ['BoyleSports','BY'],
    ['Coral','CE'], ['William Hill','WH'], ['Ladbrokes','LD'], ['Paddy Power','PP'] ];
  const visible = el => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const rows = [...document.querySelectorAll('[data-testid="odds-grid-bet-row"]')].filter(visible);
  if (!rows.length) throw new Error('No visible odds rows found. Open an Oddschecker market and wait for the odds to load.');
  const result = [], names = new Set(), present = new Set(), missing = {}, invalid = [];
  books.forEach(([name]) => { missing[name] = 0; });
  const tidy = s => s.replace(/\s+/g, ' ').trim();
  function normalize(raw) {
    const s = raw.replace(/\s+/g, '');
    if (/^(evs|even|evens)$/i.test(s)) return '1';
    const m = /^(\d+)\/(\d+)$/.exec(s);
    if (m && Number(m[2]) > 0) return Number(m[2]) === 1 ? m[1] : m[1] + '/' + m[2];
    return null;
  }
  for (const row of rows) {
    const nameEl = row.querySelector('[data-testid="grid-bet"]');
    const name = nameEl ? tidy(nameEl.textContent) : '';
    if (!name) throw new Error('An odds row has no player name. Export stopped to avoid incomplete data.');
    if (/^[=+\-@]/.test(name)) throw new Error('An unexpected player name was found. Export stopped for spreadsheet safety.');
    if (names.has(name)) throw new Error('Duplicate player found: ' + name + '. Open a single market before exporting.');
    names.add(name);
    const values = [name];
    for (const [label, id] of books) {
      const cells = [...row.querySelectorAll(`[data-bk="${id}"][data-testid="odds-cell"], [data-bk="${id}"][data-testid="odds-cell-empty"]`)];
      if (cells.length) present.add(id);
      const oddsCells = cells.filter(c => c.getAttribute('data-testid') === 'odds-cell');
      const rawValues = [...new Set(oddsCells.map(c => tidy(c.textContent)).filter(Boolean))];
      if (rawValues.length > 1) throw new Error(`Conflicting ${label} odds for ${name}. Export stopped.`);
      const raw = rawValues[0] || '';
      const value = raw ? normalize(raw) : null;
      if (raw && value === null) invalid.push(`${name} / ${label}: ${raw}`);
      if (value === null) missing[label]++;
      values.push(value ?? '');
    }
    result.push(values);
  }
  if (!present.size) throw new Error('No supported bookmaker cells were found. The website layout may have changed.');
  if (invalid.length) throw new Error('Unrecognised odds: ' + invalid.slice(0, 3).join('; ') + '. Switch the site to fractional odds or check the market.');
  const headers = ['Player', ...books.map(([label]) => label)];
  const absent = books.filter(([,id]) => !present.has(id)).map(([label]) => label);
  const blankCount = Object.values(missing).reduce((a,b) => a+b, 0);
  if (blankCount === rows.length * books.length) throw new Error('All required prices are blank. Wait for odds to load or check the market.');
  return { headers, rows: result, found: present.size, absent, missing, blankCount,
    tsv: [headers, ...result].map(r => r.join('\t')).join('\n') };
}
