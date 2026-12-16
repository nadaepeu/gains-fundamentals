const chartGroup=(...charts)=>{const empty=[],visible=[];for(const c of charts)(c.includes('class="empty chart-empty"')?empty:visible).push(c);return `<div class="chart-grid-layout">${visible.join('')}${empty.length===1?empty[0]:''}</div>${empty.length>1?`<details class="holdings-detail chart-empty-group"><summary>${empty.length} charts without observations</summary><div class="chart-grid-layout">${empty.join('')}</div></details>`:''}`;};
// Point labels are escaped, and work for both normal and cloned expanded SVGs.
function pointAttrs(day,value,label='',hourly=false){const iso=new Date(day).toISOString(),date=hourly?localTimestamp(day):iso.slice(0,10);const text=[date,label,value].filter(v=>v!==''&&v!=null).join(' · ');return `data-point="${esc(text)}" data-point-time="${iso}" tabindex="0" aria-label="${esc(text)}"`;}
// A persistent, in-flow readout avoids clipped popups and tiny touch targets.
const chartInspectors=new WeakMap();
let chartAnchor=null,chartGesture=null;
function chartInspectorText(state,point,announce=false){
    const [date,...value]=(point?.dataset.point||'').split(' · ');
    state.readout.setAttribute('aria-live',announce?'polite':'off');
    state.date.textContent=point?date:'';
    state.value.textContent=point?value.join(' · '):'Select a point';
    state.prev.disabled=state.index===0;
    state.next.disabled=state.index===state.points.length-1;
}
function hideChartPoint(){
    if(chartAnchor)chartAnchor.classList.remove('point-active');
    chartAnchor=null;chartGesture=null;
}
function showChartPoint(point,announce=false){
    if(!point||!point.isConnected)return;
    const state=chartInspectors.get(point.closest('svg.trend'));
    if(!state)return;
    if(chartAnchor!==point){
        if(chartAnchor)chartAnchor.classList.remove('point-active');
        chartAnchor=point;point.classList.add('point-active');
    }
    const index=state.points.indexOf(point);
    if(index!==state.index||announce){state.index=index;chartInspectorText(state,point,announce);}
}
function initChartInspectors(root){
    for(const svg of root.querySelectorAll('svg.trend')){
        if(chartInspectors.has(svg))continue;
        // Comparison charts have one DOM group per series: navigate chronologically.
        const points=[...svg.querySelectorAll('[data-point]')].sort((a,b)=>(a.dataset.pointTime||a.dataset.point).localeCompare(b.dataset.pointTime||b.dataset.point));
        if(!points.length)continue;
        const old=svg.nextElementSibling;if(old?.classList.contains('chart-inspector'))old.remove();
        for(const point of points)point.classList.remove('point-active');
        const toolbar=document.createElement('div');toolbar.className='chart-inspector';
        toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','Inspect '+(svg.getAttribute('aria-label')||'chart'));
        const prev=document.createElement('button'),next=document.createElement('button'),readout=document.createElement('div'),date=document.createElement('span'),value=document.createElement('span');
        for(const [button,label,symbol] of [[prev,'Previous observation','‹'],[next,'Next observation','›']]){button.type='button';button.textContent=symbol;button.setAttribute('aria-label',label);button.title=label;}
        readout.className='chart-inspector-readout';readout.setAttribute('aria-atomic','true');date.className='chart-inspector-date';value.className='chart-inspector-value';readout.append(date,value);
        toolbar.append(prev,readout,next);svg.after(toolbar);
        const state={points,prev,next,readout,date,value,index:-1};chartInspectors.set(svg,state);
        const step=direction=>{const index=state.index<0?(direction<0?points.length-1:0):Math.max(0,Math.min(points.length-1,state.index+direction));showChartPoint(points[index],true);};
        prev.onclick=()=>step(-1);next.onclick=()=>step(1);
        // A single observation is more useful as a dated readout than an empty selector.
        if(points.length===1){state.index=0;toolbar.classList.add('single-observation');chartInspectorText(state,points[0]);}
        else chartInspectorText(state,null);
    }
}
function chartPointGeometry(svg){return [...svg.querySelectorAll('[data-point]')].map(point=>{const r=point.getBoundingClientRect();return {point,x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,bottom:r.bottom};});}
function nearestChartPoint(svg,x,y,byTime=false,geometry=null){
    let best=null,dist=Infinity,vertical=Infinity;
    for(const p of geometry||chartPointGeometry(svg)){
        // Touch selects the nearest date, and the nearest series/segment at that date.
        const dy=Math.max(0,p.top-y,y-p.bottom),d=byTime?Math.abs(x-p.x):Math.hypot(x-p.x,dy);
        if(d<dist-0.01||(Math.abs(d-dist)<=0.01&&dy<vertical)){best=p.point;dist=d;vertical=dy;}
    }
    return byTime||dist<=30?best:null;
}
document.addEventListener('pointermove',e=>{
    if(e.pointerType==='touch'){
        const g=chartGesture;if(!g||g.id!==e.pointerId)return;
        const dx=Math.abs(e.clientX-g.x),dy=Math.abs(e.clientY-g.y);
        if(!g.scrub&&dy>8&&dy>dx){chartGesture=null;return;}
        if(dx>8&&dx>=dy)g.scrub=true;
        if(g.scrub)showChartPoint(nearestChartPoint(g.svg,e.clientX,e.clientY,true,g.geometry));
        return;
    }
    const svg=e.target.closest?.('svg.trend');if(!svg)return;
    const p=nearestChartPoint(svg,e.clientX,e.clientY);if(p)showChartPoint(p);
});
document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return;
    if(!e.isPrimary){chartGesture=null;return;}
    const svg=e.target.closest?.('svg.trend');
    chartGesture=svg&&chartInspectors.has(svg)?{svg,id:e.pointerId,x:e.clientX,y:e.clientY,scrub:false,geometry:chartPointGeometry(svg)}:null;
});
document.addEventListener('pointerup',e=>{
    const g=chartGesture;if(!g||g.id!==e.pointerId)return;
    chartGesture=null;
    if(g.scrub||Math.hypot(e.clientX-g.x,e.clientY-g.y)<=8)showChartPoint(nearestChartPoint(g.svg,e.clientX,e.clientY,true,g.geometry),true);
});
document.addEventListener('pointercancel',e=>{if(chartGesture?.id===e.pointerId)chartGesture=null;});
document.addEventListener('focusin',e=>{if(e.target.matches?.('[data-point]'))showChartPoint(e.target,true);});
document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){hideChartPoint();return;}
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)||!e.target.matches?.('svg.trend [data-point]'))return;
    const state=chartInspectors.get(e.target.closest('svg.trend'));if(!state)return;
    const i=state.points.indexOf(e.target),next=e.key==='Home'?0:e.key==='End'?state.points.length-1:Math.max(0,Math.min(state.points.length-1,i+(e.key==='ArrowLeft'?-1:1)));
    e.preventDefault();state.points[next].focus();
});
window.addEventListener('resize',()=>{chartGesture=null;});window.addEventListener('scroll',()=>{chartGesture=null;},true);
function collateralDomain(values,scale){
    const valid=values.map(num).filter(v=>v!==null&&v>=0),positive=valid.filter(v=>v>0);
    const log=scale==='log';
    const lo=log?10**Math.floor(Math.log10(Math.min(100,...positive))):0;
    const hi=log?10**Math.max(Math.floor(Math.log10(lo))+1,Math.ceil(Math.log10(Math.max(100,...positive)))):Math.max(100,...valid);
    const position=v=>log?(v>0?(Math.log10(v)-Math.log10(lo))/(Math.log10(hi)-Math.log10(lo)):null):v/hi;
    return {lo,hi,position,log};
}
const collateralScaleControl=()=>selector('collateralScale',[['log','Logarithmic'],['linear','Linear']],collateralScale);
function collateralBars(rows){
    const d=collateralDomain(rows.map(r=>r.collateralization_pct),collateralScale),p=v=>Math.max(0,Math.min(100,100*d.position(v))),ref=p(100);
    const label=d.log?'Logarithmic axis (equal distances represent equal ratios). Zero cannot be plotted on a log axis.':'Linear axis (equal distances represent equal percentage-point changes).';
    const axis=`<div class="barrow oc-axis"><span>Scale</span><div class="oc-axis-track"><span>${esc(pct(d.lo))}</span><span>${esc(pct(d.hi))}</span></div><b></b></div>`;
    return collateralScaleControl()+`<p class="sub">${esc(label)} Dashed marker = 100% collateralization. Red = below 100%.</p>`+axis+rows.map(r=>{const v=num(r.collateralization_pct),name=chain(r.chain)+' '+r.vault,valid=v!==null&&v>=0,plot=valid&&(!d.log||v>0),pos=plot?p(v):0;return `<div class="barrow"><span>${esc(name)}</span><div class="track oc-track" role="img" aria-label="${esc(name+' '+pct(valid?v:null)+(valid&&v===0&&d.log?' (not plottable on log scale)':''))}">${plot?`<div class="fill ${v<100?'negative':'accent'}" style="width:${pos}%"></div><span class="oc-dot${v<100?' oc-negative':''}" style="left:${pos}%" title="${esc(pct(v))}"></span>`:''}<span class="oc-reference" style="left:${ref}%" title="100% collateralization"></span></div><b>${esc(pct(valid?v:null))}</b></div>`;}).join('');
}
function compactChartAxis(value,format){
    if(format===usd&&Math.abs(value)>=10000)return compact(value);
    if(format!==fmt||Math.abs(value)<10000)return format(value);
    const magnitude=Math.abs(value),unit=magnitude>=1e9?[1e9,'B']:magnitude>=1e6?[1e6,'M']:[1e3,'K'];
    return (value/unit[0]).toLocaleString('en-US',{maximumFractionDigits:4})+unit[1];
}
// Zoomed linear coverage axis: always include the 100% threshold when nearby.
function focusedCoverageDomain(values){
    const valid=values.map(num).filter(v=>v!==null&&v>=0);
    if(!valid.length)return null;
    let lo=Math.min(...valid),hi=Math.max(...valid);
    if(lo<=105&&hi>=95){lo=Math.min(lo,100);hi=Math.max(hi,100);}
    const pad=Math.max(.1,(hi-lo)*.12);
    lo=Math.max(0,lo-pad);hi+=pad;
    return {lo,hi,position:v=>(v-lo)/(hi-lo),log:false};
}
function chart(title,rows,key,format=compact,scale=null,cadence=86400000,eventDays=false,countMax=null){
    const hourly=cadence===3600000,fiveMinute=cadence===300000,intraday=hourly||fiveMinute,interval=fiveMinute?'five-minute':hourly?'hourly':'daily', timeLabel=d=>intraday?localTimestamp(d):new Date(d).toISOString().slice(0,10);
    const all=rows.map(r=>({d:Date.parse(r.day),v:num(typeof key==='function'?key(r):r[key])})).filter(p=>Number.isFinite(p.d)&&p.v!==null).sort((a,b)=>a.d-b.d);
    const points=all.filter(p=>scale==='log'?p.v>0:['linear','coverage-focus'].includes(scale)?p.v>=0:true),omitted=all.length-points.length;
    const scaleNote=scale==='log'?' Logarithmic y-axis; nonpositive values are not plotted.':scale==='linear'?' Linear y-axis.':scale==='coverage-focus'?' Zoomed linear y-axis (not zero-based); 100% reference shown when in range.':'';
    if(!points.length)return panel(title,(eventDays?'Retained receipt dates only; unobserved days are unknown.':(fiveMinute?'Five-minute':hourly?'Hourly':'Daily')+' observations, gaps are not zero.')+scaleNote, '<p class="empty chart-empty">'+(omitted?'No plottable observations for this scale.':(eventDays?'No retained receipt dates.':'No '+interval+' observations yet.'))+'</p>').replace('class="panel"','class="panel chart-card"');
    const countAxis=Number.isSafeInteger(countMax)&&countMax>0;
    const domain=countAxis?{lo:0,hi:countMax,position:v=>v/countMax}:scale==='coverage-focus'?focusedCoverageDomain(points.map(p=>p.v)):scale?collateralDomain(points.map(p=>p.v),scale):null;
    let t0=points[0].d,t1=points.at(-1).d,lo=domain?domain.lo:Math.min(...points.map(p=>p.v)),hi=domain?domain.hi:Math.max(...points.map(p=>p.v)),x=p=>12+(t1===t0?188:(p.d-t0)/(t1-t0)*376),y=p=>142-(domain?domain.position(p.v):hi===lo?.5:(p.v-lo)/(hi-lo))*110;
    let lines=points.slice(1).map((p,i)=>p.d-points[i].d===cadence?`<line x1="${x(points[i])}" y1="${y(points[i])}" x2="${x(p)}" y2="${y(p)}"/>`:'').join('');
    const ref=domain&&!countAxis&&domain.lo<=100&&domain.hi>=100?`<line class="oc-chart-reference" x1="12" x2="388" y1="${y({v:100})}" y2="${y({v:100})}"/><text class="chart-text" x="388" y="${Math.max(30,y({v:100})-4)}" text-anchor="end">100%</text>`:'';
    const latest=scale?all.at(-1).v:points.at(-1).v;
    const sparse=points.length<=2&&!domain,flat=!domain&&hi===lo;
    const gridPath=flat?'M12 87H388':'M12 32H388M12 87H388M12 142H388';
    const axisLabels=flat?`<text x="12" y="81">${esc(compactChartAxis(lo,format))}</text>`:`<text x="12" y="19">${esc(compactChartAxis(hi,format))}</text><text x="12" y="157">${esc(compactChartAxis(lo,format))}</text>`;
    const gaps=eventDays?0:Math.max(0,Math.round((t1-t0)/cadence)+1-new Set(points.map(p=>p.d)).size);
    const change=points.length===2?points[1].v-points[0].v:null;
    const changeNote=change!==null&&points[0].v!==0?` · ${change>=0?'+':''}${(change/Math.abs(points[0].v)*100).toFixed(3)}% change`:'';
    return panel(title,(eventDays?'Cumulative retained receipts on observed event dates; gaps are not evidence of zero redemptions.':fiveMinute?'Five-minute observations; line breaks indicate missing slots.':hourly?'Latest recorded observation per UTC hour; line breaks indicate missing hours.':'Latest recorded observation per UTC date; line breaks indicate missing days.')+scaleNote,`<div class="chart-summary"><b>${esc(format(latest))}</b><span>${points.length} ${eventDays?'receipt date':interval+' observation'}${points.length===1?'':'s'}${esc(changeNote)}${gaps?' · '+gaps+' missing '+(fiveMinute?'slot':hourly?'hour':'day')+(gaps===1?'':'s'):''}${flat?(points.length===1?' · Single observation':' · Flat'):sparse?' · Auto-scale':''}${scale?' · '+(scale==='log'?'Log':scale==='coverage-focus'?'Linear · zoomed'+(domain.lo>100?' · 100% below scale':domain.hi<100?' · 100% above scale':''):'Linear'):''}${omitted?' · '+omitted+' not plotted':''}</span></div><svg class="trend${sparse?' sparse-trend':''}" viewBox="0 0 400 190" role="img" aria-label="${esc(title+' '+interval+' observations'+scaleNote)}"><g class="chart-grid"><path d="${gridPath}"/></g>${ref}<g class="chart-line">${lines}</g><g class="chart-point">${points.map(p=>`<circle cx="${x(p)}" cy="${y(p)}" r="3" ${pointAttrs(p.d,format===compact?usd(p.v):format(p.v),'',intraday)}></circle>`).join('')}</g><g class="chart-text">${axisLabels}<text x="12" y="180">${esc(timeLabel(t0))}</text>${t1!==t0?`<text x="388" y="180" text-anchor="end">${esc(timeLabel(t1))}</text>`:''}</g></svg>`).replace('class="panel"','class="panel chart-card"');
}
// Signed daily flows: retain the entire calendar, including leading and trailing gaps.
function signedDailyFlowChart(title,rows){
    const valid=rows.filter(r=>Number.isFinite(r.value)), partial=rows.filter(r=>r.value===null&&Number.isFinite(r.partialValue)), max=Math.max(1,...valid.map(r=>Math.abs(r.value)),...partial.map(r=>Math.abs(r.partialValue))), left=72,right=684,step=(right-left)/Math.max(1,rows.length),zero=104,scale=76/max;
    const x=i=>Math.round((left+step*(i+.5))*100)/100, signedUsd=v=>(v>0?'+':'')+compact(v);
    const marks=rows.map((r,i)=>{const xx=x(i),w=Math.round(Math.min(24,step*.68)*100)/100,isPartial=r.value===null&&Number.isFinite(r.partialValue),v=isPartial?r.partialValue:r.value,attrs=pointAttrs(Date.parse(r.day),isPartial?'Partial subtotal: '+usd(v)+' · '+r.priced+'/'+r.expected+' vaults':v===null?'Unavailable':usd(v));
        if(isPartial)return v===0?`<circle class="pnl-partial-zero" cx="${xx}" cy="${zero}" r="3" ${attrs}/>`:`<rect class="pnl-partial ${v>0?'positive':'negative'}" x="${(xx-w/2).toFixed(2)}" y="${Math.min(zero,zero-v*scale).toFixed(2)}" width="${w}" height="${(Math.abs(v)*scale).toFixed(2)}" ${attrs}/>`;
        if(r.value===null)return `<path class="pnl-gap" d="M${xx-3} ${zero-3}l6 6m-6 0l6 -6" ${attrs}/>`;
        if(r.value===0)return `<circle class="pnl-zero" cx="${xx}" cy="${zero}" r="3" ${attrs}/>`;
        return `<rect class="pnl-flow ${r.value>0?'positive':'negative'}" x="${(xx-w/2).toFixed(2)}" y="${Math.min(zero,zero-r.value*scale).toFixed(2)}" width="${w}" height="${(Math.abs(r.value)*scale).toFixed(2)}" ${attrs}/>`;
    }).join('');
    const ticks=rows.map((r,i)=>i===0||i===rows.length-1||(i%7===0&&i<rows.length-3)?`<text x="${x(i)}" y="200" text-anchor="${i===0?'start':i===rows.length-1?'end':'middle'}">${esc(r.day.slice(5))}</text>`:'').join('');
    return panel(title,'Signed vault counter movement in USD, not verified net trader profit. Missing dates are marked ×; zero observations are dots.',
        `<div class="chart-summary"><b>${valid.length?esc(signedUsd(valid.at(-1).value)):'—'}</b><span>${valid.length} / ${rows.length} complete daily observations${partial.length?' · '+partial.length+' partial days':''}${valid.length?' · latest observed '+esc(valid.at(-1).day):' · no fully priced days'}</span></div><svg class="trend pnl-daily-trend" viewBox="0 0 700 212" role="img" aria-label="${esc(title+'; signed daily observations and missing days')}"><g class="chart-grid"><path d="M72 28H684M72 180H684"/></g><line class="pnl-zero-line" x1="72" x2="684" y1="104" y2="104"/><g class="chart-text"><text x="66" y="31" text-anchor="end">${valid.length||partial.length?esc(signedUsd(max)):'—'}</text><text x="66" y="108" text-anchor="end">$0</text><text x="66" y="183" text-anchor="end">${valid.length||partial.length?esc(signedUsd(-max)):'—'}</text>${ticks}</g>${marks}</svg><p class="sub">Positive / negative counter changes · Solid: full · dashed: partial · dot: zero · ×: unavailable.</p>`).replace('class="panel"','class="panel chart-card pnl-daily-card"');
}
const holdingsCompositionKeys=['staking','legacy_staking','vault','cex','dex'];
function holdingsCompositionSeries(history,key){
    if(!key)return [];
    return history.filter(r=>{
        const o=r.observed, cats=arr(o?.categories), total=num(o?.gns);
        if(o?.complete_identified!==true||o.coverage_key!==key||!Number.isFinite(Date.parse(r.day))||cats.length!==holdingsCompositionKeys.length||total===null||total<0)return false;
        const values=holdingsCompositionKeys.map(k=>{const c=cats.find(x=>x.key===k);return c&&num(c.expected_count)!==null&&num(c.read_count)===num(c.expected_count)?num(c.gns):null;});
        return values.every(v=>v!==null&&v>=0)&&Math.abs(values.reduce((a,b)=>a+b,0)-total)<=Math.max(1e-8,total*1e-12);
    }).map(r=>({day:r.day,values:holdingsCompositionKeys.map(k=>num(r.observed.categories.find(c=>c.key===k).gns))})).sort((a,b)=>a.day.localeCompare(b.day));
}
function holdingsCompositionChart(history,key,names){
    const rows=holdingsCompositionSeries(history,key), title='GNS in staking and exchanges by category', note='Actual token balances, not staking accounting balances. Only complete observations matching the current identified address set; gaps are not zero.';
    if(!rows.length)return panel(title,note,'<p class="empty">No comparable category observations yet. Requires a fresh complete Monitor collection.</p>');
    const colors=['#3978c6','#a18bd4','#208d83','#d89235','#c65d82'], dates=rows.map(r=>Date.parse(r.day)), first=dates[0],last=dates.at(-1), max=Math.max(1,...rows.map(r=>r.values.reduce((a,b)=>a+b,0))), step=350/Math.max(1,(last-first)/86400000+1), width=Math.min(24,step*.8);
    const bars=rows.map((r,i)=>{let bottom=144;return r.values.map((v,j)=>{const h=112*v/max;bottom-=h;return v>0?`<rect x="${25+step*((dates[i]-first)/86400000+.5)-width/2}" y="${bottom}" width="${width}" height="${h}" fill="${colors[j]}" ${pointAttrs(dates[i],fmt(v)+' GNS',names[holdingsCompositionKeys[j]])}/>`:'';}).join('');}).join('');
    return panel(title,note,`<div class="holdings-legend">${holdingsCompositionKeys.map((k,i)=>`<span><i style="background:${colors[i]}"></i>${esc(names[k])}</span>`).join('')}</div><svg class="trend" viewBox="0 0 400 180" role="img" aria-label="${esc(title)}"><g class="chart-grid"><path d="M25 32H375M25 88H375M25 144H375"/></g>${bars}<g class="chart-text"><text x="25" y="20">${esc(compactChartAxis(max,fmt))} GNS</text><text x="25" y="157">0</text><text x="25" y="174">${esc(rows[0].day)}</text>${rows.length>1?`<text x="375" y="174" text-anchor="end">${esc(rows.at(-1).day)}</text>`:''}</g></svg>`);
}
function historyCharts(){let h=a().daily_history||{},g=gains(),d=new Date(Date.parse(data.observed_at)-86400000).toISOString().slice(0,10),flows=arr(h.flows).length?h.flows:[{day:d,fees:g.fees_1d,revenue:g.revenue_1d,volume:g.volume_1d}],stocks=stockRows();const choices={fees:()=>chart('Daily fees',flows,'fees'),revenue:()=>chart('Daily revenue',flows,'revenue'),valuation:()=>chart('P / revenue (daily annualized)',stocks,'p_revenue_1d',mul),volume:()=>chart('Daily volume (historical fallback)',flows,'volume'),ocb:()=>chart('Daily volume (OpenChainBench)',flows,r=>r.ocb_volume?.Gains??(r.day===a().last_completed_day_volume?.day_utc?a().last_completed_day_volume.volume_usd:null))};return selector('gainsHistoryMetric',[['fees','Fees'],['revenue','Revenue'],['valuation','P / revenue'],['volume','Volume · fallback'],['ocb','Volume · OpenChainBench']],gainsHistoryMetric)+chartGroup((choices[gainsHistoryMetric]||choices.fees)());}
