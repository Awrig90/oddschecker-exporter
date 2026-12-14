const footballBooks=['bet365','Betfair','Boyles','Coral','Hills','Lads','Power'];
const frac=s=>{if(!s)return null;const [a,b]=s.split('/').map(Number);return [a,b];};
const value=s=>{const p=frac(s);return p?p[0]/p[1]:NaN;};
function goalOptions(rows){
  const lines=new Map();for(const r of rows){const m=/^(under|over)\s+(\d+\.5)$/i.exec(r.name);if(!m)continue;const line=m[2];if(!lines.has(line))lines.set(line,{});lines.get(line)[m[1].toLowerCase()]=r;}
  return [...lines].filter(([,v])=>v.under&&v.over).map(([line,v])=>{
    const pairs=v.under.odds.map((u,i)=>[value(u),value(v.over.odds[i])]).filter(p=>p.every(Number.isFinite));
    // Implied probabilities, before margin removal: evens = 0.5 on each side.
    const score=pairs.length?pairs.reduce((s,p)=>s+Math.abs(1/(1+p[0])-.5)+Math.abs(1/(1+p[1])-.5),0)/(2*pairs.length):Infinity;
    return {line,rows:[v.under,v.over],pairs:pairs.length,score};
  }).sort((a,b)=>Number(a.line)-Number(b.line));
}
function autoLine(options){const priced=options.filter(o=>o.pairs>0);if(!priced.length)return '';const adequate=priced.filter(o=>o.pairs>=Math.min(3,Math.max(...priced.map(p=>p.pairs))));return adequate.sort((a,b)=>a.score-b.score||b.pairs-a.pairs||Number(a.line)-Number(b.line))[0].line;}
function formatMarket(m, line='auto'){
  let rows=m.rows.slice(), title=m.name, chosen='';
  if(m.kind==='win'||m.kind==='combo'){
    title=m.kind==='win'?'Match betting':'Match result & both teams to score';
    if(m.kind==='combo'&&rows.length!==3){const yes=rows.filter(r=>/\byes\b/i.test(r.name));if(yes.length!==3)throw Error('Combined market has unexpected outcomes; review manually.');rows=yes.map(r=>({...r,name:r.name.replace(/\s*(?:and|&|[-:])?\s*\byes\b\s*$/i,'').trim()}));}
    if(m.teams.length!==2)throw Error('Could not establish home and away team order; expand Win Market and rescan.');
    if(m.teams.length===2){const ordered=[...m.teams,'Draw'].map(n=>rows.find(r=>r.name.toLowerCase()===n.toLowerCase()));if(ordered.every(Boolean)&&rows.length===3)rows=ordered;else if(m.kind==='win'||m.kind==='combo')throw Error('Could not match home/away/draw labels safely.');}
  }else if(m.kind==='goals'){
    title='Total goals';const opts=goalOptions(rows);chosen=line==='auto'?autoLine(opts):line;const entry=opts.find(x=>x.line===chosen);if(!entry)throw Error('No priced matching half-goal line.');rows=entry.rows;
  }else if(m.kind==='btts'){
    title='Both teams to score';const ordered=['yes','no'].map(n=>rows.find(r=>r.name.toLowerCase()===n));if(ordered.every(Boolean)&&rows.length===2)rows=ordered;else throw Error('Unexpected BTTS labels; review manually.');
  }
  return {title,rows,chosen};
}
const displayOdds=s=>{if(!s)return '';const [a,b]=s.split('/');return Number(b)===1?a:`${a}-${b}`;};
const safeText=s=>String(s).replace(/[\t\r\n]/g,' ').replace(/^[=+@-]/,"'$&");
const htmlEscape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function bestFlags(odds){const f=odds.map(frac);const best=f.filter(Boolean).reduce((b,p)=>!b||p[0]*b[1]>b[0]*p[1]?p:b,null);return f.map(p=>Boolean(p&&best&&p[0]*best[1]===best[0]*p[1]));}
function makeExport(fixtures){const tsv=[],html=[];const cell=(s,b=false)=>`<td style="mso-number-format:'\\@';${b?'font-weight:bold;':''}">${htmlEscape(s)}</td>`;const row=(a,b=[])=>{tsv.push(a.map(safeText).join('\t'));html.push('<tr>'+a.map((s,i)=>cell(s,b[i])).join('')+'</tr>');};const heading=s=>row([s,...Array(7).fill('')],[true]);const blank=()=>row(Array(8).fill(''));let missing=0;
  for(const f of fixtures){heading(f.name);for(const m of f.markets){heading(m.title);row(['',...footballBooks],Array(8).fill(true));for(const r of m.rows){missing+=r.odds.filter(x=>!x).length;row([r.name,...r.odds.map(displayOdds)],[false,...bestFlags(r.odds)]);}blank();}blank();}return {tsv:tsv.join('\n'),html:'<html><body><table>'+html.join('')+'</table></body></html>',missing};}
