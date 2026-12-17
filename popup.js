const byId = id => document.getElementById(id);
const status = byId('status'), copy = byId('copy'), refresh = byId('refresh');
let data = null;
function showStatus(message, state='') { status.textContent = message; status.dataset.state = state; }
function renderPreview(result) {
  const table = byId('table'); table.replaceChildren();
  const head = table.createTHead().insertRow();
  result.headers.forEach(value => { const th = document.createElement('th'); th.textContent = value; head.append(th); });
  const body = table.createTBody();
  result.rows.slice(0, 3).forEach(row => { const tr = body.insertRow(); row.forEach(value => { tr.insertCell().textContent = value || '—'; }); });
  byId('preview-count').textContent = `First ${Math.min(3,result.rows.length)} rows`;
  byId('preview').hidden = false;
}
async function load() {
  data = null; copy.disabled = true; refresh.disabled = true; copy.textContent = 'Copy spreadsheet data';
  byId('preview').hidden = true; byId('warnings').hidden = true;
  showStatus('Reading odds from this page…');
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!tab?.id || !tab.url) throw new Error('Open an Oddschecker market first.');
    const url = new URL(tab.url);
    if (!/^https?:$/.test(url.protocol) || !/(^|\.)oddschecker\.com$/i.test(url.hostname)) throw new Error('Open an Oddschecker market first.');
    const [response] = await chrome.scripting.executeScript({target:{tabId:tab.id},func:extractOdds});
    if (!response?.result) throw new Error('Unable to read odds from this page.');
    if (response.result.error) {
      const isFootball = /^\/football(?:\/|$)/i.test(url.pathname);
      const needsFixtureExporter = ['no-grid','multiple-grids'].includes(response.result.code);
      if (isFootball && needsFixtureExporter && /-v(?:s)?-/i.test(url.pathname)) {
        showStatus('Football fixture detected. Open the fixture exporter below.', 'success');
        return;
      }
      const fixtureHint = isFootball && needsFixtureExporter
        ? ' For match markets, use the football fixture exporter below.' : '';
      throw new Error(response.result.error + fixtureHint);
    }
    data = response.result;
    showStatus(`${data.rows.length} selections · ${data.found}/7 bookmakers detected`, 'success');
    const warnings = [];
    if (data.absent.length) warnings.push('Bookmaker columns not found: ' + data.absent.join(', ') + '.');
    if (data.blankCount) warnings.push(`${data.blankCount} missing prices will be copied as blank cells.`);
    byId('warnings').textContent = warnings.join('\n'); byId('warnings').hidden = !warnings.length;
    renderPreview(data); copy.disabled = false;
  } catch (e) { showStatus(e.message || String(e), 'error'); }
  finally { refresh.disabled = false; }
}
copy.addEventListener('click', async () => {
  if (!data) return;
  try { await navigator.clipboard.writeText(data.tsv); copy.textContent = 'Copied! Paste into spreadsheet'; showStatus(`${data.rows.length} selections copied (plus header)`, 'success'); }
  catch (e) { showStatus('Clipboard copy failed. Please try again.', 'error'); }
});
refresh.addEventListener('click', load);
load();

byId("football").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  const url = new URL(chrome.runtime.getURL("football.html"));
  if (tab?.id) url.searchParams.set("sourceTab", String(tab.id));
  await chrome.tabs.create({url:url.href});
});
