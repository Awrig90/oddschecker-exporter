const $=id=>document.getElementById(id);
const status=(s,state='')=>{$('status').textContent=s;$('status').dataset.state=state;};
let fixtures=[],busy=false,exported=null,collected=[];let scanErrors=[],collectionErrors=[];
const order=['win','combo','goals','btts'];
const preferred={win:'Match betting',goals:'Total goals',btts:'Both teams to score',combo:'Match result & both teams to score'};
const run=async(tabId,action,id,frameId)=>{const [r]=await chrome.scripting.executeScript({target:{tabId,...(Number.isInteger(frameId)?{frameIds:[frameId]}:{})},func:footballPage,args:[action,id??null]});if(!r?.result)throw Error('No response from fixture tab');return r.result;};
async function scanFrames(tabId){
  const top=await run(tabId,'scan');
  if(top.markets.length)return {...top,frameId:0,frameDiagnostics:[{frameId:0,...top.diagnostics}]};
  try{
    const responses=await chrome.scripting.executeScript({target:{tabId,allFrames:true},func:footballPage,args:['scan',null]});
    const usable=responses.filter(r=>r.result?.markets?.length).sort((a,b)=>b.result.markets.length-a.result.markets.length);
    const frameDiagnostics=responses.filter(r=>r.result).map(r=>({frameId:r.frameId,...r.result.diagnostics}));
    return usable.length?{...usable[0].result,frameId:usable[0].frameId,frameDiagnostics}:{...top,frameId:0,frameDiagnostics};
  }catch(e){return {...top,frameId:0,frameDiagnostics:[{frameId:0,...top.diagnostics}],frameError:e.message};}
}
function describeScan(d){return (d.frameDiagnostics||[]).map(f=>`  Frame ${f.frameId}: ${f.url||'?'} | new market headers=${f.modernHeaders??'?'}, legacy header IDs=${f.exactHeaders??'?'}, strict headers=${f.strictHeaders??'?'}, articles=${f.articles??'?'}, compare buttons=${f.compareButtons??'?'}, odds buttons=${f.oddsButtons??'?'}, new-grid rows=${f.golfRows??'?'}\n  Headings: ${JSON.stringify(f.headings||[])}\n  Market expanders: ${JSON.stringify(f.expanders||[])}\n  Market test IDs: ${(f.marketTests||[]).join(', ')||'none'}\n  Iframes: ${(f.frames||[]).join(', ')||'none'}`).join('\n')+(d.frameError?'\n  Frame scan: '+d.frameError:'');}
function update(){ $('collect').disabled=busy||!fixtures.some(f=>f.enabled&&f.markets.some(m=>m.checked));$('scan').disabled=busy; }
function invalidate(){exported=null;collected=[];$('results').hidden=true;}
function render(){const root=$('fixtures');root.replaceChildren();for(const f of fixtures){const box=document.createElement('section');box.className='fixture';const title=document.createElement('label');title.className='fixture-title';const enabled=document.createElement('input');enabled.type='checkbox';enabled.checked=f.enabled;const h=document.createElement('h3');h.textContent=f.name;title.append(enabled,h);box.append(title);const detail=document.createElement('small');detail.textContent=`${f.markets.length} markets discovered`;box.append(detail);const missing=order.filter(k=>!f.markets.some(m=>m.kind===k));if(missing.length){const note=document.createElement('p');note.className='market-note';note.textContent='Not listed: '+missing.map(k=>preferred[k]).join(', ')+'. '+(f.categoryNote||'Check the market category and rescan.');box.append(note);}const main=document.createElement('div');main.className='market-grid';const more=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Other available markets';more.append(summary);const extras=document.createElement('div');extras.className='market-grid';more.append(extras);
  for(const m of f.markets){const item=document.createElement('div');const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.checked=m.checked;cb.disabled=busy||!f.enabled;label.append(cb,document.createTextNode(preferred[m.kind]||m.name));item.append(label);cb.onchange=()=>{m.checked=cb.checked;invalidate();update();};if(m.kind==='goals'){const line=document.createElement('select');line.className='goal-select';const opts=[['auto','Auto — closest to evens'],...(m.lines||[]).map(x=>[x,x+' goals'])];if(!m.lines)for(let x=.5;x<=8.5;x++)opts.push([String(x),x+' goals']);for(const [v,t] of opts){const o=document.createElement('option');o.value=v;o.textContent=t;line.append(o);}line.value=m.line;line.disabled=busy||!f.enabled;line.onchange=()=>{m.line=line.value;if(collected.length)rebuild();};item.append(line);} (m.kind==='other'?extras:main).append(item);}
  box.append(main);if(extras.childElementCount)box.append(more);enabled.disabled=busy;enabled.onchange=()=>{f.enabled=enabled.checked;invalidate();render();update();};root.append(box);}update();}
const isFootballTab = tab => {try{const u=new URL(tab.url||tab.pendingUrl||'');return ['www.oddschecker.com','oddschecker.com'].includes(u.hostname)&&u.protocol==='https:'&&/^\/football(?:\/|$)/i.test(u.pathname);}catch{return false;}};
const looksLikeFixture=tab=>{try{const u=new URL(tab.url||tab.pendingUrl||'');return u.pathname.split('/').some(p=>p.includes('-v-')||p.includes('-vs-'))||/\s(?:v|vs\.?)\s.+(?:Betting Odds|Oddschecker)/i.test(tab.title||'');}catch{return !tab.url;}};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// Bound concurrency across distinct tabs; never run simultaneous actions in one tab.
const MAX_WORKERS=3;
async function mapLimited(items,worker,limit=MAX_WORKERS){
  const results=new Array(items.length);let next=0;
  await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{
    while(next<items.length){const i=next++;results[i]=await worker(items[i],i);}
  }));return results;
}
function groupedMarkets(markets,active){
  const groups=new Map();for(const m of markets){const k=m.category||'';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(m);}
  const keys=[...groups.keys()];if(active&&groups.has(active)){keys.splice(keys.indexOf(active),1);keys.unshift(active);}
  return keys.flatMap(k=>groups.get(k));
}
async function scan(){
  busy=true;invalidate();fixtures=[];scanErrors=[];render();status('Scanning football fixture tabs…');
  const log=[];const diag=$('scan-details');diag.hidden=false;diag.open=false;$('scan-log').textContent='Scanning…';
  try{
    // Query all tabs, then filter URL locally. Host permissions expose matching URLs.
    const tabs=await chrome.tabs.query({});const footballTabs=tabs.filter(isFootballTab);const candidates=footballTabs.filter(looksLikeFixture);const ignored=footballTabs.filter(t=>!looksLikeFixture(t));for(const t of ignored)log.push(`${t.title||t.url}: ignored (competition or football overview, not a fixture).`);
    const sourceId=Number(new URLSearchParams(location.search).get('sourceTab'));
    if(sourceId>0&&!candidates.some(t=>t.id===sourceId)){
      try{const tab=await chrome.tabs.get(sourceId);if((isFootballTab(tab)&&looksLikeFixture(tab))||!tab.url)candidates.unshift(tab);else if(!isFootballTab(tab))log.push('Original tab is no longer an Oddschecker football page.');}catch(e){log.push('Original tab unavailable: '+e.message);}
    }
    log.push(`${tabs.length} browser tabs checked; ${candidates.length} fixture candidate(s); ${ignored.length} football overview page(s) ignored.`);
    if(!candidates.length)log.push('Check extension Details → Site access → On oddschecker.com (not On click). Keep fixture tabs open, then rescan.');
    let finished=0;
    status(`Scanning fixtures: 0/${candidates.length}…`);
    const scanned=await mapLimited(candidates,async tab=>{
      const local=[];const label=tab.title||tab.url||`Tab ${tab.id}`;
      try{
        let d=await scanFrames(tab.id);
        for(let attempt=0;!d.markets.length&&attempt<3;attempt++){await pause(600);d=await scanFrames(tab.id);}
        if(d.slug||d.teams?.length===2){const prepared=await run(tab.id,'prepare',null,d.frameId);d={...d,...prepared};local.push(`${label}: ${d.categoryNote||'Market category checked.'}`);if(d.categoryControls?.length)local.push('  Category controls: '+d.categoryControls.join(', '));}
        if(!d.markets.length){const error=`${label}: no market headers found (${d.readyState||'unknown state'}). No usable comparison markets were exposed. Check the market category and rescan.`;return {error,log:[...local,error,describeScan(d)]};}
        if(!d.slug&&!d.markets.some(m=>m.kind==='win'))return {log:[...local,`${label}: ignored (no fixture identifier or win market).`]};
        const url=tab.url||tab.pendingUrl||'';const key=d.slug&&url?new URL(url).pathname.split('/'+d.slug)[0]+'/'+d.slug:(url||`tab:${tab.id}`);
        local.push(`${label}: ${d.markets.length} markets (frame ${d.frameId}); ${d.markets.slice(0,5).map(m=>m.name).join(', ')}.`);
        return {key,label,log:local,fixture:{tabId:tab.id,frameId:d.frameId,name:d.fixture,slug:d.slug,teams:d.teams,activeCategory:d.activeCategory,enabled:true,categoryNote:d.categoryNote,markets:d.markets.map(m=>({...m,checked:order.includes(m.kind),line:'auto'})).sort((a,b)=>(order.indexOf(a.kind)<0?99:order.indexOf(a.kind))-(order.indexOf(b.kind)<0?99:order.indexOf(b.kind)))}};
      }catch(e){const error=`${label}: ${e.message||String(e)}`;return {error,log:[...local,error]};}
      finally{status(`Scanning fixtures: ${++finished}/${candidates.length}…`);}
    });
    // Merge in original tab order, not worker completion order.
    const seen=new Set();for(const item of scanned){log.push(...item.log);if(item.error)scanErrors.push(item.error);if(!item.fixture)continue;if(seen.has(item.key)){log.push(`${item.label}: duplicate fixture skipped.`);continue;}seen.add(item.key);fixtures.push(item.fixture);}
    status(fixtures.length?`${fixtures.length} fixture tab(s) detected.${scanErrors.length?' '+scanErrors.length+' tab(s) could not be read.':''}`:`No fixture tabs detected (${candidates.length} fixture candidate(s)). See Tab scan diagnostics below.`,fixtures.length?'success':'error');
  }catch(e){log.push(e.message||String(e));status('Tab scan failed. See diagnostics.','error');}
  finally{$('scan-log').textContent=log.join('\n');diag.open=false;busy=false;render();}
}
function rebuild(){const result=[],errors=[...scanErrors,...collectionErrors];for(const f of collected){const markets=[];for(const item of f.markets){try{markets.push(formatMarket(item.raw,item.config.line));}catch(e){errors.push(`${f.name} / ${item.raw.name}: ${e.message}`);}}if(markets.length)result.push({name:f.name,markets});}exported=result.length?makeExport(result):null;const count=result.reduce((n,f)=>n+f.markets.length,0);$('results').hidden=false;$('summary').textContent=`${result.length} fixtures · ${count} markets${exported?' · '+exported.missing+' blank prices':''}`;if(exported?.missing)errors.push(`${exported.missing} missing bookmaker prices are blank.`);$('warnings').textContent=errors.join('\n');$('warnings').hidden=!errors.length;$('copy').disabled=!exported;$('plain').disabled=!exported;$('output').replaceChildren();if(exported){const doc=new DOMParser().parseFromString(exported.html,'text/html');$('output').append(document.importNode(doc.querySelector('table'),true));}status(errors.length?'Collection finished with warnings. Review before copying.':'Collection complete. Review and copy.',errors.length?'':'success');}
async function collect(){
  busy=true;invalidate();collectionErrors=[];render();
  const jobs=fixtures.filter(f=>f.enabled&&f.markets.some(m=>m.checked));
  const total=jobs.reduce((n,f)=>n+f.markets.filter(m=>m.checked).length,0);let done=0;
  status(`Collecting markets: 0/${total}…`);
  try{
    const results=await mapLimited(jobs,async f=>{
      const selected=f.markets.filter(m=>m.checked);const byMarket=new Map(),errors=[];
      // Start with the last known active category, then keep each group together.
      for(const m of groupedMarkets(selected,f.activeCategory)){
        try{
          const raw=await run(f.tabId,'read',{id:m.id,name:m.name,category:m.category,teams:f.teams,slug:f.slug},f.frameId);
          if((f.slug&&raw.slug!==f.slug)||(!f.slug&&raw.fixture!==f.name))throw Error('Fixture changed since scan. Rescan tabs.');
          f.activeCategory=m.category||f.activeCategory;
          if(m.kind==='goals'){m.lines=goalOptions(raw.rows).filter(o=>o.pairs>0).map(o=>o.line);if(m.line!=='auto'&&!m.lines.includes(m.line))throw Error('Selected goal line unavailable.');}
          byMarket.set(m,{raw,config:m});
        }catch(e){errors.push(`${f.name} / ${m.name}: ${e.message||String(e)}`);}
        finally{status(`Collecting markets: ${++done}/${total}…`);}
      }
      return {record:{name:f.name,markets:selected.map(m=>byMarket.get(m)).filter(Boolean)},errors};
    });
    collected=results.map(r=>r.record);collectionErrors=results.flatMap(r=>r.errors);rebuild();
  }catch(e){status('Collection failed: '+(e.message||String(e)),'error');}
  finally{busy=false;render();}
}
$('scan').onclick=scan;$('collect').onclick=collect;
$('plain').onclick=async()=>{if(!exported)return;try{await navigator.clipboard.writeText(exported.tsv);status('Plain table copied.','success');}catch(e){status('Clipboard error: '+e.message,'error');}};
$('copy').onclick=async()=>{if(!exported)return;try{await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([exported.tsv],{type:'text/plain'}),'text/html':new Blob([exported.html],{type:'text/html'})})]);status('Formatted table copied.','success');}catch(e){status('Formatted clipboard failed. Try Copy plain TSV.','error');}};
scan();
