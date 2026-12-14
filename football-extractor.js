/* Self-contained function injected into existing Oddschecker fixture tabs only. */
async function footballPage(action, marketId) {
  const books=['B3','FB','BY','CE','WH','LD','PP'];
  const clean=s=>String(s??'').replace(/\s+/g,' ').trim();
  const kind=s=>{s=clean(s).toLowerCase();return /^(win market|match betting|match result|full time result|full-time result|match winner|winner|1x2)$/.test(s)?'win':/^(total goals over\/under|over\/under total goals|total goals|over\/under goals)$/.test(s)?'goals':/^(both teams to score|btts)$/.test(s)?'btts':/^(match result (and|&) both teams to score|result (and|&) both teams to score)$/.test(s)?'combo':'other';};
  const rootOf=h=>h?.closest('article')||h?.closest('[class*="MarketWrapper_"]')||h?.closest('[class*="MarketExpanderWrapper_"]')?.parentElement||h?.closest('[data-testid*="market-card"]')||h?.closest('[id^="market_"]')||null;
  const headings=()=>{
    const candidates=Array.from(document.querySelectorAll('[id^="market_header_"], [id^="market-header-"], h2[aria-expanded], h3[aria-expanded], [role="button"][aria-expanded], button[aria-expanded], [class*="AccordionHeader_"], [data-testid*="market-header"]'));
    return candidates.filter(h=>{
      const name=clean(h.textContent);if(!name||name.length>120)return false;
      if(/^(compare all odds|show more|show less|popular markets|win markets|player betting|score betting|stats betting|bet builders|price boosts|handicap betting|other markets)$/i.test(name))return false;
      if(/^market[_-]header[_-]/i.test(h.id))return true;
      return !!rootOf(h)&&(kind(name)!=='other'||h.matches('h2,h3,[class*="AccordionHeader_"],[data-testid*="market-header"]'));
    }).filter((h,i,all)=>!all.some((other,j)=>j!==i&&clean(other.textContent)===clean(h.textContent)&&((h.contains(other)&&other.matches('[data-testid="market-header"]'))||(other.contains(h)&&!h.matches('[data-testid="market-header"]')))));
  };
  const marketKey=(h,i)=>{const section=h.closest('section[id^="market_"]');return section?'market_header_'+section.id.slice(7):h.id||`name:${i}:${clean(h.textContent)}`;};
  const diagnostics=()=>({url:location.origin+location.pathname,title:document.title,readyState:document.readyState,modernHeaders:document.querySelectorAll('[data-testid="market-header"]').length,exactHeaders:document.querySelectorAll('[id^="market_header_"]').length,strictHeaders:document.querySelectorAll('article [id^="market_header_"][aria-controls]').length,articles:document.querySelectorAll('article').length,compareButtons:document.querySelectorAll('[aria-label="Compare All Odds"]').length,golfRows:document.querySelectorAll('[data-testid="odds-grid-bet-row"]').length,oddsButtons:document.querySelectorAll('button[data-bk]').length,marketTests:[...new Set(Array.from(document.querySelectorAll('[data-testid]')).map(e=>e.getAttribute('data-testid')).filter(t=>/market|odds-grid|accordion/i.test(t)))].slice(0,20),headings:Array.from(document.querySelectorAll('h1,h2,h3,h4,[role="heading"]')).slice(0,20).map(h=>({text:clean(h.textContent).slice(0,100),id:h.id,expanded:h.getAttribute('aria-expanded')})),expanders:Array.from(document.querySelectorAll('[aria-expanded]')).filter(h=>kind(clean(h.textContent))!=='other').slice(0,12).map(h=>({tag:h.tagName,text:clean(h.textContent).slice(0,100),id:h.id,cls:String(h.className).slice(0,150)})),frames:Array.from(document.querySelectorAll('iframe')).slice(0,12).map(f=>{try{const u=new URL(f.getAttribute('src')||'about:blank',location.href);return u.origin+u.pathname;}catch{return '(unknown)';}})});
  const win=headings().find(h=>kind(clean(h.textContent))==='win');
  const teams=win?Array.from((rootOf(win)||win.parentElement).querySelectorAll('[data-testid="market-expander-content"] [data-testid="bet-name"], [class*="MarketExpanderBetName_"]')).filter(n=>!n.closest('[class*="MobileOnly"]')).map(n=>clean(n.textContent)).filter(n=>n.toLowerCase()!=='draw'):[];
  // The summary presents home, draw, away; grid may instead be sorted by price.
  let validTeams=teams.length===2&&teams[0]!==teams[1]?teams:[];
  const pathParts=location.pathname.split('/').filter(Boolean);
  const slug=pathParts.find(p=>p.includes('-v-'));
  let fixture=validTeams.length===2?validTeams.join(' vs '):slug?slug.replace(/-v-/,' vs ').replace(/-/g,' '):clean(document.querySelector('h1')?.textContent||document.title);
  // Only select a normal market category control, never any odds or bookmaker link.
  const popularControl=()=>{
    const controls=Array.from(document.querySelectorAll('button,[role="tab"],[role="button"]')).filter(el=>{
      const label=clean(el.getAttribute('aria-label')||el.textContent);
      return /^(popular markets|popular)$/i.test(label)&&!el.closest('article,[data-testid="odds-grid"]')&&!el.disabled&&el.getAttribute('aria-disabled')!=='true'&&el.getClientRects().length>0;
    });
    return controls.find(el=>el.closest('[aria-label="market-filters"], [role="tablist"], [role="toolbar"]'))|| (controls.length===1?controls[0]:null);
  };
  const categoryActive=el=>!!el&&(el.getAttribute('aria-checked')==='true'||el.getAttribute('aria-selected')==='true'||el.getAttribute('aria-pressed')==='true'||['active','selected','checked','on'].includes(el.getAttribute('data-state'))||el.getAttribute('data-active')==='true'||/pillActive|tabActive|_active_|_selected_/i.test(String(el.className)));
  const defaults=()=>new Set(headings().map(h=>kind(clean(h.textContent))));
  const hasDefaults=()=>['win','goals','btts','combo'].every(k=>defaults().has(k));
  const categoryLabels=()=>Array.from(new Set(Array.from(document.querySelectorAll('button,[role="tab"],[role="button"]')).filter(el=>!el.closest('article,[data-testid="odds-grid"]')&&el.getClientRects().length>0).map(el=>clean(el.getAttribute('aria-label')||el.textContent)).filter(t=>/popular|markets|betting/i.test(t)&&t.length<85))).slice(0,20);
  // New layout exposes mutually exclusive Win/Score category radios, no Popular tab.
  const group=()=>document.querySelector('[role="radiogroup"][aria-label="Market groups"]');
  const radios=()=>Array.from(group()?.querySelectorAll('button[data-testid="filter-button"][role="radio"]')||[]);
  const activeGroup=()=>clean(radios().find(categoryActive)?.textContent);
  const categoryButton=label=>radios().find(el=>clean(el.textContent)===label&&!el.disabled&&el.getAttribute('aria-disabled')!=='true');
  const signature=()=>headings().map((h,i)=>marketKey(h,i)+':'+clean(h.textContent)).join('|');
  const snapshot=category=>headings().map((h,i)=>({id:marketKey(h,i),name:clean(h.textContent),kind:kind(clean(h.textContent)),...(category?{category}:{})}));
  const switchGroup=async label=>{
    const button=categoryButton(label);if(!button)throw Error(`Market category ${label} not found.`);
    if(categoryActive(button)&&signature())return;
    const before=signature(), wasActive=categoryActive(button);
    if(!wasActive)button.click();
    let previous='', stable=0;const deadline=Date.now()+10000;
    while(Date.now()<deadline){
      await new Promise(r=>setTimeout(r,150));
      const current=signature();
      if(categoryActive(categoryButton(label))&&current&&(wasActive||current!==before)){
        stable=current===previous?stable+1:0;if(stable>=4)return;
      }else stable=0;
      previous=current;
    }
    throw Error(`${label} did not expose a changed, settled market list.`);
  };
  const recoverTeams=()=>{
    const w=headings().find(h=>kind(clean(h.textContent))==='win');
    const ns=w?Array.from((rootOf(w)||w.parentElement).querySelectorAll('[data-testid="market-expander-content"] [data-testid="bet-name"], [class*="MarketExpanderBetName_"]')).filter(n=>!n.closest('[class*="MobileOnly"]')).map(n=>clean(n.textContent)).filter(n=>n.toLowerCase()!=='draw'):[];
    if(ns.length===2&&ns[0]!==ns[1]){validTeams=ns;fixture=ns.join(' vs ');}
  };
  let discovered=null, categoryNote='';
  if(action==='prepare'){
    if(!slug && !validTeams.length){categoryNote='No fixture identity; category not changed.';}
    else if(radios().length){
      const original=activeGroup();const byId=new Map();const notes=[];
      const save=label=>{for(const m of snapshot(label))if(!byId.has(m.id))byId.set(m.id,m);recoverTeams();};
      if(original)save(original);
      for(const label of ['Win Markets','Score Betting'].filter(label=>label!==original)){
        if(!categoryButton(label)){notes.push(label+' not available');continue;}
        try{await switchGroup(label);save(label);notes.push(label+' scanned');}catch(e){notes.push(e.message);}
      }
      // Keep last scanned category active: collection starts there, avoiding a round trip.
      discovered=[...byId.values()];categoryNote=notes.join('; ')+'.';
    }
    else if(hasDefaults()){categoryNote='All four standard markets already available.';}
    else {
      const control=popularControl();
      if(!control){categoryNote='Popular Markets control not found. Available controls: '+(categoryLabels().join(', ')||'none')+'.';}
      else if(categoryActive(control)){categoryNote='Popular Markets already selected; some standard markets are not listed.';}
      else {
        const before=headings().map(h=>clean(h.textContent)).join('|');
        control.click();
        let last='', stable=0, changed=false;
        const deadline=Date.now()+6500;
        while(Date.now()<deadline){
          await new Promise(resolve=>setTimeout(resolve,200));
          const signature=headings().map(h=>clean(h.textContent)).join('|');
          changed ||= signature!==before;
          if(signature && signature===last)stable++;else stable=0;
          last=signature;
          if(stable>=3&&(hasDefaults()||changed||categoryActive(popularControl())))break;
        }
        categoryNote=hasDefaults()?'Popular Markets selected automatically.':changed?'Popular Markets selected; some standard markets are not listed.':'Popular Markets click did not expose additional standard markets.';
      }
    }
  }
  if(action==='scan'||action==='prepare')return {fixture,teams:validTeams,slug:slug||'',pageTitle:document.title,activeCategory:activeGroup(),categoryNote,categoryControls:categoryLabels(),readyState:document.readyState,diagnostics:diagnostics(),markets:discovered||snapshot(activeGroup())};
  if(action!=='read')throw Error('Unknown operation');
  const request=typeof marketId==='object'&&marketId?marketId:{id:marketId};
  if(request.category)await switchGroup(request.category);
  if(request.teams?.length===2&&request.slug&&request.slug===slug){validTeams=request.teams;fixture=validTeams.join(' vs ');}
  const getHeader=()=>headings().find((h,i)=>marketKey(h,i)===request.id && (!request.name||clean(h.textContent)===request.name));
  const getArticle=()=>rootOf(getHeader());
  const wait=async(fn,label,ms=12000)=>{const deadline=Date.now()+ms;while(Date.now()<deadline){const r=fn();if(r)return r;await new Promise(resolve=>setTimeout(resolve,100));}throw Error(label);};
  let header=getHeader();if(!header)throw Error('Market no longer available. Rescan tabs.');if(!getArticle())throw Error('Market container not recognised; no clicks attempted.');
  const name=clean(header.textContent), type=kind(name);
  const grid=()=>getArticle()?.querySelector('[data-testid="odds-grid-desktop"], [class*="GridAreasContainer_"]');
  const readGrid=()=>{
    const g=grid();if(!g)return null;
    const modern=g.matches('[data-testid="odds-grid-desktop"]');
    const rows=Array.from(g.querySelectorAll(modern?'[data-testid="odds-grid-bet-row"]':'[class*="oddsAreaWrapper_"]'));
    const names=modern?rows.map(r=>clean(r.querySelector('[data-testid="grid-bet"]')?.textContent)):Array.from(g.querySelectorAll('[class*="BetRowLeftBetContent_"]')).map(n=>clean(n.textContent));
    if(!names.length||names.length!==rows.length)return null;
    if(new Set(names).size!==names.length||names.some(n=>!n))throw Error('Duplicate or empty selection labels; refusing to guess row alignment.');
    let priced=0;const warnings=[];
    const result=rows.map((r,i)=>({name:names[i],odds:books.map((bk,j)=>{
      const selector=modern?`[data-testid="odds-cell"][data-bk="${bk}"]`:`button[data-bk="${bk}"][aria-label="Add to betslip"]`;
      const cells=Array.from(r.querySelectorAll(selector));
      const raw=[...new Set(cells.map(c=>clean(c.textContent).replace(/\s/g,'')).filter(Boolean))];
      if(raw.length>1)throw Error(`Conflicting prices for ${names[i]} / ${bk}`);
      if(!raw.length)return '';
      let v=raw[0];if(/^(evs|even|evens)$/i.test(v))v='1/1';
      if(!/^\d+\/\d+$/.test(v)||Number(v.split('/')[1])===0||Number(v.split('/')[0])===0)throw Error(`Unexpected price ${v} — set Oddschecker to fractional odds.`);
      priced++;return v;
    })}));
    if(!priced)return null;
    // If the win summary was collapsed, recover team ordering from the fixture URL.
    if(!validTeams.length && slug && (type==='win'||type==='combo')) {
      const norm=n=>n.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      const names=slug.split('-v-'); const match=names.map(n=>result.find(r=>norm(r.name)===n)?.name);
      if(match.length===2&&match.every(Boolean))validTeams=match;
    }
    return {name,kind:type,rows:result,teams:validTeams,fixture,slug:slug||'',warnings};
  };
  if(header.getAttribute('aria-expanded')==='false'){
    header.click();await wait(()=>getHeader()?.getAttribute('aria-expanded')==='true','Market did not expand.');
  }
  const toggle=()=>getArticle()?.querySelector('button[data-testid="compare-odds"], button[aria-label="Compare All Odds"]');
  if(!grid()||toggle()?.getAttribute('aria-expanded')==='false'){
    const button=await wait(toggle,'Compare All Odds button not found.');
    if(button.getAttribute('aria-expanded')==='false')button.click();
  }
  // Two matching reads of row labels ensure the grid has completed initial rendering.
  let previous='',stable=0;
  return await wait(()=>{const r=readGrid();if(!r)return null;const sig=JSON.stringify(r.rows.map(x=>[x.name,x.odds.map(Boolean)]));if(sig===previous)stable++;else{previous=sig;stable=0;}return stable>=2?r:null;},'Full odds grid did not load or selection/odds row counts differ.');
}
