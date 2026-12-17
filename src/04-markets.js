// Point-in-time book simulations and externally supplied directional Gains trade scenarios.
let directionalPair='BTC/USD', directionalClass='all', directionalBasis='round', directionalSide='long', directionalHours='24', directionalLeverage='10', directionalUnit='usd', directionalGains='';
const directionalFinite=v=>typeof v==='number'&&Number.isFinite(v);
function directionalFresh(stamp){const end=Date.parse(data.completed_at||data.observed_at),age=end-Date.parse(stamp);return Number.isFinite(age)&&age>=-300000&&age<=7200000;}
function directionalCosts(row,n,side,hours,lev){
    const q=arr(row.sizes).find(x=>x.notional_usd===n),valid=v=>directionalFinite(v)&&v>0;
    if(row.status!=='observed'||!directionalFresh(row.as_of))return {};
    const eligible=directionalFinite(row.max_leverage)&&lev<=row.max_leverage;
    if(!eligible)return {};
    const buy=valid(q?.buy_quote)?q.buy_quote:null,sell=valid(q?.sell_quote)?q.sell_quote:null;
    const open=side==='long'?(buy===null?null:buy-n):(sell===null?null:n-sell),close=side==='long'?(sell===null?null:n-sell):(buy===null?null:buy-n);
    const round=open!==null&&close!==null?open+close:null;
    const funding=directionalFinite(row.funding_hourly_long_bps)&&directionalFresh(row.funding_retrieved_at)?row.funding_hourly_long_bps*hours*(side==='short'?-1:1)*n/10000:null;
    // Fee scenario applies to the actual filled quote on each leg, not the mid notional.
    const scenario=row.taker_fee_scenario, rate=scenario?.bps;
    const feeValid=row.venue==='Hyperliquid'&&typeof row.coin==='string'&&!row.coin.includes(':')&&scenario?.basis==='standard_tier_assumption'&&directionalFinite(rate)&&rate>=0&&rate<=100;
    const fee=q=>feeValid&&q!==null?q*rate/10000:null;
    const open_fee=fee(side==='long'?buy:sell),close_fee=fee(side==='long'?sell:buy),trade_fees=[open_fee,close_fee].every(directionalFinite)?open_fee+close_fee:null;
    const matched=Math.abs(Date.parse(row.as_of)-Date.parse(row.funding_retrieved_at))<=120000;
    return {open,close,round,funding,borrow:null,open_fee,close_fee,trade_fees,
        combined:round!==null&&funding!==null&&matched?round+funding:null,
        modeled_with_fees:matched&&[round,funding,trade_fees].every(directionalFinite)?round+funding+trade_fees:null};
}
function gainsScenarioCosts(row,n,hours){
    if(!row||!directionalFresh(row.as_of))return {};
    const bps=v=>directionalFinite(v)?v*n/10000:null;
    const open=bps(row.opening_bps),close=bps(row.closing_bps),funding=directionalFinite(row.funding_daily_bps)?bps(row.funding_daily_bps*hours/24):null;
    const borrow=[row.borrowing_v1_apr_pct,row.borrowing_v2_apr_pct].every(directionalFinite)?(row.borrowing_v1_apr_pct+row.borrowing_v2_apr_pct)/100*n*hours/(365*24):null;
    const round=open!==null&&close!==null?open+close:null;
    return {open,close,round,funding,borrow,combined:[round,funding,borrow].every(directionalFinite)?round+funding+borrow:null};
}
function gainsApiCosts(row,n,side,hours,lev){
    if(!row||!row.market_open||!directionalFresh(row.retrieved_at)||![row.min_leverage,row.max_leverage,row.min_position_usd,row.min_collateral_usd].every(directionalFinite)||lev<row.min_leverage||lev>row.max_leverage||n<row.min_position_usd||n/lev<row.min_collateral_usd)return {};
    const q=arr(row.sizes).find(x=>x.notional_usd===n),fresh=row.book_status==='observed'&&directionalFresh(row.as_of),buy=fresh&&directionalFinite(q?.buy_quote)?q.buy_quote:null,sell=fresh&&directionalFinite(q?.sell_quote)?q.sell_quote:null;
    const open=side==='long'?(buy===null?null:buy-n):(sell===null?null:n-sell),close=side==='long'?(sell===null?null:n-sell):(buy===null?null:buy-n),round=[open,close].every(directionalFinite)?open+close:null;
    const fee=r=>[r,row.fee_floor_usd].every(directionalFinite)?Math.max(n,row.fee_floor_usd)*r/10000:null,open_fee=fee(row.open_fee_bps),close_fee=fee(row.close_fee_bps),trade_fees=[open_fee,close_fee].every(directionalFinite)?open_fee+close_fee:null;
    const rate=r=>directionalFresh(row.rates_as_of)&&directionalFinite(r)?r*n*hours/10000:null,funding=rate(side==='long'?row.funding_long_hourly_bps:row.funding_short_hourly_bps),borrow=rate(row.borrowing_hourly_bps),holding=[funding,borrow].every(directionalFinite)?funding+borrow:null;
    const matched=Math.abs(Date.parse(row.as_of)-Date.parse(row.rates_as_of))<=120000&&Math.abs(Date.parse(row.as_of)-Date.parse(row.retrieved_at))<=120000;
    return {open,close,round,open_fee,close_fee,trade_fees,funding,borrow,holding,fixed_spread:directionalFinite(row.spread_bps)?n*row.spread_bps/20000:null,combined:matched&&[round,trade_fees,holding].every(directionalFinite)?round+trade_fees+holding:null};
}
function directionalMatrix(){
    const books=arr(a().directional_execution?.rows),gainsRows=arr(a().gains_execution_scenarios?.rows),apiRows=arr(a().gains_execution_api?.rows),classes={};
    for(const r of books){if(typeof r.pair==='string')classes[r.pair]=r.coin?.includes(':')?({'EUR/USD':'Forex','XAU/USD':'Commodities','AAPL/USD':'Stocks','NVDA/USD':'Stocks','SPX500/USD':'Indices','NAS100/USD':'Indices'}[r.pair]||'Other'):'Crypto';}
    for(const r of arr(a().news?.pair_status?.rows)){const pair=r.pair||r.name;if(typeof pair==='string'&&pair.includes('/')&&!classes[pair])classes[pair]=r.asset_class||'Other';}
    for(const r of gainsRows){if(typeof r.pair==='string'&&!classes[r.pair])classes[r.pair]='Other';}
    for(const r of apiRows)if(typeof r.pair==='string')classes[r.pair]=({crypto:'Crypto',forex:'Forex',stocks:'Stocks',commodities:'Commodities',indices:'Indices'})[r.group]||'Other';
    const pairs=Object.keys(classes).filter(p=>directionalClass==='all'||classes[p]===directionalClass).sort();
    if(!pairs.length)return panel('Directional execution & holding costs','Point-in-time book simulations and explicit Gains trade scenario inputs.',callout('No directional markets collected yet. Requires Monitor v0.6.10 and a fresh published snapshot.'));
    const pair=pairs.includes(directionalPair)?directionalPair:pairs[0], side=directionalSide,hours=Number(directionalHours),lev=Number(directionalLeverage),basis=directionalBasis;
    const candidates=gainsRows.filter(r=>r.pair===pair&&r.side===side&&directionalFresh(r.as_of)),key=r=>r.chain+' / '+r.collateral, choices=[...new Set(candidates.map(key))],chosen=choices.includes(directionalGains)?directionalGains:choices[0],g=candidates.filter(r=>key(r)===chosen),gr=g.length===1?g[0]:null;
    const api=apiRows.find(r=>r.pair===pair);
    const venues=[{name:'Gains trade · Arbitrum API',row:api,api:true},...(gr?[{name:'Gains trade · '+key(gr),row:gr,scenario:true}]:[]),...books.filter(r=>r.pair===pair).map(r=>({name:r.venue+' · '+r.coin,row:r,scenario:false}))];
    const labels={open:'Opening',close:'Closing',round:'Round trip',funding:'Funding',borrow:'Borrowing',holding:'Funding + borrowing',trade_fees:'Base trading fees (both legs)',combined:'Combined modeled cost (scope varies)',modeled_with_fees:'Book + base fees + funding (scenario)'};
    const cost=(v,n)=>directionalFinite(v)?(directionalUnit==='bps'?fmt(v/n*10000,4)+' bps':usd(v)):'Unavailable';
    const cell=(v,n)=>{const c=v.api?gainsApiCosts(v.row,n,side,hours,lev):v.scenario?gainsScenarioCosts(v.row,n,hours):directionalCosts(v.row,n,side,hours,lev),val=c[basis];if(!directionalFinite(val))return '<span class="sub">—</span>';
        const detail=`<p class="sub">${esc(side)} · ${hours}h · ${lev}× modeled leverage · ${esc(v.api?'Gains virtual book and market-level rates; not an oracle fill':v.scenario?'External rate scenario; leverage eligibility not verified':'Book simulation; trading fees excluded')}</p>`+table(['Component','Cost'],[['Notional',usd(n)],['Modeled margin',usd(n/lev)],...Object.keys(labels).map(k=>[labels[k],cost(c[k],n)]),...(!v.api&&!v.scenario?[['Base opening fee (scenario)',cost(c.open_fee,n)],['Base closing fee (scenario)',cost(c.close_fee,n)],['Fee assumption',directionalFinite(c.trade_fees)?'Standard tier · not account-specific':'Unavailable']]:[]),...(v.api?[['Base opening fee',cost(c.open_fee,n)],['Base closing fee',cost(c.close_fee,n)],['Configured half-spread (reference only)',cost(c.fixed_spread,n)],['Rates retrieved',dt(v.row.rates_as_of)]]:[]),['Source time',dt(v.row.as_of||v.row.retrieved_at)]],r=>r.map(esc))+'<p class="sub">'+esc(v.api?'Combined = virtual book round trip + modeled base fees + reported funding and borrowing. Configured spread is not added separately; overlap with book is unverified. Collateral-specific rates, borrowing version split, fee discounts, close fee adjustments and gas are not modeled.':v.scenario?'Borrowing APRs are applied to constant notional, with no compounding; rate inputs must already be normalized to notional. Not a contract quote.':'Same base quantity on both legs at unchanged book. Combined = book round trip + modeled funding; trading fees, borrowing and gas excluded. Separate fee scenario uses the standard-tier assumption on each filled quote, not an account fee. USD-like quote assumed at par.')+'</p>';
        return `<button type="button" class="execution-cell execution-quote" aria-haspopup="dialog" data-execution-title="${esc(v.name+' · '+pair)}" data-execution-details="${esc(detail)}">${esc(cost(val,n))}</button>`;};
    const opts=(id,vs,v)=>selector(id,vs,v);
    return panel('Directional execution & holding costs','Book simulations and external rate scenarios · different cost coverage; not ranked against one another.',`<div class="execution-controls">${opts('directionalClass',[['all','All asset classes'],...[...new Set(Object.values(classes))].sort().map(x=>[x,x])],directionalClass)}${opts('directionalPair',pairs.map(x=>[x,x]),pair)}${opts('directionalSide',[['long','Long'],['short','Short']],side)}${opts('directionalHours',[['1','1 hour'],['8','8 hours'],['24','1 day'],['168','7 days']],directionalHours)}${opts('directionalLeverage',[1,2,5,10,20,50,100].map(x=>[String(x),x+'×']),directionalLeverage)}${opts('directionalBasis',Object.entries(labels).map(([k,l])=>[k,l]),basis)}${opts('directionalUnit',[['usd','USD'],['bps','Basis points']],directionalUnit)}${choices.length?opts('directionalGains',choices.map(x=>[x,x]),chosen):''}</div>`+`<div class="execution-actions"><button type="button" class="execution-expand" data-market-label="${esc(pair)}" aria-haspopup="dialog">⛶ Expand matrix</button></div><div class="execution-matrix">${table(['Position notional',...venues.map(v=>v.name)], [1000,10000,100000,1000000],n=>[esc(usd(n)),...venues.map(v=>cell(v,n))])}</div><p class="sub">Hyperliquid: combined is book round trip plus funding only. Select the separate base-fee scenario for modeled fees on both legs; HIP-3 fees are not assumed. Book and funding observations must be within two minutes for combined costs. Gains trade: automatic public Arbitrum market rates and virtual book estimates; combined includes modeled base trading fees and reported holding rates when matched. Configured spread shown separately, not added twice. Missing inputs remain unavailable. Market identities are source-specific; virtual books are not actual oracle fills. ${link('https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint','Book source')}</p>`);
}
// Reference assumptions documented by the benchmark, not account-specific fees.
// Market-dependent/size-dependent fee venues are intentionally not hardcoded.
const executionFeeReferences=new Map([
    ['hyperliquid',[4.5,'Standard tier']],['dydx',[5,'Tier 0']],['lighter',[0,'Standard account; latency not modeled']],
    ['paradex',[0,'Retail interactive book']],['extended',[2.5,'Base tier']],['aster',[5,'Base tier']],
    ['binance',[5,'USDS-M base tier']],['okx',[5,'USDT perpetual base tier']],['gate',[5,'USDT perpetual base tier']],['bybit',[5.5,'Linear perpetual base tier']]
]);
const executionReferenceChecked='2026-12-07';
function executionScheduleEstimate(row){
    const ref=executionFeeReferences.get(row.slug),stamp=Date.parse(row.stamp||data.observed_at),age=stamp-Date.parse(executionReferenceChecked);
    if(!ref||!['BTC','ETH','SOL'].includes(tierAsset)||!Number.isFinite(row.rate)||row.rate<ref[0]||!Number.isFinite(age)||age<0||age>30*86400000)return null;
    return {fee:ref[0],spread:row.rate-ref[0],tier:ref[1],source:'https://openchainbench.com/benchmarks/perp-fees',checked:executionReferenceChecked};
}
function executionFeeObservation(row){
    const stamp=Date.parse(row.stamp), matches=arr(a().execution_fees?.rows).filter(x=>x.venue===row.slug&&x.asset===tierAsset&&typeof x.mean_fee_bps==='number'&&Number.isFinite(x.mean_fee_bps)&&x.mean_fee_bps>=0&&Math.abs(Date.parse(x.as_of)-stamp)<=900000);
    return matches.length===1?matches[0]:null;
}
function executionReference(row){
    // Oracle-priced venues may change fees by direction/size. A separate
    // market-level fee gauge cannot safely decompose those size-specific costs.
    if(['gains','gmx'].includes(row.slug))return null;
    const direct=executionFeeObservation(row);
    if(direct)return row.rate>=direct.mean_fee_bps?{fee:direct.mean_fee_bps,spread:row.rate-direct.mean_fee_bps,direct}:null;
    const schedule=executionScheduleEstimate(row);
    return schedule?{...schedule,schedule}:null;
}
const executionIsReference=basis=>basis==='estimated_spread'||basis==='reference_fee';
function executionMatrixRows(basis=executionBasis){
    if(executionIsReference(basis))return executionMatrixRows('open').flatMap(o=>{
        const ref=executionReference(o);
        return ref?[{...o,rate:basis==='estimated_spread'?ref.spread:ref.fee,openingRate:o.rate,openingSource:o.source,source:'Indicative reference; not matched measurements',reference:ref}]:[];
    });
    if(basis==='fee'){
        const spread=executionMatrixRows('spread');
        return executionMatrixRows('open').flatMap(o=>{
            const x=spread.find(r=>r.slug===o.slug&&r.size===o.size&&sameExecutionObservation(o,r)&&o.source==='Size-specific gauge');
            return x&&o.rate>=x.rate?[{...o,rate:o.rate-x.rate,openingRate:o.rate,spreadRate:x.rate}]:[];
        });
    }
    const start=Date.parse(data.observed_at), completion=Date.parse(data.completed_at), end=Number.isFinite(completion)&&completion>=start?completion:start;
    const sizes=[1000,10000,100000,1000000], b=arr(data.benchmarks).find(b=>b.id==='perp-fees:'+tierAsset), names=new Map(arr(data.benchmarks).flatMap(b=>arr(b.rows)).filter(r=>r.slug).map(r=>[r.slug,r.venue])), cells=new Map(), duplicates=new Set();
    const add=(slug,name,size,rate,stamp,source,detail={})=>{if(typeof slug!=='string'||!slug||!sizes.includes(size)||typeof rate!=='number'||!Number.isFinite(rate)||rate<0)return;const key=slug+'|'+size;if(cells.has(key))duplicates.add(key);cells.set(key,{slug,name,size,rate,stamp,source,...detail});};
    const tiers=arr((basis==='spread'?a().execution_spread:a().opening_cost_tiers)?.rows).filter(r=>{const age=end-Date.parse(r.as_of);return r.asset===tierAsset&&Number.isFinite(age)&&age>=-300000&&age<=7200000;});
    for(const r of tiers)add(r.venue,names.get(r.venue)||r.venue,r.notional_usd,basis==='spread'?r.mean_spread_impact_bps:r.mean_open_bps,r.as_of,'Size-specific gauge');
    if(basis==='open'&&b?.unit==='bps'&&freshBenchmark(b))for(const r of arr(b.rows))if(!cells.has((r.slug||r.venue)+'|1000')&&benchmarkValue(b,r)!==null)add(r.slug||r.venue,r.venue,1000,r.mean,b.as_of,'$1k benchmark',{samples:r.samples,success:r.success_pct,p90:r.p90});
    if(basis==='spread'){
        const q=arr(data.benchmarks).find(b=>b.id==='perp-execution-quality:'+tierAsset);
        if(q?.unit==='bps'&&freshBenchmark(q))for(const r of arr(q.rows))if(r.slug&&!cells.has(r.slug+'|100000')&&benchmarkValue(q,r)!==null)add(r.slug,r.venue,100000,r.mean,q.as_of,'$100k execution-quality benchmark',{samples:r.samples,success:r.success_pct});
    }
    return [...cells.entries()].filter(([k,r])=>!duplicates.has(k)&&(venueFilter==='all'||(venueFilter==='cex'?cex.has(r.name):primaryPeers.has(r.name)||r.name==='GMX V2'))).map(([,r])=>r);
}
function executionDirection(slug){return ['gains','gmx'].includes(slug)?'Long/short average':'Buy-side';}
function sameExecutionObservation(a,b){const t=Date.parse(a.stamp);return a.source===b.source&&Number.isFinite(t)&&t===Date.parse(b.stamp);}
function comparableExecutionRows(r,group){return group.filter(x=>x.size===r.size&&executionDirection(x.slug)===executionDirection(r.slug)&&sameExecutionObservation(r,x));}
function executionHistoryInPeriod(r){
    const end=Date.parse(data.completed_at||data.observed_at), stamp=Date.parse(r.as_of), day=Date.parse(r.day), last=Math.floor(end/86400000)*86400000;
    return Number.isFinite(stamp)&&stamp<=end&&day===Math.floor(stamp/86400000)*86400000&&day>=last-(Number(executionHistoryPeriod)-1)*86400000;
}
function executionHistoryCoverage(rows,valid){
    return `<p class="sub">${valid.length} / ${Number(executionHistoryPeriod)} UTC dates with valid observations · ${rows.length-valid.length} invalid or conflicting retained dates · ${Math.max(0,Number(executionHistoryPeriod)-rows.length)} dates without retained observations.</p>`;
}
function executionHistoryPanel(){
    if(executionIsReference(executionBasis))return '';
    const h=a().execution_history||{}, rows=arr(h.daily).filter(r=>r.basis===executionBasis&&r.asset===tierAsset&&r.notional_usd===Number(tierNotional)&&typeof r.venue==='string'&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&executionHistoryInPeriod(r));
    const names=new Map(arr(data.benchmarks).flatMap(b=>arr(b.rows)).map(r=>[r.slug,r.venue]));
    const venues=[...new Set(rows.map(r=>r.venue))].sort();
    const selected=venues.includes(executionHistoryVenue)?executionHistoryVenue:venues.includes('gains')?'gains':venues[0];
    const selectedRows=rows.filter(r=>r.venue===selected);
    const series=selectedRows.filter(r=>typeof r.bps==='number'&&Number.isFinite(r.bps)&&r.bps>=0);
    const fmtCost=v=>executionUnit==='bps'?fmt(v,3)+' bps':usd(v*Number(tierNotional)/10000);
    return panel('Execution cost history','Latest rolling 24h source gauge per UTC day; not realized fills.',selector('executionHistoryPeriod',[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days']],executionHistoryPeriod)+selector('tierNotional',[1000,10000,100000,1000000].map(n=>[String(n),usd(n)]),String(tierNotional))+(venues.length?selector('executionHistoryVenue',venues.map(v=>[v,v==='gains'?'Gains trade':names.get(v)||v]),selected)+chart((selected==='gains'?'Gains trade':names.get(selected)||selected)+' · '+tierAsset+' · '+executionDirection(selected),series,'bps',fmtCost):'<p class="sub">No retained observations for this selection yet.</p>')+executionHistoryCoverage(selectedRows,series)+'<p class="sub">'+esc(fmt(h.retained_marks,0))+' archived source observations · '+esc(fmt(h.conflicting_marks,0))+' conflicting marks across all series. Missing or conflicting values are not plotted.</p>');
}
function executionDetail(r,group,other){
    const n=r.size, lev=Number(tierLeverage), comparable=comparableExecutionRows(r,group), best=Math.min(...comparable.map(x=>x.rate)), delta=r.rate-best;
    const referenceMode=executionIsReference(executionBasis);
    const counterpart=other.find(x=>x.slug===r.slug&&x.size===n);
    const matched=!!counterpart&&r.source==='Size-specific gauge'&&sameExecutionObservation(r,counterpart);
    const opening=referenceMode?{...r,rate:r.openingRate,source:r.openingSource}:executionBasis==='fee'?{...r,rate:r.openingRate}:executionBasis==='open'?r:counterpart, spread=referenceMode?counterpart:executionBasis==='fee'?{...r,rate:r.spreadRate}:executionBasis==='spread'?r:counterpart;
    const cost=v=>typeof v==='number'&&Number.isFinite(v)?esc(fmt(v,4)+' bps · '+usd(v*n/10000)):'Unavailable';
    const component=(x,basis)=>{
        if(x)return cost(x.rate)+(x!==r&&!matched&&executionBasis!=='fee'&&!referenceMode?` <small class="sub">(separate observation · ${esc(dt(x.stamp))})</small>`:'');
        const source=basis==='spread'?a().execution_spread:a().opening_cost_tiers;
        return `Unavailable <small class="sub">(${esc(source?.status&&source.status!=='Source observations available'?source.status:'no matching fresh market / size measurement')})</small>`;
    };
    const direct=opening?executionFeeObservation(opening):null;
    const reference=opening&&executionReference(opening);
    const schedule=reference?.schedule;
    const indicative=reference&&(!spread||referenceMode)&&reference.direct;
    const scheduledEstimate=reference&&(!spread||referenceMode)&&schedule;
    const fee=(executionBasis==='fee'||matched)&&opening&&spread&&opening.rate>=spread.rate?cost(opening.rate-spread.rate):`Unavailable <small class="sub">(${esc(!counterpart?'missing cost component':!matched?'source windows do not match':'component averages inconsistent')})</small>`;
    const row=(label,value)=>`<div class="detail-entry"><span>${esc(label)}</span><strong>${value}</strong></div>`;
    return `<p class="sub">${esc(executionDirection(r.slug))} · ${referenceMode?'Indicative cost decomposition':'Rolling 24h source average'}</p><div class="execution-popup-cost"><span>${esc(executionBasis==='reference_fee'?'Reference taker fee':executionBasis==='estimated_spread'?'Estimated spread + impact':executionBasis==='fee'?'Implied fee difference':executionBasis==='open'?'Opening cost':'Spread + impact')}</span><strong>${esc(usd(r.rate*n/10000))}</strong><span>${esc(fmt(r.rate,4))} bps</span></div>`+
        row('Position notional',esc(usd(n)))+row('Modeled leverage',esc(lev+'×'))+row('Modeled margin',esc(usd(n/lev)))+row('Selected cost / margin',esc(pct(r.rate*lev/100)))+
        row('Total opening cost',component(opening,'open'))+row(indicative||scheduledEstimate?'Estimated spread + impact':'Spread + impact (fee excluded)',indicative?cost(reference.spread)+' <small class="sub">(indicative; separate fee window)</small>':scheduledEstimate?cost(schedule.spread)+' <small class="sub">(base-tier estimate)</small>':component(spread,'spread'))+
        row('Implied fee difference',fee)+(schedule?row('Reference taker fee',cost(schedule.fee)+' <small class="sub">('+esc(schedule.tier)+' · checked '+esc(schedule.checked)+' · '+link(schedule.source,'benchmark methodology')+')</small>'):'')+(direct?row('Source taker fee',cost(direct.mean_fee_bps)+' <small class="sub">('+ (direct.source_kind==='asset_page'?'public asset leaderboard · rounded fee':'independent 24h gauge')+' · '+esc(dt(direct.as_of))+')</small>'):'')+row('Funding / borrowing / closing','Not included')+
        row('Same-direction cost gap',referenceMode?'Not ranked — estimates':comparable.length>1?esc(fmt(delta,3)+' bps above minimum'):'No comparable peer at the same timestamp')+
        (r.samples!=null?row('Samples / probe success',esc(fmt(r.samples,0)+' / '+pct(r.success)))+row('p90 opening cost',esc(fmt(r.p90,3)+' bps')):'')+
        `<p class="sub">${esc(r.source)} · ${esc(dt(r.stamp))}. Fee difference is the difference of matched 24h averages, not an independently measured trading fee; sample counts may differ. Modeled margin is not a leverage eligibility check.</p>`;
}
function sizeTiers(){
    const sizes=[1000,10000,100000,1000000],rows=executionMatrixRows(),other=executionMatrixRows(executionBasis==='open'||executionIsReference(executionBasis)?'spread':'open'),venues=[...new Map((executionIsReference(executionBasis)?executionMatrixRows('open'):rows).map(r=>[r.slug,r.name]))].sort((a,b)=>(a[0]==='gains'?-1:b[0]==='gains'?1:a[1].localeCompare(b[1]))),bySize=new Map(sizes.map(n=>[n,rows.filter(r=>r.size===n)]));
    const cell=(slug,n)=>{const group=bySize.get(n),r=group.find(r=>r.slug===slug);if(!r)return '<span class="sub" title="'+(executionIsReference(executionBasis)?'No compatible fee reference and opening cost':'No fresh validated measurement for this venue and size')+'">—</span>';const comparable=comparableExecutionRows(r,group),best=Math.min(...comparable.map(r=>r.rate)),delta=r.rate-best,cls=executionIsReference(executionBasis)||comparable.length<2?'':delta===0?' execution-best':delta>10?' execution-expensive':'',title=(r.slug==='gains'?'Gains trade':r.name)+' · '+tierAsset+'/USD';return `<button type="button" class="execution-cell execution-quote${cls}" aria-haspopup="dialog" aria-label="${esc('Execution details: '+title+' '+usd(n))}" data-execution-title="${esc(title)}" data-execution-details="${esc(executionDetail(r,group,other))}">${executionIsReference(executionBasis)?'≈ ':''}${esc(executionUnit==='bps'?fmt(r.rate,3)+' bps':usd(r.rate*n/10000))}</button>`;};
    return panel('Execution cost matrix','24h source averages · not live fill quotes. Gains and GMX average both sides; other venues use buy-side measurements.',`<div class="execution-controls">${selector('tierAsset',[['BTC','BTC / USD'],['ETH','ETH / USD'],['SOL','SOL / USD']],tierAsset)}${selector('tierLeverage',[1,2,5,10,20,50,100].map(v=>[String(v),v+'×']),tierLeverage)}${selector('executionUnit',[['usd','USD'],['bps','Basis points']],executionUnit)}${selector('executionBasis',[['open','Total opening cost'],['spread','Spread + impact (measured)'],['fee','Implied fee difference (matched)'],['estimated_spread','Spread + impact (estimated)'],['reference_fee','Taker fee (reference)']],executionBasis)}</div>`+(!rows.length?callout(executionIsReference(executionBasis)?'No compatible fee references and opening costs for this selection.':executionBasis==='fee'?'No matched opening and spread/impact observations for this selection.':'No fresh measured costs for this selection.'): `<div class="execution-actions"><button type="button" class="execution-expand" aria-haspopup="dialog">⛶ Expand matrix</button></div><div class="execution-matrix">${table(['Position notional',...venues.map(([slug,name])=>slug==='gains'?'Gains trade':name)],sizes.map(n=>({n})),({n})=>[`<strong>${esc(usd(n))}</strong><br><span class="sub">${esc(usd(n/Number(tierLeverage)))} margin · ${bySize.get(n).length} venues</span>`,...venues.map(([slug])=>cell(slug,n))])}</div>`)+`<p class="sub">Green = lowest measured within the same direction scope and source timestamp (at least two venues). ≈ = indicative, not ranked. — = unavailable. Hover over a cost for a preview; select it for full details. Leverage changes modeled margin only; funding, borrowing and closing costs are excluded. ${link('https://openchainbench.com/benchmarks/perp-fees','Source & methodology')}</p>`);
}
// The funding source uses legacy latency column names: ETH=value, BTC=p90, SOL=p99.
function fundingMatrixRows(){
    const b=arr(data.benchmarks).find(x=>x.id==='perp-funding');
    if(!freshBenchmark(b)||!['bp','bps'].includes(b.unit)||b.metric!=='Funding cost to hold a long 24h')return [];
    const field={ETH:'value',BTC:'p90',SOL:'p99'}[tierAsset], seen=new Set(), duplicates=new Set(), rows=[];
    if(!field)return [];
    for(const r of arr(b.rows)){
        if(typeof r.slug!=='string'||!r.slug)continue;
        if(seen.has(r.slug))duplicates.add(r.slug);seen.add(r.slug);
        if(['gains','gmx'].includes(r.slug)||benchmarkValue(b,r)===null||typeof r[field]!=='number'||!Number.isFinite(r[field]))continue;
        if(venueFilter!=='all'&&(venueFilter==='cex'?!cex.has(r.venue):!primaryPeers.has(r.venue)))continue;
        rows.push({slug:r.slug,name:r.venue,rate:r[field],stamp:b.as_of});
    }
    return rows.filter(r=>!duplicates.has(r.slug)).sort((a,b)=>(a.slug==='hyperliquid'?-1:b.slug==='hyperliquid'?1:a.name.localeCompare(b.name)));
}
function fundingScenario(rate,hours,side){return rate*hours/24*(side==='short'?-1:1);}
function fundingMatrix(){
    const rows=fundingMatrixRows(), sizes=[1000,10000,100000,1000000], hours=Number(fundingHours), side=fundingSide;
    const cost=(v,n)=>executionUnit==='bps'?fmt(v,4)+' bps':usd(v*n/10000);
    const cell=(r,n)=>{const v=fundingScenario(r.rate,hours,side), title=r.name+' · '+tierAsset+'/USD · funding';const detail=`<p class="sub">Modeled funding only · ${esc(side)} · ${hours}h · constant historical average</p><div class="execution-popup-cost"><strong>${esc(usd(v*n/10000))}</strong><span>${esc(fmt(v,4))} bps</span></div>`+table(['Parameter','Value'],[['Notional',usd(n)],['Source 24h long rate',fmt(r.rate,4)+' bps'],['Estimated funding',v<0?'Received':v>0?'Paid':'Zero'],['Source observation',dt(r.stamp)]],x=>x.map(esc))+'<p class="sub">Opening, closing, borrowing and gas are not included. Actual funding changes over time.</p>';return `<button type="button" class="execution-cell execution-quote" aria-haspopup="dialog" data-execution-title="${esc(title)}" data-execution-details="${esc(detail)}">${esc(cost(v,n))}</button>`;};
    return panel('Funding cost matrix','Funding only · modeled using the source 24h average; not a forecast or all-in holding cost.',`<div class="execution-controls">${selector('fundingSide',[['long','Long'],['short','Short']],side)}${selector('fundingHours',[['1','1 hour'],['8','8 hours'],['24','1 day'],['168','7 days']],fundingHours)}</div>`+(!rows.length?callout('No fresh funding observations for this selection.'): `<div class="execution-actions"><button type="button" class="execution-expand" aria-haspopup="dialog">⛶ Expand matrix</button></div><div class="execution-matrix">${table(['Position notional',...(venueFilter==='cex'?[]:['Gains trade']),...rows.map(r=>r.name)],sizes.map(n=>({n})),({n})=>[esc(usd(n)),...(venueFilter==='cex'?[]:['—']),...rows.map(r=>cell(r,n))])}</div>`)+`<p class="sub">${esc(tierAsset)} · ${esc(executionUnit==='bps'?'Basis points':'USD')} · Positive = paid; negative = received. Gains trade borrowing and funding are not covered by this comparable feed. ${link('https://openchainbench.com/benchmarks/perp-funding','Source & methodology')}</p>`);
}
function executionComparisonPanel(){
    if(executionIsReference(executionBasis))return '';
    const h=a().execution_history||{}, end=Date.parse(data.completed_at||data.observed_at), rows=arr(h.paired_daily).filter(r=>r.basis===executionBasis&&r.asset===tierAsset&&r.notional_usd===Number(tierNotional)&&typeof r.venue==='string'&&typeof r.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&executionHistoryInPeriod(r));
    const names=new Map(arr(data.benchmarks).flatMap(b=>arr(b.rows)).map(r=>[r.slug,r.venue]));
    const venues=[...new Set(rows.map(r=>r.venue))].sort(), chosen=venues.includes(executionCompareVenue)?executionCompareVenue:venues.includes('hyperliquid')?'hyperliquid':venues[0];
    if(!chosen)return '';
    const selectedRows=rows.filter(r=>r.venue===chosen);
    const valid=selectedRows.filter(r=>[r.gains_bps,r.peer_bps].every(v=>typeof v==='number'&&Number.isFinite(v)&&v>=0)).sort((a,b)=>a.day.localeCompare(b.day));
    const peer=names.get(chosen)||(chosen==='hyperliquid'?'Hyperliquid':chosen), same=valid.length>0&&valid.every(r=>r.same_direction_scope===true), fmtCost=v=>executionUnit==='bps'?fmt(v,3)+' bps':usd(v*Number(tierNotional)/10000);
    const latest=valid.at(-1), summary=latest?table(['Matched observation','Gains trade','Peer','Difference (peer − Gains trade)'],[latest],r=>[esc(r.day),esc(fmtCost(r.gains_bps)),esc(fmtCost(r.peer_bps)),esc(fmtCost(r.peer_bps-r.gains_bps))]):'<p class="sub">No valid matched observations.</p>';
    return panel('Historical execution comparison','Same source timestamp, market, position size and cost metric. Different direction scopes are descriptive only.',selector('executionCompareVenue',venues.map(v=>[v,names.get(v)||(v==='hyperliquid'?'Hyperliquid':v)]),chosen)+`<p class="sub">${esc(tierAsset)} · ${esc(usd(Number(tierNotional)))} · ${same?'Same direction scope':'Different or unverified direction scopes — not a cost-advantage ranking'}</p>`+executionHistoryCoverage(selectedRows,valid)+summary+(valid.length?chartGroup(chart('Gains trade matched execution metric',valid,'gains_bps',fmtCost),chart(peer+' matched execution metric',valid,'peer_bps',fmtCost),chart('Cost difference: '+peer+' minus Gains trade',valid,r=>r.peer_bps-r.gains_bps,fmtCost)):''));
}
const marketViews=[['summary','Overview'],['financials','Gains trade financials'],['relative','Relative valuation'],['activity','Volume & activity'],['execution','Trading & execution'],['history','Historical comparison'],['coverage','Data coverage']];
const marketDirect=new Set(['gains-network','hyperliquid-perps','papertrade','gmx-evm','gmx-solana','ostium','veranta','variational','jupiter-perpetual-exchange','synfutures']);
const marketLabel=(r)=>link(r.source,r.name)+(r.protocol==='gains-network'?' <span class="market-own">GNS</span>':'')+(r.market_cap_source==='https://api.llama.fi/protocols'?' · '+link(r.market_cap_source,'Cap API'):'');
const marketChange=v=>colored(num(v)===null?'—':signed(v)+'%',v);
const periodDays=()=>({ '1d':1,'7d':7,'30d':30,'365d':365 })[valuationPeriod];
function marketRows(){let rows=arr(data.financials);return rows.filter(r=>marketCohort==='all'||marketDirect.has(r.protocol));}
function marketControls(){return `<div class="market-tabs" role="group" aria-label="Market benchmark section">${marketViews.map(([v,label])=>`<button type="button" data-market-view="${v}" aria-pressed="${marketView===v}">${esc(label)}</button>`).join('')}</div>`;}
function marketPeriodContext(){let days=periodDays(),end=new Date(data.observed_at);if(!Number.isFinite(+end))return '';end.setUTCHours(0,0,0,0);if(!days)return '<p class="market-window sub">Source-reported lifetime totals · Different launch dates · May include today</p>';let first=new Date(+end-days*86400000).toISOString().slice(0,10),last=new Date(+end-86400000).toISOString().slice(0,10);return `<p class="market-window sub">Completed UTC days: ${esc(first)} – ${esc(last)} · ${days} days · Growth vs previous equal-length period</p>`;}
function marketPeriodControls(){return `<div class="market-controls">${selector('valuationPeriod',periodOptions,valuationPeriod)}${selector('marketCohort',[['direct','Selected peers'],['all','All tracked protocols']],marketCohort)}</div>`+marketPeriodContext();}
function freshBenchmark(b){let age=Date.parse(data.observed_at)-Date.parse(b?.as_of);return b?.stale===false&&Number.isFinite(age)&&age>=-300000&&age<=7200000;}
function benchmarkValue(b,r){let n=num(r?.value),success=num(r?.success_pct);return freshBenchmark(b)&&n!==null&&success!==null&&success>=50?n:null;}
// Alternative provider is a display fallback only; never mix into canonical ratios.
function alternativeMarketVolume(r,p){
    const v=r.alternative_volume,m=v?.periods?.[p],days=Number.parseInt(p,10),end=String(data.window_utc?.at(-1)||'').slice(0,10);
    if(v?.provider!=='OpenChainBench'||!end||v.end_exclusive_utc!==end||!/^\d+d$/.test(p)||m?.expected_days!==days||m.observed_days!==days||num(m.total_usd)===null||Number(m.total_usd)<0)return null;
    return Number(m.total_usd);
}
function marketVolumeCell(r,p){const canonical=num(r['volume_'+p]),fallback=alternativeMarketVolume(r,p);return canonical!==null?compact(canonical):fallback!==null?compact(fallback)+'<small class="apy-period-return">OpenChainBench</small>':'—';}
function marketMetricCoverage(r,field){let days=periodDays(),p=valuationPeriod,d=r.market_data_coverage?.[field],observed=num(r[field+'_coverage_'+p]),v=num(r[field+'_'+p]);if(d?.status==='policy_excluded'||(r.protocol==='gains-network'&&field==='holder_revenue'))return 'Verified distribution not established';if(v===null&&field==='volume'&&alternativeMarketVolume(r,p)!==null)return 'OpenChainBench · '+days+'/'+days+' days';if(v===null&&d?.status==='api_plan_required')return 'Historical API plan required';if(v===null&&d?.reason==='http_400')return 'Adapter rejected request (400)';if(v===null&&d?.reason==='http_429')return 'Rate limited (429)';if(p==='all')return v===null?'Lifetime unavailable':'Lifetime reported';if(!d)return observed===null?'Coverage not collected':fmt(observed,0)+' / '+days+' days';if(d.status==='api_plan_required')return 'Historical API plan required';if(d.status==='source_unverified')return 'Source identity / health unverified';if(d.status==='source_unavailable')return 'Source unavailable';if(d.status==='no_valid_days')return 'No valid completed days';return fmt(observed,0)+' / '+days+' days';}
const ocbDirectPeers=new Set(['gains','gmx','hyperliquid']);
function ocbPeriodRows(){
    const h=a().free_volume_history||{},days=periodDays(),end=new Date(data.observed_at);if(!Number.isFinite(+end))return [];end.setUTCHours(0,0,0,0);
    const current=Date.parse(h.end_exclusive_utc)===+end;
    return Object.entries(h.venues||{}).filter(([slug])=>marketCohort==='all'||ocbDirectPeers.has(slug)).map(([slug,r])=>{
        const w=r.windows?.[valuationPeriod],v=num(w?.value),complete=!!(days&&current&&w?.observed_days===days&&w?.expected_days===days&&v!==null&&v>=0);
        return {slug,name:r.name||slug,value:complete?v:null,observed:w?.observed_days??0,complete};
    }).sort((a,b)=>(b.value??-1)-(a.value??-1));
}
function perpVolumeComparison(showSelector=false){
    const days=periodDays(),rows=ocbPeriodRows(),valid=rows.filter(r=>r.complete),own=valid.find(r=>r.slug==='gains'),hyper=valid.find(r=>r.slug==='hyperliquid'),rank=r=>1+valid.filter(x=>x.value>r.value).length;
    const controls=showSelector?selector('marketMetric',marketRankOptions,'volume'):'';
    return panel('Perp trading volume comparison','OpenChainBench · same completed UTC period. Venue scopes may overlap; ranks are among reported venue rows, not global market share. Hyperliquid HIP-3 is a separate reported row.',controls+(!days?'<p class="sub">Select a finite period; lifetime volume is not established by this archive.</p>':(valid.length?kpis(kpi('Gains trade rank',own?rank(own)+' / '+valid.length:'—','Complete venue windows'),kpi('Gains trade volume',compact(own?.value),days+' completed days'),kpi('Gains trade / Hyperliquid',pct(safeRatio(own?.value,hyper?.value,100)),'Same provider and period')):'<p class="sub">No complete current-period venue observations. Missing or stale volume is not zero.</p>')+table(['Venue','Rank','Volume','vs Gains trade','Coverage'],rows,r=>[esc(r.name),r.complete?fmt(rank(r),0):'—',compact(r.value),mul(safeRatio(r.value,own?.value)),esc(r.observed+' / '+days+(r.complete?'':' · Incomplete / stale'))]))+`<p class="sub">${link('https://openchainbench.com/benchmarks/perp-daily-volume','Volume source')} · ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','History')}</p>`);
}
const marketRankOptions=[['revenue','Revenue'],['fees','Fees'],['volume','Trading volume'],['p_revenue','P / revenue']];
function peerRankValue(r,field,p,days){
    if(!days)return null;
    if(field==='p_revenue'){
        if(revenueMultipleUnderReview(r,p))return null;
        const v=num(r['p_revenue_'+p]), status=r.valuation_period_status?.[p]?.revenue;
        return r.valuation_scope_eligible===true&&num(r.market_cap)>0&&num(r['revenue_'+p])>0&&num(r['revenue_coverage_'+p])===days&&(!status||status==='available')&&v!==null&&v>0?v:null;
    }
    const v=num(r[field+'_'+p]);
    return v!==null&&v>=0&&num(r[field+'_coverage_'+p])===days?v:null;
}
// Overview and peer ranking share the same fixed-window validation and period state.
function overviewRevenueMultiple(r,p){
    const days=({'1d':1,'7d':7,'30d':30,'365d':365})[p];
    if(days)return peerRankValue(r,'p_revenue',p,days);
    const v=num(r.p_revenue_all);
    return p==='all'&&r.valuation_scope_eligible===true&&num(r.market_cap)>0&&num(r.revenue_all)>0&&r.valuation_period_status?.all?.revenue==='available'&&v>0?v:null;
}
function registeredMarketSummary(){
    const q=a().news?.pair_status||{},rows=arr(q.rows);
    const unique=new Map();for(const r of rows){if(Number.isSafeInteger(r.index)&&r.index>=0&&!unique.has(r.index))unique.set(r.index,r);}
    const pairs=[...unique.values()],counts=Object.fromEntries(['available','delisted','inactive','unknown'].map(k=>[k,pairs.filter(r=>r.status===k).length]));
    const listed=pairs.filter(r=>r.status==='available'),assets=new Set(listed.map(r=>String(r.pair||'').split('/')[0].trim()).filter(Boolean)),classes=new Set(listed.map(r=>r.asset_class).filter(Boolean));
    return kpis(kpi('Registered markets',pairs.length?fmt(pairs.length,0):'—','Unique registry pair IDs'),kpi('Listed markets',pairs.length?fmt(counts.available,0):'—','Documented · not live tradability'),kpi('Listed base assets',pairs.length?fmt(assets.size,0):'—',classes.size+' documented asset classes','Distinct displayed base symbols among listed pairs; not a count of all financial instruments.'),kpi('Delisted / inactive / unknown',pairs.length?[counts.delisted,counts.inactive,counts.unknown].join(' / '):'—','Registry status · '+dt(q.retrieved_at)));
}
function peerRankCoverage(r,field,p,days){
    if(field!=='p_revenue')return marketMetricCoverage(r,field);
    if(revenueMultipleUnderReview(r,p))return 'Provider anomaly · withheld';
    if(r.valuation_scope_eligible!==true)return 'Token / product scope not aligned';
    if(!(num(r.market_cap)>0))return 'Market cap unavailable';
    if(num(r['revenue_coverage_'+p])!==days)return marketMetricCoverage(r,'revenue');
    if(!(num(r['revenue_'+p])>0))return 'Revenue unavailable or zero';
    const status=r.valuation_period_status?.[p]?.revenue;
    if(status&&status!=='available')return valuationReasonLabels[status]||'Multiple unavailable';
    return peerRankValue(r,field,p,days)===null?'Multiple unavailable':'Complete revenue window';
}
function marketRank(){
    if(marketMetric==='volume'&&Object.keys(a().free_volume_history?.venues||{}).length)return perpVolumeComparison(true);
    const p=valuationPeriod,field=marketMetric,rows=marketRows(),label=marketRankOptions.find(([f])=>f===field)?.[1]||'Revenue',days=periodDays(),multiple=field==='p_revenue',format=multiple?mul:compact;
    const controls=selector('marketMetric',marketRankOptions,field);
    if(!days)return panel('Peer ranking','Use a fixed completed UTC-day period for comparable rankings.',controls+'<p class="sub">Lifetime totals cover different launch dates. Select Day, Week, Month or Year to rank peers.</p>');
    const parents={'gmx':['gmx-evm','gmx-v1-evm','gmx-solana'],'dydx':['dydx-v4'],'hyperliquid':['hyperliquid-perps'],'lighter':['lighter-perps'],'aster':['aster-perps'],'jupiter':['jupiter-perpetual-exchange'],'edgex':['edgex-v2']};
    const value=r=>peerRankValue(r,field,p,days),direction=multiple?1:-1;
    // Prefer a scope-aligned combined valuation if its product-level rows lack a comparable cap.
    // Never rank both an overlapping combined protocol and its components.
    const preferredParents=new Set(multiple?rows.filter(r=>parents[r.protocol]&&value(r)!==null).map(r=>r.protocol):[]);
    const candidates=rows.filter(r=>!Array.from(preferredParents).some(parent=>parents[parent].includes(r.protocol))&&(preferredParents.has(r.protocol)||!parents[r.protocol]?.some(c=>rows.some(x=>x.protocol===c))));
    const measured=candidates.filter(r=>value(r)!==null).sort((a,b)=>direction*(value(a)-value(b)));
    const rank=r=>1+measured.filter(x=>direction*(value(x)-value(r))<0).length,own=measured.find(r=>r.protocol==='gains-network');
    const counts=Object.fromEntries(marketRankOptions.map(([f])=>[f,candidates.filter(r=>peerRankValue(r,f,p,days)!==null).length]));
    const alternatives=marketRankOptions.filter(([f])=>f!==field&&counts[f]>0);
    const unavailable=!measured.length?'<p class="sub">'+(field==='volume'&&candidates.length&&candidates.every(r=>r.market_data_coverage?.volume?.status==='api_plan_required')?'Historical trading volume requires a configured DefiLlama API plan. Rolling 24h native volume is not a comparable calendar-period ranking.':multiple?'No tracked protocol has a comparable P / revenue multiple for this period.':'No tracked protocol has complete observations for the selected metric and period.')+(alternatives.length?' Available rankings: '+alternatives.map(([f,l])=>esc(l)+' ('+counts[f]+')').join(', ')+'. Select one under Rank by.':'')+'</p>':'';
    const displayed=measured.slice(0,10);if(own&&!displayed.includes(own))displayed.push(own);
    return panel('Peer ranking','Ranks are within the selected tracked protocols with complete calendar windows, not the entire market. '+(multiple?'Scope-aligned combined valuations replace overlapping component rows when available; choose All tracked protocols for broader coverage. P / revenue = market capitalization / annualized protocol revenue; lowest multiple first. Only scope-aligned positive multiples with complete revenue windows are ranked. Not a measure of investment quality.':'Overlapping combined protocols are excluded when component products are present. Different product scopes may still limit comparability.'),controls+(measured.length?kpis(kpi('Gains trade rank',own?rank(own)+' / '+measured.length:'—',multiple?'Lowest multiple first':label),kpi('Measured peers',fmt(measured.length,0)+' / '+candidates.length,multiple?'Comparable valuation only':'Complete window only'),kpi('Gains trade '+label,format(own?value(own):null),multiple?'Annualized selected period':'Selected UTC period'))+marketScaleControl('rankingScale',rankingScale)+comparisonBars(displayed.map(r=>[r.name,value(r),r.protocol==='gains-network'?'accent':'']),format,rankingScale,multiple?'multiple':'value'):unavailable+'<p class="sub">0 of '+candidates.length+' tracked protocols have complete coverage.</p>')+`<details class="holdings-detail"><summary>Ranking & coverage breakdown</summary>${table(['Protocol','Rank',label,'Coverage'],[...measured,...candidates.filter(r=>!measured.includes(r))],r=>[marketLabel(r),measured.includes(r)?fmt(rank(r),0):'—',format(value(r)),esc(peerRankCoverage(r,field,p,days))])}</details>`);
}
function marketSummary(){let g=gains(),p=valuationPeriod,n=nativeVolume(),growth=g['revenue_growth_'+p],headline=revenueHeadline(g,p);let b=arr(data.benchmarks).find(x=>x.id==='perp-fees'),own=arr(b?.rows).find(r=>r.slug==='gains'||r.venue==='Gains'),fee=benchmarkValue(b,own);return revenueReliabilityPanel(g)+panel('Gains trade at a glance','Market cap uses our calculated effective supply. Rolling native volume and completed-day fee and revenue histories have different time windows.',kpis(kpi('Calculated market cap',compact(g.market_cap)),kpi('Native rolling 24h volume',compact(n.volume_usd),n.covered_chains+'/4 chains'),kpi('Period fees',compact(g['fees_'+p])),kpi('Period revenue',compact(g['revenue_'+p]),num(growth)===null?'Change unavailable':signed(growth)+'% vs prior period','',growth),kpi(captureLabel,pct(revenueCapture(g,p)),'Same reporting period',captureHelp),kpi('P / revenue',mul(headline.value),headline.label,'Market cap divided by annualized revenue. Requires selected-period revenue. Not earnings or an investment return.'),kpi('Opening cost at $1k',fee===null?'—':fmt(fee,3)+' bps','Source benchmark · 10×')))+providerRevenueReference(headline)+revenueWindowReference(g,p)+marketRank()+panel('Compare selected peers','Use the same completed UTC-day period for fee and revenue comparisons. Protocol scope and missing data are retained.',table(['Protocol','Fees','Revenue',captureLabel,'Revenue change','P / revenue'],marketRows(),r=>[marketLabel(r),compact(r['fees_'+p]),compact(r['revenue_'+p]),captureCell(revenueCapture(r,p)),marketChange(r['revenue_growth_'+p]),mul(overviewRevenueMultiple(r,p))]))+marketDailyVolume()+'<details class="holdings-detail" data-pref="markets/period-totals"><summary>Full period totals &amp; volume source comparison</summary>'+protocolTotals()+'</details>';}
const valuationReasonLabels={policy_excluded:'Distribution unverified',scope_mismatch:'Scope mismatch',market_cap_unavailable:'Market cap unavailable',flow_unavailable:'Flow unavailable',incomplete_window:'Incomplete window',zero_flow:'Zero denominator'};
function valuationPeriodCell(r,field,p){
    if(['fees','revenue'].includes(field)&&revenueMultipleUnderReview(r,p))return '—'+info('Provider anomaly · withheld');
    const status=r.valuation_period_status?.[p]?.[field],v=num(r['p_'+field+'_'+p]),days=overviewPeriodDays(p),coverage=num(r[field+'_coverage_'+p]);
    if(days&&Number.isInteger(coverage)&&coverage>=0&&coverage<days)return '—'+info('Incomplete window · '+coverage+'/'+days+' '+field+' days');
    if(status&&status!=='available')return '—'+info(valuationReasonLabels[status]||'Unavailable');
    if(v!==null&&v>=0&&num(r.market_cap)>0&&r.valuation_scope_eligible!==false)return mul(v);
    return '—'+info('No valid multiple in this snapshot');
}
function reviewedEarningsCell(g,p){
    const n=overviewPeriodDays(p),q=g.earnings_coverage?.[p];
    if(!n||!q)return {days:'—',net:null,multiple:null,status:'Not collected'};
    const count=q.operator_reviewed_days,valid=Number.isSafeInteger(count)&&count>=0&&count<=n&&q.expected_days===n;
    const complete=valid&&count===n,net=complete?num(q.operator_reviewed_net_earnings_usd):null,cap=num(q.market_cap_usd),v=num(q.operator_reviewed_p_e);
    const eligible=complete&&net>0&&cap>0&&v>0&&q.operator_reviewed_status==='estimate_available'&&q.market_cap_basis&&q.market_cap_basis===g.market_cap_basis&&g.valuation_scope_eligible===true&&Math.abs(v-cap/net*n/365)<=Math.max(1e-8,v*1e-6);
    return {days:valid?count+' / '+n:'—',net,multiple:eligible?v:null,status:eligible?'Operator-reviewed estimate':complete&&net!==null&&net<=0?'Nonpositive earnings':valid&&!complete?'Incomplete earnings days':'Unverified earnings or valuation'};
}
function reviewedPeHistoryRows(raw,p,observed,basis){
    const n=overviewPeriodDays(p),end=String(observed||'').slice(0,10),seen=new Set(),duplicates=new Set(),rows=[];
    if(!n||!basis||!Number.isFinite(Date.parse(end)))return [];
    for(const r of arr(raw)){if(!r||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||!Number.isFinite(Date.parse(r.day))||new Date(Date.parse(r.day)).toISOString().slice(0,10)!==r.day||r.day>=end)continue;
        if(seen.has(r.day))duplicates.add(r.day);seen.add(r.day);
        const q=r.periods?.[p],cap=num(r.market_cap_usd),net=num(q?.net_earnings_usd),v=num(q?.p_e_estimate);
        if(r.market_cap_basis===basis&&cap>0&&net>0&&v>0&&q?.reviewed_days===n&&Math.abs(v-cap/net*n/365)<=Math.max(1e-8,v*1e-6))rows.push({day:r.day,pe:v});
    }return rows.filter(r=>!duplicates.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day));
}
function reviewedPeHistoryPanel(g){
    const raw=a().reviewed_pe_history?.rows,p=valuationPeriod==='all'?'365d':valuationPeriod,rows=reviewedPeHistoryRows(raw,p,data.observed_at,g.market_cap_basis);
    return chart('Historical reviewed P/E · '+p,rows,'pe',mul)+'<p class="sub">Date-matched market cap and preceding completed earnings days; unavailable dates are not interpolated.</p>';
}
// Monthly price coverage must reconcile exactly to the complete retained native summary.
function validHistoricalClaimSource(v){
    if(v?.source==='https://coins.llama.fi')return true;
    const oracle=v?.source==='Historical DAI reference cache (market / Chainlink)';
    return (oracle||v?.source==='Historical market reference cache (DefiLlama / CoinGecko)')&&historicalProviderSummary(v.price_provider_claim_counts,v.valued_claims,true,oracle)!=='—'&&(!oracle||v.price_provider_claim_counts.chainlink_oracle>0);
}
function monthlyClaimValuationEvidence(network){
    const e=developmentFeeEvidence(network),v=e.h?.historical_reference_valuation;
    if(e.error||!e.summary.full||!validHistoricalClaimSource(v)||v.coin!==network+':'+e.h.asset||!Array.isArray(v.monthly)||v.monthly.length!==e.summary.months.length||v.claims!==e.h.retained_candidates||!Number.isSafeInteger(v.valued_claims)||v.valued_claims<0||v.valued_claims>v.claims||v.missing_price_claims!==v.claims-v.valued_claims)return null;
    const months=new Map(e.summary.months.map(m=>[m.month,m])),seen=new Set(),out=[];
    const raw=x=>typeof x==='string'&&/^\d{1,95}$/.test(x)?BigInt(x):null;
    const usdRaw=x=>{if(typeof x!=='string'||!/^\d{1,95}(?:\.\d{1,120})?$/.test(x))return null;const [w,f='']=x.split('.');return BigInt(w+f.padEnd(120,'0'));};
    let count=0,priced=0,totalUsd=0n;
    for(const r of v.monthly){
        const m=months.get(r?.month);if(!m||seen.has(r.month)||r.claims!==m.claims||!Number.isSafeInteger(r.claims)||r.claims<1||!Number.isSafeInteger(r.valued_claims)||r.valued_claims<0||r.valued_claims>r.claims)return null;
        const total=raw(r.development_dai_raw),p=raw(r.valued_development_dai_raw),u=raw(r.unpriced_development_dai_raw),mark=usdRaw(r.observed_development_usd);
        if(total===null||p===null||u===null||total!==raw(m.development_dai_raw)||p+u!==total||(!r.valued_claims&&(p!==0n||r.observed_development_usd!==null))||(r.valued_claims===r.claims&&u!==0n)||(r.valued_claims>0&&mark===null))return null;
        seen.add(r.month);count+=r.claims;priced+=r.valued_claims;totalUsd+=mark??0n;out.push({...r,network});
    }
    if(count!==v.claims||priced!==v.valued_claims||(priced?usdRaw(v.observed_development_usd)!==totalUsd:v.observed_development_usd!==null))return null;
    return out.sort((a,b)=>b.month.localeCompare(a.month));
}
function monthlyClaimValuationPanel(){
    const networks=['polygon','arbitrum'].filter(n=>selectedChain==='all'||selectedChain===n), results=networks.map(n=>({network:n,rows:monthlyClaimValuationEvidence(n)})),rows=results.flatMap(r=>r.rows||[]);
    return panel('Monthly development receipt valuation','Native amounts reconcile to retained claims. USD is an observed historical-price subtotal, not salary, severance, net expenditure or an amount verified paid to an individual. Missing prices remain unvalued.',results.map(r=>'<p class="sub">'+esc(chain(r.network))+' · '+esc(r.rows?'Monthly price coverage reconciled':'Monthly price coverage unavailable')+'</p>').join('')+table(['Network','Month','Received DAI','Priced DAI','Unpriced DAI','Valued claims','Observed USD subtotal'],rows,r=>[esc(chain(r.network)),esc(r.month),...['development_dai_raw','valued_development_dai_raw','unpriced_development_dai_raw'].map(k=>vaultAmount(signedWalletRawUnits(r[k],18),'DAI')),fmt(r.valued_claims,0)+' / '+fmt(r.claims,0),usd(r.observed_development_usd)]));
}
function historicalClaimValuationPanel(){
    const rows=['polygon','arbitrum'].map(network=>{
        const h=network==='polygon'?a().development_fee_claims:a().arbitrum_development_fee_claims,v=h?.historical_reference_valuation;
        const valid=h?.status==='observed'&&validHistoricalClaimSource(v)&&v.coin===network+':'+h.asset&&Number.isSafeInteger(v.claims)&&v.claims===h.retained_candidates&&Number.isSafeInteger(v.valued_claims)&&v.valued_claims>=0&&v.valued_claims<=v.claims&&v.missing_price_claims===v.claims-v.valued_claims;
        const mark=valid&&v.valued_claims>0?num(v.observed_development_usd):null;
        return {network,claims:valid?v.claims:null,valued:valid?v.valued_claims:null,missing:valid?v.missing_price_claims:null,providers:valid?v.price_provider_claim_counts:null,usd:mark!==null&&mark>=0?mark:null};
    });
    return panel('Historical development claim valuation','Retained receipt candidates marked using historical DAI market quotes or exact receipt-block Chainlink rounds within one hour. Not verified operating expenses or a complete USD total.',table(['Network','Valued claims','Missing prices','Price coverage','Observed USD subtotal','Valued claims by source'],rows,r=>[esc(chain(r.network)),r.claims===null?'—':fmt(r.valued,0)+' / '+fmt(r.claims,0),fmt(r.missing,0),r.claims>0?fmt(100*r.valued/r.claims,1)+'%':'—',usd(r.usd),historicalProviderSummary(r.providers,r.valued,true,true)]));
}
function reviewedClaimClassificationPanel(){
    const rows=['polygon','arbitrum'].map(network=>{
        const h=network==='polygon'?a().development_fee_claims:a().arbitrum_development_fee_claims,r=h?.reviewed_classification;
        const cats=['operating_expense_candidate','internal_transfer','distribution_candidate','unclassified'];
        const valid=h?.status==='observed'&&r?.status==='operator_reviewed_candidates'&&Array.isArray(r.rows)&&r.rows.length<=146400&&r.rows.every(x=>x.chain===network&&cats.includes(x.category)&&Number.isSafeInteger(x.claims)&&x.claims>0&&typeof x.development_dai_raw==='string'&&/^\d{1,100}$/.test(x.development_dai_raw))&&r.rows.reduce((s,x)=>s+x.claims,0)===h.retained_candidates;
        return {network,status:valid?'Operator-reviewed candidates':r?.status==='invalid_review'?'Invalid review':'Not available',values:valid?cats.map(c=>r.rows.filter(x=>x.category===c).reduce((s,x)=>s+BigInt(x.development_dai_raw),0n).toString()):null};
    });
    return panel('Development claim classification','Reviewed native DAI candidate amounts only; no automatic deduction from earnings.',table(['Network','Expense candidates','Internal transfers','Distribution candidates','Unclassified','Review status'],rows,r=>[esc(chain(r.network)),...[0,1,2,3].map(i=>r.values?fmt(signedWalletRawUnits(r.values[i],18),2)+' DAI':'—'),esc(r.status)]));
}
function reviewedCostComponentsPanel(g){
    const rows=['1d','7d','30d','365d'].map(period=>({period,e:g.earnings_coverage?.[period]}));
    return panel('Observed reviewed accounting components','Only complete operator-reviewed days; partial subtotals are not complete-period or independently verified earnings.',table(['Period','Reviewed net revenue','Reviewed operating costs','Other adjustments'],rows,({period,e})=>[period,...['net_revenue','operating_costs','other_net_adjustments'].map(k=>compact(e?.operator_reviewed_observed_components_usd?.[k]))]));
}
function independentEarningsReadinessPanel(g=gains()){
    const rows=['1d','7d','30d','365d'].map(period=>({period,e:g.earnings_coverage?.[period]}));
    const count=(e,key,days)=>Number.isSafeInteger(e?.[key])&&e[key]>=0&&e[key]<=days?fmt(e[key],0)+' / '+days:'—';
    return panel('Independent earnings readiness','Provider revenue and operator-reviewed estimates are not independent net earnings. Coverage alone does not establish a valid historical P/E.',table(['Period','Verified earnings days','Provider revenue days','Operator-reviewed days','Missing verified days','Evidence gaps'],rows,({period,e})=>{const days=parseInt(period,10);return [period,count(e,'verified_earnings_days',days),count(e,'provider_revenue_days',days),count(e,'operator_reviewed_days',days),Number.isSafeInteger(e?.verified_earnings_days)&&e.verified_earnings_days>=0&&e.verified_earnings_days<=days?fmt(days-e.verified_earnings_days,0):'—',esc(arr(e?.missing_evidence).filter(x=>typeof x==='string').join(' · ')||'Not specified')];}));
}
function reviewedEarningsPanel(g=gains()){
    return panel('Reviewed earnings & P/E','Operator-reviewed estimates only, not independently verified P/E. Revenue is not earnings. Short periods are annualized.',table(['Period','Reviewed days','Net earnings','Estimated P/E','Status'],['1d','7d','30d','365d'],p=>{const r=reviewedEarningsCell(g,p);return [p,r.days,compact(r.net),mul(r.multiple),esc(r.status)];})+researchDetails('markets/reviewed-pe-history','Historical reviewed P/E',()=>reviewedPeHistoryPanel(g)));
}
function allPeriodValuation(){
    const g=gains(),periods=periodOptions.map(([p,label])=>({p,label}));
    const reference=table(['Separate reference','Fees','Revenue','P / fees','P / revenue'],[g],r=>['Provider-reported 30d',compact(r.reported_fees_30d),compact(r.reported_revenue_30d),mul(reported30dMultiple(r,'fees')),mul(reported30dMultiple(r,'revenue'))])+'<p class="sub">Reference uses provider total30d, not 30 completed UTC days. Excluded from rankings and calendar totals.</p>';
    return panel('Gains trade valuation across all periods','Current effective-supply market cap. Day, week, month and year are annualized run rates; all time is an unannualized lifetime ratio. Missing flows and zero denominators are not zero multiples.',table(['Period','Fees','Revenue','P / fees','P / revenue','Revenue days'],periods,r=>[esc(r.label),compact(g['fees_'+r.p]),compact(g['revenue_'+r.p]),valuationPeriodCell(g,'fees',r.p),valuationPeriodCell(g,'revenue',r.p),r.p==='all'?(num(g.revenue_all)!==null?'Source lifetime':'—'):(num(g['revenue_coverage_'+r.p])===null?'—':fmt(g['revenue_coverage_'+r.p],0)+' / '+parseInt(r.p,10))])+revenueWindowReference(g,'7d')+reference);
}
function retainedFinancialGaps(){
    const fields=a().recovered_financial_windows?.fields,refresh=a().financial_refresh;
    if(!fields)return '';
    const rows=['fees','revenue'].flatMap(field=>['1d','7d','30d','365d'].map(period=>({field,period,...fields[field]?.[period]})));
    const cell=r=>{const n=parseInt(r.period,10), missing=r.missing_retained_dates;
        if(!Array.isArray(missing)||!Number.isSafeInteger(r.retained_days)||r.retained_days<0||r.retained_days>n||missing.length!==n-r.retained_days||new Set(missing).size!==missing.length||missing.some(d=>typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)))return '—';
        return missing.length?'<details><summary>'+fmt(missing.length,0)+' missing</summary><p class="sub">'+esc(missing.join(', '))+'</p></details>':'None';};
    const statuses={available:'Observed',no_valid_days:'No valid days',source_unverified:'Source unverified',chart_unavailable:'Chart unavailable',request_failed:'Request failed',invalid_cache:'Invalid cache'};
    const poll=refresh?.status==='checked'?table(['Provider refresh','Latest returned day at poll','Days recovered in this build','Result'],['fees','revenue'],k=>{const f=refresh.fields?.[k];return [esc(k),esc(f?.latest_returned_day||'—'),Array.isArray(f?.recovered_dates)?fmt(f.recovered_dates.length,0):'—',esc(statuses[f?.status]||'Unavailable')];})+'<p class="sub">Retained refresh: '+esc(dt(refresh.observed_at))+'. New hourly polling starts with Monitor 0.7.499.</p>':'';
    return panel('Retained financial history','Missing retained dates are not assumed to be zero. A complete provider window may still be available independently.',table(['Metric','Period','Retained days','Missing dates','Promoted complete window'],rows,r=>[esc(r.field),esc(r.period),Number.isSafeInteger(r.retained_days)&&r.retained_days>=0&&r.retained_days<=parseInt(r.period,10)?fmt(r.retained_days,0)+' / '+parseInt(r.period,10):'—',cell(r),r.promoted?'Yes':'—'])+poll);
}
function protocolFinancialSummary(){
    const g=gains(),p=valuationPeriod,f=overviewFinancialPeriod(g,p),headline=revenueHeadline(g,p);
    return panel('Gains trade financial summary','Provider-reported flows; selected completed accounting period or reported lifetime. Revenue is not earnings.',kpis(
        dollarKpi('Trading fees',f.fees,f.fees===null?'Selected period unavailable':'Selected period'),dollarKpi('Protocol revenue',f.revenue,f.revenue===null?'Selected period unavailable':'Selected period'),kpi('P / revenue',mul(headline.value),headline.label),kpi('Revenue capture',pct(revenueCapture(g,p)),'Same reporting period',captureHelp)));
}
function marketFinancials(){return protocolFinancialSummary()+revenueReliabilityPanel(gains())+
    researchDetails('markets/financial-periods','All reporting periods & valuation',()=>allPeriodValuation()+protocolTotals()+retainedFinancialGaps())+
    researchDetails('markets/financial-earnings','Independent earnings & reviewed accounting',()=>independentEarningsReadinessPanel()+reviewedCostComponentsPanel(gains())+reviewedEarningsPanel())+
    researchDetails('markets/financial-costs','Historical development claim evidence',()=>historicalClaimValuationPanel()+monthlyClaimValuationPanel()+reviewedClaimClassificationPanel()+'<p class="sub"><a href="#treasury/previous-team">Development fund transactions and historical team costs</a> · <a href="#treasury/activity">Current operational costs</a></p>')+
    researchDetails('markets/financial-peers','Peer financials & valuation comparison',()=>marketPeerFinancials());}
function marketPeerFinancials(){let p=valuationPeriod,f=marketRows(),days=periodDays();return perpVolumeComparison()+panel('Protocol financials','DefiLlama completed-period data. Labelled OpenChainBench volume is a separate provider fallback; growth and efficiency remain source-specific. All time is source-reported lifetime. No cross-protocol aggregate because scopes overlap.',table(['Protocol','Volume','Volume change','Fees','Fee change','Revenue','Revenue change',captureLabel],f,r=>[marketLabel(r),marketVolumeCell(r,p),marketChange(r['volume_growth_'+p]),compact(r['fees_'+p]),marketChange(r['fees_growth_'+p]),compact(r['revenue_'+p]),marketChange(r['revenue_growth_'+p]),captureCell(revenueCapture(r,p))]))+(p==='30d'?reportedFinancialComparison(f):'')+revenueCapturePanel(f,p)+panel('Valuation multiples','GNS uses our effective-supply market cap. Peers use source-reported market cap, with multiples only for eligible scopes. Period flows are annualized except lifetime. Not P/E.',table(['Protocol','Market cap','P / fees','P / revenue','P / holder revenue','Valuation coverage'],f,r=>[marketLabel(r),compact(r.market_cap),valuationPeriodCell(r,'fees',p),valuationPeriodCell(r,'revenue',p),valuationPeriodCell(r,'holder_revenue',p),esc(r.valuation_scope_eligible===false?'Token / product scope differs':num(r.market_cap)===null?'Market cap unavailable':num(r['p_revenue_'+p])===null?'Revenue unavailable or zero':r.protocol==='gains-network'?'Calculated GNS market cap':'Comparable registered scope')]))+panel('Operating efficiency','Fee and revenue rates use volume from the same adapter and period. TVL is the latest reported stock, not period-average capital. Gains vault collateral is reported separately in Vault Health.',table(['Protocol','Average daily revenue','Fees / $1M volume','Revenue / $1M volume','Latest TVL','Volume / TVL'],f,r=>[marketLabel(r),compact(days?safeRatio(r['revenue_'+p],days):null),usd(safeRatio(r['fees_'+p],r['volume_'+p],1e6)),usd(safeRatio(r['revenue_'+p],r['volume_'+p],1e6)),compact(r.tvl),mul(safeRatio(r['volume_'+p],r.tvl))]))+holderPolicyPanel()+panel('Coverage & protocol scope','Daily counts for the selected period and reasons for unavailable sources. Annual growth requires 730 completed days. Up to 740 days are collected when available.',table(['Protocol','Volume coverage','Fee coverage','Revenue coverage','Scope'],f,r=>[marketLabel(r),...['volume','fees','revenue'].map(field=>esc(marketMetricCoverage(r,field))+info(r.market_data_coverage?.[field]?.first_day?'Available '+r.market_data_coverage[field].first_day+' to '+r.market_data_coverage[field].last_day:'No verified dates')),esc(r.scope)]));}
function revenueCapturePanel(rows,p){
    const measured=rows.filter(r=>revenueCapture(r,p)!==null).sort((a,b)=>revenueCapture(b,p)-revenueCapture(a,p));
    return panel(captureLabel,captureHelp,kpis(kpi('Gains trade',pct(revenueCapture(gains(),p)),'Selected period',captureHelp),kpi('Available protocols',measured.length+' / '+rows.length,'Both fees and revenue required'))+bars(measured.map(r=>[r.name,revenueCapture(r,p),r.protocol==='gains-network'?'accent':'']),pct,Math.max(100,...measured.map(r=>revenueCapture(r,p))))+`<p class="sub">${esc(captureHelp)} Protocol scopes may differ. ${link('https://defillama.com/fees','Source: DeFiLlama fees and revenue')}</p>`+table(['Protocol','Reported fees','Protocol revenue',captureLabel,'Source status'],[...measured,...rows.filter(r=>!measured.includes(r))],r=>[marketLabel(r),compact(r['fees_'+p]),compact(r['revenue_'+p]),captureCell(revenueCapture(r,p)),esc(revenueCapture(r,p)===null?'Unavailable / incomplete':revenueCapture(r,p)>100?'Review source':'Available')]));
}
function marketDailyVolume(){let b=arr(data.benchmarks).find(x=>x.id==='perp-daily-volume'),rows=arr(b?.rows),valid=freshBenchmark(b)&&b?.unit==='usd'&&String(b.as_of).slice(0,10)===String(data.observed_at).slice(0,10);let unique=new Map(),dupes=new Set();for(let r of rows){let k=r.slug||r.venue,v=benchmarkValue(b,r);if(unique.has(k))dupes.add(k);unique.set(k,{...r,amount:valid&&v!==null&&v>=0?v:null});}let available=[...unique.entries()].filter(([k,r])=>!dupes.has(k)&&r.amount!==null).map(([k,r])=>r).sort((a,b)=>b.amount-a.amount),total=available.reduce((s,r)=>s+r.amount,0);return panel('Completed UTC-day trading volume','OpenChainBench last completed UTC day. Shares refer only to the non-duplicate reported rows, not total DEX market share. Venue coverage and scope differ.',`<p class="sub">${valid?esc(dt(b.as_of)):'Current benchmark unavailable'} · ${link('https://openchainbench.com/benchmarks/perp-daily-volume','Source & methodology')}</p>`+kpis(kpi('Total reported volume',compact(available.length?total:null),available.length+' distinct reported venues','Observed subtotal only; excludes missing and duplicate rows. Shared venue scopes may overlap. Not total market volume.'))+table(['Venue','Volume','Share of reported rows'],available,r=>[esc(r.venue),compact(r.amount),pct(safeRatio(r.amount,total,100))]));}
function marketActivity(){let n=nativeVolume();return perpVolumeComparison()+panel('Gains native trading volume','Official rolling windows. The aggregate needs all four fresh core chains. Do not mix with completed-day volume.',kpis(kpi('Rolling 24h volume',compact(n.volume_usd),n.covered_chains+'/4 core chains'),kpi('Reported trades',fmt(n.trades,0),'Rolling 24h'),kpi('Volume per reported trade',usd(n.volume_per_reported_trade_usd),'Source-defined trade count'))+table(['Chain','Window','Volume','Trades','Volume / trade','Source'],arr(a().native_volume),r=>[esc(chain(r.chain)),esc(r.window),compact(r.volume_usd),fmt(r.trades,0),usd(safeRatio(r.volume_usd,r.trades)),link(r.source,'API')]))+'<details class="holdings-detail" data-pref="markets/volume-source-details"><summary>Other volume sources &amp; coverage</summary>'+marketDailyVolume()+freeVolumePanel()+ocbVolumes()+freeVolumeAudit()+'</details>'+marketSourcePanel('perp-amm-volume-share','AMM and oracle-based competitors')+marketSourcePanel('perp-volume-oi-ratio','Volume / open interest')+marketSourcePanel('perp-active-markets','Tradable markets')+marketSourcePanel('perp-liq-rate','30-day liquidation rate');}
function marketSourcePanel(id,title){let b=arr(data.benchmarks).find(x=>x.id===id),rows=arr(b?.rows).filter(r=>benchmarkValue(b,r)!==null);return panel(title,'Source-defined statistics. Only fresh observations with at least 50% probe success are displayed. Liquidation rate and turnover are descriptive, not universally better when higher or lower.',`<p class="sub">${freshBenchmark(b)?esc(dt(b.as_of)):'Current source unavailable'} · ${link('https://openchainbench.com/benchmarks/'+id,'Source & methodology')}</p>`+table(['Venue','Value','Unit','Probe success'],rows,r=>[esc(r.venue),b.unit==='usd'?compact(r.value):fmt(r.value,3),esc(b.unit),pct(r.success_pct)]));}
function comparisonChart(title,left,right,leftLabel,rightLabel,source='DefiLlama',format=usd,axisFormat=compact,scale=marketHistoryScale){
    const log=scale==='log';
    const valid=series=>series.map(([d,v])=>({d:Date.parse(d),v:num(v)})).filter(p=>Number.isFinite(p.d)&&p.v!==null&&p.v>=0).sort((a,b)=>a.d-b.d);
    const all=[...valid(left),...valid(right)],plotted=all.filter(p=>!log||p.v>0);
    const note=log?'Shared logarithmic scale. Zero and missing observations are not plotted.':'Shared linear scale starts at zero. Missing days remain gaps.';
    if(!plotted.length)return panel(title,'Daily completed UTC-day observations from '+source+'. '+note,'<p class="empty">No plottable observations for this scale.</p>');
    const t0=Math.min(...all.map(p=>p.d)),t1=Math.max(...all.map(p=>p.d)),min=Math.min(...plotted.map(p=>p.v)),max=Math.max(...plotted.map(p=>p.v));
    const lo=log?Math.floor(Math.log10(min))-1:0,hi=log?Math.ceil(Math.log10(max)):Math.max(max,1),x=d=>42+(t1===t0?167:(d-t0)/(t1-t0)*334),y=v=>140-108*(log?(Math.log10(v)-lo)/(hi-lo):v/hi);
    const plot=(series,cls,label)=>{let p=valid(series).filter(p=>!log||p.v>0);return `<g class="${cls}">${p.slice(1).map((q,i)=>q.d-p[i].d===86400000?`<line x1="${x(p[i].d)}" y1="${y(p[i].v)}" x2="${x(q.d)}" y2="${y(q.v)}"/>`:'').join('')}${p.map(q=>`<circle cx="${x(q.d)}" cy="${y(q.v)}" r="2" ${pointAttrs(q.d,format(q.v),label)}></circle>`).join('')}</g>`};
    return panel(title,'Daily completed UTC-day observations from '+source+'. '+note,`<p class="sub">${esc(log?'Logarithmic y-axis · nonpositive values not plotted':'Linear y-axis')}</p><div class="market-legend"><span>${esc(leftLabel)} · ${left.length} days</span><span>${esc(rightLabel)} · ${right.length} days</span></div><svg class="trend market-compare" viewBox="0 0 400 180" role="img" aria-label="${esc(title)}"><g class="chart-grid"><path d="M42 32H376M42 86H376M42 140H376"/></g>${plot(left,'market-line-own',leftLabel)}${plot(right,'market-line-peer',rightLabel)}<g class="chart-text"><text x="42" y="20">${esc(axisFormat(log?10**hi:hi))}</text><text x="42" y="155">${esc(axisFormat(log?10**lo:0))}</text><text x="42" y="172">${esc(new Date(t0).toISOString().slice(0,10))}</text><text x="376" y="172" text-anchor="end">${esc(new Date(t1).toISOString().slice(0,10))}</text></g></svg>`).replace('class="panel"','class="panel chart-card"');
}
function selectedHistoryPeer(){const peers=arr(data.financials).filter(r=>r.protocol!=='gains-network');return peers.find(r=>r.protocol===marketPeer)||peers.find(r=>r.protocol==='hyperliquid-perps')||peers.find(r=>r.protocol==='hyperliquid')||peers[0];}
function marketHistory(){let peers=arr(data.financials).filter(r=>r.protocol!=='gains-network'),peer=selectedHistoryPeer(),h=a().market_history?.protocols||{},days=periodDays(),end=new Date(data.observed_at);end.setUTCHours(0,0,0,0);let cutoff=days?Number(end)-days*86400000:-Infinity;let series=(slug,field)=>arr(h[slug]?.[field]?.days).filter(r=>Array.isArray(r)&&r.length===2&&Date.parse(r[0])>=cutoff&&Date.parse(r[0])<Number(end));return panel('Compare daily history','Choose a peer and reporting period. Each comparison uses one shared scale and like-source calendar data.',selector('marketPeer',peers.map(r=>[r.protocol,r.name]),peer?.protocol||'')+selector('marketHistoryMetric',[['fees','Fees'],['revenue','Revenue'],['capture','Revenue / fees']],marketHistoryMetric)+marketScaleControl('marketHistoryScale',marketHistoryScale)+chartGroup(marketHistoryMetric!=='capture'?comparisonChart('Daily '+marketHistoryMetric+' comparison',series('gains-network',marketHistoryMetric),series(peer?.protocol,marketHistoryMetric),'Gains',peer?.name||'Peer'):comparisonChart('Daily revenue as % of reported fees',captureHistory(series('gains-network','fees'),series('gains-network','revenue'),h['gains-network']?.fees,h['gains-network']?.revenue),captureHistory(series(peer?.protocol,'fees'),series(peer?.protocol,'revenue'),h[peer?.protocol]?.fees,h[peer?.protocol]?.revenue),'Gains',peer?.name||'Peer','DeFiLlama',pct,pct,'linear')))+'<details class="holdings-detail"><summary>DeFiLlama volume history (API plan)</summary>'+comparisonChart('Daily volume comparison · DeFiLlama',series('gains-network','volume'),series(peer?.protocol,'volume'),'Gains',peer?.name||'Peer')+'</details>'+panel('Gains daily history','Own daily flows and effective-supply valuation are kept separate from third-party rolling observations.',historyCharts());}
function impliedGnsPrice(cap,effectiveSupply){
    const c=num(cap),q=num(effectiveSupply);
    return c!==null&&c>0&&q!==null&&q>0&&Number.isFinite(c/q)?c/q:null;
}
function scenarioPrice(v){return num(v)===null?'—':'$'+fmt(v,Math.abs(v)<0.01?8:4);}
function marketCapEvidence(r){
    if(r.protocol==='gains-network')return '<a href="#supply">GNS supply basis</a> · <a href="#sources">Price evidence</a>';
    if(/^https:\/\//i.test(r.market_cap_source||''))return link(r.market_cap_source,'Market cap source');
    return 'Source not recorded';
}
// Explicit registry relationships only. GMTrade / GMX Solana has a distinct
// registered token (GT), so do not alias it to GMX. Never merge financial flows.
const valuationParents=Object.freeze({'hyperliquid-perps':'hyperliquid','jupiter-perpetual-exchange':'jupiter','aster-perps':'aster','lighter-perps':'lighter','edgex-v2':'edgex','dydx-v4':'dydx','gmx-evm':'gmx','gmx-v1-evm':'gmx'});
function valuationParent(r,rows){const slug=valuationParents[r?.protocol];return slug?rows.find(p=>p.protocol===slug&&num(p.market_cap)>0):null;}
function scenarioRows(rows){return rows.filter(r=>!valuationParent(r,rows));}
function capScopeNote(r,rows){const parent=valuationParent(r,rows);return parent?'<small class="scenario-scope">Broader valuation: '+marketLabel(parent)+' · '+compact(parent.market_cap)+' (not product-only)</small>':'';}
let scenarioScale='log',relativeScale='log',rankingScale='log',marketHistoryScale='log';
function comparisonBars(rows,format,scale,axis='value'){
    const clean=rows.map(([n,v,c])=>[n,num(v)!==null&&num(v)>=0?num(v):null,c]);
    if(scale==='linear')return bars(clean,format);
    const values=clean.map(r=>r[1]).filter(v=>v!==null&&v>0);
    const lo=values.length?Math.floor(Math.log10(Math.min(...values)))-1:0,hi=values.length?Math.ceil(Math.log10(Math.max(...values))):1;
    return `<p class="sub">Logarithmic ${esc(axis)} axis · ${esc(format(10**lo))} to ${esc(format(10**hi))} · Zero and missing values have no bar.</p>`+clean.map(([name,v,cl])=>`<div class="barrow"><span>${esc(name)}</span><div class="track" role="img" aria-label="${esc(name+' '+format(v))}">${v>0?`<div class="fill ${cl||''}" style="width:${Math.max(0,Math.min(100,100*(Math.log10(v)-lo)/(hi-lo)))}%"></div>`:''}</div><b>${esc(format(v))}</b></div>`).join('');
}
const marketScaleControl=(id,value)=>selector(id,[['log','Logarithmic'],['linear','Linear']],value);
function scenarioPriceBars(rows,scale){
    if(scale==='linear')return bars(rows,scenarioPrice);
    const values=rows.map(r=>r[1]).filter(v=>Number.isFinite(v)&&v>0);
    if(!values.length)return '';
    const lo=Math.floor(Math.log10(Math.min(...values)))-1,hi=Math.ceil(Math.log10(Math.max(...values)));
    return `<p class="sub">Logarithmic price axis · ${esc(scenarioPrice(10**lo))} to ${esc(scenarioPrice(10**hi))} · equal distances represent equal price ratios.</p>`+rows.map(([name,v,cl])=>`<div class="barrow"><span>${esc(name)}</span><div class="track" role="img" aria-label="${esc(name+' '+scenarioPrice(v))}"><div class="fill ${cl||''}" style="width:${100*(Math.log10(v)-lo)/(hi-lo)}%"></div></div><b>${esc(scenarioPrice(v))}</b></div>`).join('');
}
function impliedGnsPanel(rows,selected){
    const m=audit().valuation||{},q=num(m.effective_supply_gns),mark=num(m.price_usd),ownCap=num(m.market_cap_usd),price=r=>impliedGnsPrice(r?.market_cap,q),ratio=r=>price(r)!==null&&mark!==null&&mark>0?safeRatio(price(r),mark):null;
    const parent=valuationParent(selected,rows),peer=parent||selected,unique=scenarioRows(rows),grouped=rows.filter(r=>valuationParent(r,rows));
    const priced=unique.filter(r=>price(r)!==null).sort((a,b)=>price(b)-price(a));
    const basis=q===null?'Supply unavailable':m.apechain_included?'Escrow-adjusted five-chain effective supply':'Four-chain effective supply';
    return panel('GNS price at competitor market caps','Hypothetical GNS token price at another protocol’s reported token market capitalization, holding our effective GNS supply constant. Not a forecast, price target or estimate of fair value.',
        `<p>Competitor market cap ÷ effective GNS supply. Circulating supply may differ from our effective-supply estimate. Known product components are grouped under their broader valuation when that cap is available.</p>`+
        selector('scenarioPeer',unique.filter(r=>r.protocol!=='gains-network').map(r=>[r.protocol,r.name+(num(r.market_cap)>0?'':' · cap unavailable')]),peer?.protocol||'')+
        (parent?`<p class="sub">${esc(selected.name)} uses ${marketLabel(parent)} for this hypothetical market-cap scenario only. Product-level fee and revenue multiples are unchanged.</p>`:'')+
        kpis(kpi('Implied GNS price',scenarioPrice(price(peer)),peer?.name||'No peer selected'),kpi('Selected market cap',compact(peer?.market_cap),peer?.name||'No peer selected'),kpi('Implied / current price',mul(ratio(peer)),'Hypothetical price multiple'),kpi('Current GNS price',scenarioPrice(mark),'Pinned Arbitrum price mark'),kpi('Effective GNS used',fmt(q,2),basis))+
        `<p class="sub">${esc(dt(data.observed_at))} · Current calculated GNS market cap ${compact(ownCap)} · <a href="#supply">Verify effective supply</a> · <a href="#sources">Verify pinned observations</a>. ${peer?marketCapEvidence(peer):''}</p>`+
        selector('scenarioScale',[['log','Logarithmic'],['linear','Linear']],scenarioScale)+
        (priced.length?scenarioPriceBars(priced.map(r=>[r.name,price(r),r.protocol==='gains-network'?'accent':'']),scenarioScale):'<p class="empty">No positive market cap and effective supply available for a scenario.</p>')+
        table(['Protocol / token scope','Reported market cap','Implied GNS price','Price multiple','Market cap evidence'],[...priced,...unique.filter(r=>!priced.includes(r))],r=>[marketLabel(r)+'<small class="scenario-scope">'+esc(r.scope||'Scope not recorded')+'</small>',compact(r.market_cap),scenarioPrice(price(r)),mul(ratio(r)),marketCapEvidence(r)])+
        (grouped.length?`<details><summary>Product components grouped under broader valuations (${grouped.length})</summary><p>These are still tracked separately for trading activity and financials. No market caps are added together or assigned to product-level financial flows.</p>`+table(['Product','Broader valuation','Reported broader market cap','Evidence'],grouped,r=>{const p=valuationParent(r,rows);return [marketLabel(r),marketLabel(p),compact(p.market_cap),marketCapEvidence(p)];})+'</details>':'')+
        `<p class="sub">Market cap-only scenarios can be shown even if a fee/revenue multiple is unavailable or scope-ineligible. Unverified token scopes remain labeled. Missing or nonpositive market caps or supply yield no scenario. No FDV is substituted.</p>`);
}
function relativeValuation(){
    const reported=relativeBasis==='reported', p=reported?'30d':valuationPeriod, field=relativeMetric, prefix=reported?'reported_':'', flowKey=prefix+field+'_'+p, multipleKey=prefix+'p_'+field+'_'+p;
    const rows=arr(data.financials), own=rows.find(r=>r.protocol==='gains-network')||{}, base=num(own[multipleKey]);
    const scope=r=>r.valuation_scope_eligible===true?'Registered token/protocol scope':r.valuation_scope_eligible===false?'Scope not aligned':'Scope not verified';
    const multiple=r=>r.valuation_scope_eligible===true?num(r[multipleKey]):null;
    const valid=rows.filter(r=>multiple(r)!==null&&multiple(r)>0).sort((a,b)=>multiple(a)-multiple(b));
    const selected=rows.find(r=>r.protocol===relativePeer&&r.protocol!=='gains-network')||rows.find(r=>r.protocol==='hyperliquid'&&num(r.market_cap)>0)||rows.find(r=>r.protocol==='dydx'&&num(r.market_cap)>0)||rows.find(r=>r.protocol!=='gains-network'&&num(r.market_cap)>0)||rows.find(r=>r.protocol!=='gains-network');
    const periodLabel=reported?'Provider-reported 30d':p==='all'?'Lifetime (not annualized)':p+' completed UTC days';
    const label=field==='revenue'?'Revenue':field==='fees'?'Fees':'Holder revenue';
    const relative=r=>safeRatio(multiple(r),base), capRel=r=>safeRatio(r.market_cap,own.market_cap), flowRel=r=>safeRatio(r[flowKey],own[flowKey]);
    const peers=rows.filter(r=>r.protocol!=='gains-network');
    const pair=[own,selected].filter(r=>r&&r.protocol);
    return panel('Relative valuation — Gains trade reference','Compare market capitalization and the same fee or revenue measure. Provider-reported 30d is distinct from complete UTC-day windows. Combined products can include non-perps activity; this is a protocol valuation comparison, not a pure perps ranking.',
        `<div class="market-controls">${selector('relativeBasis',[['reported','Provider-reported 30 days'],['calendar','Completed UTC days']],relativeBasis)}${reported?'':selector('valuationPeriod',periodOptions,valuationPeriod)}${selector('relativeMetric',[['revenue','P / revenue'],['fees','P / fees'],['holder_revenue','P / holder revenue']],field)}${selector('relativePeer',peers.map(r=>[r.protocol,r.name+(num(r.market_cap)>0?' · cap available':' · cap unavailable')+(multiple(r)===null?' · multiple unavailable':'')]),selected?.protocol||'')}</div>`+
        `<p class="sub">${esc(periodLabel)} · ${p==='all'?'Unannualized':'Annualized run rate (365 / days)'} · GNS effective-supply market cap</p>`+`<details><summary>How to interpret this comparison</summary><p>Market cap measures token value, not protocol assets. P / revenue divides market cap by annualized protocol revenue; P / fees uses all recorded fees; holder revenue uses verified distributions where available. Revenue is not profit. The same period and denominator are required. Lower multiples can reflect differences in growth, risk, token rights or product scope.</p></details>`+
        kpis(...pair.flatMap(r=>[kpi(r.name+' market cap',compact(r.market_cap),valuationParent(r,rows)?'Broader cap shown in scenario below':''),kpi(r.name+' P / '+label.toLowerCase(),mul(multiple(r)),compact(r[flowKey])+' '+label.toLowerCase()),kpi(r.name+' revenue / fees',pct(revenueCapture(r,p,reported)),'Same time basis',captureHelp)]),kpi('Peer market cap / GNS',mul(capRel(selected||{})),'','Peer market cap divided by GNS market cap. This measures relative size, not relative value.'),kpi('Peer '+label.toLowerCase()+' / GNS',mul(flowRel(selected||{})),'Same reporting basis'),kpi('Peer multiple / GNS',mul(relative(selected||{})),'','Peer multiple divided by GNS multiple. A higher number is not proof that GNS is undervalued.'))+
        marketScaleControl('relativeScale',relativeScale)+chartGroup(panel('Market capitalization','USD',comparisonBars(pair.map(r=>[r.name,r.market_cap,r.protocol==='gains-network'?'accent':'']),compact,relativeScale)),panel(label+' — selected period','USD',comparisonBars(pair.map(r=>[r.name,r[flowKey],r.protocol==='gains-network'?'accent':'']),compact,relativeScale)),panel('P / '+label.toLowerCase(),'Multiple',comparisonBars(pair.map(r=>[r.name,multiple(r),r.protocol==='gains-network'?'accent':'']),mul,relativeScale))))+
        impliedGnsPanel(rows,selected)+
        panel('All tracked valuations','Missing data and unmatched scopes remain unavailable. Parent and component rows are separate observations, not additive. Holder revenue is not the same as protocol revenue.',table(['Protocol','Market cap',label,'P / '+label.toLowerCase(),captureLabel,'Market cap / GNS',label+' / GNS','Multiple / GNS','Scope'],[...valid,...rows.filter(r=>!valid.includes(r))],r=>[marketLabel(r),compact(r.market_cap)+capScopeNote(r,rows),compact(r[flowKey]),mul(multiple(r)),captureCell(revenueCapture(r,p,reported)),mul(capRel(r)),mul(flowRel(r)),mul(relative(r)),esc(scope(r)+' · '+(r.scope||''))]))+
        panel('Valuation multiples across measured peers','Only positive, registered-scope multiples. Broader product scopes are included and labeled above.',comparisonBars(valid.map(r=>[r.name,multiple(r),r.protocol==='gains-network'?'accent':'']),mul,relativeScale));
}
function marketCoverage(){
    const rows=arr(data.financials),p=valuationPeriod,days=periodDays(),registry=a().market_registry_coverage||{},requested=arr(registry.requested),collected=arr(registry.collected),fields=[['Volume','volume'],['Fees','fees'],['Revenue','revenue'],['Holder revenue','holder_revenue'],['Market cap','market_cap'],['TVL','tvl'],['P / revenue','p_revenue']];
    const key=f=>['market_cap','tvl'].includes(f)?f:f+'_'+p;
    const count=f=>rows.filter(r=>num(r[key(f)])!==null).length;
    const reason=(r,f)=>{if(num(r[key(f)])!==null)return 'Available';if(f==='market_cap')return valuationParent(r,rows)?'Broader valuation available: '+valuationParent(r,rows).name+' (not product-only)':'No market-cap observation';if(f==='tvl')return 'No TVL observation';if(f==='p_revenue')return r.valuation_scope_eligible!==true?'Token / product scope not aligned':num(r.market_cap)===null?'Market cap missing':num(r['revenue_'+p])===null?'Revenue window missing':'Revenue zero or ratio unavailable';return marketMetricCoverage(r,f);};
    const bs=arr(data.benchmarks),usable=b=>arr(b.rows).filter(r=>benchmarkValue(b,r)!==null).length;
    return panel('Financial data availability','Counts include known zero values. Missing is not zero. Denominator is published protocol entries, including overlapping scopes; not market coverage.',
      kpis(kpi('Published entries',fmt(rows.length,0)),kpi('Requested in snapshot',requested.length?fmt(requested.length,0):'—'),kpi('Collected in snapshot',requested.length?fmt(collected.length,0):'—'))+
      (requested.length?'<p class="sub">Not collected: '+esc(requested.filter(x=>!collected.includes(x)).join(', ')||'None')+'</p>':'<p class="sub">Registry request metadata not present in this snapshot.</p>')+
      bars(fields.map(([l,f])=>[l,rows.length?count(f)/rows.length*100:null]),pct,100)+
      table(['Metric','Available','Missing'],fields,([l,f])=>[esc(l),fmt(count(f),0)+' / '+rows.length,fmt(rows.length-count(f),0)]))+
      panel('Missing-value diagnostics','Use this table to identify unavailable observations, missing completed days or intentionally ineligible valuation scopes.',table(['Protocol',...fields.map(([l])=>l)],rows,r=>[marketLabel(r),...fields.map(([,f])=>esc(reason(r,f)))]))+
      panel('Execution benchmark availability','Usable rows require fresh observations relative to the snapshot and at least 50% probe success. Measured and ranked counts are distinct.',table(['Benchmark','Source measured','Source ranked','Usable rows','Status','Source'],bs,b=>[esc(benchmarkLabels[b.id]||b.id),fmt(b.source_measured,0),fmt(b.source_ranked,0),fmt(usable(b),0)+' / '+arr(b.rows).length,esc(!freshBenchmark(b)?'Stale / unavailable':b.source_ranked===0&&b.source_measured>0?'Measured, intentionally unranked':!arr(b.rows).length?'No rows published':usable(b)===0?'No eligible rows':'Available'),link(b.source,'Methodology')]))+
      panel('How to improve coverage','Actions are optional. No private credentials should be sent to the dashboard or shared in chat.',`<p>Historical derivatives volume: configure LLAMA_API_KEY locally only if you already have an API plan. ${link('https://api-docs.defillama.com/','API documentation')}</p><p>Missing fee or revenue adapters: verify the source protocol identifier and available data type. Missing market cap: verify token identity and circulating supply, then align token and product scope.</p><p>OpenChainBench leverage terms are deliberately unranked. ${link('https://openchainbench.com/benchmarks/perp-max-leverage-terms','View source terms')}. Longer histories require source backfill or accumulated daily observations.</p>`);
}
function marketVerification(){return panel('Verify financial sources','Direct protocol pages and API endpoints for the selected cohort. A source may require a subscription or return no data; source availability is not asserted by the link.',table(['Protocol','Fees API','Revenue API','Volume endpoint','Market-cap source'],marketRows(),r=>{let slug=encodeURIComponent(r.protocol),base='https://api.llama.fi/summary/fees/'+slug;return [link('https://defillama.com/protocol/'+slug,r.name),link(base+'?dataType=dailyFees','Fees JSON'),link(base+'?dataType=dailyRevenue','Revenue JSON'),link('https://api.llama.fi/summary/derivatives/'+slug,'Derivatives JSON'),r.protocol==='gains-network'?'<a href="#supply">Calculated supply evidence</a>':link(r.market_cap_source||'https://api.llama.fi/protocol/'+slug,'Market cap')];}));}
function marketHealthState(r, now=Date.now()){
    if(r.provider_stale===true)return 'Provider stale';
    if(r.cadence!=='daily')return sourceAgeState(r.observed_at,now);
    const age=now-Date.parse(r.observed_at);
    return !Number.isFinite(age)?'Unknown':age< -300000?'Clock mismatch':age>=172800000?'Stale':age>=86400000?'Delayed':'Fresh';
}
function marketHealthPanel(groups){
    const rows=arr(a().market_source_health).filter(r=>r&&groups.includes(r.group));
    return `<details class="holdings-detail"><summary>Data health (${rows.length} checks)</summary>`+ (rows.length?healthRowsTable(rows.map(r=>({...r,freshness:marketHealthState(r)}))):callout('Source diagnostics not published yet.'))+'</details>';
}
function pairTransitionLabel(r){
    if(r.new_status==='available'&&r.previous_status==='inactive')return 'Documented reactivation';
    if(r.new_status==='available'&&r.previous_status==='delisted')return 'Documented relisting';
    if(r.new_status==='inactive')return 'Documented inactivity';
    if(r.new_status==='delisted')return 'Documented delisting';
    return r.kind;
}
function marketSources(){
    const src=[['DeFiLlama perps','https://defillama.com/perps'],['DeFiLlama API docs','https://api-docs.defillama.com/'],['OpenChainBench perps','https://openchainbench.com/perps'],['OpenChainBench methodology','https://openchainbench.com/methodology'],['Gains native platform','https://gains.trade/']];
    return `<details class="holdings-detail" data-pref="markets/source-links"><summary>Data sources</summary><p class="sub">Snapshot ${esc(dt(data.observed_at))} · ${src.map(([l,u])=>link(u,l)).join(' · ')}</p></details>`;
}
function freeVolumePanel(){let h=a().free_volume_history||{},rows=Object.entries(h.venues||{}).map(([slug,r])=>({slug,...r})),p=valuationPeriod==='all'?'365d':valuationPeriod;let source=h.source||'https://openchainbench.com/benchmarks/perp-daily-volume';return panel('Free completed-day volume archive','OpenChainBench source-specific history. Totals require every day of the window; do not combine this series with DeFiLlama or infer lifetime volume. Different venue scopes can overlap.',`<p class="sub">Through ${esc(h.end_exclusive_utc||'—')} (exclusive) · ${link(source,'Source & methodology')} · ${link(h.api_source||'https://openchainbench.com/api/stat/perp-daily-volume','Daily rankings JSON')} · ${link(h.history_api||'https://kv.openchainbench.com/aggregate/perp-volume/history.json','Historical JSON')} · ${esc(h.status==='provider_history'?'Provider history: '+dt(h.provider_generated_at):'Retained snapshot fallback')}</p>`+table(['Venue','1d volume','7d volume','30d volume','365d volume','Selected window coverage','Reported upstream'],rows,r=>[link('https://openchainbench.com/products/'+encodeURIComponent(r.slug),r.name),...['1d','7d','30d','365d'].map(k=>compact(r.windows?.[k]?.value)),esc((r.windows?.[p]?.observed_days??0)+' / '+(r.windows?.[p]?.expected_days??'—')),esc(r.upstream||'Rankings / retained archive')])+`<p class="sub">${rows.length} venues with retained observations. A dash means an incomplete window, not zero.</p>`);}
function freeVolumeAudit(){let h=a().free_volume_history||{},p=valuationPeriod,rows=Object.entries(h.venues||{}).map(([slug,r])=>({slug,...r,w:r.windows?.[p]})),own=rows.find(r=>r.slug==='gains')?.w?.value;return panel('Volume comparison & missing dates','Same OpenChainBench completed UTC window only. Ratios require complete windows for both venues; venue scopes may overlap. Older retained observations without provenance are marked unknown.',p==='all'?'<p>Lifetime volume is not established by this archive. Select a finite period.</p>':table(['Venue','Volume / Gains trade','Provider days','Snapshot days','Unknown origin','Missing UTC dates'],rows,r=>{let w=r.w||{},v=num(w.value),g=num(own),missing=w.missing_dates;return [esc(r.name),v!==null&&g!==null&&g>0?esc((v/g).toFixed(2)+'×'):'—',esc(w.provider_days??'—'),esc(w.snapshot_days??'—'),esc(w.unknown_origin_days??'—'),Array.isArray(missing)?(missing.length?`<details><summary>${missing.length} missing</summary>${esc(missing.join(', '))}</details>`:'None'):'Not recorded']})+`<p>${link(h.history_api||'https://kv.openchainbench.com/aggregate/perp-volume/history.json','Verify provider history')} · ${link(h.api_source||'https://openchainbench.com/api/stat/perp-daily-volume','Verify current daily ranking')}</p>`);}
function freeVolumeCharts(){const h=a().free_volume_history?.venues||{},peerMap={'dydx-v4':'dydx','dydx':'dydx','hyperliquid-perps':'hyperliquid','hyperliquid':'hyperliquid','aster-perps':'aster','aster':'aster','lighter-perps':'lighter','lighter':'lighter','gmx-evm':'gmx','extended-perps':'extended','orderly':'orderly','aevo':'aevo','paradex':'paradex'},slug=peerMap[selectedHistoryPeer()?.protocol],peer=h[slug],days=periodDays(),end=Date.parse(a().free_volume_history?.end_exclusive_utc),cutoff=days?end-days*86400000:-Infinity,filter=r=>arr(r?.days).filter(([d])=>Date.parse(d)>=cutoff&&Date.parse(d)<end);return panel('Perp volume history','OpenChainBench · same selected peer where available. Venue and protocol scopes can differ. DeFiLlama historical volume is collected only with an API key.',`<p>${link('https://openchainbench.com/benchmarks/perp-daily-volume','Source & methodology')} · ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','Historical JSON')}</p>`+chartGroup(comparisonChart('Completed-day volume · OpenChainBench',filter(h.gains),filter(peer),'Gains',peer?.name||'No corresponding venue','OpenChainBench')));}
function markets(){let common=head('Market benchmarks','Compare Gains trade with other perpetual exchanges by activity, financial performance and measured trading conditions.')+registeredMarketSummary()+marketControls()+marketSources();if(marketView==='coverage')return common+marketPeriodControls()+marketCoverage()+freeVolumePanel()+freeVolumeAudit()+marketVerification();if(marketView==='relative')return common+relativeValuation();if(marketView==='execution')return common+marketExecution();if(marketView==='history')return common+selector('valuationPeriod',periodOptions,valuationPeriod)+marketPeriodContext()+marketHistory()+freeVolumeCharts()+'<details class="holdings-detail" data-pref="markets/alternative-volume"><summary>Volume source coverage &amp; reconciliation</summary>'+freeVolumePanel()+freeVolumeAudit()+'</details>';return common+marketPeriodControls()+(marketView==='financials'?marketFinancials():marketView==='activity'?marketActivity():marketSummary());}
function executionExplanation(id){return ({'perp-fees':'1 basis point = 0.01% of position notional. Opening cost does not include funding or closing.', 'perp-funding':'Signed funding cost depends on position direction. Negative long cost can mean a payment to the long, not a guaranteed return.', 'perp-funding-cost-30d':'Source-estimated cost of holding a long for 30 days; future funding can change.', 'perp-funding-stability':'Measures variation in funding, not its absolute cost.', 'perp-daily-volume':'Last completed UTC day, not rolling 24 hours.', 'perp-volume-share':'Rolling venue volume, not total market share.', 'perp-volume-oi-ratio':'Trading turnover relative to outstanding positions; higher is not inherently better.', 'perp-max-leverage-terms':'Adverse price move to liquidation at the source leverage setting. Different leverage settings are not directly comparable; the provider intentionally does not rank venues.', 'perp-execution-quality':'Source-measured orderbook execution; not a guarantee of actual fills.', 'perp-amm-volume-share':'Rolling volume for measured AMM and oracle-based venues only.', 'perp-active-markets':'Source-defined number of tradable markets; availability can vary by asset and venue.', 'perp-liq-rate':'Source-defined liquidation rate; depends on trader mix and leverage.'})[id]||'Check source units, time window and methodology.';}
function marketExecution(){let f=arr(data.financials),bs=arr(data.benchmarks),base=bs.find(r=>r.id===benchmark)||bs[0]||{},selectedId=benchmark==='perp-fees'&&assetFilter!=='all'?'perp-fees:'+assetFilter:benchmark,b=bs.find(r=>r.id===selectedId)||{},opening=benchmark==='perp-fees',mean=r=>num(r.mean)??(opening?num(r.value):null)??num(String(r.stats||'').match(/(?:^|;\s*)mean=([-+\d.eE]+)/)?.[1]),stat=(r,k)=>num(r[k])??num(String(r.stats||'').match(new RegExp('(?:^|;\\s*)'+k+'=([-+\\d.eE]+)'))?.[1]), rows=arr(b.rows).filter(r=>benchmarkValue(b,r)!==null).filter(r=>venueFilter==='all'||(venueFilter==='cex'?cex.has(r.venue):(primaryPeers.has(r.venue)||r.venue==='GMX V2'))),shown=opening?[...rows].sort((a,b)=>(mean(a)??Infinity)-(mean(b)??Infinity)):rows;
if(benchmark==='perp-funding')return selector('benchmarkFilter',bs.filter(r=>!String(r.id).includes(':')&&r.id!=='perp-pf-ratio').map(r=>[r.id,benchmarkLabels[r.id]||r.id]),benchmark)+selector('venueFilter',[['peers','Gains trade & direct DEX peers'],['all','All measured venues'],['cex','Centralized exchanges']],venueFilter)+`<div class="execution-controls">${selector('tierAsset',[['BTC','BTC / USD'],['ETH','ETH / USD'],['SOL','SOL / USD']],tierAsset)}${selector('executionUnit',[['usd','USD'],['bps','Basis points']],executionUnit)}</div>`+fundingMatrix();
if(opening)return selector('benchmarkFilter',bs.filter(r=>!String(r.id).includes(':')&&r.id!=='perp-pf-ratio').map(r=>[r.id,benchmarkLabels[r.id]||r.id]),benchmark)+selector('venueFilter',[['peers','Gains trade & direct DEX peers'],['all','All measured venues'],['cex','Centralized exchanges']],venueFilter)+sizeTiers()+directionalMatrix()+executionHistoryPanel()+executionComparisonPanel();
let source=b.source||(opening&&assetFilter!=='all'?'https://openchainbench.com/benchmarks/perp-fees/'+assetFilter.toLowerCase():base.source);
return ''+selector('benchmarkFilter',bs.filter(r=>!String(r.id).includes(':')&&r.id!=='perp-pf-ratio').map(r=>[r.id,benchmarkLabels[r.id]||r.id]),benchmark)+ (opening?selector('assetFilter',[['all','BTC / ETH / SOL average'],['BTC','BTC'],['ETH','ETH'],['SOL','SOL']],assetFilter):'')+selector('venueFilter',[['peers','Gains trade & direct DEX peers'],['all','All measured venues'],['cex','Centralized exchanges']],venueFilter)+panel(opening?'Trading cost & execution quality':benchmarkLabels[benchmark]||'Benchmark',opening?'Opening only: $1,000 notional, 10× leverage; 24h mean of quotes. GMX and Gains average long and short, others long. Holding and closing costs are separate. Success is probe success, not realized fills.': 'Source-defined measure; read the visible explanation and source methodology before comparing.',`<p class="bench-context">${esc(opening?(assetFilter==='all'?'BTC / ETH / SOL average':assetFilter)+' · $1,000 · 10× · opening cost':b.metric||'')} · ${esc(dt(b.as_of))}${!freshBenchmark(b)?' · Current source unavailable':''} · ${shown.length} eligible rows</p>`+`<p class="sub">${esc(executionExplanation(benchmark))}</p>`+(!shown.length?callout(!freshBenchmark(b)?'No fresh source observation for this snapshot.':b.source_ranked===0&&b.source_measured>0?'Source measured '+b.source_measured+' venues but intentionally publishes no ranked rows. Open the source for terms.':rows.length===0&&arr(b.rows).length?'No rows meet the selected venue and quality filters. Try All measured venues.':'No eligible rows published for this selection.'): '')+(opening?bars(shown.filter(r=>mean(r)!==null).map(r=>[r.venue,mean(r),r.venue==='Gains'?'accent':'']),v=>fmt(v,3)+' bps'):'')+(opening?table(['Venue','Mean (bps)','Cost at $1k','Cost / margin','p90 (bps)','p99 (bps)','Probe success','Samples'],shown,r=>[esc(r.venue),fmt(mean(r),4),usd(mean(r)===null?null:mean(r)/10),pct(mean(r)===null?null:mean(r)/10),fmt(stat(r,'p90'),4),fmt(stat(r,'p99'),4),pct(r.success_pct),fmt(r.samples,0)]):table(['Venue','Value','Unit','Reported statistics','Probe success'],shown,r=>[esc(r.venue),fmt(r.value??stat(r,'p50'),4),esc(b.unit),esc(r.stats),pct(r.success_pct)]))+`<p>${link(source,'OpenChainBench source')} ${opening?' · '+link('https://openchainbench.com/perps/'+(assetFilter==='all'?'btc':assetFilter.toLowerCase()),'Asset cost & funding detail'):''}</p>`+(opening?`<div class="bench-context">Larger order tiers: ${link(source,'$10k / $100k / $1M source panels')} ${info('These tiers require separately measured observations. No extrapolation from the $1k mean. Close fees, holding costs and real fill latency are not included.')}</div>`:'')+`<details><summary>Measurement methodology</summary>${arr(b.methodology).map(t=>`<p>${esc(t)}</p>`).join('')}</details>`)+(opening?sizeTiers():'');}
