/* Protocol-only Trading Activity. No network calls; accepts assembled metrics.json. */
(function (root) {
  'use strict';
  const DAY = 86400000;
  const valid = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  const count = v => Number.isSafeInteger(v) && v >= 0;
  const date = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10) === s;
  const offset = (s,n) => new Date(Date.parse(s)+n*DAY).toISOString().slice(0,10);
  const sum = xs => xs.reduce((a,b)=>a+b,0);
  const ratio = (a,b,factor=1) => valid(a)&&valid(b)&&b>0?a/b*factor:null;
  const fields = ['volume','fees','revenue'];
  const core = ['arbitrum','base','polygon','megaeth'];
  function dayMap(rows,end) {
    const map = new Map(), conflicts = new Set();
    for (const row of Array.isArray(rows)?rows:[]) {
      if (!Array.isArray(row)) continue;
      const [d,v]=row;
      if (!date(d)||!valid(v)||!end||d>=end||conflicts.has(d)) continue;
      if (map.has(d)&&map.get(d)!==v) {map.delete(d);conflicts.add(d);} else map.set(d,v);
    }
    return map;
  }
  function windowStats(map,end,days) {
    const start=end&&days>0?offset(end,-days):null;
    const entries=[...map].filter(([d])=>start&&d>=start&&d<end);
    const observed=entries.length, total=observed?sum(entries.map(([,v])=>v)):null;
    return {start,end,expected:days,observed,total,complete:days>0&&observed===days,average:observed?total/observed:null};
  }
  function coverage(rows,key) {
    const perChain=core.map(chain=>{
      const matches=rows.filter(r=>r.chain===chain),r=matches.length===1?matches[0]:null;
      const observed=count(r?.open_position_count)&&r?.open_positions_status!=='unavailable'?r.open_position_count:null;
      const e=r?.[key];
      const included=observed!==null&&e?.observed_rows===observed&&count(e.included_rows)&&e.included_rows<=observed?e.included_rows:null;
      return {chain,observed,included,pct:ratio(included,observed,100)};
    });
    const known=perChain.filter(r=>r.observed!==null&&r.included!==null);
    const observed=known.length?sum(known.map(r=>r.observed)):null,included=known.length?sum(known.map(r=>r.included)):null;
    return {perChain,observed,included,pct:ratio(included,observed,100),chains:known.length,expectedChains:core.length};
  }
  function calculate(metrics={}) {
    const a=metrics.aggregates||{}, h=a.market_history||{}, free=a.free_volume_history||{};
    const candidate=metrics.window_utc?.[1]?.slice(0,10);
    const end=date(candidate)?candidate:null;
    // Never mix rolling 24-hour observations into calendar-day histories.
    const history=h.protocols?.['gains-network']||{};
    const maps={volume:dayMap(free.venues?.gains?.days,end),fees:dayMap(history.fees?.days,end),revenue:dayMap(history.revenue?.days,end)};
    const periods=[1,7,30,365].map(days=>{
      const previousEnd=end?offset(end,-days):null;
      const values=Object.fromEntries(fields.map(k=>{
        const current=windowStats(maps[k],end,days),previous=windowStats(maps[k],previousEnd,days);
        return [k,{...current,growth:current.complete&&previous.complete&&previous.total>0?(current.total/previous.total-1)*100:null}];
      }));
      return {days,values};
    });
    const allDays=[...new Set(fields.flatMap(k=>[...maps[k].keys()]))].sort();
    const allSpan=end&&allDays.length?(Date.parse(end)-Date.parse(allDays[0]))/DAY:0;
    const lookbacks=[7,30,90,365,'all'].map(key=>{
      const days=key==='all'?allSpan:key;
      const values=Object.fromEntries(fields.map(k=>[k,windowStats(maps[k],end,days)]));
      // Compare ratios only when all required days are present in both series.
      const {volume:v,fees:f,revenue:r}=values;
      const economics={feeBps:f.complete&&v.complete?ratio(f.total,v.total,10000):null,feesPerMillion:f.complete&&v.complete?ratio(f.total,v.total,1e6):null,revenuePerMillion:r.complete&&v.complete?ratio(r.total,v.total,1e6):null,revenueCapture:r.complete&&f.complete?ratio(r.total,f.total,100):null};
      return {key,days,values,economics};
    });
    const financial=(Array.isArray(metrics.financials)?metrics.financials:[]).find(r=>r.protocol==='gains-network')||{};
    const gainsPage=(a.volume_sources?.pages||[]).find(r=>r.provider==='gains'&&r.status==='available');
    const lifetime={volume:gainsPage?.values?.all?.value_usd,fees:financial.fees_all,revenue:financial.revenue_all};
    for (const k of fields) if(!valid(lifetime[k])) lifetime[k]=null;
    const rolling=a.native_volume_24h||{};
    const positions=a.gns_distribution?.trader_staking;
    const rows=Array.isArray(positions)?positions:[];
    const exposure=coverage(rows,'position_exposure'),pnl=coverage(rows,'open_pnl_estimate');
    const missing=new Map();
    for(const r of rows) for(const m of r.open_pnl_estimate?.missing_market_marks||[]) {
      if(typeof m.pair!=='string'||!count(m.positions))continue;
      const key=m.pair+' · '+(m.reason||'unknown');missing.set(key,(missing.get(key)||0)+m.positions);
    }
    const missingMarks=[...missing].sort((a,b)=>b[1]-a[1]);
    const chains=core.map(chain=>{const xs=(a.native_volume||[]).filter(r=>r.chain===chain&&r.window==='24h');return {chain,volume:xs.length===1&&valid(xs[0].volume_usd)?xs[0].volume_usd:null,trades:xs.length===1&&count(xs[0].trades)?xs[0].trades:null};});
    return {end,maps,periods,lookbacks,lifetime,rolling,exposure,pnl,missingMarks,chains,financial};
  }
  const money = n => !valid(n)?'—':new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',notation:n>=1000?'compact':'standard',maximumFractionDigits:2}).format(n);
  const integer = n => count(n)?n.toLocaleString('en-US'):'—';
  const percent = n => Number.isFinite(n)?`${n.toFixed(1)}%`:'—';
  const growth = n => Number.isFinite(n)?`${n>0?'+':''}${n.toFixed(1)}%`:'—';
  function render(container,metrics,options={}) {
    if(!container||!container.ownerDocument)throw new TypeError('Expected a dedicated Trading Activity container');
    const doc=container.ownerDocument,d=calculate(metrics);
    const make=(tag,text,cls)=>{const x=doc.createElement(tag);if(text!=null)x.textContent=text;if(cls)x.className=cls;return x;};
    const root=make('div',null,'ta-dashboard');
    const note=(parent,text)=>parent.append(make('p',text,'ta-note'));
    const panel=(name)=>{const x=make('section',null,'ta-panel');x.append(make('h2',name));root.append(x);return x;};
    const table=(parent,headers,rows)=>{const wrap=make('div',null,'ta-scroll'),t=make('table'),head=make('thead'),hr=make('tr'),body=make('tbody');for(const h of headers){const th=make('th',h);th.scope='col';hr.append(th);}head.append(hr);for(const row of rows){const tr=make('tr');for(const v of row)tr.append(make('td',v));body.append(tr);}t.append(head,body);wrap.append(t);parent.append(wrap);};
    const cards=(parent,items)=>{const box=make('div',null,'ta-cards');for(const [label,value,detail] of items){const card=make('div',null,'ta-kpi');card.append(make('span',label),make('strong',value));if(detail)card.append(make('small',detail));box.append(card);}parent.append(box);};
    const head=panel('Protocol performance');
    const latest=d.periods[0].values;
    cards(head,[['Volume · rolling 24h',money(d.rolling.complete?d.rolling.volume_usd:null),`${d.rolling.covered_chains??'—'}/${d.rolling.expected_chains??4} configured chains`],['Reported trades · rolling 24h',integer(d.rolling.complete?d.rolling.trades:null),`Volume / reported trade: ${money(d.rolling.complete?d.rolling.volume_per_reported_trade_usd:null)}`],['Fees · completed day',money(latest.fees.total),growth(latest.fees.growth)+' vs prior day'],['Revenue · completed day',money(latest.revenue.total),growth(latest.revenue.growth)+' vs prior day'],['Lifetime volume',money(d.lifetime.volume),'Official Gains rounded counter'],['Lifetime fees',money(d.lifetime.fees),'DeFiLlama'],['Lifetime revenue',money(d.lifetime.revenue),'DeFiLlama'],['Open positions · returned',integer(d.exposure.observed),`${d.exposure.chains}/4 chains with validated exposure counts`]]);
    const activity=panel('Protocol activity · fees, revenue and volume');
    note(activity,d.end?`Completed UTC periods through ${offset(d.end,-1)}. Volume: OpenChainBench; fees/revenue: DeFiLlama.`:'Completed UTC cutoff unavailable.');
    const cell=s=>s.total===null?'—':money(s.total)+(s.complete?'':`* (${s.observed}/${s.expected}d)`);
    table(activity,['Period','Volume','Fees','Revenue'],[...d.periods.map(p=>[`${p.days}D`,...fields.map(k=>cell(p.values[k]))]),['Lifetime',...fields.map(k=>money(d.lifetime[k]))]]);
    note(activity,'* Observed subtotal, not a complete period. Lifetime counters use different source scopes.');
    activity.append(make('h3','Growth vs previous equivalent period'));
    table(activity,['Period','Volume','Fees','Revenue'],d.periods.map(p=>[`${p.days}D`,...fields.map(k=>growth(p.values[k].growth))]));
    const averages=panel('Average activity & fee efficiency');
    const label=make('label','Historical lookback '),select=make('select');select.setAttribute('aria-label','Average activity and chart lookback');
    for(const [key,text] of [[7,'7 days'],[30,'30 days'],[90,'90 days'],[365,'365 days'],['all','All retained history']]){const opt=make('option',text);opt.value=String(key);select.append(opt);}select.value=String(options.lookback||365);if(!select.value)select.value='365';label.append(select);averages.append(label);
    const avgBody=make('div');averages.append(avgBody);
    const distribution=panel('Trading activity by chain');
    table(distribution,['Chain','Rolling 24h volume','Reported trades','Volume share'],d.chains.map(c=>[c.chain,money(c.volume),integer(c.trades),percent(d.rolling.complete?ratio(c.volume,d.rolling.volume_usd,100):null)]));
    note(distribution,'Four configured chains only; unavailable chains are not zero.');
    const charts=panel('Historical charts'),chartBody=make('div');charts.append(chartBody);
    const open=panel('Open positions & trader exposure');
    table(open,['Chain','Returned positions','Exposure fields','Estimated PnL'],d.exposure.perChain.map((r,i)=>[r.chain,integer(r.observed),integer(r.included),integer(d.pnl.perChain[i].included)]));
    note(open,'Returned backend positions only; excludes pending orders. Exposure fields are not marked-to-market open interest.');
    if(options.openPositionDetails)open.append(options.openPositionDetails);
    const cov=panel('Open market coverage');
    for(const [name,c] of [['Exposure-field coverage',d.exposure],['Estimated gross PnL coverage',d.pnl]]){const row=make('div',null,'ta-coverage');row.append(make('strong',`${name}: ${percent(c.pct)}`));const bar=make('progress');bar.max=100;if(c.pct!==null)bar.value=c.pct;bar.setAttribute('aria-label',name);row.append(bar,make('small',`${integer(c.included)} / ${integer(c.observed)} returned positions · ${c.chains}/4 chains with validated counts`));cov.append(row);}
    note(cov,'Missing price mappings and other failed PnL inputs reduce PnL coverage; 100% exposure coverage does not mean 100% pricing coverage. PnL is gross and indicative.');
    if(d.missingMarks.length){const details=make('details');details.append(make('summary','Missing market marks (reported)'));table(details,['Pair · reason','Positions'],d.missingMarks);cov.append(details);}
    const health=panel('Data health');
    if(options.dataHealth)health.append(options.dataHealth);else {
      const a=metrics.aggregates||{};
      const healthRows=[...(a.source_health||[]).filter(r=>r.dataset==='Open PnL estimates'||r.dataset==='Collection version'),...(a.market_source_health||[]).filter(r=>r.dataset==='gains-network')];
      if(healthRows.length)table(health,['Dataset','Coverage','Detail'],healthRows.map(r=>[r.dataset,r.coverage||'unknown',r.detail||'—']));
      note(health,'Source completeness is shown in the period and coverage tables above. No additional collection is performed.');
    }
    function chart(parent,k,s) {
      const title=k[0].toUpperCase()+k.slice(1);const block=make('div',null,'ta-chart');block.append(make('h3',`${title} · daily / 7D / 30D averages`));
      const days=s.days,start=s.values[k].start;
      if(!start||!days){note(block,'No completed daily data.');parent.append(block);return;}
      const series=Array.from({length:days},(_,i)=>d.maps[k].get(offset(start,i))??null);
      if(!series.some(valid)){note(block,'No observations in selected period.');parent.append(block);return;}
      const ma=n=>series.map((_,i)=>{if(i+1<n)return null;const xs=series.slice(i-n+1,i+1);return xs.every(valid)?sum(xs)/n:null;});
      const lines=[series,ma(7),ma(30)];
      function draw(lines,max,label) {
      const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 640 160');svg.setAttribute('role','img');svg.setAttribute('aria-label',`${label} from ${start} to ${offset(d.end,-1)}; gaps indicate missing days`);
      for(const [j,line] of lines.entries()){
        let path='',prev=false;for(let i=0;i<line.length;i++){const v=line[i];if(!valid(v)){prev=false;continue;}const x=5+i*630/Math.max(1,days-1),y=145-v/max*135;path+=(prev?'L':'M')+x+' '+y+' ';if(!prev)path+='l0.01 0 ';prev=true;}
        const p=doc.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',path);p.setAttribute('fill','none');p.setAttribute('class',`ta-line-${j}`);p.setAttribute('stroke-width',j===0?'1.5':'2');svg.append(p);
      }
      block.append(svg);
      }
      const max=Math.max(1,...series.filter(valid));draw(lines,max,`${title} daily and moving averages`);
      note(block,`${start} → ${offset(d.end,-1)} · daily (neutral) / 7D (blue) / 30D (amber) · max ${money(max)} · ${s.values[k].observed}/${days} days`);
      let running=0,complete=true;
      const cumulative=series.map(v=>{if(!valid(v))complete=false;if(!complete)return null;running+=v;return running;});
      block.append(make('h3',`Cumulative ${title.toLowerCase()} · selected period`));
      if(cumulative.some(valid))draw([cumulative],Math.max(1,...cumulative.filter(valid)),`Cumulative ${title.toLowerCase()}`);
      note(block,complete?`Total: ${money(running)}`:'Cumulative series stops at the first missing date; complete total unavailable.');parent.append(block);
    }
    function update(){const s=d.lookbacks.find(x=>String(x.key)===select.value)||d.lookbacks[3];avgBody.replaceChildren();chartBody.replaceChildren();table(avgBody,['Average equivalent','Volume','Fees','Revenue'],[[1,'Daily'],[7,'Weekly'],[30,'Monthly (30D)'],[365,'Yearly (365D)']].map(([n,l])=>[l,...fields.map(k=>money(s.values[k].average===null?null:s.values[k].average*n))]));note(avgBody,fields.map(k=>`${k}: ${s.values[k].observed}/${s.days} days`).join(' · ')+' · averages use observed days only; not forecasts.');const e=s.economics;cards(avgBody,[['Effective fee rate',e.feeBps===null?'—':e.feeBps.toFixed(2)+' bps'],['Fees / $1M volume',money(e.feesPerMillion)],['Revenue / $1M volume',money(e.revenuePerMillion)],['Revenue / fees',percent(e.revenueCapture)]]);note(avgBody,'Indicative cross-source ratios require complete matching dates; not the contractual fee schedule.');for(const k of fields)chart(chartBody,k,s);}
    select.addEventListener('change',update);update();container.replaceChildren(root);return d;
  }
  const api={calculate,render};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.GainsTradingActivity=api;
})(typeof globalThis==='object'?globalThis:this);
