function custodyDeltaCell(value){
    const n=num(value);if(n===null)return '—';
    const raw=String(value), display=n!==0&&Math.abs(n)<0.000001?raw:signed(n);
    return `<span title="${esc(raw+' GNS')}">${esc(display)} GNS</span>`;
}
function custodyShareCell(value){const n=num(value);return n===null||n<0?'—':esc(pct(n))+(n>100?' '+info('Identified balance exceeds the four-chain effective supply denominator; review source coverage.'): '');}
function custodyPercentChanges(history,scope,id,current,observed){
    const now=Date.parse(observed),day=Date.parse(String(observed).slice(0,10)),v=num(current?.gns),key=current?.coverage_key;
    return [1,7,30,365].map(days=>{
        if(!key||v===null||v<0||!Number.isFinite(now)||!Number.isFinite(day))return null;
        const candidates=arr(history).filter(r=>Date.parse(r.day)===day-days*86400000&&Number.isFinite(Date.parse(r.observed_at))&&Date.parse(r.observed_at)<=now&&r[scope]?.[id]?.coverage_key===key).sort((a,b)=>Date.parse(b.observed_at)-Date.parse(a.observed_at));
        const before=num(candidates[0]?.[scope]?.[id]?.gns);return before!==null&&before>0?100*(v-before)/before:null;
    });
}
const custodyPctCells=(history,scope,id,current)=>custodyPercentChanges(history,scope,id,current,data.observed_at).map(v=>v===null?'—':esc(signed(v)+'%'));
function stakingExchangeSupplyCharts(){
    const d=a().gns_distribution||{}, categories=[['staking','Official staked GNS'],['cex','Known CEX balances'],['dex','Known DEX pool balances'],['lending','Known lending balances'],['staking_exchanges','Total staking & exchanges']], today=String(data.observed_at).slice(0,10), end=Date.parse(today), days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[supplyPeriod], cutoff=days?end-days*86400000:-Infinity;
    const current=k=>k==='staking_exchanges'?d.staking_exchanges:arr(d.totals).find(t=>t.scope==='four_chains'&&t.category===k);
    const cohorts=arr(d.custody_cohorts).filter(r=>r&&typeof r.id==='string'&&['chain','venue'].includes(r.scope)&&['staking','cex','dex'].includes(r.category));
    const label=r=>(r.scope==='chain'?chain(r.chain):r.venue||'Unidentified venue')+' · '+({staking:'Official staking',cex:'CEX',dex:'DEX'}[r.category]);
    const options=[...categories,...cohorts.map(r=>['cohort:'+r.id,label(r)])], selected=options.find(r=>r[0]===custodyMetric)||options[0], k=selected[0], cohort=cohorts.find(r=>'cohort:'+r.id===k), scope=cohort?'cohorts':'totals', id=cohort?cohort.id:k;
    const key=current(k)?.coverage_key;
    const hourly=['1d','7d'].includes(supplyPeriod)&&Array.isArray(d.hourly_history);
    const history=hourly?custodyHourlySeries(d.hourly_history,scope,id,cohort?.coverage_key??key,data.observed_at,supplyPeriod):cohort?custodyCohortSeries(d.history,cohort,data.observed_at,supplyPeriod):key?arr(d.history).filter(r=>r.totals?.[k]?.coverage_key===key&&Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end&&Date.parse(r.observed_at)<=Date.parse(data.observed_at)&&num(r.totals[k].gns)!==null&&num(r.totals[k].gns)>=0):[];
    const percent=custodyUnit==='pct';
    const comparison=table(['Category','GNS','Supply share','1D %','7D %','30D %','365D %'],categories,([k,label])=>[esc(label),fmt(current(k)?.gns,2),custodyShareCell(d.supply_shares_pct?.totals?.[k]),...custodyPctCells(d.history,'totals',k,current(k))]);
    const detail=cohort?table(['GNS observed','Addresses read','Supply share','1D %','7D %','30D %','365D %'],[cohort],r=>[vaultAmount(r.gns),fmt(r.read_count,0)+' / '+fmt(r.expected_count,0),custodyShareCell(d.supply_shares_pct?.cohorts?.[id]),...custodyPctCells(d.history,'cohorts',id,r)]):'';
    const breakdown=cohorts.length?'<details class="holdings-detail" data-pref="supply/custody-coverage"><summary>Chain and venue coverage</summary>'+table(['Series','GNS observed','Addresses read','Coverage'],cohorts,r=>[esc(label(r)),vaultAmount(r.gns),fmt(r.read_count,0)+' / '+fmt(r.expected_count,0),r.coverage_key?'All identified addresses read':num(r.gns)!==null?'Partial subtotal':'Unavailable'])+'<p class="sub">Chain and venue groups overlap; do not add them together.</p></details>':'';
    return panel('GNS in staking & markets','Identified addresses on four core chains only. Historical comparisons require matching address sets; balance changes are not transfer flows. Staking & exchanges subtotal excludes lending. Supply shares use effective four-chain arithmetic supply.',comparison+`<p class="sub">History uses the supply period selected above · ${hourly?'Hourly':'Daily'} observations.</p><div class="dashboard-filter-row">${selector('custodyMetric',options,k)}${selector('custodyUnit',[['gns','GNS'],['pct','% of supply']],custodyUnit)}</div>`+detail+chart(selected[1]+' history ('+(percent?'% of supply':'GNS')+')',history,r=>percent?r.supply_shares_pct?.[scope]?.[id]:r[scope]?.[id]?.gns,percent?pct:fmt,null,hourly?3600000:86400000)+`<p class="sub">${history.length} comparable observations · <a href="#distribution">Wallets, pools, staking &amp; lending details →</a></p>`+breakdown);
}
function custodyCohortSeries(history,cohort,observed,period){
    const end=Date.parse(String(observed).slice(0,10)), now=Date.parse(observed), days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[period], cutoff=days?end-days*86400000:-Infinity;
    if(!cohort?.coverage_key||!Number.isFinite(now)||!Number.isFinite(end))return [];
    return arr(history).filter(r=>{const mark=r.cohorts?.[cohort.id],day=Date.parse(r.day),when=Date.parse(r.observed_at),v=num(mark?.gns);return mark?.coverage_key===cohort.coverage_key&&day>=cutoff&&day<=end&&Number.isFinite(when)&&when<=now&&v!==null&&v>=0;}).sort((a,b)=>a.day.localeCompare(b.day));
}
function custodyHourlySeries(history,scope,id,key,observed,period){
    const now=Date.parse(observed), end=Math.floor(now/3600000)*3600000, cutoff=end-((period==='1d'?24:168)-1)*3600000;
    if(!key||!Number.isFinite(now))return [];
    const marks=new Map();
    for(const r of arr(history)){
        const hour=Date.parse(r.hour), stamp=Date.parse(r.observed_at), mark=r[scope]?.[id], value=num(mark?.gns);
        if(!Number.isFinite(stamp)||!Number.isFinite(hour)||hour%3600000||Math.floor(stamp/3600000)*3600000!==hour||hour<cutoff||hour>end||stamp>now||mark?.coverage_key!==key||value===null||value<0)continue;
        if(!marks.has(hour)||stamp>Date.parse(marks.get(hour).observed_at))marks.set(hour,{...r,day:new Date(hour).toISOString()});
    }
    return [...marks.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
// Completed UTC hours only; a coverage key identifies a comparable address set.
function hourlyCustodyWindow(history,scope,id,key,observed,period='1d',unit='gns'){
    const cadence=3600000, now=Date.parse(observed), hours=period==='7d'?168:24, anchor=Math.floor(now/cadence)*cadence;
    if(!Number.isFinite(anchor))return null;
    const start=anchor-hours*cadence, buckets=new Map(), conflicts=new Set(), exported=new Set();
    for(const row of arr(history)){
        const h=Date.parse(row.hour), t=Date.parse(row.observed_at);
        if(!Number.isFinite(h)||h%cadence||h<start||h>=anchor||!Number.isFinite(t)||Math.floor(t/cadence)*cadence!==h||t>now)continue;
        exported.add(h);
        const mark=row[scope]?.[id], gns=num(mark?.gns), share=num(row.supply_shares_pct?.[scope]?.[id]);
        const value=unit==='pct'?share:gns;
        // Choose the latest actual observation, even if its registry changed or its read failed.
        const valid=!!key&&mark?.coverage_key===key&&gns!==null&&gns>=0&&value!==null&&value>=0;
        const candidate={day:new Date(h).toISOString(),observed_at:row.observed_at,t,gns,share,value,valid,key:mark?.coverage_key};
        const prev=buckets.get(h);
        if(!prev||t>prev.t){buckets.set(h,candidate);conflicts.delete(h);}
        else if(t===prev.t&&(prev.key!==candidate.key||prev.gns!==gns||prev.value!==value||prev.valid!==valid))conflicts.add(h);
    }
    const rows=[],missing=[];let previous=null;
    for(let h=start;h<anchor;h+=cadence){
        const r=buckets.get(h);
        if(!r?.valid||conflicts.has(h)){missing.push(h);previous=null;continue;}
        const delta=previous===null?null:r.value-previous.value;
        rows.push({...r,delta});previous=r;
    }
    return {hours,rows,missing,exported:exported.size,conflicts:conflicts.size,nonComparable:missing.filter(h=>exported.has(h)).length,anchor};
}
function hourlyCustodyPanel(){
    const d=a().gns_distribution||{}, totals=arr(d.totals).filter(r=>r.scope==='four_chains'), observed=d.observed_at||data.observed_at;
    const categories=[['identified_holdings','Total identified holdings'],['staking','Official staked GNS'],['legacy_staking','Legacy staking'],['vault','Arbitrum / gGNS backing'],['cex','CEX custody'],['dex','DEX pool custody'],['lending','Lending custody'],['staking_exchanges','Staking & exchanges subtotal']];
    const current=id=>id==='identified_holdings'?d.identified_holdings:id==='staking_exchanges'?d.staking_exchanges:totals.find(r=>r.category===id);
    const options=categories.map(([id,label])=>({id,label,scope:'totals',current:current(id)}));
    for(const r of arr(d.custody_cohorts))if(typeof r.id==='string'&&['chain','venue'].includes(r.scope)&&['staking','cex','dex'].includes(r.category))options.push({id:'cohort:'+r.id,label:(r.scope==='chain'?chain(r.chain):r.venue||'Unidentified')+' · '+({staking:'Staking',cex:'CEX',dex:'DEX'}[r.category]),scope:'cohorts',current:r});
    const selected=options.find(r=>r.id===hourlyCustodySeriesId)||options[0], id=selected.scope==='cohorts'?selected.current.id:selected.id, unit=hourlyCustodyUnit==='pct'?'pct':'gns', format=unit==='pct'?pct:fmt;
    const key=selected.id==='identified_holdings'&&selected.current?.complete_identified!==true?null:selected.current?.coverage_key;
    const w=hourlyCustodyWindow(d.hourly_history,selected.scope,id,key,observed,hourlyCustodyPeriod,unit);
    const controls=`<div class="dashboard-filter-row">${selector('hourlyCustodyPeriod',[['1d','24 completed hours'],['7d','7 days · hourly']],hourlyCustodyPeriod)}${selector('hourlyCustodySeriesId',options.map(r=>[r.id,r.label]),selected.id)}${selector('hourlyCustodyUnit',[['gns','GNS'],['pct','% of supply']],unit)}</div>`;
    if(!w||!Array.isArray(d.hourly_history))return panel('Hourly GNS history','Four core chains; chain and venue series overlap.',controls+callout('Hourly history not exported in this snapshot.'));
    const last=w.rows.at(-1), before=w.rows[0], adjacent=w.rows.filter(r=>r.delta!==null), suffix=unit==='pct'?' percentage points':' GNS', deltaFormat=v=>num(v)===null?'—':signed(v)+suffix;
    const currentMark=unit==='pct'?d.supply_shares_pct?.[selected.scope]?.[id]:selected.current?.gns;
    return panel('Hourly GNS history','Completed UTC hours only. Matching current address registry required. Balances are not transfers; chain and venue groups overlap. Supply shares use the recorded historical denominator, not today’s supply.',controls+
        kpis(kpi('Latest reported value',format(currentMark),esc(dt(observed))),kpi('Comparable hours',w.rows.length+' / '+w.hours),kpi('Last comparable hour',last?format(last.value):'—',last?esc(dt(last.day)):'Unavailable'),kpi('Change between observed endpoints',w.rows.length>1?deltaFormat(last.value-before.value):'—',w.rows.length>1?esc(dt(before.day)+' → '+dt(last.day)):'Requires two observations'))+
        (!key?callout('Current registry coverage is not verified; comparable history is unavailable.'):'')+
        chartGroup(chart(selected.label+' ('+(unit==='pct'?'% of supply':'GNS')+')',w.rows,'value',format,null,3600000),chart('Adjacent-hour change',adjacent,'delta',deltaFormat,null,3600000))+
        `<p class="sub">${w.missing.length} missing comparable hours · ${w.nonComparable} exported but incompatible or unavailable · ${w.missing.length-w.nonComparable} not exported · ${w.conflicts} conflicting latest observations. Current partial hour excluded.</p>`+
        (w.missing.length?`<details class="holdings-detail"><summary>Missing UTC hours</summary><p>${esc(historicalMissingHours(w.missing))}</p></details>`:'')+
        `<details class="holdings-detail"><summary>Hourly observations (${w.rows.length})</summary>${table(['hour','Observed','Value','Adjacent-hour change'],w.rows.slice().reverse(),r=>[esc(dt(r.day)),esc(dt(r.observed_at)),format(r.value),deltaFormat(r.delta)])}</details>`);
}
function supplyCharts(section="main"){
    let au=audit(),basis=au.valuation?.basis,day=String(data.observed_at).slice(0,10),days=({ '1d':1,'7d':7,'30d':30,'90d':90,'365d':365 })[supplyPeriod],cutoff=days?Date.parse(day)-days*86400000:-Infinity;
    let stocks=stockRows().filter(r=>Date.parse(r.day)>=cutoff).map(r=>r.day===day?{...r,effective_supply:au.four_chain_effective_supply??supply().sum_effective_chain_supply,contract_supply_four_chain:au.four_chain_contract_supply??supply().sum_contract_supply,burn_sink_gns:au.four_chain_burn_sink_balance??supply().sum_dead_balances,legacy_gns_equivalent:au.legacy_theoretical_gns_equivalent,gross_reconstructed_gns:identifiedLegacyAdjusted(au,'four_chain_contract_supply','four_chain_gross_plus_identified_legacy')}:r);
    let extra={market_cap:'Calculated GNS market cap',gns_price_usd:'GNS price',contract_supply_four_chain:'Contract supply (4 chains)',burn_sink_gns:'GNS at burn addresses',legacy_gns_equivalent:'Legacy GNS equivalent',gross_reconstructed_gns:'Reconstructed gross supply'};
    let effective=r=>basis==='effective_four_chain_v1'||!basis?r.effective_supply:r.market_cap_basis===basis?r.valuation_effective_supply:null;
    const draw=k=>chart(extra[k]||'Effective GNS supply history',stocks,k==='effective'?effective:k,k==='market_cap'?compact:k==='gns_price_usd'?v=>'$'+fmt(v,6):fmt);
    if(section==='scenario')return chartGroup(chart('Effective GNS + theoretical GFARM2 equivalent',stocks,historicalLegacyScenario,fmt));
    if(section==='gross')return chartGroup(draw('gross_reconstructed_gns'));
    if(section==='legacy')return '<div class="chart-grid-layout legacy-supply-pair">'+draw('legacy_gns_equivalent')+chart('Effective GNS + theoretical GFARM2 equivalent',stocks,historicalLegacyScenario,fmt)+'</div>';
    if(section==='contract')return chartGroup(draw('contract_supply_four_chain'),draw('burn_sink_gns'));
    const options=[['effective','Effective GNS supply history'],...Object.entries(extra).filter(([k])=>!['legacy_gns_equivalent','gross_reconstructed_gns'].includes(k))];const selected=options.some(([k])=>k===supplySeries)?supplySeries:'effective';return panel('Token supply history','Latest daily snapshots. Effective supply uses a consistent scope.',selector('supplySeries',options,selected)+draw(selected));
}
function vaultCharts(){const v=selectedHistoryVault(filtered(data.vaults));return v?chart(chain(v.chain)+' / '+v.vault+' epoch coverage history',stockRows(),r=>r.vault_oc?.[v.chain+'/'+v.vault],pct,'linear'):'';}

function ocbVolumes(){let b=arr(data.benchmarks).find(b=>b.id==='perp-daily-volume'),h=arr(a().daily_history?.flows);let rows=arr(b?.rows);if(!rows.length&&!h.length)return '';let names=[...new Set([...rows.map(r=>r.venue),...h.flatMap(r=>Object.keys(r.ocb_volume||{}))])];let days=Number(valuationPeriod.replace('d','')),latest=new Date(Date.parse(data.observed_at)-86400000).toISOString().slice(0,10),first=Date.parse(latest)-(days-1)*86400000;return panel('Volume — OpenChainBench','Separate completed-day source; do not combine with DefiLlama. Longer totals require every day; all-time coverage is not established.',table(['Venue','Volume','Coverage'],names.map(name=>{let obs=h.filter(r=>Date.parse(r.day)>=first&&r.day<=latest&&num(r.ocb_volume?.[name])!==null);let direct=rows.find(r=>r.venue===name);let directOK=freshBenchmark(b)&&b?.unit==='usd'&&benchmarkValue(b,direct)!==null&&String(b?.as_of).slice(0,10)===String(data.observed_at).slice(0,10);return {name,volume:valuationPeriod==='1d'?(obs.find(r=>r.day===latest)?.ocb_volume[name]??(directOK?direct?.value:null)):valuationPeriod!=='all'&&obs.length===days?obs.reduce((s,r)=>s+Number(r.ocb_volume[name]),0):null,coverage:valuationPeriod==='all'?'Lifetime unavailable':valuationPeriod==='1d'&&directOK&&num(direct?.value)!==null?'1 / 1':obs.length+' / '+days}}),r=>[esc(r.name),compact(r.volume),esc(r.coverage)]));}
// Standard-vault ownership follows the research classification supplied by the user.
const unknownOC=v=>['gbtcusd','gusdm'].includes(String(v.vault).toLowerCase());
// Do not reconstruct money from a ratio whose denominator may differ from LP claims.
function netOCUnits(v){const c=v?.accounting,base=num(c?.capital_basis_units),net=num(c?.epoch_net_units);return c?.status==='formula_matched'&&base!==null&&base>=0&&net!==null?net:null;}
function netOC(v){let units=netOCUnits(v),price=num(v.price_usd);return units===null||price===null||price<0?null:units*price;}
function vaultUC(v){let n=netOC(v);return n===null?null:Math.max(0,-n);}
let vaultOCSeries='vault_oc_usd';
function vaultOCFundingPanel(){
    const keys={'1d':'24h','7d':'7d','30d':'30d','365d':'365d',all:'all'};
    const selected=keys[valuationPeriod]?valuationPeriod:'7d', period=settlementCalendarWindow(keys[selected]);
    const key=(network,address)=>network+'/'+addressKey(address);
    const evidence=new Map();
    for(const row of arr(period?.rows)){
        if(!row?.chain||!addressKey(row.vault_address))continue;
        const k=key(row.chain,row.vault_address);
        evidence.set(k,evidence.has(k)?{status:'conflicting observations'}:row);
    }
    const rows=filtered(data.vaults);
    const count=value=>Number.isSafeInteger(value)&&value>=0;
    const dates=period?' · '+new Date(period.target_from_timestamp*1000).toISOString().slice(0,10)+' to '+
        new Date((period.target_to_timestamp-86400)*1000).toISOString().slice(0,10)+' UTC':'';
    const content=table(['Vault','Protocol top-up transactions','Collateral credited','Coverage'],rows,v=>{
        const match=evidence.get(key(v.chain,v.contract));
        const row=match?.asset&&addressKey(match.asset)!==addressKey(v.asset)?{status:'identity_changed'}:match;
        const raw=row?.oc_funding_raw, decimals=row?.asset_decimals;
        const reviewed=row?.status==='counter_delta_observed'&&(!row.oc_review_status||row.oc_review_status==='oc_reviewed')&&
            typeof raw==='string'&&/^\d{1,90}$/.test(raw)&&count(decimals)&&decimals<=36;
        const n=row?.oc_funding_transactions;
        const complete=reviewed&&count(n)&&((BigInt(raw)===0n)===(n===0));
        const status=complete?'Reviewed · '+(row.boundary_basis==='recovered_pair'?'recovered boundaries':'retained boundaries'):
            reviewed?'Repeat funding scan for transaction count':settlementVaultStatus(row,false);
        return [vaultLink(v),complete?fmt(n,0):'—',reviewed?vaultAmount(signedWalletRawUnits(raw,decimals),vaultCollateralUnit(v)):'—',esc(status)];
    });
    return panel('Protocol OC top-ups'+dates,'Counts distinct transactions that credited positive collateral from tracked protocol wallets. Each vault is counted independently. All recovered covers the retained common history.',
        selector('valuationPeriod',periodOptions.map(([value,label])=>[value,value==='all'?'All recovered':label]),selected)+content+
        '<p class="sub">A zero count requires a completed review. This measure covers direct protocol funding through the vault settlement contract. Trader losses, public OTC refills and ordinary deposits have separate accounting.</p>');
}
function vaultOCMonitoringPanel(){
    const rows=healthVaults(filtered(data.vaults)), key=v=>v.chain+'/'+v.vault;
    const history=stockRows();
    const holdings=table(['Vault','OC · USD','UC · USD','Depletion reserve (units)','Lifetime depleted collateral (units)'],rows,v=>[vaultLink(v),usd(vaultOC(v)),usd(vaultUC(v)),fmt(v.assets_to_deplete_units,6),fmt(v.depleted_lifetime_collateral_units,6)]);
    const v=selectedHistoryVault(rows),options=[['vault_oc_usd','OC in USD'],['vault_uc_usd','UC in USD'],['vault_depletion_reserve','Depletion reserve'],['vault_depleted_collateral','Lifetime depleted collateral']];
    const selected=options.find(([k])=>k===vaultOCSeries)||options[0],graphs=v?selector('vaultOCSeries',options,selected[0])+chart(key(v)+' · '+selected[1],history,r=>r[selected[0]]?.[key(v)],selected[0].endsWith('_usd')?compact:x=>fmt(x,4)):'<p class="empty">No selected vault observations.</p>';

    return panel('Epoch OC & depletion history','Published contract-accounting observations. Track the collateral buffer and depletion balances. A depletion reserve or counter is not a treasury withdrawal.',holdings+'<details class="holdings-detail" data-pref="vaults/oc-history"><summary>OC, UC and depletion history (selected vault)</summary>'+graphs+'</details><p class="sub">The GToken ABI exposes <code>assetsToDeplete</code> and <code>getTotalDepleted</code>. Ordinary depletion may be linked to GNS burning. '+link('https://www.codeslaw.app/contracts/arbitrum/0xeb754588eff264793bb80be65866d11bc8d6cbdd','Vault ABI')+' · '+link('https://gov.gains.trade/t/make-gains-great-again/226','Earlier OC governance context')+' · <a href="#treasury">Direct wallet transfer evidence</a></p>');
}
function ocReconciliationPanel(){
    const report=dailyGovernance, rows=arr(report?.oc_reconciliation).filter(r=>selectedChain==='all'||r.chain===selectedChain);
    const val=x=>num(x)===null?'—':fmt(x,8);
    const explanation='Collateral units per vault and audit interval. A buffer change can reflect P&L, deposits, withdrawals or accounting changes; a direct receipt is not proof of OC recovery. Overlapping intervals are not additive.';
    return panel('OC to wallet reconciliation',explanation,`<p class="sub">${esc(report?.archive_month||'Recent archive')} · ${rows.length} observed interval comparisons · ${rows.filter(r=>r.status==='Comparable snapshots').length} with matching pinned snapshots.</p>`+(rows.length?table(['Interval end','Vault','OC/UC before','OC/UC after','Net buffer reduction','Direct receipt','Difference','Recipients & evidence'],rows.slice(0,200),r=>[esc(dt(r.after_utc)),addressLink(r.chain,r.vault_address,chain(r.chain)+' / '+r.vault),val(r.before_net_oc_units),val(r.after_net_oc_units),val(r.net_oc_reduction_units),val(r.receipt_units),val(r.unexplained_difference_units),arr(r.recipients).map(x=>addressLink(r.chain,x)).join('<br>')+'<br>'+arr(r.transactions).map(x=>txLink(r.chain,x)).join('<br>')]):callout(report?'No direct vault receipts eligible for comparison in this archive. Check transfer coverage; a missing comparison is not zero.':'Wallet archive not loaded.'))+'<p class="sub">Positive OC/UC = excess collateral; negative = shortfall. Difference = net buffer reduction minus observed direct receipts. No cross-token sum. <a href="#vaults">Vault health</a></p>');
}
function protocolTransferEvidence(){
    const scans=timelockGroups().filter(([c,g])=>(selectedChain==='all'||c===selectedChain)&&g.vault_token_transfers?.protocol_reconciliation).map(([c,g])=>({chain:c,...g.vault_token_transfers.protocol_reconciliation}));
    if(!scans.length)return '';
    const rows=scans.flatMap(g=>arr(g.rows).map(r=>({...r,chain:g.chain})));
    const labels={asset_send:'Matched asset send',lp_withdrawal:'Matched LP withdrawal',ambiguous:'Ambiguous match',unmatched:'No matching event',outside_overlap:'Outside overlapping coverage'};
    return '<details><summary>Independent ERC-20 receipt reconciliation</summary><p class="sub">Retained token outflows to current protocol addresses. These may describe the same movements as the vault event totals above; do not add them together.</p>'+ (rows.length?table(['Vault','Recipient','Evidence','Transfers','Collateral'],rows,r=>{const v=timelockVault({...r,target:r.address}),same=v&&addressKey(v.asset)===addressKey(r.asset),amount=typeof r.assets_raw==='string'&&/^\d+$/.test(r.assets_raw)?exactVaultAmount(BigInt(r.assets_raw),same?v.asset_decimals:null):'Unknown';return [esc(chain(r.chain)+' / '+r.vault),addressLink(r.chain,r.recipient),esc(labels[r.classification]||r.classification),fmt(r.count,0),esc(amount)+(same&&num(v.asset_decimals)!==null?' '+esc(vaultCollateralUnit(v)):!same?' '+assetContractCell(r.chain,r.asset):'')];}):'<p>No matching transfer rows in the retained validated ranges.</p>')+'<p class="sub">Historical wallet ownership and OC recovery purpose remain unverified.</p></details>';
}
function protocolReceiptPanel(){
    const scans=Object.entries(data?.aggregates?.timelocks||{}).filter(([c])=>selectedChain==='all'||c===selectedChain).map(([c,g])=>({chain:c,...g?.persistent_vault_events?.protocol_receipt_daily}));
    const available=scans.filter(g=>Array.isArray(g.rows));
    if(!available.length)return '';
    const groups=new Map(), rows=available.flatMap(g=>g.rows.map(r=>({...r,chain:g.chain})));
    for(const r of rows){
        if(typeof r.assets_raw!=='string'||!/^\d+$/.test(r.assets_raw))continue;
        const key=JSON.stringify([r.chain,r.address,r.receiver,r.kind]);
        if(!groups.has(key))groups.set(key,{...r,total:0n,events:0});
        const g=groups.get(key);g.total+=BigInt(r.assets_raw);g.events+=Number(r.count)||0;
    }
    const amount=(r,raw)=>{const v=timelockVault({...r,target:r.address});return esc(exactVaultAmount(raw,v?.asset_decimals))+(v&&num(v.asset_decimals)!==null&&vaultCollateralUnit(v)!=='collateral units'?' '+esc(vaultCollateralUnit(v)):'');};
    const identity=r=>addressLink(r.chain,r.receiver,arr(r.roles).map(x=>x==='treasury'?'Treasury':'Operating wallet').join(' / '));
    const summary=table(['Vault','Recipient','Event type','Events','Collateral'],[...groups.values()],r=>[esc(chain(r.chain)+' / '+r.vault),identity(r),esc(r.kind.replaceAll('_',' ')),fmt(r.events,0),amount(r,r.total)]);
    const months=[...new Set(rows.map(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.day||'')?r.day.slice(0,7):'Unknown date'))].sort().reverse();
    const detail=months.map(month=>`<details><summary>${esc(month)}</summary>${table(['day','Vault','Recipient','Event type','Collateral'],rows.filter(r=>month==='Unknown date'?!/^\d{4}-\d{2}-\d{2}$/.test(r.day||''):r.day?.startsWith(month+'-')),r=>[esc(r.day||'Unknown'),esc(chain(r.chain)+' / '+r.vault),identity(r),esc(r.kind.replaceAll('_',' ')),typeof r.assets_raw==='string'&&/^\d+$/.test(r.assets_raw)?amount(r,BigInt(r.assets_raw)):'Unknown'])}</details>`).join('');
    const coverage=table(['Network','Indexed vaults','Wallet addresses','Undated events'],available,r=>[esc(chain(r.chain)),esc(arr(r.indexed_vaults).length+' / '+r.configured_vault_count),fmt(arr(r.targets).length,0),fmt(r.undated_count,0)]);
    return panel('Protocol wallet vault receipts','Retained vault events matching current wallet addresses. Asset sends and LP withdrawals are separate; not confirmed OC recovery or independently reconciled token transfers.',(groups.size?summary:'<p>No matching receipts in retained validated ranges.</p>')+protocolTransferEvidence()+`<details><summary>Daily receipt evidence</summary>${detail||'<p>No matching groups.</p>'}</details><details><summary>Index coverage</summary>${coverage}<p class="sub">${available.length} of ${scans.length} networks have receipt data. Indexed vaults may have incomplete historical ranges. Invalid events excluded: ${esc(available.reduce((n,r)=>n+(Number(r.invalid_count)||0),0))}.</p></details>`);
}
function vaultWalletTransferPanel(){
    const report=dailyGovernance, scope=report?.archive_month||'recent archive';
    const matches=new Map();
    for(const e of arr(report?.events)){
        if(e.kind!=='transfer'||!['treasury','operating'].includes(e.role)||String(e.to).toLowerCase()!==String(e.wallet).toLowerCase()||selectedChain!=='all'&&e.chain!==selectedChain)continue;
        const v=arr(data.vaults).find(v=>v.chain===e.chain&&String(v.contract||'').split('/').at(-1).toLowerCase()===String(e.from).toLowerCase()&&String(v.asset||'').split('/').at(-1).toLowerCase()===String(e.token).toLowerCase());
        if(!e.vault_source&&!v)continue;
        matches.set([e.chain,e.transaction,e.log_index].join('/'),{...e,vault:e.vault_source||v.vault,basis:e.vault_source?'Pinned underlying match':'Current vault/asset match'});
    }
    const rows=[...matches.values()].sort((a,b)=>b.timestamp-a.timestamp), depletions=arr(report?.vault_depletions).filter(e=>selectedChain==='all'||e.chain===selectedChain), scans=arr(report?.vault_depletion_scans).filter(e=>selectedChain==='all'||e.chain===selectedChain);
    return panel('Vault-to-wallet transfers','Direct underlying-token receipts only. These are candidates for OC retrieval, not proof of the purpose of the transfer.',`<p class="sub">${esc(scope)} · ${rows.length} observed transfer${rows.length===1?'':'s'} · uses the month selected in Daily wallet movements.</p>`+(rows.length?table(['time','Vault','Amount (units)','Recipient','Match basis','Transaction'],rows.slice(0,200),e=>[esc(lockWhen(e.timestamp)),addressLink(e.chain,e.from,chain(e.chain)+' / '+e.vault),fmt(e.units,8),addressLink(e.chain,e.to,e.role==='operating'?'Operating wallet':'DAO treasury'),esc(e.basis),txLink(e.chain,e.transaction)]):callout(report?'No direct vault-to-wallet receipts retained in this archive. Indirect routes and incomplete scans may be missing.':'Load the wallet archive to view transfer evidence.'))+`<details class="holdings-detail" data-pref="treasury/vault-depletions"><summary>On-chain depletion events (${depletions.length})</summary><p class="sub">${scans.filter(x=>x.complete).length}/${scans.length} recorded depletion scans complete. Depletion may be ordinary OTC/burn activity, not DAO spending.</p>${table(['time','Vault','Collateral units','GNS units','Caller','Matched recipient','Transaction'],depletions.slice(0,200),e=>[esc(lockWhen(e.timestamp)),addressLink(e.chain,e.vault_address,chain(e.chain)+' / '+e.vault),fmt(e.collateral_units,8),fmt(e.gns_units,8),addressLink(e.chain,e.caller),e.recipient?addressLink(e.chain,e.recipient):'Unverified',txLink(e.chain,e.transaction)])}</details>`);
}
function vaultOC(v){let n=netOC(v);return n===null?null:Math.max(0,n);}
function assetsOC(){
    const vs=arr(data.vaults),owned=vs.filter(v=>!unknownOC(v)),other=vs.filter(unknownOC),values=owned.map(vaultOC),oc=owned.length?sum(...values):null,unknown=other.length?sum(...other.map(vaultOC)):null,shortfall=owned.length?sum(...owned.map(vaultUC)):null;
    const base=a().wallet_dex_pending_gov_usd??sum(s().wallet_erc20_usd,s().dex_total_usd,s().pending_gov_usd),total=sum(base,oc),known=values.filter(v=>v!==null);
    return {oc,unknown,shortfall,total,knownOC:known.length?sum(...known):null,covered:known.length,count:owned.length};
}
function rewardWindows(){let windows=a().vault_reward_periods||{};return periodOptions.map(([key,label])=>({key,label:key==='all'?'Available history':label,...(windows[key]||{})}));}
function rewardElapsed(r){let ms=Date.parse(r.to_utc)-Date.parse(r.from_utc);if(!Number.isFinite(ms)||ms<0)return '—';let hours=Math.floor(ms/3600000),mins=Math.floor(ms/60000)%60;return (hours>=24?Math.floor(hours/24)+'d ':'')+(hours%24)+'h '+mins+'m';}
function rewardPanel(){let windows=rewardWindows(),w=windows.find(r=>r.key===rewardPeriod)||{},rows=filtered(w.rows),selected=selectedChain==='all';let coverage=xs=>xs.length?xs.filter(r=>num(r.reward_counter_delta_units)!==null).length+'/'+xs.length:'—';let totals=xs=>xs.length?sum(...xs):null;return panel('Vault rewards & fee accrual','Latest snapshot vs latest snapshot on the target UTC date (1/7/30/365 days back); all time starts at oldest available snapshot, not protocol inception. USD at current prices; implied fees = pending change + indexed claims, only with covered matching block ranges. Missing is not zero.',selector('rewardPeriod',periodOptions.map(([k,l])=>[k,k==='all'?'Available history':l]),rewardPeriod)+kpis(kpi('Reward increase',usd(totals(rows.map(r=>r.reward_delta_current_mark_usd))),coverage(rows)+' vaults with reward data'),kpi('Implied fee accrual',usd(totals(rows.map(r=>r.implied_gov_accrual_current_mark_usd))),rows.length?rows.filter(r=>num(r.implied_gov_accrual_units)!==null).length+'/'+rows.length+' vaults with accrual data':'No coverage'),kpi('From',dt(w.from_utc)),kpi('To',dt(w.to_utc)))+table(['Vault','Reward increase (units)','Reward USD','Pending fee change (units)','Indexed claims (units)','Implied fee accrual (units)','Implied fee accrual USD'],rows,r=>[vaultLink(r),fmt(r.reward_counter_delta_units,6),usd(r.reward_delta_current_mark_usd),fmt(r.pending_gov_net_change_units,6),fmt(r.indexed_claim_event_units,6),fmt(r.implied_gov_accrual_units,6),usd(r.implied_gov_accrual_current_mark_usd)])+((w.claim_coverage||[]).length?'<details><summary>Governance claim indexing evidence</summary>'+table(['Chain','Evidence','Status','Covered blocks','Requested blocks'],filtered(w.claim_coverage),r=>[esc(chain(r.chain)),esc(r.evidence_source||'Unavailable'),esc(r.scan_status||'Unknown'),fmt(r.independent_scan?.covered_blocks,0),fmt(r.independent_scan?.requested_blocks,0)])+'</details>':'')+(!w.from_utc?'<p class="sub">No archived snapshot on the required UTC baseline date. Choose Available history to see the measured interval; it may be shorter than this period.</p>':''))+panel('Vault rewards & accrual across periods','All configured vaults; totals require complete priced coverage. Available history may be shorter than a day. Missing target dates are not replaced with shorter intervals.',table(['Period','From','To','Elapsed','Reward USD','Implied fee accrual USD','Reward coverage','Fee coverage'],windows,r=>[esc(r.label),esc(dt(r.from_utc)),esc(dt(r.to_utc)),esc(rewardElapsed(r)),usd(r.reward_usd),usd(r.fee_accrual_usd),num(r.vault_count)>0?fmt(r.reward_covered,0)+'/'+fmt(r.vault_count,0):'—',num(r.vault_count)>0?fmt(r.fee_covered,0)+'/'+fmt(r.vault_count,0):'—']));}
// Configured wallet holdings: common configured symbol, but native GNS is kept distinct from lookalikes.
function walletGroups(){let rows=filtered(data.wallet_tokens),groups=new Map();for(let r of rows){let sym=displayTokenSymbol(r.symbol||'Unknown'),key=r.native_gns===true?'native:GNS':sym.toUpperCase()==='GNS'||!r.symbol?'contract:'+String(r.token||r.chain):'symbol:'+sym.toUpperCase();if(!groups.has(key))groups.set(key,{symbol:r.native_gns===true?'GNS':sym,rows:[]});groups.get(key).rows.push(r);}return [...groups.values()].map(g=>({symbol:g.symbol,units:sum(...g.rows.map(r=>r.amount)),usd:sum(...g.rows.map(r=>r.usd)),chains:[...new Set(g.rows.map(r=>r.chain))],contracts:[...new Map(g.rows.filter(r=>addressKey(r.token)).map(r=>[r.chain+'/'+addressKey(r.token),r])).values()],count:g.rows.length,read:g.rows.filter(r=>num(r.amount)!==null).length})).sort((a,b)=>(b.usd??-1)-(a.usd??-1));}
function priceMark(){return num(audit().valuation?.price_usd);}
function stockRows(){let g=gains(),m=audit().valuation||{},day=String(data.observed_at).slice(0,10),rows=arr(a().daily_history?.stocks).filter(r=>r.day<day).map(r=>({...r,market_cap:r.market_cap_basis===m.basis?r.market_cap:null,p_revenue_1d:r.market_cap_basis===m.basis?r.p_revenue_1d:null,p_revenue_7d:r.market_cap_basis===m.basis?r.p_revenue_7d:null}));return [...rows,{day,observed_at:data.observed_at,market_cap:m.market_cap_usd,market_cap_basis:m.basis,p_revenue_1d:g.p_revenue_1d,p_revenue_7d:g.p_revenue_7d,effective_supply:audit().four_chain_effective_supply,valuation_effective_supply:m.effective_supply_gns,protocol_assets_usd:assetsOC().total,asset_components:{wallet_erc20_usd:s().wallet_erc20_usd,dex_principal_usd:s().dex_principal_usd,dex_collectible_usd:s().dex_collectible_usd,pending_gov_usd:s().pending_gov_usd,protocol_oc_usd:assetsOC().oc,operating_wallet_usd:operatingSubtotal(),conditional_assets_usd:sum(assetsOC().total,operatingSubtotal())},vault_share_marks:Object.fromEntries(arr(data.vaults).filter(v=>v.contract&&String(v.vault).toLowerCase()==='ggns').map(v=>[v.contract,v.assets_per_share])),gns_price_usd:priceMark(),vault_oc:Object.fromEntries(arr(data.vaults).map(v=>[v.chain+'/'+v.vault,v.collateralization_pct]))}];}
function stockChange(key,days){let rows=stockRows(),now=rows.at(-1),d=new Date(Date.parse(now.day)-days*86400000).toISOString().slice(0,10),old=rows.find(r=>r.day===d),get=r=>key==='conditional_assets_usd'?r?.asset_components?.[key]:r?.[key];return num(get(now))!==null&&num(get(old))>0?(Number(get(now))/Number(get(old))-1)*100:null;}
// Use recorded dates and observation times; never backdate today's values or fill gaps.
function financialHistoryRows(raw,p,observed=data?.observed_at,requireObservation=true){
    const end=Date.parse(observed),today=activityDay(String(observed||'').slice(0,10));
    if(!Number.isFinite(end)||today===null)return [];
    const days=p==='90d'?90:overviewPeriodDays(p),start=today-(days??365)*86400000,rows=new Map(),conflicts=new Set();
    for(const r of arr(raw)){
        const day=activityDay(r?.day),stamp=requireObservation?Date.parse(r?.observed_at):day;
        if(day===null||day<start||day>today||!Number.isFinite(stamp)||stamp>end||new Date(stamp).toISOString().slice(0,10)!==r.day||(!requireObservation&&day===today))continue;
        const old=rows.get(r.day),oldStamp=old?(requireObservation?Date.parse(old.observed_at):day):-Infinity;
        if(stamp>oldStamp){rows.set(r.day,r);conflicts.delete(r.day);}
        else if(stamp===oldStamp&&JSON.stringify(old)!==JSON.stringify(r))conflicts.add(r.day);
    }
    return [...rows.values()].filter(r=>!conflicts.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day));
}
const financialNonnegative=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&num(v)!==null&&num(v)>=0?num(v):null;
const financialPositive=v=>financialNonnegative(v)>0?financialNonnegative(v):null;
const financialCapBases=['effective_four_chain_v1','effective_ape_escrow_adjusted_v1'];
// CoinGecko market-cap / price implies the provider's supply basis; it is not an independent token count.
function impliedCirculatingSupply(r){
    const price=financialPositive(r?.price_usd),cap=financialPositive(r?.market_cap_usd);
    if(price===null||cap===null)return null;
    const value=cap/price;
    return Number.isFinite(value)&&value>0?value:null;
}
function providerSupplyRows(snapshot,p){
    const external=snapshot?.aggregates?.gns_market_history;
    if(external?.schema!==1||external.source!=='https://api.coingecko.com/api/v3/coins/gains-network/market_chart?vs_currency=usd&days=365'||!Array.isArray(external.rows))return null;
    return financialHistoryRows(external.rows,p,snapshot.observed_at,false);
}
function circulatingSupplyHistoryPanel(p=supplyPeriod){
    const stocks=financialHistoryRows(a().daily_history?.stocks,p),provider=providerSupplyRows(data,p)||[];
    const observed=r=>financialNonnegative(r?.effective_supply),tokens=v=>fmt(v,0)+' GNS';
    const actual=stocks.filter(r=>observed(r)!==null),estimated=provider.filter(r=>impliedCirculatingSupply(r)!==null);
    const periodChange=(rows,get)=>rows.length>1?get(rows.at(-1))-get(rows[0]):null;
    const change=(rows,get)=>{const d=periodChange(rows,get);return d===null?'—':(d>0?'+':'')+fmt(d,0)+' GNS';};
    return panel('GNS circulation history','Separate daily observations. Four-chain effective supply subtracts identified burn sinks, not all bridge escrow or locked supply. CoinGecko implied circulation = provider market cap / matching daily USD price; not a directly reported or independently verified token count.',
        kpis(kpi('Effective supply · 4 chains',actual.length?tokens(observed(actual.at(-1))):'—',actual.length?esc(actual.at(-1).day):'No comparable observations'),kpi('Implied provider circulation',estimated.length?tokens(impliedCirculatingSupply(estimated.at(-1))):'—',estimated.length?esc(estimated.at(-1).day):'No matching provider marks'),kpi('Effective supply change',change(actual,observed),actual.length>1?esc(actual[0].day+' → '+actual.at(-1).day):'Requires two observations'),kpi('Provider implied change',change(estimated,impliedCirculatingSupply),estimated.length>1?esc(estimated[0].day+' → '+estimated.at(-1).day):'Requires two observations'))+
        chartGroup(chart('Four-chain effective GNS supply',actual,observed,tokens),chart('CoinGecko implied circulating GNS',estimated,impliedCirculatingSupply,tokens))+
        '<p class="sub">'+actual.length+' contract snapshot dates · '+estimated.length+' paired provider dates. No interpolation, no current-price substitution and no claim that the difference measures locked tokens. Provider history requires GNS_MARKET_HISTORY=1; maximum 365 completed dates.</p>'+
        researchDetails('supply/circulation-daily','Daily supply observations',()=>table(['Date','Effective GNS · 4 chains','Implied provider GNS'],[...new Set([...actual,...estimated].map(r=>r.day))].sort().reverse(),day=>[esc(day),fmt(observed(actual.find(r=>r.day===day)),0),fmt(impliedCirculatingSupply(estimated.find(r=>r.day===day)),0)])));
}
// Calendar cutoffs are independent from latest-per-day snapshot observations.
const supplyCutoffChains=['arbitrum','base','megaeth','polygon'];
function supplyCutoffRows(snapshot,name,p='all'){
    const report=snapshot?.aggregates?.supply_boundary_history,today=activityDay(String(snapshot?.observed_at||'').slice(0,10));
    if(report?.schema!==1||report.observed_at!==snapshot?.observed_at||today===null)return null;
    const days=p==='90d'?90:overviewPeriodDays(p),start=today-(days??365)*86400000;
    const raw=(v,d=36)=>typeof v==='string'&&/^\d{1,78}(?:\.\d{1,36})?$/.test(v)?protocolGnsTradeRaw(v,d):null;
    if(name==='total'){
        const series=supplyCutoffChains.map(c=>supplyCutoffRows(snapshot,c,p));
        if(series.some(r=>r===null)||!Array.isArray(report.rows))return null;
        const maps=series.map(rows=>new Map(rows.map(r=>[r.day,r]))),seen=new Set(),out=[];
        for(const r of report.rows){
            if(!r||seen.has(r.day))return null;seen.add(r.day);
            const hits=maps.map(m=>m.get(r.day));if(hits.some(x=>!x))continue;
            const g=raw(r.gross),e=raw(r.effective);
            if(g===null||e===null||g!==hits.reduce((a,x)=>a+raw(x.gross),0n)||e!==hits.reduce((a,x)=>a+raw(x.effective),0n))continue;
            out.push(r);
        }
        return out.sort((a,b)=>a.day.localeCompare(b.day));
    }
    if(!supplyCutoffChains.includes(name))return null;
    const c=report.chains?.[name],identity=c?.identity,dec=identity?.decimals,current=arr(snapshot.chains).find(r=>r.chain===name),supply=current?.supply;
    if(!Number.isInteger(dec)||dec<0||dec>36||!supply||!Array.isArray(c.rows)||!Array.isArray(c.conflicts)||!Array.isArray(identity.burn_sinks)||!Array.isArray(supply.sinks)||addressKey(supply.token)!==identity.token||supply.decimals!==dec||JSON.stringify(supply.sinks.map(r=>addressKey(r.address)).sort())!==JSON.stringify(identity.burn_sinks))return null;
    const seen=new Set(),out=[];
    for(const r of c.rows){
        if(!r||seen.has(r.day))return null;seen.add(r.day);
        const t=activityDay(r.day),g=raw(r.gross,dec),e=raw(r.effective,dec);
        if(t===null||t<start||t>today||c.conflicts.includes(r.day)||!Number.isSafeInteger(r.block)||r.block<0||!Number.isSafeInteger(current.block)||r.block>current.block||!['shared_index','independent_supply_index'].includes(r.source)||g===null||e===null||e>g)continue;
        out.push(r);
    }
    return out.sort((a,b)=>a.day.localeCompare(b.day));
}
function supplyCutoffPanel(p=supplyPeriod){
    const all=supplyCutoffRows(data,'total',p),series=supplyCutoffChains.map(c=>({chain:c,rows:supplyCutoffRows(data,c,p)})),fmtG=v=>fmt(v,0)+' GNS';
    return panel('Reconciled historical supply cutoffs','Last block before each labeled date. Complete indexed mint, burn and sink transfers agree with both endpoint supply reads. No interpolation; historical endpoint hashes are not independently revalidated.',
        '<p class="sub">Separate from daily snapshot observations and provider-implied circulation. Only common four-chain dates enter the total.</p>'+table(['Network','Cutoffs retained in period','Latest cutoff','Contract GNS','Effective GNS'],series,r=>{const last=r.rows?.at(-1);return [esc(chain(r.chain)),r.rows===null?'—':fmt(r.rows.length,0),esc(last?.day||'—'),fmt(last?.gross,2),fmt(last?.effective,2)];})+
        chartGroup(chart('Four-chain effective supply · reconciled cutoffs',all||[],'effective',fmtG),chart('Four-chain contract supply · reconciled cutoffs',all||[],'gross',fmtG))+
        researchDetails('supply/cutoff-networks','Per-network cutoff charts and exact endpoint values',()=>series.map(r=>chart(esc(chain(r.chain))+' effective supply · cutoffs',r.rows||[],'effective',fmtG)+table(['Cutoff date','Block','Contract GNS','Effective GNS','Index source'],[...(r.rows||[])].reverse(),x=>[esc(x.day),fmt(x.block,0),esc(x.gross),esc(x.effective),esc(x.source==='shared_index'?'Shared':'Independent supply')])).join(''))+
        '<p class="sub">'+(all===null?'No matching cutoff report; requires Monitor v0.7.149 or later.':all.length+' common four-chain cutoffs in selected period.')+' Cutoffs accumulate from the existing 1D, 7D, 30D and 365D windows. Missing dates are not zero.</p>');
}
function financialCapMark(r,basis){
    if(!financialCapBases.includes(basis)||r?.market_cap_basis!==basis)return null;
    const supply=financialNonnegative(r.valuation_effective_supply),price=financialPositive(r.gns_price_usd),cap=financialNonnegative(r.market_cap);
    // Older rows without the inputs remain unavailable, even if a number was retained.
    return supply!==null&&price!==null&&cap!==null&&Math.abs(supply*price-cap)<=Math.max(.01,Math.abs(cap)*1e-10)?cap:null;
}
function financialTreasuryMark(r){
    if(!/^v1:[a-f0-9]{64}$/.test(r?.treasury_inventory_scope||''))return null;
    const components=['wallet_erc20_usd','dex_principal_usd','dex_collectible_usd','pending_gov_usd','protocol_oc_usd'];
    const values=components.map(k=>financialNonnegative(r.asset_components?.[k])),total=financialNonnegative(r.protocol_assets_usd);
    return total!==null&&values.every(v=>v!==null)&&Math.abs(values.reduce((a,b)=>a+b,0)-total)<=.01?total:null;
}
function financialHistoryPanel(p=assetsPeriod,context='treasury'){
    const stocks=financialHistoryRows(a().daily_history?.stocks,p),basis=audit().valuation?.basis,prices=r=>financialPositive(r.gns_price_usd),cap=r=>financialCapMark(r,basis);
    const external=a().gns_market_history||{},provider=external.schema===1&&external.source==='https://api.coingecko.com/api/v3/coins/gains-network/market_chart?vs_currency=usd&days=365'?financialHistoryRows(external.rows,p,data.observed_at,false):[],providerPrice=r=>financialPositive(r.price_usd),providerCap=r=>financialPositive(r.market_cap_usd),priceFmt=v=>'$'+fmt(v,6);
    // Use the current day's complete scope, not the last good historical scope.
    const inventory=financialHistoryRows(a().treasury_inventory_history?.rows,p),current=stocks.find(r=>r.day===String(data.observed_at).slice(0,10)),currentScope=financialTreasuryMark(current)!==null?current.treasury_inventory_scope:null;
    // Overview already loads daily stocks, but not the larger archive inventory.
    const treasury=inventory.length&&context==='treasury'?inventory:stocks,treasuryMark=r=>currentScope&&r.treasury_inventory_scope===currentScope?financialTreasuryMark(r):null;
    const n=(rows,get)=>rows.filter(r=>get(r)!==null).length;
    const chartTitle=basis==='effective_ape_escrow_adjusted_v1'?'Calculated market cap · escrow-adjusted basis':'Calculated market cap · four-chain basis';
    const sourceStatus=({refreshed:'Refreshed',retained:'Retained · daily refresh not due',unavailable:'Source unavailable · retained data if available',disabled:'Collection disabled'})[external.status]||'Not collected';
    const charts=()=>chartGroup(chart('GNS price · Arbitrum snapshot',stocks,prices,priceFmt),chart(chartTitle,stocks,cap),chart('Comparable gross treasury assets',treasury,treasuryMark));
    const providerCharts=()=>provider.length?chartGroup(chart('GNS price · CoinGecko',provider,providerPrice,priceFmt),chart('Provider market capitalization · CoinGecko',provider,providerCap)):'<p class="sub">No provider daily marks available. Enable the optional market-history collector for longer market history.</p>';
    const details=()=>table(['Date','Snapshot price','Calculated cap','Comparable treasury','Provider price','Provider cap'],[...new Set([...stocks,...treasury,...provider].map(r=>r.day))].sort().reverse(),day=>{
        const x=stocks.find(r=>r.day===day)||{},t=treasury.find(r=>r.day===day)||{},v=provider.find(r=>r.day===day)||{};
        return [esc(day),prices(x)===null?'—':priceFmt(prices(x)),usd(cap(x)),usd(treasuryMark(t)),providerPrice(v)===null?'—':priceFmt(providerPrice(v)),usd(providerCap(v))];
    });
    return panel('Financial history','Daily source observations, not reconstructed historical balances. Calculated capitalization and provider capitalization use different supply definitions.',
        '<p class="sub">'+n(stocks,prices)+' snapshot price days · '+n(stocks,cap)+' comparable market cap days · '+n(treasury,treasuryMark)+' comparable treasury days. Treasury excludes operating wallet and protocol-held vault claims; other inventory scopes are excluded from the comparable series. No current price applied to past balances.</p>'+charts()+
        researchDetails(context+'/provider-market-history','Longer market history · CoinGecko',()=>'<p class="sub">'+esc(sourceStatus)+' · '+n(provider,providerPrice)+' price days · '+n(provider,providerCap)+' market-cap days'+(external.last_success_at?' · Last successful fetch '+esc(dt(external.last_success_at)):'')+'. Midnight reference marks; not the protocol snapshot time. '+link('https://www.coingecko.com/en/coins/gains-2/historical_data','CoinGecko historical data')+'</p>'+providerCharts())+
        researchDetails(context+'/financial-history-table','Daily financial observations',details)+'<p class="sub"><a href="#treasury/history">Treasury asset history</a> · <a href="#treasury/swaps">Treasury swaps &amp; execution history</a></p>');
}
// Same observed DAO wallet/token registry across dates; no synthesis from aggregate USD marks.
function treasuryCompositionRows(snapshot,p='all'){
    const h=snapshot?.aggregates?.treasury_composition_history;
    if(h?.schema!==1||h.observed_at!==snapshot?.observed_at||!Array.isArray(h.registry)||!h.registry.length||h.registry.length>128||!Array.isArray(h.rows))return null;
    const keys=new Set(),chains=new Map(arr(snapshot.chains).map(r=>[r.chain,r])),native=new Set();
    for(const r of h.registry){
        const c=chains.get(r.chain),w=addressKey(r.wallet),t=addressKey(r.token);
        if(!supplyCutoffChains.includes(r.chain)||!w||!t||w!==addressKey(c?.configured_treasury)||r.key!==[r.chain,w,t].join('/')||keys.has(r.key)||typeof r.native_gns!=='boolean'||r.native_gns!==(t===addressKey(c?.token)))return null;
        keys.add(r.key);if(r.native_gns)native.add(r.chain);
    }
    if(native.size!==4)return null;
    const currentKeys=arr(snapshot.wallet_tokens).filter(r=>supplyCutoffChains.includes(r.chain)&&addressKey(r.wallet)===addressKey(chains.get(r.chain)?.configured_treasury)).map(r=>[r.chain,addressKey(r.wallet),addressKey(r.token)].join('/'));
    if(currentKeys.length!==keys.size||new Set(currentKeys).size!==keys.size||currentKeys.some(k=>!keys.has(k)))return null;
    const valid=financialHistoryRows(h.rows,p,snapshot.observed_at).filter(r=>r.assets&&Object.keys(r.assets).length===keys.size&&[...keys].every(k=>Object.hasOwn(r.assets,k)&&r.assets[k]&&typeof r.assets[k]==='object'));
    return {registry:h.registry,rows:valid};
}
function treasuryCompositionValue(row,registry,field){
    if(!row||!registry.length)return null;
    const values=registry.map(r=>financialNonnegative(row.assets?.[r.key]?.[field]));
    if(values.some(v=>v===null))return null;
    const total=values.reduce((a,b)=>a+b,0);return Number.isFinite(total)?total:null;
}
function treasuryCompositionGns(row,registry){
    if(!row||!registry.length)return null;
    const values=registry.map(r=>protocolGnsTradeRaw(row.assets?.[r.key]?.units,18));
    if(values.some(v=>v===null))return null;
    return signedWalletRawUnits(values.reduce((a,b)=>a+b,0n),18);
}
function treasuryCompositionPanel(p=assetsPeriod){
    const h=treasuryCompositionRows(data,p);
    if(!h)return panel('Historical DAO wallet composition','No compatible observations published. Requires Monitor v0.7.150 or later.');
    const reg=h.registry.filter(r=>selectedChain==='all'||r.chain===selectedChain),rows=h.rows,gns=reg.filter(r=>r.native_gns),last=rows.at(-1),first=rows[0];
    const usdMark=r=>treasuryCompositionValue(r,reg,'usd'),gnsMark=r=>treasuryCompositionGns(r,gns),fmtG=v=>fmt(v,2)+' GNS';
    const latest=gnsMark(last),prior=gnsMark(first),delta=latest!==null&&prior!==null&&first.day!==last.day?protocolGnsTradeRaw(latest)-protocolGnsTradeRaw(prior):null;
    return panel('Historical DAO wallet composition','Configured DAO ERC-20 balances only. Excludes operating wallet, gas balances, LP positions, pending fees, vault claims and OC. Matching observed token registry; not exhaustive discovery.',
        kpis(kpi('Latest wallet subtotal',usd(usdMark(last)),last?.day||'Unavailable'),kpi('Direct GNS holdings',latest===null?'—':fmtG(latest),last?.day||'Unavailable'),kpi('Observed GNS balance change',delta===null?'—':protocolGnsAmount(delta)+' GNS',delta===null?'Requires two complete observations':first.day+' → '+last.day),kpi('Wallet observations',fmt(rows.length,0),'Selected period'))+
        chartGroup(chart('Direct DAO wallet value',rows,usdMark),chart('Direct DAO GNS balance',rows,gnsMark,fmtG))+
        researchDetails('treasury/composition-networks','Historical wallet values by network',()=>chartGroup(...supplyCutoffChains.filter(c=>selectedChain==='all'||selectedChain===c).map(c=>chart(chain(c)+' DAO wallet value',rows,r=>treasuryCompositionValue(r,reg.filter(a=>a.chain===c),'usd')))))+
        researchDetails('treasury/composition-tokens','Historical balance and USD value by token contract',()=>reg.map(t=>{const title=chain(t.chain)+' · '+displayTokenSymbol(t.symbol),get=(r,k)=>financialNonnegative(r.assets[t.key]?.[k]);return '<h3>'+assetContractCell(t.chain,t.token,title)+'</h3>'+chartGroup(chart(title+' units',rows,r=>get(r,'units'),v=>fmt(v,6)),chart(title+' USD value',rows,r=>get(r,'usd')))+table(['Date','Token units (exact)','USD mark'],rows.slice().reverse(),r=>[esc(r.day),get(r,'units')===null?'—':esc(r.assets[t.key].units),usd(get(r,'usd'))]);}).join(''))+
        '<p class="sub">No current-price substitution. A missing token amount or USD mark prevents the corresponding complete subtotal. Changes include purchases, transfers and other balance movements; not trading profit or cost basis.</p>');
}
// Compare only the current configured DAO NFT inventory. No aggregation of unrelated pools.
function treasuryLpRows(snapshot,p='all'){
    const h=snapshot?.aggregates?.treasury_lp_history;
    if(h?.schema!==1||h.observed_at!==snapshot?.observed_at||!Array.isArray(h.registry)||!h.registry.length||h.registry.length>256||!Array.isArray(h.rows)||!Array.isArray(h.managers))return null;
    const chainRows=arr(snapshot.chains).filter(r=>supplyCutoffChains.includes(r.chain)),chains=new Map(chainRows.map(r=>[r.chain,r])),managers=new Map(),current=new Set(),keys=new Set(),positions=new Set();
    if(chainRows.length!==4||chains.size!==4)return null;
    for(const c of chains.values()){
        const owner=addressKey(c.configured_treasury);if(!owner||!Array.isArray(c.dex_managers))return null;
        for(const m of c.dex_managers){const a=addressKey(m.manager),k=[c.chain,owner,a].join('/');if(!a||managers.has(k)||m.complete!==true||!Number.isSafeInteger(m.count)||m.count<0)return null;managers.set(k,m.count);}
    }
    if(h.managers.length!==managers.size||new Set(h.managers).size!==managers.size||h.managers.some(k=>!managers.has(k)))return null;
    for(const r of arr(snapshot.dex_positions)){
        const c=chains.get(r.chain),owner=addressKey(r.owner);if(!supplyCutoffChains.includes(r.chain)||!owner||owner!==addressKey(c?.configured_treasury))continue;
        const m=addressKey(r.manager),pool=addressKey(r.pool),id=String(r.id),mk=[r.chain,owner,m].join('/'),pk=mk+'/'+id;
        if(positions.has(pk)||!managers.has(mk)||!pool||!/^\d{1,78}$/.test(id)||r.block!==c.block||!Array.isArray(r.tokens)||r.tokens.length!==2)return null;
        positions.add(pk);managers.set(mk,managers.get(mk)-1);
        for(const t of r.tokens){const a=addressKey(t.token),k=[mk,id,pool,a].join('/');if(!a||current.has(k))return null;current.add(k);}
    }
    if([...managers.values()].some(n=>n!==0))return null;
    for(const r of h.registry){const t=addressKey(r.token),c=chains.get(r.chain);if(!t||r.key!==[r.chain,addressKey(r.owner),addressKey(r.manager),String(r.id),addressKey(r.pool),t].join('/')||!current.has(r.key)||keys.has(r.key)||r.native_gns!==(t===addressKey(c?.token)))return null;keys.add(r.key);}
    if(keys.size!==current.size)return null;
    const validAssets=r=>r.assets&&Object.keys(r.assets).length===keys.size&&[...keys].every(k=>r.assets[k]&&typeof r.assets[k]==='object');
    const hours=new Map(),conflicts=new Set(),end=Date.parse(snapshot.observed_at),step=3600000,edge=Math.floor(end/step)*step;
    for(const r of arr(h.hourly_rows)){
        const t=Date.parse(r?.observed_at),k=Date.parse(r?.hour);
        if(!Number.isFinite(t)||t>end||!Number.isFinite(k)||k!==Math.floor(t/step)*step||k<edge-167*step||!validAssets(r))continue;
        const old=hours.get(k),row={...r,day:new Date(k).toISOString()};
        if(!old||t>Date.parse(old.observed_at)){hours.set(k,row);conflicts.delete(k);}
        else if(t===Date.parse(old.observed_at)&&JSON.stringify(old)!==JSON.stringify(row))conflicts.add(k);
    }
    return {registry:h.registry,rows:financialHistoryRows(h.rows,p,snapshot.observed_at).filter(validAssets),hourlyRows:[...hours.entries()].filter(([k])=>!conflicts.has(k)).sort((a,b)=>a[0]-b[0]).map(([,r])=>r),hourlyPending:h.hourly_pending_sources};
}
// Symmetric two-endpoint attribution: price effect plus quantity effect equals USD change.
// A zero-to-positive transition lacks one implied price; keep the change unattributed.
function treasuryValueEffects(first,last,registry,unitsField,usdField){
    if(!first||!last||first.day===last.day||!registry.length)return null;
    let price=0,quantity=0,unattributed=0,total=0,matched=0;
    for(const r of registry){
        const a=first.assets?.[r.key],b=last.assets?.[r.key],q0=financialNonnegative(a?.[unitsField]),q1=financialNonnegative(b?.[unitsField]),v0=financialNonnegative(a?.[usdField]),v1=financialNonnegative(b?.[usdField]);
        if([q0,q1,v0,v1].some(v=>v===null)||(q0===0)!==(v0===0)||(q1===0)!==(v1===0))return null;
        const change=v1-v0;total+=change;
        if(q0===0||q1===0){unattributed+=change;continue;}
        const p0=v0/q0,p1=v1/q1,pe=(p1-p0)*(q0+q1)/2,qe=(q1-q0)*(p0+p1)/2;
        if(!Number.isFinite(pe)||!Number.isFinite(qe)){unattributed+=change;continue;}
        price+=pe;quantity+=qe;matched++;
    }
    return [price,quantity,unattributed,total].every(Number.isFinite)?{price,quantity,unattributed,total,matched,expected:registry.length}:null;
}
function treasuryEffectsPanel(wallet,lp){
    const group=(h,unitsField,usdField,label)=>{const reg=h?.registry.filter(r=>selectedChain==='all'||r.chain===selectedChain)||[],rows=h?.rows||[],first=rows[0],last=rows.at(-1),v=treasuryValueEffects(first,last,reg,unitsField,usdField);return {label,v,first,last};};
    const groups=[group(wallet,'units','usd','Direct DAO wallet'),group(lp,'principal','principal_usd','DAO LP principal'),group(lp,'collectible','collectible_usd','DAO LP collectibles')];
    return panel('Treasury valuation changes','Symmetric price/quantity attribution between first and last comparable marks in the selected period. Each row has its own dates; do not sum different intervals.',table(['Inventory','Interval','USD change','Price effect','Quantity effect','Unattributed','Matched assets'],groups,r=>[esc(r.label),r.v?esc(r.first.day+' → '+r.last.day):'—',usd(r.v?.total),usd(r.v?.price),usd(r.v?.quantity),usd(r.v?.unattributed),r.v?`${r.v.matched}/${r.v.expected}`:'—'])+'<p class="sub">Quantity changes include purchases, transfers, LP rebalancing and other movements; not net external capital flows or profits. Zero-balance transitions have no implied endpoint price; their USD change is unattributed. Missing balances or marks withhold the row.</p>');
}
function treasuryLpHistoryPanel(p=assetsPeriod){
    const h=treasuryLpRows(data,p);
    if(!h)return panel('Historical DAO liquidity positions','No comparable LP inventory published. Requires Monitor v0.7.151 or later.');
    const reg=h.registry.filter(r=>selectedChain==='all'||r.chain===selectedChain),rows=h.rows,last=rows.at(-1),principal=r=>treasuryCompositionValue(r,reg,'principal_usd'),collectible=r=>treasuryCompositionValue(r,reg,'collectible_usd'),gns=r=>treasuryCompositionGns(r?{assets:Object.fromEntries(reg.map(t=>[t.key,{units:r.assets[t.key]?.principal}]))}:null,reg.filter(t=>t.native_gns));
    return panel('Historical DAO liquidity positions','Matching configured DAO NFT positions only; principal and collectibles remain separate. Collectibles may include previously removed principal.',kpis(kpi('Latest LP principal',usd(principal(last)),last?.day||'Unavailable'),kpi('Latest collectibles',usd(collectible(last)),last?.day||'Unavailable'),kpi('GNS in LP principal',gns(last)===null?'—':fmt(gns(last),2)+' GNS'),kpi('Comparable observations',fmt(rows.length,0),'Selected period'))+chartGroup(chart('LP principal USD',rows,principal),chart('LP collectibles USD',rows,collectible),chart('GNS in LP principal',rows,gns,v=>fmt(v,2)+' GNS'))+researchDetails('treasury/lp-networks','Historical LP assets by network',()=>chartGroup(...supplyCutoffChains.filter(c=>selectedChain==='all'||selectedChain===c).map(c=>chart(chain(c)+' LP principal',rows,r=>treasuryCompositionValue(r,reg.filter(t=>t.chain===c),'principal_usd')))))+researchDetails('treasury/lp-positions','Token-level LP history',()=>reg.map(t=>'<h3>'+assetContractCell(t.chain,t.pool,chain(t.chain)+' · #'+t.id+' · '+displayTokenSymbol(t.symbol))+'</h3>'+table(['Date','Principal units','Collectible units','Principal USD','Collectible USD'],rows.slice().reverse(),r=>[esc(r.day),esc(r.assets[t.key].principal??'—'),esc(r.assets[t.key].collectible??'—'),usd(financialNonnegative(r.assets[t.key].principal_usd)),usd(financialNonnegative(r.assets[t.key].collectible_usd))])).join('')));
}
function treasuryInventoryPanel(){
    const h=a().treasury_inventory_history;
    if(!h)return '';
    const days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[assetsPeriod],cutoff=days?Date.parse(String(data.observed_at).slice(0,10))-days*86400000:-Infinity;
    const rows=arr(h.rows).filter(r=>Date.parse(r.day)>=cutoff);
    return panel('Comparable treasury inventory history','Complete identified gross USD marks only; excludes operating wallet. Recovered marks may precede the latest snapshot on a historical day.',kpis(kpi('Complete observation days',fmt(rows.length,0)),kpi('Archive-recovered days',fmt(rows.filter(r=>r.archive_snapshot).length,0)))+chart('Identified gross treasury assets',rows,r=>r.protocol_assets_usd)+`<details><summary>Archive recovery evidence</summary><p class="sub">${esc(fmt(h.candidate_days,0))} candidate days at start of recovery · ${esc(fmt(arr(h.recovered_days).length,0))} recovered this run · ${esc(fmt(arr(h.failed_sources).length,0))} failed sources.</p>`+table(['Day','Observed','Source','Gross assets'],rows.slice().reverse(),r=>[esc(r.day),esc(dt(r.observed_at)),esc(r.archive_snapshot||'Retained daily mark'),usd(r.protocol_assets_usd)])+'</details>');
}
function treasuryMovementResidual(r,keys){
    const total=num(r?.change_usd),values=keys.map(([,k])=>num(r?.components?.[k]));
    if(r?.status!=='comparable_identified_marks'||total===null||values.some(v=>v===null))return null;
    const residual=total-values.reduce((a,b)=>a+b,0);return Number.isFinite(residual)?residual:null;
}
function treasuryMovementsPanel(){
    const periods=a().treasury_movements?.periods;
    if(!periods)return panel('Comparable treasury value changes','Not collected by this Monitor version.');
    const labels={'missing_observation':'Missing baseline or current observation','scope_unknown':'Inventory scope not recorded','scope_changed':'Reported inventory changed','incomplete_or_inconsistent_marks':'Incomplete or inconsistent component marks','comparable_identified_marks':'Comparable identified marks'};
    const keys=[['Treasury token balances','wallet_erc20_usd'],['DEX principal','dex_principal_usd'],['DEX collectibles','dex_collectible_usd'],['Accrued governance fees','pending_gov_usd'],['Protocol-owned OC','protocol_oc_usd']];
    const rows=['1d','7d','30d','365d'].map(k=>({period:k,...periods[k]}));
    const valid=r=>r?.status==='comparable_identified_marks';
    const change=v=>num(v)===null?'—':colored(usd(v),num(v));
    const selected=periods[assetsPeriod];
    return panel('Comparable treasury value changes','Identified gross USD marks excluding operating wallet. Changes include price and balance effects, not investment profit or net cash flow.',table(['Period','Baseline','Change USD','Change %','Status'],rows,r=>[esc(r.period),esc(r.baseline_day||'—'),valid(r)?change(r.change_usd):'—',valid(r)&&num(r.change_pct)!==null?colored(signed(r.change_pct)+'%',r.change_pct):'—',esc(labels[r.status]||'Not collected')])+(valid(selected)?table(['Component','Change USD'],keys,([label,k])=>[esc(label),change(selected.components?.[k])])+'<p class="sub">Reported total less listed component changes: '+usd(treasuryMovementResidual(selected,keys))+'. Arithmetic check only; rounding and scope differences may remain. Missing components withhold the check.</p>':'<p class="sub">Select a comparable period above to inspect component changes using the history period selector.</p>'));
}
// Separate retrospective research from the canonical stock series and current balances.
function treasuryResearchRoot(d=data){const r=d?.aggregates?.treasury_research;return r?.schema===1&&r.status==='local_evidence_review'?r:null;}
function treasuryResearchEntries(d=data){
    const r=treasuryResearchRoot(d);if(!Array.isArray(r?.intervals)||r.intervals.length>8)return [];
    const entries=[],counts=new Map();
    for(const entry of r.intervals){
        const a=Date.parse(entry?.from_observed_at),b=Date.parse(entry?.to_observed_at);
        if(typeof entry?.from_observed_at!=='string'||typeof entry?.to_observed_at!=='string'||!Number.isFinite(a)||!Number.isFinite(b)||a>=b)continue;
        const key=`${a}/${b}`;counts.set(key,(counts.get(key)||0)+1);
        const parts=[entry.correction,entry.reallocation].filter(v=>v!=null);
        if(!parts.length||parts.some(v=>v.from_observed_at!==entry.from_observed_at||v.to_observed_at!==entry.to_observed_at))continue;
        entries.push({key,a,b,entry,label:treasuryResearchInterval(entry)});
    }
    return entries.filter(x=>counts.get(x.key)===1).sort((x,y)=>y.b-x.b||y.a-x.a);
}
function treasuryResearchSelection(d=data){const entries=treasuryResearchEntries(d);return entries.find(x=>x.key===treasuryResearchChoice)||entries[0]||null;}
function treasuryResearch(d=data){const r=treasuryResearchRoot(d);return r&&Object.hasOwn(r,'intervals')?treasuryResearchSelection(d)?.entry||null:r;}
function treasuryResearchControls(){
    const root=treasuryResearchRoot();if(!root||!Object.hasOwn(root,'intervals'))return '';
    const entries=treasuryResearchEntries(),chosen=treasuryResearchSelection();
    const skipped=Number.isSafeInteger(root.requested_intervals)&&root.requested_intervals>=entries.length&&root.requested_intervals<=8?root.requested_intervals-entries.length:0;
    return (entries.length>1?selector('treasuryResearchChoice',entries.map(x=>[x.key,x.label]),chosen.key):'')+(skipped?`<p class="note">${fmt(skipped,0)} requested research interval(s) unavailable or ambiguous.</p>`:'');
}
function treasuryResearchInterval(r){const a=Date.parse(r?.from_observed_at),b=Date.parse(r?.to_observed_at);return Number.isFinite(a)&&Number.isFinite(b)&&a<b?`${dt(r.from_observed_at)} – ${dt(r.to_observed_at)}`:null;}
function treasuryResearchNumber(v){return (typeof v==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(v)||typeof v==='number')?num(v):null;}
function treasuryCorrectionRows(d=data){
    const c=treasuryResearch(d)?.correction,interval=treasuryResearchInterval(c),s=arr(c?.snapshots);
    if(c?.status!=='valued'||!interval||s.length!==2||s[0]?.observed_at!==c.from_observed_at||s[1]?.observed_at!==c.to_observed_at)return null;
    const rows=s.map(r=>({original:treasuryResearchNumber(r?.original_gross_assets_usd),omitted:treasuryResearchNumber(r?.omitted_inventory_usd),adjusted:treasuryResearchNumber(r?.illustrative_gross_assets_usd),status:r?.status}));
    if(rows.some(r=>r.status!=='valued'||[r.original,r.omitted,r.adjusted].some(v=>v===null||v<0)||Math.abs(r.original+r.omitted-r.adjusted)>Math.max(.000001,Math.abs(r.adjusted)*1e-12)))return null;
    return {interval,rows};
}
function treasuryCorrectionPanel(){
    const c=treasuryCorrectionRows(),controls=treasuryResearchControls();if(!c)return controls?panel('Historical valuation adjustment','Retained research evidence.',controls+'<p class="empty">No validated valuation adjustment for the selected interval.</p>'):'';
    const [a,b]=c.rows;
    const rows=[['Original gross assets',a.original,b.original],['Omitted LP inventory',a.omitted,b.omitted],['Illustrative adjusted assets',a.adjusted,b.adjusted]];
    return panel('Historical valuation adjustment','Retained research evidence · all networks · research interval independent of the history period selector.',controls+`<p class="sub">${esc(c.interval)}</p>`+table(['Asset measure','Opening','Closing','Change','Change %'],rows,([name,x,y])=>[esc(name),usd(x),usd(y),usd(y-x),x>0?pct((y-x)/x*100):'—'])+`<p class="note">Original historical series and current balances are unchanged. The adjustment values identified omitted LP inventory at retained snapshot prices; it is not exhaustive asset coverage or realized P&amp;L. The evidence has not been freshly verified on chain.</p>`);
}
function treasuryReallocationRows(d=data,scope='all'){
    const r=treasuryResearch(d)?.reallocation,interval=treasuryResearchInterval(r),chains=['arbitrum','base','megaeth','polygon'];
    if(!['observed_configured_scope','partial'].includes(r?.status)||!interval||!Array.isArray(r.positions)||!Array.isArray(r.coverage)||!Array.isArray(r.pool_wallet_flows))return null;
    const validAddress=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v),validHash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/i.test(v),validRaw=v=>typeof v==='string'&&/^\d+$/.test(v);
    const seen=new Set(),pools=new Set(),flowKeys=new Set(),coverageKeys=new Set();
    for(const p of r.positions){
        if(!p||!chains.includes(p.chain)||![p.owner,p.manager,p.pool].every(validAddress)||!validRaw(p.id)||!['configured_snapshot','historical_pool_probe'].includes(p.evidence)||!Number.isSafeInteger(p.from_block)||!Number.isSafeInteger(p.to_block)||p.from_block<0||p.to_block<=p.from_block||!validHash(p.from_block_hash)||!validHash(p.to_block_hash))return null;
        const key=[p.chain,p.manager.toLowerCase(),BigInt(p.id).toString()].join('/');if(seen.has(key))return null;seen.add(key);pools.add([p.chain,p.owner.toLowerCase(),p.pool.toLowerCase()].join('/'));
        if(p.status==='emptied'&&(!validRaw(p.liquidity_before)||!validRaw(p.liquidity_after)||BigInt(p.liquidity_before)<=0n||BigInt(p.liquidity_after)!==0n))return null;
    }
    for(const c of r.coverage){if(!c||!chains.includes(c.chain)||coverageKeys.has(c.chain))return null;coverageKeys.add(c.chain);}
    for(const f of r.pool_wallet_flows){
        if(!f||!chains.includes(f.chain)||![f.owner,f.pool,f.token].every(validAddress)||!Array.isArray(f.transactions)||!f.transactions.every(validHash))return null;
        const pool=[f.chain,f.owner.toLowerCase(),f.pool.toLowerCase()].join('/'),key=pool+'/'+f.token.toLowerCase();if(!pools.has(pool)||flowKeys.has(key))return null;flowKeys.add(key);
        if(f.status==='receipt_matched_pool_flow'&&(!Number.isInteger(f.decimals)||f.decimals<0||f.decimals>36||!f.transactions.length||[f.inflow_units,f.outflow_units].some(v=>treasuryResearchNumber(v)===null||treasuryResearchNumber(v)<0)||treasuryResearchNumber(f.net_units)===null))return null;
    }
    const filter=rows=>rows.filter(x=>scope==='all'||x.chain===scope);
    return {interval,partial:r.status==='partial',positions:filter(r.positions),coverage:filter(r.coverage),flows:filter(r.pool_wallet_flows)};
}
function treasuryReallocationPanel(scope=selectedChain){
    const r=treasuryReallocationRows(data,scope),controls=treasuryResearchControls();if(!r)return controls?panel('Historical POL reallocation','Retained research evidence.',controls+'<p class="empty">No validated POL reallocation for the selected interval.</p>'):'';
    const emptied=r.positions.filter(p=>p.status==='emptied'),matched=r.flows.filter(f=>f.status==='receipt_matched_pool_flow');
    const coverageLabel=v=>({configured_managers_read:'Configured managers read',no_observed_managers:'No observed managers',manager_coverage_incomplete:'Incomplete manager coverage',pin_unavailable:'Pin unavailable'}[v]||'Unknown');
    const positionLabel=p=>p.status==='emptied'?'Funded → empty':({funded:'Funded',unchanged:'Unchanged',increased:'Increased',decreased:'Decreased'}[p.status]||'Other / unresolved transition');
    const coverage=table(['Network','Emptied NFTs','Opening manager coverage','Closing manager coverage','Probe pools','Matched token flows'],r.coverage,c=>[esc(chain(c.chain)),fmt(emptied.filter(p=>p.chain===c.chain).length,0),esc(coverageLabel(c.before)),esc(coverageLabel(c.after)),fmt(c.probe_pools,0),fmt(matched.filter(f=>f.chain===c.chain).length,0)]);
    const flows=matched.length?table(['Network / pool','Token','Received','Sent','Net','Transaction'],matched,f=>[esc(chain(f.chain))+' · '+addressLink(f.chain,f.pool,'Pool'),flowAssetCell(f),vaultAmount(f.inflow_units),vaultAmount(f.outflow_units),vaultAmount(f.net_units,'',true),[...new Set(f.transactions)].map(t=>txLink(f.chain,t)).join(' · ')],true):'<p class="empty">No receipt-matched pool transfers in the selected evidence.</p>';
    const details=table(['Network','NFT','Pool','Transition','Evidence','Opening block','Closing block'],r.positions,p=>[esc(chain(p.chain)),nftLink(p),addressLink(p.chain,p.pool,'Pool'),esc(positionLabel(p)),p.evidence==='historical_pool_probe'?'Historical pool probe':'Configured snapshot',fmt(p.from_block,0),fmt(p.to_block,0)],'positions');
    return panel('Historical POL reallocation','Retained snapshot interval; independent of the selected history period. Network filter applies.',controls+`<p class="sub">${esc(r.interval)} · ${esc(scope==='all'?'All core networks':chain(scope))}${r.partial?' · Partial comparison':''}</p>`+kpis(kpi('Identified emptied NFTs',fmt(emptied.length,0),'Observed funded-to-empty transitions'),kpi('Receipt-matched token flows',fmt(matched.length,0),'Pool/token rows, not NFT proceeds'),kpi('Other flow rows',fmt(r.flows.length-matched.length,0),'Not shown as confirmed transfers'))+coverage+'<h3>Receipt-matched pool transfers</h3>'+flows+'<details class="holdings-detail"><summary>Historical NFT transition evidence</summary>'+details+'</details><p class="note">Snapshot interval, not transaction time. Direct pool-wallet transfers only; receipts were matched in retained research, not freshly verified here. Unknown flows are not zero. No exhaustive ownership, individual NFT proceeds or profit attribution.</p>');
}
function assetHistory(){let rows=stockRows(),days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[assetsPeriod],now=rows.at(-1),cutoff=days?Date.parse(now.day)-days*86400000:-Infinity,shown=rows.filter(r=>Date.parse(r.day)>=cutoff),base=days?shown.find(r=>Date.parse(r.day)===cutoff):shown[0],components=[['Gross assets excl. vault claims','conditional_assets_usd'],['Assets excluding operating wallet','protocol_assets_usd'],['Operating wallet','operating_wallet_usd'],['Treasury token balances','wallet_erc20_usd'],['DEX principal','dex_principal_usd'],['DEX collectibles','dex_collectible_usd'],['Accrued governance fees','pending_gov_usd'],['Protocol-owned OC','protocol_oc_usd']],get=(r,k)=>k==='protocol_assets_usd'?r?.[k]:r?.asset_components?.[k];return panel('Protocol assets over time','Comparable legacy scope excludes protocol-held vault claims. Changes reflect prices and balances, not realized income.',selector('assetsPeriod',periodOptions,assetsPeriod)+'<p class="sub">This period also applies to financial, wallet and LP history below.</p>'+table(['Asset component','Current','Baseline','Change USD','Change %'],components,([label,k])=>{let a=num(get(now,k)),b=base&&base.day!==now.day?num(get(base,k)):null,delta=a===null||b===null?null:a-b,p=safeRatio(delta,b,100);return [esc(label),usd(a),usd(b),colored(usd(delta),delta),colored(p===null?'—':signed(p)+'%',p)]})+`<p class="sub">Baseline: ${esc(base&&base.day!==now.day?base.day:'Not available')} · ${shown.length} daily observations</p>`+selector('assetHistoryChoice',components.map(([label,k])=>[k,label]),assetHistoryChoice)+chart(components.find(([,k])=>k===assetHistoryChoice)?.[0]||'Total estimated protocol assets',shown,r=>get(r,assetHistoryChoice)));}
function vaultApy(){let v=arr(a().vault_yields?.rows).find(r=>r.chain==='arbitrum'&&String(r.vault).toLowerCase()==='ggns');for(let k of ['30d','7d']){let m=v?.periods?.[k];if(num(m?.apy_pct)!==null)return {rate:m.apy_pct,days:fmt(m.elapsed_days,1),from:String(m.from_utc).slice(0,10),to:String(m.to_utc).slice(0,10)};}return null;}
function nativeVolume(){
    if(a().native_volume_24h)return a().native_volume_24h;
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326},now=Date.parse(data.observed_at),selected=[];
    for(let [c,id] of Object.entries(ids)){
        let rs=arr(a().native_volume).filter(r=>r.chain===c&&r.window==='24h'&&r.source==='https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+id);
        if(rs.length!==1)continue;
        let r=rs[0],t=num(r.updated_at_raw),v=num(r.volume_usd);if(t===null||v===null||v<0)continue;
        let age=(now-(t>=1e12?t:t*1000))/1000;if(age>=-300&&age<=7200)selected.push(r);
    }
    let volume=selected.length===4?sum(...selected.map(r=>r.volume_usd)):null,trades=selected.length===4&&selected.every(r=>Number.isSafeInteger(r.trades)&&r.trades>=0)?sum(...selected.map(r=>r.trades)):null;return {volume_usd:volume,trades,volume_per_reported_trade_usd:safeRatio(volume,trades),covered_chains:selected.length,expected_chains:4};
}
function vaultCashTotal(){return arr(a().vaults_by_chain).find(r=>r.chain==='Configured chain sum')?.cash_usd??null;}
function vaultCashDisplay(){
    const rows=arr(data.vaults), keys=rows.map(v=>v.chain+'/'+addressKey(v.contract));
    if(!rows.length||rows.some(v=>!addressKey(v.contract))||new Set(keys).size!==rows.length)return {usd:null,covered:0,total:rows.length,partial:true};
    const values=rows.map(v=>{const cash=num(v.cash),price=num(v.price_usd);return cash===null||cash<0?null:cash===0?0:price!==null&&price>0&&Number.isFinite(cash*price)?cash*price:null;});
    const known=values.filter(v=>v!==null), expected=num(s().vaults), strict=num(vaultCashTotal());
    return {usd:strict??(known.length?sum(...known):null),covered:known.length,total:expected??rows.length,partial:strict===null};
}

function marketCapPanel(selectedPeriod=null){let g=gains(),m=audit().valuation||{},t=expandedAssetEvidence()?expandedAssetEvidence().gross:currentProtocolAssets().total;return panel('GNS market capitalization','Effective GNS supply × Arbitrum GNS price. ApeChain enters the primary basis only with fresh pinned blocks, matched canonical mappings and exact backing, net of escrow. Global circulation remains unverified. Historical market-cap changes require the same valuation basis.',kpis(kpi('GNS market cap',usd(m.market_cap_usd),m.apechain_included?'Escrow-adjusted 5-chain estimate':'4-chain effective supply estimate'),kpi('GNS price',num(priceMark())===null?'—':'$'+fmt(priceMark(),6),'Arbitrum price mark'),kpi('Market cap / assets',mul(safeRatio(m.market_cap_usd,t)),'Gross identified assets'))+`<details class="holdings-detail" data-pref="overview/market-cap-detail"><summary>Valuation basis &amp; changes</summary>`+kpis(kpi('Effective GNS used',fmt(m.effective_supply_gns,2)),kpi('Assets / market cap',pct(safeRatio(t,m.market_cap_usd,100)),'Not net asset value'))+table(['Period','Market cap change','GNS price change','Assets change (legacy scope)'],(selectedPeriod?[[overviewPeriodLabel(selectedPeriod),overviewPeriodDays(selectedPeriod)]]:[['Day',1],['Week',7],['Month',30],['Year',365]]),r=>[esc(r[0]),...['market_cap','gns_price_usd','conditional_assets_usd'].map(k=>{let v=r[1]?stockChange(k,r[1]):null;return colored(v===null?'—':signed(v)+'%',v)})])+'</details>');}
function apeMappingDetails(b){
    const rows=[['Active gateway','arbitrum',b.gateway,b.active_gateway,'active_gateway'],['Mapped child token','apechain',b.child_token,b.mapped_child,'mapped_child'],['Child-reported root','arbitrum',b.root_token,b.mapped_root,'mapped_root']];
    const status=r=>addressKey(r[3])&&addressKey(r[2])?(addressKey(r[3])===addressKey(r[2])?'Matched':'Mismatch'):'Unavailable';
    return '<details class="holdings-detail"><summary>Canonical mapping evidence</summary>'+table(['Check','Configured','Observed','Status'],rows,r=>[esc(r[0]),addressKey(r[2])?assetContractCell(r[1],r[2],r[2].slice(0,8)+'…'+r[2].slice(-4)):'—',addressKey(r[3])?assetContractCell(r[1],r[3],r[3].slice(0,8)+'…'+r[3].slice(-4)):'—',esc(status(r))])+
        kpis(tokenKpi('Observed gateway balance',b.observed_gateway_balance_gns,'GNS · diagnostic only'))+'<p class="sub">A gateway balance is not attributed to the configured child until all mappings match. An alternate address is not automatically adopted.</p></details>';
}
// A pinned contract balance is custody evidence, not beneficial ownership.
function apeCustodyDetails(au){
    const pin=au.apechain||{}, rows=arr(a().gns_distribution?.rows).filter(r=>r.chain==='apechain');
    const eligible=r=>pin.inventory_status==='fresh_complete'&&Number.isSafeInteger(pin.block)&&pin.block>0&&/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')&&r.block===pin.block&&typeof r.block_hash==='string'&&r.block_hash.toLowerCase()===pin.block_hash.toLowerCase()&&addressKey(pin.token)&&addressKey(r.token)===addressKey(pin.token)&&r.status==='balance_read'&&addressKey(r.address)&&num(r.balance_gns)!==null&&num(r.balance_gns)>=0;
    return '<details class="holdings-detail" data-pref="supply/ape-custody"><summary>ApeChain custody &amp; ownership evidence</summary>'+ (rows.length?table(['Contract','Category','Pinned GNS','Ownership'],rows,r=>[addressKey(r.address)?assetContractCell('apechain',r.address,r.name||r.address):'—',esc(r.category||'Unknown'),eligible(r)?vaultAmount(r.balance_gns):'—','Unverified']):'<p class="sub">No eligible ApeChain holder observations in this snapshot.</p>')+'<p class="sub">Pool balances are not protocol-owned liquidity. Beneficial ownership and holder census remain unverified; no amount is added to treasury assets. <a href="#distribution">Distribution evidence</a></p></details>';
}
// Scoped provisional roles never feed the balance sheet or global supply.
function apeCustodyRole(r){return ({multisig_candidate:'Gains multisig candidate',trading_contract_candidate:'Gains trade contract candidate',dex_pool:'Camelot pool custody'})[r.custody_role]||'';}
// Compare address sets only, never infer signer identity or exclusive control.
function apeSignerComparison(pin,keys,threshold){
    const epoch=Number.isSafeInteger(pin.timestamp)?pin.timestamp*1000:NaN;
    const rows=[];
    for(const c of arr(data?.chains)){
        if(!['arbitrum','base','polygon','megaeth'].includes(c.chain)||!Number.isSafeInteger(c.block)||c.block<=0||!/^0x[0-9a-f]{64}$/i.test(c.block_hash||'')||!Number.isFinite(epoch)||!Number.isFinite(Date.parse(c.utc))||Math.abs(Date.parse(c.utc)-epoch)>7200000)continue;
        for(const w of arr(c.safe_checks)){
            const other=arr(w.owners).map(addressKey),t=w.threshold;
            if(w.matches_configured_treasury!==true||addressKey(w.wallet)!==addressKey(c.configured_treasury)||!addressKey(w.wallet)||w.has_code!==true||!other.length||other.length>100||other.some(k=>!k||/^0x0{39}[01]$/i.test(k))||new Set(other).size!==other.length||!Number.isSafeInteger(t)||t<1||t>other.length)continue;
            const shared=other.filter(k=>keys.includes(k)).length;
            rows.push({chain:c.chain,wallet:w.wallet,shared,total:other.length,t,same:shared===other.length&&shared===keys.length});
        }
    }
    return '<details class="holdings-detail"><summary>Cross-chain treasury signer comparison</summary>'+(rows.length?table(['Network / treasury','Shared signers','Treasury threshold','Address set'],rows,r=>[esc(r.chain)+' · '+assetContractCell(r.chain,addressKey(r.wallet),'Safe'),`${r.shared} / ${r.total}`,`${r.t} of ${r.total}`,esc(r.same?'Identical':r.shared?'Partial overlap':'No shared addresses')]):'<p class="sub">No comparable treasury Safe observation within two hours of the ApeChain pin.</p>')+'<p class="sub">Compared with '+keys.length+' ApeChain owner addresses and '+threshold+' required signatures. Observations are not simultaneous; address overlap does not establish common beneficial control.</p></details>';
}
// Use only the snapshot's time-aligned common GNS mark; WAPE has no verified USD mark here.
function apeGnsReference(au){
    const pin=au.apechain||{},v=au.valuation||{},mark=num(v.price_usd),stamp=num(v.price_timestamp);
    return mark>0&&stamp!==null&&Number.isSafeInteger(pin.timestamp)&&Math.abs(stamp-pin.timestamp)<=7200?mark:null;
}
function apeGnsMarked(au,address,amount){
    const mark=apeGnsReference(au),n=num(amount);
    return addressKey(address)===addressKey(au.apechain?.token)&&addressKey(address)&&mark!==null&&n!==null&&n>=0?usd(n*mark):'—';
}
function apeLPDetails(au){
    const pin=au.apechain||{},q=au.ape_lp||{};
    const current=pin.inventory_status==='fresh_complete'&&Number.isSafeInteger(pin.block)&&pin.block>0&&q.block===pin.block&&/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')&&String(q.block_hash||'').toLowerCase()===pin.block_hash.toLowerCase()&&addressKey(pin.token)&&addressKey(q.token)===addressKey(pin.token);
    const usable=current&&['complete','partial'].includes(q.status);
    const rows=usable?arr(q.positions).filter(r=>/^\d+$/.test(r.id)&&/^\d+$/.test(r.liquidity)&&addressKey(r.owner)===addressKey(q.wallet)).slice(0,20):[];
    return '<details class="holdings-detail" data-pref="supply/ape-lp"><summary>Camelot direct LP custody</summary>'+kpis(kpi('NFTs held',usable?fmt(q.nft_count,0):'—'),kpi('NFTs checked',usable?fmt(q.checked,0):'—'),kpi('Matching pool positions',usable?fmt(rows.length,0):'—'))+
        '<p class="sub">'+esc(usable?(q.status==='complete'?'Direct NFT enumeration complete':'Partial direct NFT enumeration'):current?'Position evidence unavailable · '+String(q.status||'unknown'):'No current evidence. Enable APE_LP_MONITOR=1 on the Monitor.')+'</p>'+
        (usable?'<p class="sub">'+assetContractCell('apechain',q.manager,'Position manager')+' · '+assetContractCell('apechain',q.pool,'GNS/WAPE pool')+'</p>':'')+
        (rows.length?table(['Position ID','Liquidity (raw)','Owner'],rows,r=>[esc(r.id),esc(r.liquidity),assetContractCell('apechain',r.owner,'Watched Safe')]):'')+
        (()=>{const tokens=rows.flatMap(r=>arr(r.tokens).filter(t=>addressKey(t.address)&&[addressKey(q.token),'0x48b62137edfa95a428d35c09e44256a739f6b557'].includes(addressKey(t.address))).slice(0,2).map(t=>({...t,id:r.id})));const amount=v=>num(v)!==null&&num(v)>=0?vaultAmount(v):'—';return tokens.length?table(['Position','Asset','Principal','Principal USD','Collectible','Collectible USD','Fee bounds'],tokens,t=>[esc(t.id),assetContractCell('apechain',t.address,addressKey(t.address)===addressKey(q.token)?'GNS':'WAPE'),amount(t.principal),apeGnsMarked(au,t.address,t.principal),amount(t.collectible),apeGnsMarked(au,t.address,t.collectible),num(t.fee_bounds?.fee_lower)!==null&&num(t.fee_bounds?.fee_upper)!==null&&num(t.fee_bounds.fee_lower)>=0&&num(t.fee_bounds.fee_upper)>=num(t.fee_bounds.fee_lower)?amount(t.fee_bounds.fee_lower)+' – '+amount(t.fee_bounds.fee_upper):'—']):'';})()+
        '<p class="sub">Direct custody only. Independent read-only simulations at the pinned block; collectibles may include removed principal. GNS uses the time-aligned common reference mark when available; WAPE is unpriced. No treasury valuation adjustment. Staked or delegated NFTs remain unresolved.</p></details>';
}
function apeSafeHistory(au){
    const h=au.ape_safe_history||{};if(!Object.keys(h).length)return '';
    const valid=r=>r&&Number.isSafeInteger(r.block)&&r.block>0&&/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')&&addressKey(r.address)==='0x34f4911911a0883856e8d15e99fda2d8e0fdbf60'&&addressKey(r.token)==='0xe31c676d8235437597581b44c1c4f8a30e90b38a'&&Array.isArray(r.owners)&&r.owners.length>0&&r.owners.length<=100&&r.owners.every(o=>addressKey(o)&&!/^0x0{39}[01]$/i.test(o))&&new Set(r.owners.map(addressKey)).size===r.owners.length&&Number.isSafeInteger(r.threshold)&&r.threshold>=1&&r.threshold<=r.owners.length;
    const rows=arr(h.changes).filter(r=>valid(r.before)&&valid(r.after)&&r.before.block<r.after.block).slice(-100).reverse();
    const delta=(a,b)=>a.owners.filter(o=>!b.owners.map(addressKey).includes(addressKey(o))).map(o=>assetContractCell('apechain',o,o.slice(0,8)+'…'+o.slice(-4))).join(' · ')||'—';
    return '<details class="holdings-detail" data-pref="supply/ape-safe-history"><summary>Observed multisig changes</summary><p class="sub">'+esc(String(h.status||'unknown'))+' · Last accepted block '+(valid(h.last)?fmt(h.last.block,0):'—')+'</p>'+(rows.length?table(['Observed block interval','Threshold','Added owners','Removed owners'],rows,r=>[fmt(r.before.block,0)+' → '+fmt(r.after.block,0),r.before.threshold+' / '+r.before.owners.length+' → '+r.after.threshold+' / '+r.after.owners.length,delta(r.after,r.before),delta(r.before,r.after)]):'<p class="sub">No retained changes. This is not a complete authorization event history.</p>')+'<p class="sub">Changes are observed between snapshots, not exact event blocks. Up to 100 retained transitions.</p></details>';
}
// Observed Safe interface responses do not establish beneficial ownership.
function apeSafeDetails(au){
    const pin=au.apechain||{},q=au.ape_safe||{};
    if(!Object.keys(q).length)return apeSafeHistory(au);
    const valid=pin.inventory_status==='fresh_complete'&&Number.isSafeInteger(pin.block)&&pin.block>0&&q.block===pin.block&&/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')&&String(q.block_hash||'').toLowerCase()===pin.block_hash.toLowerCase()&&addressKey(pin.token)&&addressKey(q.token)===addressKey(pin.token)&&addressKey(q.address)&&['safe_interface_observed','safe_interface_unavailable','inconsistent_safe_response'].includes(q.status);
    const owners=arr(q.owners),keys=owners.map(addressKey),t=q.threshold;
    const safe=valid&&q.status==='safe_interface_observed'&&owners.length>0&&owners.length<=100&&keys.every(k=>k&&!/^0x0{39}[01]$/i.test(k))&&new Set(keys).size===owners.length&&Number.isSafeInteger(t)&&t>=1&&t<=owners.length;
    const native=valid&&num(q.native_ape)!==null&&num(q.native_ape)>=0?vaultAmount(q.native_ape):'—';
    const wrapped=q.wrapped_ape||{},wape='0x48b62137edfa95a428d35c09e44256a739f6b557',wrappedAmount=valid&&addressKey(wrapped.token)===wape&&wrapped.decimals===18&&num(wrapped.amount)!==null&&num(wrapped.amount)>=0?vaultAmount(wrapped.amount):'—';
    return '<details class="holdings-detail" data-pref="supply/ape-safe"><summary>ApeChain multisig evidence</summary>'+kpis(kpi('Signature threshold',safe?`${fmt(t,0)} of ${fmt(owners.length,0)}`:'—'),kpi('Native APE',native,'Unpriced custody'),kpi('Wrapped APE',wrappedAmount,'Unpriced custody'))+'<p class="sub">'+assetContractCell('apechain',wape,'WAPE contract')+'</p>'+
        (valid?'<p class="sub">Candidate: '+assetContractCell('apechain',q.address,'Safe interface')+' · '+esc(safe?'Consistent pinned owner and threshold responses':q.status==='inconsistent_safe_response'?'Inconsistent Safe responses':'Safe interface unavailable')+'</p>':'<p class="sub">No usable current pinned multisig evidence.</p>')+
        (safe?table(['Observed owner'],owners,v=>[assetContractCell('apechain',v,v.slice(0,8)+'…'+v.slice(-4))])+apeSignerComparison(pin,keys,t):'')+
        '<p class="sub">Owner addresses and threshold do not prove signer identities, exclusive control, enabled modules or beneficial ownership. Native and wrapped APE are not included in treasury totals.</p></details>'+apeSafeHistory(au);
}
function apeCustodyPanel(){
    const au=audit(),pin=au.apechain||{},c=au.ape_custody_candidates||{};
    if(!Object.keys(c).length&&!Object.keys(au.ape_safe||{}).length&&!Object.keys(au.ape_safe_history||{}).length)return '';
    const valid=pin.inventory_status==='fresh_complete'&&Number.isSafeInteger(pin.block)&&pin.block>0&&c.block===pin.block&&/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')&&String(c.block_hash||'').toLowerCase()===pin.block_hash.toLowerCase()&&addressKey(pin.token)&&addressKey(c.token)===addressKey(pin.token)&&['partial','reconciled'].includes(c.status);
    const rows=valid?arr(c.custody_candidates).filter(r=>addressKey(r.address)&&apeCustodyRole(r)).slice(0,3):[];
    return panel('ApeChain custody candidates','Separate from treasury assets and global supply.',(rows.length?table(['Address / role','Pinned GNS','Reference USD','Share of supply'],rows,r=>[assetContractCell('apechain',r.address,apeCustodyRole(r)),vaultAmount(r.balance_gns),apeGnsMarked(au,c.token,r.balance_gns),pct(safeRatio(r.balance_gns,c.supply_gns,100))]):'<p class="sub">No usable pinned custody observations.</p>')+apeSafeDetails(au)+apeLPDetails(au)+'<p class="sub">GNS USD uses the time-aligned common reference mark, not an ApeChain execution quote. Provisional research attribution; signer identities, trading obligations, LP ownership and bridge backing remain unverified. <a href="#supply/bridges">Holder evidence</a></p>');
}
// The census is a separate view of physical custody; never add it to treasury totals.
function apeHolderCensus(au){
    const pin=au.apechain||{}, c=a().gns_distribution?.ape_holder_census||{};
    const valid=pin.inventory_status==='fresh_complete'&&Number.isSafeInteger(pin.block)&&pin.block>0&&c.block===pin.block&&/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')&&String(c.block_hash||'').toLowerCase()===pin.block_hash.toLowerCase()&&addressKey(pin.token)&&addressKey(c.token)===addressKey(pin.token);
    const usable=valid&&['reconciled','partial'].includes(c.status);
    const rows=usable?arr(c.rows).filter(r=>addressKey(r.address)).slice(0,103):[];
    const complete=usable&&c.status==='reconciled'&&c.coverage_complete===true;
    const supply=num(c.supply_gns);
    return '<details class="holdings-detail" data-pref="supply/ape-holder-census"><summary>ApeChain holder census</summary>'+kpis(kpi('Discovered addresses',valid?fmt(c.discovered,0):'—'),kpi('Balances read',valid?fmt(c.read_count,0):'—',valid&&num(c.candidate_count)!==null?'Of '+fmt(c.candidate_count,0)+' queried':''),tokenKpi('Observed GNS',usable?c.observed_gns:null),tokenKpi('Supply residual',usable?c.residual_gns:null))+
        '<p class="sub">'+esc(complete?'Exact pinned supply reconciliation':valid?'Incomplete holder evidence · '+String(c.status||'unavailable'):'No current pinned census. Enable APE_HOLDER_CENSUS=1 on the Monitor.')+'</p>'+
        (complete&&supply>0?kpis(...[1,5,10].map(n=>kpi('Top '+n+' share',num(c.top_gns?.[n])!==null?fmt(100*num(c.top_gns[n])/supply,2)+'%':'—'))):'')+
        (rows.length?table(['Holder','Pinned GNS','Attribution'],rows,r=>[assetContractCell('apechain',r.address,r.address.slice(0,8)+'…'+r.address.slice(-4)),vaultAmount(r.balance_gns),esc(apeCustodyRole(r)||(r.configured_wallet_match===true?'Configured wallet address match':'Unattributed'))]):'')+
        '<p class="sub">Explorer discovery and configured watchlist; balances are pinned contract reads. Address matches are not verified control, and LP custody is not beneficial ownership. '+link('https://apescan.io/token/0xe31c676d8235437597581b44c1c4f8a30e90b38a','ApeScan token')+'</p></details>';
}
function apePanel(){
    const au=audit(),m=au.valuation||{},b=au.apechain_bridge||{};
    const mismatch=[[b.gateway,b.active_gateway],[b.child_token,b.mapped_child],[b.root_token,b.mapped_root]].some(([x,y])=>addressKey(x)&&addressKey(y)&&addressKey(x)!==addressKey(y));
    const mapping=mismatch?'Mismatch':b.mapping_matches===true?'Matched':b.mapping_matches===false?'Mismatch':'Unavailable';
    const residual=num(b.escrow_minus_child_supply)===null?'—':String(b.escrow_minus_child_supply);
    return panel('ApeChain GNS reconciliation','Canonical route only. Unmatched inventory is excluded from primary valuation; global circulation remains unverified.',
        kpis(kpi('ApeChain observed GNS',fmt(au.apechain?.effective_supply,6),({fresh_complete:'Fresh complete inventory',fresh_incomplete:'Fresh incomplete inventory',stale_observation:'Stale observation · excluded',pin_unverified:'Pin unverified',unavailable:'Unavailable'})[au.apechain?.inventory_status]||'Inventory status not collected'),kpi('Attributed gateway escrow',fmt(b.escrow_gns,6),'GNS'),kpi('Backing residual',residual,'GNS · exact'),kpi('Canonical mapping',mapping,b.state||'Not collected'))+
        (mismatch?callout('The observed gateway mapping differs from the configured route. The alternate child token and its backing require independent verification.'):'')+
        table(['Valuation basis','Effective GNS','Market cap'],[['Four-chain estimate',au.four_chain_effective_supply,m.four_chain_market_cap_usd],['Five-chain sum (possible double count)',m.apechain_inclusive_supply_gns,m.apechain_inclusive_market_cap_usd],['Five-chain net of identified escrow',m.apechain_escrow_adjusted_supply_gns,m.apechain_escrow_adjusted_market_cap_usd],['Primary valuation basis',m.effective_supply_gns,m.market_cap_usd]],r=>[esc(r[0]),fmt(r[1],6),usd(r[2])])+apeMappingDetails(b)+apeCustodyDetails(au)+apeSafeDetails(au)+apeLPDetails(au)+apeHolderCensus(au)+
        `<p class="sub">${esc(m.apechain_status||'Awaiting new collector evidence')} · ${link(b.source||'https://arbiscan.io/tx/0x8292274a1b4c433a27736c05e3f541cfa5d804eebdb401211d5dfe9ba38bd8c7','Historical GNS deposit')} · ApeChain pin: ${num(au.apechain?.timestamp)===null?'—':dt(new Date(Number(au.apechain.timestamp)*1000).toISOString())}</p>`);
}
function bridgeDeliveryPanel(){const q=audit().delivery_summary;if(!q)return '';return panel('Verified bridge deliveries','Bounded recent matched receipts only, not a daily or lifetime bridge total. No global issuance adjustment is made.',kpis(kpi('Matched deliveries',fmt(q.matched_deliveries,0)),kpi('Observed bridged GNS',fmt(q.observed_matched_gns,6)),kpi('Conflicting candidates excluded',fmt(q.conflicting_candidates,0)),kpi('Rejected evidence rows',fmt(q.rejected_rows,0)))+table(['Source','Destination','Deliveries','Matched GNS'],arr(q.routes),r=>[esc(chain(r.source_chain)),esc(chain(r.destination_chain)),fmt(r.deliveries,0),fmt(r.matched_gns,6)]));}
function retainedBridgePanel(){
    const h=audit().delivery_history;if(!h)return '';const q=h.summary||{},r=h.archive_recovery||{};
    const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
    const total=count(r.available_sources),checked=count(r.checked_available),failed=count(r.failed_available);
    const coverage=r.status==='available'&&total!==null&&checked!==null&&checked<=total?`${fmt(checked,0)} / ${fmt(total,0)}`:'—';
    const archive=Object.keys(r).length?kpis(kpi('Archive files checked',coverage,'Snapshot replay'),kpi('Failed reads',fmt(failed,0)),kpi('Reads this run',fmt(count(r.attempted_this_run),0))):'';
    const legs=!h.capacity_reached&&arr(q.matched_by_chain).length?`<details class="holdings-detail" data-pref="supply/bridge-legs"><summary>Matched burn &amp; mint legs</summary>`+table(['Network','Burned GNS','Minted GNS'],arr(q.matched_by_chain),v=>[esc(chain(v.chain)),fmt(v.matched_burn_gns,6),fmt(v.matched_mint_gns,6)])+'</details>':'';
    return panel('Retained bridge deliveries','Unique matched receipt pairs from retained publications and archived snapshots. Missing legs are unavailable. Not period totals; no global issuance adjustment.',(h.capacity_reached?'<p>Archive capacity reached; totals unavailable.</p>':'')+kpis(kpi('Matched deliveries',fmt(q.matched_deliveries,0)),kpi('Matched GNS',fmt(q.observed_matched_gns,6)),kpi('Conflicts',fmt(q.conflicting_candidates,0)))+table(['Source','Destination','Deliveries','Matched GNS'],arr(q.routes),v=>[esc(chain(v.source_chain)),esc(chain(v.destination_chain)),fmt(v.deliveries,0),fmt(v.matched_gns,6)])+archive+legs);
}
function bridgeIndexPanel(){
    const h=audit().bridge_index;if(!h)return '';const rows=arr(h.rows),pending=arr(h.pending_examples);
    const counts=v=>Number.isSafeInteger(v)&&v>=0?v:null;
    const show=(r,k)=>r.status==='available'?fmt(counts(r[k]),0):'—';
    return panel('Historical bridge event index','Configured contract transactions, not complete bridge messages. Pending/failed statuses are last observations with a source burn, not current in-flight balances. No supply adjustment.',table(['Network','Scanned blocks','First block','Last block','Internal gaps','Candidates','Last lookup pending/failed','Matched','Unattempted'],rows,r=>[esc(chain(r.chain))+(r.capacity_reached?' · Capacity reached':''),show(r,'covered_blocks'),show(r,'first_block'),show(r,'last_block'),show(r,'internal_gap_blocks'),show(r,'candidate_transactions'),show(r,'pending_reported'),show(r,'matched'),show(r,'unattempted')])+`<details class="holdings-detail" data-pref="supply/bridge-index-coverage"><summary>Lookup coverage &amp; recovery</summary>`+table(['Network','Status','Other message','No matched message','Lookup unavailable','Lookups this run','Failed windows','Current block'],rows,r=>[esc(chain(r.chain)),esc(r.status==='available'?'Available':'Pin unavailable'),show(r,'other_message'),show(r,'no_message'),show(r,'lookup_unavailable'),show(r,'lookups_this_run'),show(r,'failed_windows'),show(r,'head')])+'</details>'+ (pending.length?`<details class="holdings-detail" data-pref="supply/bridge-index-pending"><summary>Last observed pending/failed messages (${fmt(counts(h.pending_example_count),0)})</summary>`+table(['Source','Destination','Transaction','Block','Last status','Source burn GNS','Checked'],pending,r=>[esc(chain(r.chain)),esc(chain(r.destination_chain)),txLink(r.chain,r.source_tx),fmt(counts(r.block),0),esc(r.message_status),fmt(r.source_burn_gns,6),dt(r.checked_at)])+'</details>':''));
}
function bridgeMessages(){let rows=arr(audit().message_evidence);return panel('LayerZero bridge message evidence','Bounded recent source transaction lookup; matched delivery requires successful source burn and destination mint receipts with equal amount and recipient. No candidate or unavailable lookup is not evidence that a bridge is closed.',table(['Source chain','Source tx','State','Destination chain','Destination tx','Message status','Matched GNS'],rows.flatMap(r=>arr(r.messages).length?r.messages.map(m=>({...m,state:r.state})): [r]),r=>[esc(chain(r.source_chain)),txLink(r.source_chain,r.source_tx),esc(String(r.state||'').replaceAll('_',' ')),esc(chain(r.destination_chain)),txLink(r.destination_chain,r.destination_tx),esc(r.message_status),fmt(r.matched_gns,6)]));}
// Keep each completed-day volume series separate; never sum or splice providers.
function completedVolume(p){
    const w=a().free_volume_history?.venues?.gains?.windows?.[p],days=({'1d':1,'7d':7,'30d':30,'365d':365})[p];
    const v=num(w?.value);
    return days&&w?.observed_days===days&&w?.expected_days===days&&v!==null&&v>=0?v:null;
}
function reconciledVolumeCell(r){
    const value=compact(r.volume_usd), exact=r.volume_usd_exact;
    return typeof exact==='string'&&/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(exact)?`<span title="${esc('Reconciled USD: '+exact)}">${esc(value)}</span>`:esc(value);
}
// Keep derived backend-size hypotheses separate from verified explicit USD volume.
function sizeReferencePanel(chains){
    const models={size_usd:'Size already in USD',size_times_collateral_price:'Size × collateral USD price',size_times_leverage_times_collateral_price:'Size × leverage × collateral USD price'};
    const statuses={aggregate_match_unverified:'Aggregate match · unverified',ambiguous_aggregate_match:'Ambiguous models',no_aggregate_match:'No matching model',unmatched_pair_or_collateral:'Unmatched pair or collateral',no_candidate_records:'No candidate records',explicit_notional_present:'Explicit notional present',provider_total_unavailable:'Provider total unavailable',unavailable:'Activity not reconciled'};
    const rows=arr(chains).filter(r=>r?.size_reconciliation), eligible=rows.filter(r=>r.size_reconciliation.status==='aggregate_match_unverified');
    const markets=eligible.flatMap(r=>arr(r.size_reconciliation.rows).map(p=>({...p,chain:r.chain}))).filter(r=>activityValid(r.reference_usd)).sort((a,b)=>b.reference_usd-a.reference_usd);
    const collateral=eligible.flatMap(r=>arr(r.size_reconciliation.collateral_rows).map(p=>({...p,chain:r.chain}))).filter(r=>activityValid(r.reference_usd)).sort((a,b)=>b.reference_usd-a.reference_usd);
    const asset=r=>{const vs=arr(data.vaults).filter(v=>v.chain===r.chain&&v.collateral_index===r.collateral_index);return vs.length===1&&vs[0].asset_symbol?vs[0].asset_symbol+' (index '+r.collateral_index+')':'Index '+r.collateral_index;};
    const exact=v=>num(v)!==null?activityMoney(num(v)):'—';
    return '<h3>Backend size reconciliation · rolling 72h</h3><p class="sub">Experimental reference only. The backend does not document executed notional in its size field. Opens, closes, liquidations and resizes are tested; leverage-only and P&amp;L updates are excluded. A unique aggregate match does not prove event-level or resize accuracy. Never added to verified volumes or peer rankings.</p>'+
        (rows.length?table(['Network','Status','Provider total','Execution records','Excluded updates','Model'],rows,r=>{const x=r.size_reconciliation;return [esc(chain(r.chain)),esc(statuses[x.status]||x.status),exact(x.provider_volume_usd_exact),fmt(x.execution_records,0),fmt(x.excluded_update_records,0),esc(models[x.model]||'—')];}):'<p class="empty">Size reconciliation not collected. Update Monitor and publish fresh data.</p>')+
        (markets.length?'<h3>Pair volume reference · unverified</h3>'+table(['Network','Market','Asset class','Reference USD','Execution records'],markets,r=>[esc(chain(r.chain)),esc(r.pair),esc(r.asset_class||'Unclassified'),activityMoney(r.reference_usd),fmt(r.execution_records,0)]):'<p class="sub">Pair USD reference unavailable until a single complete candidate matches the provider total and all pair and collateral identities are resolved.</p>')+
        (collateral.length?'<h3>Collateral volume reference · unverified</h3>'+table(['Network','Collateral','Reference USD','Execution records'],collateral,r=>[esc(chain(r.chain)),esc(asset(r)),activityMoney(r.reference_usd),fmt(r.execution_records,0)]):'')+
        (rows.length?'<details><summary>Candidate model diagnostics</summary>'+table(['Network','Model','Candidate USD','Difference vs provider','Invalid records','Aggregate match'],rows.flatMap(r=>arr(r.size_reconciliation.models).map(m=>({...m,chain:r.chain}))),r=>[esc(chain(r.chain)),esc(models[r.model]||r.model),exact(r.candidate_usd_exact),num(r.difference_usd_exact)===null?'—':usd(num(r.difference_usd_exact)),fmt(r.invalid_records,0),yes(r.aggregate_match)])+'</details>':'');
}
// Explicit USD daily rows reconcile with a rolling provider total, not independent event audits.
function dailyExplicitVolume(r){
    if(r?.explicit_volume_status!=='provider_reconciled'||!Array.isArray(r.rows))return null;
    const seen=new Set();let sum=0, activity=0, executions=0;
    for(const p of r.rows){
        if(!p||typeof p.pair!=='string'||!Number.isSafeInteger(p.pair_index)||p.pair_index<0||!Number.isSafeInteger(p.collateral_index)||p.collateral_index<0||p.collateral_index>=256||!Number.isSafeInteger(p.activity_records)||p.activity_records<0||!Number.isSafeInteger(p.execution_records)||p.execution_records<0||p.execution_records>p.activity_records)return null;
        const key=JSON.stringify([p.pair_index,p.pair,p.collateral_index]), v=num(p.explicit_usd_exact);
        if(seen.has(key)||v===null||v<0||(p.execution_records===0&&v!==0))return null;
        seen.add(key);sum+=v;activity+=p.activity_records;executions+=p.execution_records;
    }
    return Number.isFinite(sum)&&activity===r.activity_records&&executions===r.execution_records?sum:null;
}
// A complete fixed-model estimate is useful even without aggregate agreement.
// Its provider discrepancy refers to the source 72h window, not a daily error bound.
function dailyEstimateVolume(r){
    const models=['size_usd','size_times_collateral_price','size_times_leverage_times_collateral_price'];
    const mismatch=r?.estimate, hasReference=models.includes(r?.model);
    const candidate=num(mismatch?.candidate_72h_usd_exact), provider=num(mismatch?.provider_72h_usd_exact);
    const validMismatch=mismatch?.status==='aggregate_mismatch_unverified'&&mismatch.model===models[2]&&activityValid(candidate)&&candidate>0&&activityValid(provider)&&provider>0&&candidate!==provider;
    if(!Array.isArray(r?.rows)||(!hasReference&&!validMismatch)||r.explicit_volume_status==='provider_reconciled')return null;
    const model=hasReference?r.model:mismatch.model, field=hasReference?'reference_usd_exact':'estimate_usd_exact';
    const seen=new Set();let sum=0, activity=0, executions=0;
    for(const p of r.rows){
        if(!p||typeof p.pair!=='string'||!Number.isSafeInteger(p.pair_index)||p.pair_index<0||!Number.isSafeInteger(p.collateral_index)||p.collateral_index<0||p.collateral_index>=256||!Number.isSafeInteger(p.activity_records)||p.activity_records<0||!Number.isSafeInteger(p.execution_records)||p.execution_records<0||p.execution_records>p.activity_records)return null;
        const key=JSON.stringify([p.pair_index,p.pair,p.collateral_index]),v=num(p[field]);
        if(seen.has(key)||!activityValid(v)||(p.execution_records===0&&v!==0))return null;
        seen.add(key);sum+=v;activity+=p.activity_records;executions+=p.execution_records;
    }
    if(!Number.isFinite(sum)||activity!==r.activity_records||executions!==r.execution_records)return null;
    return {model,field,sum,gap:hasReference?null:100*(candidate-provider)/provider};
}
function dailyPairVolumePanel(){
    const h=a().daily_pair_volume||{}, cutoff=String(data.observed_at||'').slice(0,10), end=Date.parse(cutoff+'T00:00:00Z'), days=Math.min(90,activityLookbackDays==='all'?90:Number(activityLookbackDays)||90), start=new Date(Number.isFinite(end)?end-days*86400000:0).toISOString().slice(0,10);
    const models={size_usd:'Size USD',size_times_collateral_price:'Size × collateral price',size_times_leverage_times_collateral_price:'Size × collateral price × leverage'};
    const rows=filtered(arr(h.days)).filter(r=>r.day>=start&&r.day<cutoff&&r.status!=='conflicting_observations'&&Number.isSafeInteger(r.activity_records)&&r.activity_records>=0&&Number.isSafeInteger(r.execution_records)&&r.execution_records>=0&&r.execution_records<=r.activity_records);
    const dates=[...new Set(rows.map(r=>r.day))].sort().reverse(), chosen=dates.includes(dailyPairDay)?dailyPairDay:'all', chosenRows=chosen==='all'?rows:rows.filter(r=>r.day===chosen);
    const groups=new Map(), byChain=new Map(), chosenByChain=new Map(), explicitByRow=new Map(rows.map(r=>[r,dailyExplicitVolume(r)])), estimateByRow=new Map(rows.map(r=>[r,dailyEstimateVolume(r)]));
    for(const r of chosenRows){if(!chosenByChain.has(r.chain))chosenByChain.set(r.chain,[]);chosenByChain.get(r.chain).push(r);}
    for(const r of rows){if(!byChain.has(r.chain))byChain.set(r.chain,[]);byChain.get(r.chain).push(r);}
    // Select a single comparable estimate model per network, prefer the fixed
    // leveraged-size hypothesis, and never sum incompatible historical models.
    const cohorts=new Map();
    for(const [c,rs] of chosenByChain){
        const estimates=rs.map(r=>estimateByRow.get(r)).filter(Boolean), fixed='size_times_leverage_times_collateral_price';
        const model=estimates.some(e=>e.model===fixed)?fixed:rs.slice().sort((a,b)=>b.day.localeCompare(a.day)).map(r=>estimateByRow.get(r)).find(Boolean)?.model;
        cohorts.set(c,{model,observed:rs.length,explicit:rs.filter(r=>explicitByRow.get(r)!==null).length,estimate:rs.filter(r=>model&&estimateByRow.get(r)?.model===model).length});
    }
    for(const r of chosenRows)for(const p of arr(r.rows)){
        if(!p||typeof p.pair!=='string'||!Number.isSafeInteger(p.pair_index)||!Number.isSafeInteger(p.collateral_index)||!Number.isSafeInteger(p.activity_records)||p.activity_records<0||!Number.isSafeInteger(p.execution_records)||p.execution_records<0)continue;
        const key=JSON.stringify([r.chain,p.pair_index,p.pair,p.collateral_index]);if(!groups.has(key))groups.set(key,{chain:r.chain,pair:p.pair,pair_index:p.pair_index,collateral_index:p.collateral_index,activity_records:0,execution_records:0,estimate:0,estimateRows:0,explicit:0,explicitRows:0});
        const g=groups.get(key), e=estimateByRow.get(r);g.activity_records+=p.activity_records;g.execution_records+=p.execution_records;
        if(e&&e.model===cohorts.get(r.chain).model){g.estimate+=num(p[e.field]);g.estimateRows++;}
        if(explicitByRow.get(r)!==null){g.explicit+=num(p.explicit_usd_exact);g.explicitRows++;}
    }
    const scopeRows=[...byChain].map(([chain,rs])=>({chain,observed:rs.length,referenceDays:rs.filter(r=>estimateByRow.get(r)!==null).length,explicitDays:rs.filter(r=>explicitByRow.get(r)!==null).length,mismatchDays:rs.filter(r=>estimateByRow.get(r)?.gap!=null).length}));
    const coverage=(value,n,total)=>activityValid(value)?activityMoney(value)+' <small>('+n+'/'+total+' observed days)</small>':'—';
    const summary=table(['Network','Observed days','Explicit USD days','Estimated USD days','72h mismatch days'],scopeRows,r=>[esc(chain(r.chain)),fmt(r.observed,0)+' / '+days,fmt(r.explicitDays,0)+' / '+days,fmt(r.referenceDays,0)+' / '+days,fmt(r.mismatchDays,0)]);
    const daily=table(['Day','Network','Activity records','Execution records','Provider-reconciled USD','USD estimate · unverified','Estimate model','Source 72h gap'],[...rows].sort((a,b)=>b.day.localeCompare(a.day)||a.chain.localeCompare(b.chain)),r=>{const e=estimateByRow.get(r);return [esc(r.day),esc(chain(r.chain)),fmt(r.activity_records,0),fmt(r.execution_records,0),activityMoney(explicitByRow.get(r)),activityMoney(e?.sum??null),esc(models[e?.model]||'—'),e?.gap!=null?esc(e.gap.toFixed(2)+'%'):e?'Aggregate match':'—'];});
    const markets=table(['Network','Market','Collateral index','Activity records','Execution records','Provider-reconciled USD','USD estimate · unverified'],[...groups.values()].sort((a,b)=>b.execution_records-a.execution_records),r=>{const c=cohorts.get(r.chain);return [esc(chain(r.chain)),esc(r.pair)+' <small>#'+esc(r.pair_index)+'</small>',fmt(r.collateral_index,0),fmt(r.activity_records,0),fmt(r.execution_records,0),coverage(r.explicitRows?r.explicit:null,c.explicit,c.observed),coverage(r.estimateRows?r.estimate:null,c.estimate,c.observed)];});
    const modelNote=[...cohorts].filter(([,c])=>c.model).map(([c,v])=>esc(chain(c))+': '+esc(models[v.model])).join(' · ');
    return panel('Daily market activity','Selected network and history lookback (maximum 90 days). Counts are observed backend records, not unique trades. Explicit USD reconciles to the same rolling provider statistics, not an independent event audit. Unverified estimates may disagree with the provider and resize semantics are unresolved. Missing days are not zero; estimates are never added to official volume.',rows.length?summary+'<h3>Market &amp; collateral · observed-day subtotal</h3><div class="filters"><label for="dailyPairDay">Day</label><select id="dailyPairDay">'+[['all','All observed days'],...dates.map(d=>[d,d])].map(([v,l])=>`<option value="${esc(v)}"${v===chosen?' selected':''}>${esc(l)}</option>`).join('')+'</select></div><p class="sub">USD subtotals include only eligible observed days (coverage shown per network); counts include all selected observed days. Estimate models: '+(modelNote||'none available')+'. See daily network history for the source 72h discrepancy, not a daily error bound. Collateral indices are historical backend labels.</p>'+markets+'<details><summary>Daily network history</summary>'+daily+'</details>':'<p class="empty">No completed daily buckets retained yet. Collect and publish Monitor v0.7.94 or later; older rolling aggregates cannot reconstruct daily market activity.</p>')+(arr(h.chains).length?'<details><summary>Latest collection diagnostics</summary>'+table(['Network','Status'],filtered(arr(h.chains)),r=>[esc(chain(r.chain)),esc(r.status)])+'</details>':'');
}
// Secondary, explicitly scoped ticker ranks. Never feed into native volume or valuation totals.
function providerPairVolumePanel(p=pairVolumePeriod, scope=selectedChain){
    const h=a().pair_volume_provider, title='Top trading pairs by volume', desc='CoinGecko perpetual market tickers, not GNS spot trading. Provider volumes are separate from official Gains totals and are not fee or revenue estimates.';
    p=['24h','7d','30d'].includes(p)?p:'24h';
    const control=`<div class="filters"><label for="pairVolumePeriod">Period</label><select id="pairVolumePeriod">${[['24h','Rolling 24h'],['7d','7 daily samples'],['30d','30 daily samples']].map(([v,l])=>`<option value="${v}"${v===p?' selected':''}>${l}</option>`).join('')}</select></div>`;
    const networks=['arbitrum','base','polygon'];
    if(h?.schema!==1)return panel(title,desc,control+'<p class="empty">CoinGecko market data not yet collected. Update the monitor and publish a new hourly snapshot.</p>');
    const current=p==='24h', hist=h.history?.periods?.[p], feed=current?h:hist, groups=arr(feed?.groups), g=scope==='all'?feed?.combined:groups.find(r=>r.chain===scope);
    const nonnegative=x=>{const n=num(x);return n!==null&&n>=0?n:null;}, total=nonnegative(g?.volume_usd);
    const candidates=arr(g?.rows), keys=new Set();let invalid=false;
    const rows=candidates.filter(r=>{
        if(!r||typeof r!=='object'){invalid=true;return false;}
        const v=nonnegative(r.volume_usd), share=nonnegative(r.share_pct), key=JSON.stringify([r.pair,r.asset_ids]);
        if(typeof r.pair!=='string'||!r.pair||r.pair.length>161||!Array.isArray(r.asset_ids)||r.asset_ids.length!==3||keys.has(key)||v===null||total===null||v>total+0.01||(total>0&&(share===null||Math.abs(share-100*v/total)>0.001))){invalid=true;return false;}
        keys.add(key);return true;
    }).sort((a,b)=>Number(b.volume_usd)-Number(a.volume_usd)||a.pair.localeCompare(b.pair));
    const valid=!invalid&&candidates.length<=20&&total!==null&&rows.length>0&&rows.reduce((s,r)=>s+Number(r.volume_usd),0)<=total+0.01;
    const networkText=scope==='all'?'Arbitrum, Base & Polygon':chain(scope);
    const caption=current?(scope==='all'?`${fmt(g?.chains_observed,0)} / 3 provider networks with eligible observations`:`${fmt(g?.eligible_tickers,0)} eligible / ${fmt(g?.returned_tickers,0)} returned tickers`):scope==='all'?`${fmt(hist?.samples_observed,0)} / ${fmt(hist?.samples_expected,0)} network-day samples`:`${fmt(g?.days_observed,0)} / ${fmt(hist?.days_expected,0)} daily samples`;
    const details=table(['Network','Eligible / returned / listed tickers','Reported USD subtotal','Official 24h USD','Provider / official','Retrieved'],arr(h.groups),r=>[esc(chain(r.chain)),fmt(r.eligible_tickers,0)+' / '+fmt(r.returned_tickers,0)+' / '+fmt(r.expected_tickers,0),compact(nonnegative(r.volume_usd)),compact(nonnegative(r.native_volume_usd)),pct(nonnegative(r.provider_native_ratio_pct)),esc(dt(r.observed_at))]);
    const label=r=>esc(r.pair)+(rows.filter(x=>x.pair===r.pair).length>1?` <small>${esc(r.asset_ids.filter(Boolean).join(' / ')||'No provider asset ID')}</small>`:'');
    const ranking=rs=>table(['Market','USD volume','Share of observed',...(current?['Observed OI','Volume / OI','Networks']:['Sample days','Networks'])],rs,r=>[label(r),compact(nonnegative(r.volume_usd)),pct(nonnegative(r.share_pct)),...(current?[compact(nonnegative(r.open_interest_usd)),nonnegative(r.volume_oi_ratio)===null?'—':fmt(r.volume_oi_ratio)+'×']: [fmt(r.sample_days,0)]),esc(arr(r.chains).map(chain).join(', '))]);
    const concentration=n=>{const v=nonnegative(g?.[n]);return valid&&total>0&&v!==null&&v<=100.00001?pct(v):'—';};
    const content=valid?kpis(kpi('Leading observed market',total>0?rows[0].pair:'—',total>0?compact(rows[0].volume_usd):'No positive observed volume'),dollarKpi('Observed ticker subtotal',total,caption),kpi('Top 5 share',concentration('top5_share_pct'),'Of eligible observed volume'),kpi('Top 10 share',concentration('top10_share_pct'),'Of eligible observed volume'))+ranking(rows.slice(0,10))+(rows.length>10?'<details><summary>Ranks 11–20</summary>'+ranking(rows.slice(10))+'</details>':''):'<p class="empty">No eligible ranking for this selection. Missing or conflicting observations are not zero.</p>';
    const leaders=arr(h.history?.daily_leaders).filter(r=>r?.scope===scope&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&typeof r.pair==='string'&&nonnegative(r.volume_usd)!==null).slice(0,p==='7d'?7:30);
    const coverageDays=!current&&h.history?.schema===2?arr(h.history.sample_coverage).filter(r=>r&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Array.isArray(r.networks)).slice(0,p==='7d'?7:30):[];
    const sampleNetworks=networks.filter(c=>scope==='all'||scope===c);
    const sampleCoverage=coverageDays.length&&sampleNetworks.length?researchDetails('trading/provider-sample-coverage','Daily sample coverage',()=>table(['Sample day',...sampleNetworks.map(chain)],coverageDays,r=>[esc(r.day),...sampleNetworks.map(c=>{const matches=r.networks.filter(n=>n?.chain===c);const n=matches[0],t=Date.parse(n?.observed_at),day=Date.parse(r.day+'T00:00:00Z');return matches.length===1&&Number.isSafeInteger(n.eligible_tickers)&&n.eligible_tickers>0&&Number.isFinite(t)&&t>=day+86400000&&t<day+86400000+900000?esc(fmt(n.eligible_tickers,0)+' tickers · '+dt(n.observed_at)):'—';})])+'<p class="sub">Missing samples are not zero volume. Each network contributes at most one retained sample per day.</p>'):'';
    const leaderHistory=leaders.length?researchDetails('trading/provider-pair-history','Daily sampled leaders',()=>table(['Sample day','Leading market','Observed volume','Share of observed','Networks sampled'],leaders,r=>[esc(r.day),esc(r.pair),compact(r.volume_usd),pct(r.share_pct),fmt(r.networks_observed,0)] )+'<p class="sub">One near-midnight rolling window per sampled network. Dates identify the preceding day; not exact calendar totals.</p>'):'';
    return panel(title,desc,control+`<p class="overview-basis">${esc(networkText)} · ${esc(current?'Rolling 24h · CoinGecko':p+' retained daily samples · CoinGecko')} · ${esc(caption)}</p>`+content+
        `<p class="sub">${esc(current?'Only reported tickers with recent trade evidence are ranked; open interest is for those observed tickers only. Last trade time does not establish provider refresh time.':'Historical totals sum one retained rolling 24h observation near each midnight boundary; timing drift and missing markets mean these are not exact calendar volumes. Missing samples are not zero.') } Shares use the observed ticker subtotal, not official volume. Provider labels and asset IDs determine grouping; no inferred aliases. MegaETH and ApeChain are not covered by this feed.</p>`+
        leaderHistory+sampleCoverage+researchDetails('trading/provider-pair-coverage','CoinGecko coverage & comparison with official Gains volume',()=>details+'<p class="sub">Comparison is available only for nearby retrieval times and fresh native statistics. This ratio does not prove equal reporting scope. Pair-level fees and revenue are not established.</p><p>'+networks.map(c=>link('https://www.coingecko.com/en/exchanges/gtrade-'+c,chain(c))).join(' · ')+'</p>'));
}
// A backend transaction association to observed fee events is not a proof of
// pair-level revenue. Keep each component separate and preserve its denominator.
function marketFeeAssociationPanel(scope=selectedChain){
    const report=a().independent_revenue, title='Observed fee components by market';
    const desc='On-chain fee events associated with unique backend execution records. Not verified pair revenue or total fees.';
    const networks=['arbitrum','base','polygon','megaeth'].filter(c=>scope==='all'||scope===c);
    const observed=Date.parse(data.observed_at), day=Number.isFinite(observed)?new Date(observed-86400000).toISOString().slice(0,10):null;
    if(report?.status!=='observed_only'||report.day_utc!==day||!networks.length)return panel(title,desc,'<p class="empty">Market fee association unavailable for this selection. No missing amount is assumed zero.</p>');
    const count=x=>Number.isSafeInteger(x)&&x>=0, money=x=>observedFeeAmount(x), near=(x,y)=>Math.abs(x-y)<=Math.max(1e-8,Math.abs(y)*1e-12);
    const kinds=['governance','gns_otc','vault','referral','trigger','borrowing'];
    const groups=[];
    for(const c of networks){
        const source=report.chains?.[c], doc=source?.market_fee_association;
        if(doc?.schema!==1||doc.status!=='transaction_associated_only'||doc.day_utc!==day||!Array.isArray(doc.rows)||doc.rows.length>5000||
            ![doc.backend_day_records,doc.eligible_backend_records,doc.ambiguous_transaction_records].every(count)||doc.backend_day_records>150000||doc.eligible_backend_records+doc.ambiguous_transaction_records>doc.backend_day_records)continue;
        if(doc.rows.some(r=>!kinds.includes(r?.component)))continue;
        const entries=[];let valid=true;const names=new Map(), indexes=new Map();
        for(const k of kinds){
            const summary=doc.components?.[k], cov=source.component_coverage?.[k], rows=doc.rows.filter(r=>r.component===k), seen=new Set();
            if(!summary||!cov||![summary.observed_events,summary.valued_events,summary.matched_events,summary.matched_valued_events].every(count)||
                summary.observed_events!==cov.observed_events||summary.valued_events!==cov.valued_events||summary.matched_events>summary.observed_events||summary.valued_events>summary.observed_events||summary.matched_valued_events>Math.min(summary.matched_events,summary.valued_events)||summary.valued_events-summary.matched_valued_events>summary.observed_events-summary.matched_events){valid=false;break;}
            const reasons=summary.unmatched_reasons,keys=['missing_event_identity','no_unique_backend_match','timestamp_or_trade_mismatch'];
            if(!reasons||!keys.every(key=>count(reasons[key]))||keys.reduce((s,key)=>s+reasons[key],0)!==summary.observed_events-summary.matched_events){valid=false;break;}
            let matched=0,valued=0,subtotal=0;const ranked=[];
            for(const r of rows){
                const v=money(r.usd_exact), i=r.pair_index, p=r.pair;
                if(!count(i)||i>=100000||seen.has(i)||typeof p!=='string'||!/^([A-Za-z0-9_.-]{1,64})\/([A-Za-z0-9_.-]{1,64})$/.test(p)||
                   (names.has(i)&&names.get(i)!==p)||(indexes.has(p)&&indexes.get(p)!==i)||!count(r.matched_events)||r.matched_events===0||!count(r.valued_events)||r.valued_events>r.matched_events||
                   (r.valued_events>0?v===null:r.usd_exact!==null)){valid=false;break;}
                seen.add(i);names.set(i,p);indexes.set(p,i);matched+=r.matched_events;valued+=r.valued_events;subtotal+=v??0;
                if(v!==null)ranked.push({...r,chain:c,amount:v});
            }
            const total=money(summary.observed_usd_exact), sourceTotal=money(source.observed_components_usd?.[k]), associated=money(summary.associated_usd_exact);
            if(!valid||matched!==summary.matched_events||valued!==summary.matched_valued_events||!Number.isFinite(subtotal)||
                (valued>0?(associated===null||!near(subtotal,associated)||total===null||associated>total+Math.max(1e-8,total*1e-12)):summary.associated_usd_exact!==null)||
                (total===null?sourceTotal!==null:sourceTotal===null||!near(total,sourceTotal))||
                (summary.valued_events>0&&total===null)||(valued>0&&valued===summary.valued_events&&!near(subtotal,total))){valid=false;break;}
            entries.push({chain:c,component:k,summary,total,associated,ranked});
        }
        if(valid)groups.push({chain:c,doc,entries,block:source.block_coverage||'unknown',timestamp:source.timestamp_coverage||'unknown_or_partial'});
    }
    const entries=groups.flatMap(g=>g.entries), sorted=k=>entries.filter(r=>r.component===k).flatMap(r=>r.ranked).sort((a,b)=>b.amount-a.amount||a.chain.localeCompare(b.chain)||a.pair.localeCompare(b.pair));
    const ranking=k=>{const rows=sorted(k);return rows.length?table(['Network','Market','Associated USD','Valued / matched events'],rows.slice(0,10),r=>[esc(chain(r.chain)),esc(r.pair),activityMoney(r.amount),fmt(r.valued_events,0)+' / '+fmt(r.matched_events,0)]):'<p class="empty">No eligible USD-valued market association for this component.</p>';};
    const coverage=table(['Network','Associated / dated governance events','USD-valued associated events','Associated governance USD','All observed governance USD','Block / time coverage'],networks,c=>{const e=entries.find(r=>r.chain===c&&r.component==='governance'),g=groups.find(r=>r.chain===c);return [esc(chain(c)),e?fmt(e.summary.matched_events,0)+' / '+fmt(e.summary.observed_events,0):'—',e?fmt(e.summary.matched_valued_events,0)+' / '+fmt(e.summary.matched_events,0):'—',activityMoney(e?.associated),activityMoney(e?.total),g?esc(g.block+' / '+g.timestamp):'Unavailable'];});
    const recovery=g=>{const r=g.doc.recovery;return r&&['budget','candidates_examined','receipt_attempts','transactions_recovered','events_recovered','failed_attempts'].every(k=>count(r[k]))&&r.budget<=20&&r.receipt_attempts<=Math.min(r.budget,r.candidates_examined)&&r.transactions_recovered+r.failed_attempts===r.receipt_attempts&&r.events_recovered>=r.transactions_recovered?r:null;};
    const other=()=>kinds.slice(1).map(k=>'<h4>'+esc(FEE_COMPONENT_LABELS[k])+'</h4>'+ranking(k)).join('')+table(['Network','Component','Missing event identity','No unique match','Time / trade mismatch'],entries,r=>[esc(chain(r.chain)),esc(FEE_COMPONENT_LABELS[r.component]),...['missing_event_identity','no_unique_backend_match','timestamp_or_trade_mismatch'].map(key=>fmt(r.summary.unmatched_reasons[key],0))])+'<h4>Association recovery</h4>'+table(['Network','Eligible / day backend records','Ambiguous transaction records','Receipts recovered / attempted','Recovered event keys'],groups,g=>{const r=recovery(g);return [esc(chain(g.chain)),fmt(g.doc.eligible_backend_records,0)+' / '+fmt(g.doc.backend_day_records,0),fmt(g.doc.ambiguous_transaction_records,0),r?fmt(r.transactions_recovered,0)+' / '+fmt(r.receipt_attempts,0):'—',r?fmt(r.events_recovered,0):'—'];})+'<p class="sub">Recovered event keys are identity evidence only; they need not have matching backend records or historical USD prices.</p>';
    if(!groups.length)return panel(title,desc,'<p class="empty">No validated market association report for '+esc(day)+'. New hourly fee-event observations and receipt recovery may establish coverage. Missing amounts are not zero.</p>');
    return panel(title,desc,'<p class="overview-basis">'+esc(day)+' UTC · '+groups.length+' / '+networks.length+' networks with validated association reports · '+esc(dt(report.snapshot_at))+'</p><h4>Governance fee charges — top observed markets</h4>'+ranking('governance')+coverage+
        '<p class="sub">Only observed, historically valued governance charges are ranked; network-market rows stay separate. Newly indexed events require matching transaction, trader, collateral and exact second (borrowing also requires trade index). Earlier indexed events may lack keys; bounded receipt recovery can restore them. Complete event and market attribution is not established. ApeChain excluded. Components may overlap; never add them as total fees or revenue.</p>'+researchDetails('trading/market-fee-components','Other observed components & unmatched-event diagnostics',other));
}
// Candidate model diagnostics: never contribute to official rankings or financial totals.
function resizeDiagnosticPanel(scope=selectedChain){
    const labels={opened:'Opened',closed:'Closed',liquidated:'Liquidated',size_increase:'Size increase',size_decrease:'Size decrease'},models={size_price_leverage:'Size × price × leverage',resize_collateral_delta:'Resize collateral-delta hypothesis'};
    const nonnegative=x=>{const n=num(x);return n!==null&&n>=0?n:null;},count=x=>Number.isSafeInteger(x)&&x>=0;
    const entries=[];
    for(const r of arr(a().granular_volume?.chains)){
        if(scope!=='all'&&r.chain!==scope)continue;
        const d=r.resize_diagnostics;if(d?.schema!==1||d.status!=='candidate_diagnostics')continue;
        const total=nonnegative(r.stats?.volume_usd_exact??r.stats?.volume_usd),official=nonnegative(d.provider_volume_usd_exact),groups=arr(d.groups),seen=new Set();
        if(total===null||official===null||Math.abs(total-official)>Math.max(.01,total*1e-9)||!count(r.stats?.trades)||!count(d.unknown_action_records)||!count(d.excluded_update_records)||groups.length>5)continue;
        let invalid=false,execution=0;
        for(const g of groups){
            if(!g||!Object.hasOwn(labels,g.action)||seen.has(g.action)||!count(g.records)||!g.records||!count(g.baseline_valid)||!count(g.delta_model_valid)||g.baseline_valid>g.records||g.delta_model_valid>g.records){invalid=true;break;}
            seen.add(g.action);execution+=g.records;
            const resize=g.action.startsWith('size_'),fields=['valid_resize_delta','missing_resize_delta','invalid_resize_delta','leverage_delta_present'];
            if(!fields.every(k=>count(g[k])&&g[k]<=g.records)||g.valid_resize_delta+g.missing_resize_delta+g.invalid_resize_delta!==(resize?g.records:0)||(!resize&&g.leverage_delta_present!==0)|| (resize&&g.delta_model_valid>g.valid_resize_delta)){invalid=true;break;}
            for(const [coverage,amount] of [['baseline_valid','baseline_usd_exact'],['delta_model_valid','delta_model_usd_exact']]){
                if(g[coverage]===g.records?nonnegative(g[amount])===null:g[amount]!=null){invalid=true;break;}
            }
        }
        if(invalid||execution+d.unknown_action_records+d.excluded_update_records!==r.stats.trades)continue;
        const candidate=[];
        for(const [model,coverage,amount] of [['size_price_leverage','baseline_valid','baseline_usd_exact'],['resize_collateral_delta','delta_model_valid','delta_model_usd_exact']]){
            const valid=groups.reduce((n,g)=>n+g[coverage],0),eligible=execution>0&&valid===execution&&d.unknown_action_records===0;
            const value=eligible?groups.reduce((n,g)=>n+nonnegative(g[amount]),0):null;
            const m=arr(d.models).filter(x=>x?.model===model);
            if(m.length!==1||m[0].valid_records!==valid||m[0].execution_records!==execution){invalid=true;break;}
            if(eligible){const retained=nonnegative(m[0].candidate_usd_exact),diff=num(m[0].difference_usd_exact);if(retained===null||diff===null||!Number.isFinite(value)||Math.abs(value-retained)>Math.max(.01,value*1e-9)||Math.abs(diff-(value-total))>Math.max(.01,value*1e-9,total*1e-9)){invalid=true;break;}}
            else if(m[0].candidate_usd_exact!=null||m[0].difference_usd_exact!=null){invalid=true;break;}
            candidate.push({model,valid,execution,value,delta:value===null?null:value-total});
        }
        if(!invalid)entries.push({chain:r.chain,groups,candidate,unknown:d.unknown_action_records,excluded:d.excluded_update_records});
    }
    if(!entries.length)return '<p class="sub">No eligible execution-action diagnostic yet. Missing or conflicting observations are not zero.</p>';
    return '<p class="sub">Experimental comparison only: both models use reported size × collateral price × leverage except that the alternative substitutes the magnitude of signed collateral delta on increases and decreases. Non-execution updates are excluded. Neither formula establishes event-level volume; aggregate agreement is not proof.</p>'+table(['Network','Hypothesis','Valid / execution records','Candidate USD','Difference vs official'],entries.flatMap(r=>r.candidate.map(c=>({...c,chain:r.chain}))),r=>[esc(chain(r.chain)),esc(models[r.model]),fmt(r.valid,0)+' / '+fmt(r.execution,0),activityMoney(r.value),r.delta===null?'—':usd(r.delta)])+table(['Network','Action','Records','Size hypothesis','Delta hypothesis','Valid / missing / invalid resize delta','Leverage delta present'],entries.flatMap(r=>r.groups.map(g=>({...g,chain:r.chain}))),g=>[esc(chain(g.chain)),esc(labels[g.action]),fmt(g.records,0),activityMoney(g.baseline_usd_exact),activityMoney(g.delta_model_usd_exact),g.action.startsWith('size_')?[g.valid_resize_delta,g.missing_resize_delta,g.invalid_resize_delta].map(n=>fmt(n,0)).join(' / '):'—',g.action.startsWith('size_')?fmt(g.leverage_delta_present,0):'—'])+table(['Network','Excluded non-execution updates','Unknown action records'],entries,r=>[esc(chain(r.chain)),fmt(r.excluded,0),fmt(r.unknown,0)])+'<p class="sub">A missing, zero or wrong-sign resize delta withholds the alternative for that action. No fees or revenue are assigned to markets using either hypothesis.</p>';
}
// A compact same-window native evidence check; never compare 72h totals with 24h tickers.
function nativePairReconciliationPanel(scope=selectedChain){
    const all=arr(a().granular_volume?.chains), networks=['arbitrum','base','polygon','megaeth','apechain'].filter(c=>scope==='all'||scope===c);
    const nonnegative=x=>{const n=num(x);return n!==null&&n>=0?n:null;};
    const rows=networks.map(c=>{
        const found=all.filter(r=>r?.chain===c), r=found.length===1?found[0]:{}, stats=r.stats||{}, total=nonnegative(stats.volume_usd_exact??stats.volume_usd), count=stats.trades;
        const records=arr(r.rows), seen=new Set();let sum=0,n=0,valid=total!==null&&Number.isSafeInteger(count)&&count>=0;
        for(const p of records){
            const v=nonnegative(p?.volume_usd_exact??p?.volume_usd),key=p?.pair_index;
            if(!Number.isSafeInteger(key)||key<0||seen.has(key)||typeof p?.pair!=='string'||!p.pair||v===null||!Number.isSafeInteger(p.trades)||p.trades<0){valid=false;break;}
            seen.add(key);sum+=v;n+=p.trades;
        }
        valid=valid&&Number.isFinite(sum)&&Math.abs(sum-total)<=Math.max(.01,total*1e-9)&&n===count&&((r.status==='reconciled'&&records.length>0)||(r.status==='empty_reconciled'&&records.length===0&&total===0&&count===0));
        const modelNames={size_usd:'Size in USD',size_times_collateral_price:'Size × price',size_times_leverage_times_collateral_price:'Size × price × leverage'};
        const models=arr(r.size_reconciliation?.models).filter(m=>modelNames[m?.model]&&nonnegative(m.candidate_usd_exact)!==null&&total!==null).map(m=>({name:modelNames[m.model],candidate:nonnegative(m.candidate_usd_exact),delta:nonnegative(m.candidate_usd_exact)-total})).sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
        return {chain:c,total,status:valid?'Provider-reconciled':r.status==='reconciled'?'Invalid retained ranking':r.named_reconciliation_status==='explicit_notional_missing'?'Explicit USD absent':r.status||'Not collected',ranked:valid?records.map(p=>({...p,chain:c,amount:nonnegative(p.volume_usd_exact??p.volume_usd)})):[],model:models[0]};
    });
    const rank=rows.flatMap(r=>r.ranked).sort((a,b)=>b.amount-a.amount||a.chain.localeCompare(b.chain)||a.pair.localeCompare(b.pair)).slice(0,10);
    const lead=rank.length?table(['Network','Market','72h USD','Records'],rank,r=>[esc(chain(r.chain)),esc(r.pair),activityMoney(r.amount),fmt(r.trades,0)]):'<p class="empty">No eligible native USD pair ranking for this selection.</p>';
    return '<p class="sub">Official 72h observations only. Ranked network-market rows are not combined across networks; no size-derived candidate is promoted. Candidate differences diagnose a model, not missing funds or revenue.</p>'+lead+table(['Network','72h official','Native pair status','Closest size hypothesis','Candidate difference'],rows,r=>[esc(chain(r.chain)),activityMoney(r.total),esc(r.status.replaceAll('_',' ')),esc(r.model?.name||'—'),r.model?usd(r.model.delta):'—'])+researchDetails('trading/native-resize-diagnostics','Execution-action and resize diagnostics',()=>resizeDiagnosticPanel(scope))+'<p class="sub">Same-provider reconciliation is not independent event-level verification. Pair-specific fee and revenue fields are unavailable unless separately verified.</p>';
}
function nativeGranularVolume(){
    const data=a().granular_volume||{}, rows=arr(data.chains), native=arr(a().native_volume), ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326,apechain:33139}, windows=['24h','48h','72h'];
    const api=(c,w,stats)=>'https://backend-global.gains.trade/api/trading-history/'+w+(stats?'/stats':'')+'?chainId='+ids[c];
    const graph='https://thegraph.com/explorer/subgraphs/EJeTLXXHku65Xa1UFtHNFdQfiEPKAcrc9qGCruEU4WMr?chain=arbitrum-one&view=Query';
    const find=(c,w)=>native.find(r=>r.chain===c&&r.window===w&&r.source===api(c,w,true));
    const value=(c,w)=>{const r=find(c,w);return r?.volume_usd==null?'—':compact(r.volume_usd);};
    const stamp=r=>{const t=num(r?.updated_at_raw);return t!==null&&t>0&&t<8e15?dt(new Date(t>=1e12?t:t*1000).toISOString()):'—';};
    const pairs=rows.flatMap(r=>arr(r.rows).map(p=>({...p,chain:r.chain}))).sort((a,b)=>b.volume_usd-a.volume_usd);
    const classes=rows.flatMap(r=>arr(r.classes).map(p=>({...p,chain:r.chain}))).sort((a,b)=>b.volume_usd-a.volume_usd);
    return panel('Native Gains trading volume by market','Official rolling windows overlap; never add them. Pair and asset-class breakdowns are shown only when explicit USD trade records reconcile with stable 72h aggregate statistics. Asset class is current documented classification, not a historical classification.',
      table(['Chain','24h volume','48h volume','72h volume','72h source update'],Object.keys(ids),c=>[esc(chain(c)),...windows.map(w=>value(c,w)),esc(stamp(find(c,'72h')))])+
      (pairs.length?table(['Chain','Pair','Asset class','72h volume','Reported records'],pairs,r=>[esc(chain(r.chain)),esc(r.pair||'Index '+r.pair_index),esc(r.asset_class),reconciledVolumeCell(r),fmt(r.trades,0)]):'<p class="sub">Pair and asset-class breakdown unavailable: raw trade records have not been reconciled. See <a href="#sources">Sources &amp; coverage</a>.</p>')+
      (classes.length?table(['Chain','Asset class','72h volume'],classes,r=>[esc(chain(r.chain)),esc(r.asset_class),reconciledVolumeCell(r)]):'')+
      sizeReferencePanel(rows)+'<p class="sub"><a href="#sources">Volume sources &amp; reconciliation</a></p>');
}
function volumeEvidence(){
    const sources=a().volume_sources||{},pages=arr(sources.pages),n=arr(a().native_volume).filter(r=>r.window==='24h'),archive=arr(a().native_volume_history?.days),own=arr(a().free_volume_history?.venues?.gains?.days).map(([day,v])=>({day,v:num(v)})).filter(r=>r.v!==null&&r.v>=0).sort((a,b)=>a.day.localeCompare(b.day));
    let total=0;const cumulative=own.map(r=>({...r,subtotal:total+=r.v}));
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326,apechain:33139},api=c=>'https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+ids[c];
    return panel('Volume sources & reconciliation','Native Gains rolling 24-hour data is primary for current activity. Public lifetime counters are rounded and can have different historical scopes. OpenChainBench completed days are separate; never add providers or sum overlapping rolling windows.',
        table(['Provider / scope','Lifetime volume','Reported 24h','Reported 7d','Reported 30d','Retrieved','Status / source'],['gains','defillama'].map(provider=>({provider,...pages.find(r=>r.provider===provider)})),r=>[esc(r.provider==='gains'?'Official Gains website':'DeFiLlama public page'),compact(r.values?.all?.value_usd),compact(r.values?.['24h']?.value_usd),compact(r.values?.['7d']?.value_usd),compact(r.values?.['30d']?.value_usd),esc(dt(r.observed_at)),esc(r.status||'Not collected')+' · '+link(r.provider==='gains'?'https://gains.trade/':'https://defillama.com/protocol/gains-network?groupBy=cumulative','Verify')])+
        `<p class="sub">DeFiLlama API lifetime: ${esc(compact(sources.defillama_api_lifetime_usd))} · ${link('https://defillama.com/protocol/gains-network','Verify protocol')} · ${link('https://github.com/GainsNetwork-org/gtrade-stats-subgraph','Official subgraph source')}</p>`+
        table(['Chain','Rolling 24h volume','Reported trades','API observation','Source'],Object.keys(ids),c=>{const r=n.find(r=>r.chain===c),t=num(r?.updated_at_raw);return [esc(chain(c)),compact(r?.volume_usd),fmt(r?.trades,0),esc(t===null?'—':dt(new Date(t>=1e12?t:t*1000).toISOString())),link(api(c),'Verify JSON')];})+
        `<p class="sub">Archive: ${archive.length} complete daily-sampled rolling observations. OpenChainBench subtotal: ${esc(compact(own.length?total:null))} across ${own.length} observed UTC days; not lifetime. ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','Daily history JSON')}</p>`)+
        chartGroup(chart('Native rolling 24h volume — daily samples',archive,'volume_usd'),chart('Native rolling 24h trades — daily samples',archive,'trades',v=>fmt(v,0)),...Object.keys(ids).filter(c=>c!=='apechain').map(c=>chart(chain(c)+' native rolling 24h volume',archive,r=>r.chains?.find(x=>x.chain===c)?.volume_usd)),chart('OpenChainBench completed-day volume',own,'v'),chart('OpenChainBench cumulative observed subtotal (not lifetime)',cumulative,'subtotal'));
}
// Lifetime and reported 30d are provider counters, not sums of retained days.
const gainsFinancialPage='https://defillama.com/protocol/gains-network';
function financialApi(slug,field){
    const kind={fees:'dailyFees',revenue:'dailyRevenue',holder_revenue:'dailyHoldersRevenue'}[field];
    return kind&&typeof slug==='string'&&/^[a-z0-9-]+$/.test(slug)?'https://api.llama.fi/summary/fees/'+slug+'?dataType='+kind:null;
}
function lifetimeFinancialKpi(g,field,label){
    const v=num(g[field+'_all']);
    return kpi(label,compact(v),'DeFiLlama · totalAllTime','Source-reported cumulative USD total, not a sum of the retained daily series. May include the partial current day. Snapshot '+dt(data.observed_at)+'. '+(v===null?'No validated value in this snapshot.':'Archived exact value: '+usd(v)+'.')+' Live source may have changed.',null,true,[[financialApi('gains-network',field),'DeFiLlama JSON'],[gainsFinancialPage,'Protocol page']]);
}
// A provider total30d reference is never a completed-calendar multiple or a ranking input.
function reported30dMultiple(r,field){
    const cap=num(r.market_cap),flow=num(r['reported_'+field+'_30d']);
    if(!['fees','revenue'].includes(field)||r.valuation_scope_eligible!==true||!(cap>0)||!(flow>0))return null;
    return safeRatio(cap,flow,30/365);
}
function reportedFinancialComparison(rows){
    return panel('Provider-reported 30-day financials','DeFiLlama total30d counters are separate from sums of 30 completed UTC days. Reference multiples use market cap divided by annualized reported totals; not used in rankings or to fill gaps. Parent and product scopes can overlap.',table(['Protocol','Reported fees','Reported revenue','Reference P / fees','Reference P / revenue',captureLabel,'Verify source'],rows,r=>[marketLabel(r),compact(r.reported_fees_30d),compact(r.reported_revenue_30d),mul(reported30dMultiple(r,'fees')),mul(reported30dMultiple(r,'revenue')),captureCell(revenueCapture(r,'30d',true)),[num(r.reported_fees_30d)!==null?link(financialApi(r.protocol,'fees'),'Fees JSON'):'',num(r.reported_revenue_30d)!==null?link(financialApi(r.protocol,'revenue'),'Revenue JSON'):''].filter(Boolean).join(' · ')||'—'])+`<p class="sub">Snapshot: ${esc(dt(data.observed_at))}. Live API values may have changed. A dash means no validated observation, not zero.</p>`);
}
function protocolTotals(includeEvidence=true){
    const g=gains(),n=nativeVolume(),h=a().free_volume_history||{},pages=arr(a().volume_sources?.pages),official=pages.find(r=>r.provider==='gains'),llama=pages.find(r=>r.provider==='defillama'),periods=['1d','7d','30d','365d','all'],fields=[['Trading volume — OpenChainBench','ocb'],['Trading volume — DeFiLlama','volume'],['Trading fees','fees'],['Protocol revenue','revenue'],['Verified holder revenue','holder_revenue'],[captureLabel,'capture']];
    const end=h.end_exclusive_utc,parsed=Date.parse(end),last=Number.isFinite(parsed)?new Date(parsed-86400000).toISOString().slice(0,10):'Unavailable';
    return panel('Gains trade totals by period','Completed UTC days are distinct from rolling 24 hours. OpenChainBench and DeFiLlama can use different historical scopes; do not add their figures. Lifetime volume is only a provider-reported cumulative total. Missing values are not zero. Revenue as % of reported fees is period revenue divided by period fees, not profit margin.',
        kpis(kpi('Gains reported lifetime volume',compact(official?.values?.all?.value_usd),'Official website · rounded'),kpi('DeFiLlama lifetime volume',compact(g.volume_all??llama?.values?.all?.value_usd),'API or rounded public page'),lifetimeFinancialKpi(g,'fees','Lifetime fees'),lifetimeFinancialKpi(g,'revenue','Lifetime revenue'),kpi('Rolling 24h volume',compact(n.volume_usd),'Gains API · '+n.covered_chains+'/4 chains'),kpi('Last completed day volume',compact(completedVolume('1d')),'OpenChainBench · '+last))+
        table(['Metric','Day','Week','Month (completed)','Year','Lifetime','Provider 30d'],fields,([label,field])=>[esc(label)+(['fees','revenue'].includes(field)?' · '+link(financialApi('gains-network',field),'JSON'):field==='capture'?' '+info(captureHelp):''),...periods.map(p=>field==='capture'?captureCell(revenueCapture(g,p)):field==='ocb'?compact(completedVolume(p)):compact(g[field+'_'+p])),field==='capture'?captureCell(revenueCapture(g,'30d',true)):['fees','revenue'].includes(field)?compact(g['reported_'+field+'_30d']):'—'])+
        `<p class="sub">Fees and revenue: ${link(gainsFinancialPage,'DeFiLlama Gains Network')} · ${link(financialApi('gains-network','fees'),'Fees API')} · ${link(financialApi('gains-network','revenue'),'Revenue API')} · Snapshot ${esc(dt(data.observed_at))}. Lifetime uses totalAllTime; Provider 30d uses total30d, not the completed-day sum. Live links may show newer values.</p>`+
        `<p class="sub">OpenChainBench last completed day: ${esc(last)} · ${link('https://openchainbench.com/benchmarks/perp-daily-volume','Volume methodology')} · ${link('https://kv.openchainbench.com/aggregate/perp-volume/history.json','Daily volume data')} · ${link('https://defillama.com/protocol/gains-network?groupBy=cumulative','DeFiLlama cumulative totals')} · ${link('https://gains.trade/','Official Gains lifetime volume')} · ${link('https://gains.trade/stats/trades/24h','Native 24h stats')}</p>`)+(includeEvidence?volumeEvidence()+nativeGranularVolume():'');
}
function operatingSubtotal(){
    const rows=arr(a().operating_wallet?.chains), expected=arr(data.chains).map(r=>r.chain);
    if(!expected.length||rows.length!==expected.length||!expected.every(c=>rows.some(r=>r.chain===c&&r.collected&&arr(r.tokens).length)))return null;
    const tokens=rows.flatMap(r=>arr(r.tokens));
    if(tokens.some(t=>num(t.amount)===null||num(t.usd)===null))return null;
    return sum(...tokens.map(t=>t.usd));
}
// A priced subset is not a complete wallet valuation. Preserve the strict historical subtotal.
function operatingPricedEvidence(){
    const rows=arr(a().operating_wallet?.chains), chains=arr(data.chains), w=addressKey(a().operating_wallet?.address);
    if(!w||!chains.length||rows.length!==chains.length||!chains.every(c=>{const rs=rows.filter(r=>r.chain===c.chain);return rs.length===1&&rs[0].collected&&addressKey(rs[0].address)===w&&addressKey(c.configured_treasury)&&addressKey(c.configured_treasury)!==w&&num(c.block)!==null&&num(rs[0].block)===num(c.block)&&arr(rs[0].tokens).length;}))return {usd:null,missing:[],complete:false};
    const tokens=rows.flatMap(r=>arr(r.tokens).map(t=>({...t,chain:r.chain})));
    const valid=t=>num(t.amount)!==null&&num(t.amount)>=0&&num(t.usd)!==null&&num(t.usd)>=0;
    const priced=tokens.filter(valid),missing=tokens.filter(t=>!valid(t)).map(t=>({chain:t.chain,symbol:t.symbol||'Unknown token',amount:t.amount}));
    return {usd:priced.length?sum(...priced.map(t=>t.usd)):null,missing,complete:missing.length===0};
}
// Composition of the existing gross asset scope, not additional assets. Match GNS by chain contract, never ticker alone.
function ownGnsComposition(){
    const cs=arr(data.chains), address=v=>String(v||'').match(/0x[0-9a-f]{40}$/i)?.[0].toLowerCase(), canonical=new Map(cs.map(c=>[c.chain,address(c.token||c.supply?.token)])), isGns=(c,t)=>!!canonical.get(c)&&canonical.get(c)===address(t), complete=cs.length>0&&cs.every(c=>canonical.get(c.chain));
    const wallet=arr(data.wallet_tokens).filter(r=>isGns(r.chain,r.token)), dex=arr(data.dex_positions).flatMap(r=>arr(r.tokens).filter(t=>isGns(r.chain,t.token)).map(t=>({...t,chain:r.chain}))), fees=arr(data.governance_fees).filter(r=>isGns(r.chain,r.token)), vaults=arr(data.vaults).filter(v=>!unknownOC(v)&&isGns(v.chain,v.asset)), operating=arr(a().operating_wallet?.chains).flatMap(r=>arr(r.tokens).filter(t=>isGns(r.chain,t.token)).map(t=>({...t,chain:r.chain}))), allChains=rs=>complete&&cs.every(c=>rs.some(r=>r.chain===c.chain));
    const row=(label,rs,units,mark,ok)=>({label,units:ok?sum(...rs.map(units)):null,usd:ok?sum(...rs.map(mark)):null});
    const rows=[row('DAO / configured wallet holdings',wallet,r=>r.amount,r=>r.usd,allChains(wallet)),row('DEX principal',dex,r=>r.principal,r=>r.principal_usd,complete&&Array.isArray(data.dex_positions)&&num(s().dex_principal_usd)!==null&&data.dex_positions.every(r=>arr(r.tokens).length)),row('DEX collectibles',dex,r=>r.collectible,r=>r.collectible_usd,complete&&Array.isArray(data.dex_positions)&&num(s().dex_collectible_usd)!==null&&data.dex_positions.every(r=>arr(r.tokens).length)),row('Pending governance fees',fees,r=>r.pending,r=>r.usd,complete&&fees.length>0&&num(s().pending_gov_usd)!==null),row('Estimated protocol-owned vault OC',vaults,r=>{let n=netOCUnits(r);return n===null?null:Math.max(0,n)},vaultOC,complete&&vaults.length>0&&num(assetsOC().oc)!==null)];
    const evidence=operatingGnsEvidence(), op=row('Operating wallet',operating,r=>r.amount,r=>r.usd,allChains(operating)&&evidence.expected>0&&evidence.reads===evidence.expected), total={is_total:true,label:'Excluding operating wallet',units:sum(...rows.map(r=>r.units)),usd:sum(...rows.map(r=>r.usd))};
    return {rows,op,total,combined:{is_total:true,label:'Total including operating wallet',units:sum(total.units,op.units),usd:sum(total.usd,op.usd)}};
}
// Distinguish an empty NFT from a missing range. Liquidity is uint128, not a JS float.
function polRawLiquidity(p){
    const parse=v=>typeof v==='string'&&/^\d{1,39}$/.test(v)&&BigInt(v)<(1n<<128n)?BigInt(v):null;
    const modern=Object.hasOwn(p,'liquidity_raw'),legacy=p.price_range?.liquidity,raw=parse(modern?p.liquidity_raw:legacy);
    if(modern&&(raw===null||p.liquidity_status!==(raw===0n?'empty':'funded')||legacy!=null&&parse(legacy)!==raw))return null;
    return raw;
}
function polPositionRange(p){
    const raw=polRawLiquidity(p),range=p.price_range?.range_status;
    if(raw===0n)return 'empty';
    return ['in_range','below_range','above_range','out_of_range'].includes(range)?range:'unknown';
}
// Do not accept two reported zeros as proof of empty liquidity without a raw read.
function polPrincipalConsistent(p){
    const amounts=arr(p.tokens).map(t=>num(t.principal)),raw=polRawLiquidity(p);
    if(raw===0n)return amounts.length===2&&amounts.every(v=>v===0);
    if(Object.hasOwn(p,'liquidity_raw')&&p.liquidity_raw!==null&&raw===null)return false;
    return !(amounts.length===2&&amounts.every(v=>v===0)&&raw===null);
}
// Configured treasury scope only: do not add pool custody or user vault balances.
// A count of identified positions cannot establish coverage of unconfigured managers.
function polManagerScope(d,validatedRows){
    return arr(d.chains).map(c=>{
        const managers=c.dex_managers,rows=validatedRows.filter(r=>r.position.chain===c.chain),counts=new Map();
        for(const r of rows){const key=addressKey(r.position.manager);counts.set(key,(counts.get(key)||0)+1);}
        if(!Array.isArray(managers))return {chain:c.chain,status:'unknown',managers:null,positions:rows.length};
        if(!managers.length)return {chain:c.chain,status:'unobserved',managers:0,positions:rows.length};
        const seen=new Set();let valid=true;
        for(const m of managers){const key=addressKey(m?.manager);if(!key||seen.has(key)||m.complete!==true||!Number.isSafeInteger(m.count)||m.count<0||m.count!==(counts.get(key)||0))valid=false;seen.add(key);}
        if([...counts.keys()].some(k=>!seen.has(k)))valid=false;
        return {chain:c.chain,status:valid?'read':'partial',managers:managers.length,positions:rows.length};
    });
}
// Published manager diagnostics are counts of all LP NFTs, not GNS-only inventory.
function polManagerDiagnostics(d=data){
    const count=v=>Number.isSafeInteger(v)&&v>=0;
    const rows=arr(d.chains).flatMap(c=>arr(c.dex_managers).map(m=>({chain:c.chain,m})));
    const identities=rows.map(({chain,m})=>[chain,addressKey(m?.owner),addressKey(m?.manager)].join('/'));
    return rows.map(({chain,m},i)=>{
        const x=m?.liquidity_coverage,owner=addressKey(m?.owner),manager=addressKey(m?.manager);
        const valid=!!(x&&owner&&manager&&identities.filter(k=>k===identities[i]).length===1&&
            ['observed','empty','funded','unavailable','duplicate_rows','invalid_id_rows'].every(k=>count(x[k]))&&
            (x.expected===null?x.missing===null:count(x.expected)&&x.expected===m.count&&count(x.missing)&&x.missing===Math.max(0,x.expected-x.observed))&&
            x.empty+x.funded+x.unavailable===x.observed&&typeof x.complete==='boolean'&&x.complete===m.complete&&
            (!x.complete||(x.expected===x.observed&&x.unavailable===0&&x.duplicate_rows===0&&x.invalid_id_rows===0)));
        return {chain,owner,manager,dex:m?.dex,status:valid?(x.complete?'Complete':'Partial'):(x?'Invalid evidence':'Not published'),coverage:valid?x:null};
    });
}
function polManagerDiagnosticsPanel(d=data){
    const rows=polManagerDiagnostics(d),valid=rows.filter(r=>r.coverage);
    if(!valid.length)return '<p class="sub">Detailed LP NFT read counts unavailable in this publication. Missing diagnostics are not zero.</p>';
    const show=v=>v==null?'—':fmt(v,0);
    return '<p class="sub">Detailed NFT evidence: '+valid.length+'/'+rows.length+' configured owner/manager rows. Counts include non-GNS NFTs; funded does not imply active liquidity.</p>'+researchDetails('treasury/pol-manager-coverage','LP NFT read coverage by owner and manager',()=>table(['Network / DEX','Owner','Manager','Expected','Observed','Empty','Funded','Unavailable','Missing','Duplicate / invalid rows','Status'],rows,r=>{const x=r.coverage;return [esc(chain(r.chain)+' / '+(r.dex||'Unknown')),r.owner?assetContractCell(r.chain,r.owner,'Owner'):'—',r.manager?assetContractCell(r.chain,r.manager,'Manager'):'—',...['expected','observed','empty','funded','unavailable','missing'].map(k=>show(x?.[k])),x?show(x.duplicate_rows)+' / '+show(x.invalid_id_rows):'—',esc(r.status)];})+'<p class="sub">Counts describe retained collector evidence, not an independent RPC audit or exhaustive protocol ownership.</p>');
}
function polManagerScopeNote(g){
    const rows=g.managerScope,issues=rows.filter(r=>r.status!=='read');
    if(!rows.length)return '<p class="sub">LP manager coverage unavailable; identified positions are not exhaustive.</p>';
    if(issues.length)return '<p class="sub"><strong>LP manager coverage incomplete:</strong> '+issues.map(r=>esc(chain(r.chain))+': '+({unknown:'manager evidence unavailable',unobserved:'no observed LP managers',partial:'manager enumeration or position reads incomplete'})[r.status]).join(' · ')+'. Missing ownership is not zero. <a href="#treasury/liquidity">POL evidence</a></p>';
    return '<p class="sub">Configured LP managers read: '+rows.map(r=>esc(chain(r.chain))+': '+r.managers+' ('+r.positions+' NFTs)').join(' · ')+'. Other managers, direct positions and staked NFTs may remain outside scope.</p>';
}
function treasuryGnsLiquidity(d=data){
    const addr=v=>String(v||'').match(/(?:^|\/)0x[0-9a-f]{40}$/i)?.[0].replace(/^\//,'').toLowerCase(), amount=v=>typeof v==='string'&&!v.trim()?null:num(v)!==null&&num(v)>=0?num(v):null;
    const chains=arr(d.chains), wallets=arr(d.wallet_tokens), positions=arr(d.dex_positions), seen=new Set(), rows=[];
    let direct=0,principal=0,collectible=0,inRange=0,outRange=0,unknownRange=0, walletReads=0, positionReads=0, collectibleReads=0;
    for(const c of chains){
        const token=addr(c.token), owner=addr(c.configured_treasury);
        const matches=wallets.filter(w=>w.chain===c.chain&&token&&owner&&addr(w.token)===token&&addr(w.wallet)===owner);
        if(matches.length===1&&amount(matches[0].amount)!==null){direct+=amount(matches[0].amount);walletReads++;}
    }
    const keys=positions.map(p=>{const manager=addr(p.manager);return manager&&/^\d+$/.test(String(p.id))?p.chain+'/'+manager+'/'+String(p.id).replace(/^0+(?=\d)/,''):null;});
    for(const [i,p] of positions.entries()){
        const c=chains.find(c=>c.chain===p.chain), token=addr(c?.token), owner=addr(c?.configured_treasury), key=keys[i];
        if(!token||!owner||addr(p.owner)!==owner||!key||keys.filter(k=>k===key).length!==1||seen.has(key)||num(c.block)===null||num(p.block)!==num(c.block))continue;
        seen.add(key);
        const tokens=arr(p.tokens), matches=tokens.filter(t=>addr(t.token)===token);
        if(tokens.length!==2||tokens.some(t=>!addr(t.token))||new Set(tokens.map(t=>addr(t.token))).size!==2||matches.length>1)continue;
        const t=matches[0], units=t?amount(t.principal):0, claim=t?amount(t.collectible):0;
        if(units===null||!polPrincipalConsistent(p))continue;
        principal+=units;positionReads++;
        if(claim!==null){collectible+=claim;collectibleReads++;}
        const range=polPositionRange(p);
        if(range==='in_range')inRange+=units;else if(['below_range','above_range','out_of_range'].includes(range))outRange+=units;else if(range!=='empty')unknownRange+=units;
        rows.push({position:p,units,claim,range});
    }
    const managerScope=polManagerScope(d,rows),managerEvidencePresent=chains.some(c=>Array.isArray(c.dex_managers));
    const expected=amount(d.summary?.nfts), walletComplete=chains.length>0&&new Set(chains.map(c=>c.chain)).size===chains.length&&walletReads===chains.length, lpComplete=Array.isArray(d.dex_positions)&&expected!==null&&expected===positions.length&&positionReads===positions.length&&(!managerEvidencePresent||managerScope.every(r=>r.status==='read'));
    const claimsComplete=lpComplete&&collectibleReads===positionReads, total=walletComplete&&lpComplete&&claimsComplete?direct+principal+collectible:null;
    return {direct:walletReads?direct:null,principal:positionReads||lpComplete?principal:null,collectible:collectibleReads||claimsComplete?collectible:null,inRange,outRange,unknownRange,walletReads,walletExpected:chains.length,positionReads,positionExpected:expected,collectibleReads,walletComplete,lpComplete,claimsComplete,total,share:safeRatio(lpComplete?principal:null,total,100),rows,managerScope};
}
// Use only positions that passed the ownership, uniqueness and pinned-block checks.
function treasuryLpInventory(d=data,chainFilter='all'){
    const g=treasuryGnsLiquidity(d), groups=new Map(), amount=v=>typeof v==='string'&&!v.trim()?null:num(v)!==null&&num(v)>=0?num(v):null;
    let gnsPositions=0;
    const rows=g.rows.filter(r=>chainFilter==='all'||r.position.chain===chainFilter);
    for(const r of rows){
        const p=r.position,c=arr(d.chains).find(c=>c.chain===p.chain), token=addressKey(c?.token);
        if(!arr(p.tokens).some(t=>addressKey(t.token)===token))continue;
        gnsPositions++;
        for(const t of arr(p.tokens)){
            const address=addressKey(t.token),isGns=address===token,key=p.chain+'/'+address;
            if(!groups.has(key))groups.set(key,{chain:p.chain,address,source:t.token,label:isGns?'GNS':displayTokenSymbol(t.symbol||'Token'),isGns,principal:0,collectible:0,principalReads:0,claimReads:0,principalUsd:0,collectibleUsd:0,principalUsdReads:0,claimUsdReads:0,positions:[]});
            const a=groups.get(key),principal=amount(t.principal),collectible=amount(t.collectible);
            if(principal!==null){a.principal+=principal;a.principalReads++;}
            if(collectible!==null){a.collectible+=collectible;a.claimReads++;}
            // Zero native balance has a known zero value; a nonzero balance requires its published USD mark.
            const principalUsd=principal===null?null:principal===0?0:amount(t.principal_usd), collectibleUsd=collectible===null?null:collectible===0?0:amount(t.collectible_usd);
            if(principalUsd!==null){a.principalUsd+=principalUsd;a.principalUsdReads++;}
            if(collectibleUsd!==null){a.collectibleUsd+=collectibleUsd;a.claimUsdReads++;}
            a.positions.push({position:p,principal,collectible,principalUsd,collectibleUsd});
        }
    }
    return {groups:[...groups.values()].sort((a,b)=>Number(b.isGns)-Number(a.isGns)||a.chain.localeCompare(b.chain)||a.address.localeCompare(b.address)),verified:rows.length,gnsPositions,expected:chainFilter==='all'?g.positionExpected:arr(d.dex_positions).filter(p=>p.chain===chainFilter).length,complete:g.lpComplete};
}
// Match exact chain/token identities, never a USDC ticker. All listed contracts use six decimals.
const POL_USDC_CONTRACTS=Object.freeze({
    arbitrum:{'0xaf88d065e77c8cc2239327c5edb3a432268e5831':'USDC','0xff970a61a04b1ca14834a43f5de4533ebddb5cc8':'USDC.e'},
    base:{'0x833589fcd6edb6e08f4c7c32d4f71b54bda02913':'USDC'},
    polygon:{'0x3c499c542cef5e3811e1192ce70d8cc03d5c3359':'USDC','0x2791bca1f2de4661ed88a30c99a7a9449aa84174':'USDC.e'}
});
function polUsdcRaw(v){
    if(typeof v!=='string'&&typeof v!=='number')return null;
    if(typeof v==='number'&&!Number.isSafeInteger(v*1e6))return null;
    const m=/^(\d{1,40})(?:\.(\d{1,6}))?$/.exec(String(v));
    return m?BigInt(m[1])*1000000n+BigInt((m[2]||'').padEnd(6,'0')):null;
}
function polUsdcText(v){return v===null?null:String(v/1000000n)+'.'+String(v%1000000n).padStart(6,'0');}
function polUsdcInventory(d=data,chainFilter='all'){
    const g=treasuryGnsLiquidity(d),rows=[];
    for(const r of g.rows){
        const p=r.position;if(chainFilter!=='all'&&p.chain!==chainFilter)continue;
        const token=addressKey(arr(d.chains).find(c=>c.chain===p.chain)?.token),gns=arr(p.tokens).find(t=>addressKey(t.token)===token);
        if(!gns)continue;
        for(const t of arr(p.tokens)){
            const address=addressKey(t.token),variant=POL_USDC_CONTRACTS[p.chain]?.[address];if(!variant)continue;
            const principal=polUsdcRaw(t.principal),collectible=polUsdcRaw(t.collectible),oneSided=principal!==null&&principal>0n&&r.units===0;
            rows.push({chain:p.chain,address,variant,position:p,principal,collectible,oneSided,range:r.range||'unknown'});
        }
    }
    const totals=variant=>{const xs=rows.filter(r=>r.variant===variant),sum=(key,filter=()=>true)=>{const a=xs.filter(filter).map(r=>r[key]).filter(v=>v!==null);return a.length?a.reduce((s,v)=>s+v,0n):null;};const known=xs.filter(r=>r.principal!==null),one=known.length?known.filter(r=>r.oneSided).reduce((s,r)=>s+r.principal,0n):null;return {principal:sum('principal'),collectible:sum('collectible'),oneSided:one,positions:xs.length,reads:known.length,claimReads:xs.filter(r=>r.collectible!==null).length};};
    return {rows,native:totals('USDC'),bridged:totals('USDC.e'),verified:g.positionReads,expected:g.positionExpected,complete:g.lpComplete};
}
// Reuse the validated same-NFT historical registry; no historical holdings
// are inferred when a position is missing or the registry changes.
function polUsdcHistorySeries(h,chainFilter='all'){
    const reg=arr(h?.registry),key=r=>[r.chain,r.owner,r.manager,r.id,r.pool].join('/'),gnsPositions=new Set(reg.filter(r=>r.native_gns===true).map(key));
    const selected=reg.filter(r=>(chainFilter==='all'||r.chain===chainFilter)&&gnsPositions.has(key(r))&&POL_USDC_CONTRACTS[r.chain]?.[addressKey(r.token)]);
    const sum=(r,variant,field)=>{const xs=selected.filter(x=>POL_USDC_CONTRACTS[x.chain]?.[addressKey(x.token)]===variant),values=xs.map(x=>polUsdcRaw(r.assets?.[x.key]?.[field]));return values.length&&values.every(x=>x!==null)?polUsdcText(values.reduce((a,b)=>a+b,0n)):null;};
    const one=r=>{const xs=selected.filter(x=>POL_USDC_CONTRACTS[x.chain]?.[addressKey(x.token)]==='USDC'),values=xs.map(x=>{const g=reg.filter(y=>key(y)===key(x)&&y.native_gns===true),p=polUsdcRaw(r.assets?.[x.key]?.principal),gns=g.length===1?num(r.assets?.[g[0].key]?.principal):null;return p===null||gns===null||gns<0?null:gns===0?p:0n;});return values.length&&values.every(x=>x!==null)?polUsdcText(values.reduce((a,b)=>a+b,0n)):null;};
    return {positions:selected.length,rows:arr(h?.rows).map(r=>({day:r.day,native:sum(r,'USDC','principal'),collectible:sum(r,'USDC','collectible'),bridged:sum(r,'USDC.e','principal'),oneSided:one(r)}))};
}
function polPrincipalHistorySeries(h,chainFilter='all'){
    const reg=arr(h?.registry),key=r=>[r.chain,r.owner,r.manager,r.id,r.pool].join('/'),usdcPositions=new Set(reg.filter(r=>POL_USDC_CONTRACTS[r.chain]?.[addressKey(r.token)]==='USDC').map(key));
    const gns=reg.filter(r=>r.native_gns===true&&(chainFilter==='all'||r.chain===chainFilter)),pairGns=gns.filter(r=>usdcPositions.has(key(r))),pairUsdc=reg.filter(r=>POL_USDC_CONTRACTS[r.chain]?.[addressKey(r.token)]==='USDC'&&pairGns.some(g=>key(g)===key(r)));
    const total=(r,items,field)=>treasuryCompositionGns({assets:Object.fromEntries(items.map(t=>[t.key,{units:r.assets?.[t.key]?.[field]}]))},items);
    return {rows:arr(h?.rows).map(r=>({day:r.day,observed_at:r.observed_at,gns:total(r,gns,'principal'),gnsCollectible:total(r,gns,'collectible'),pairGns:total(r,pairGns,'principal'),pairGnsUsd:treasuryCompositionValue(r,pairGns,'principal_usd'),pairUsdcUsd:treasuryCompositionValue(r,pairUsdc,'principal_usd')})),gnsPositions:gns.length,pairPositions:pairGns.length};
}
function polInventoryHistoryPanel(p=assetsPeriod,chainFilter=selectedChain){
    const h=treasuryLpRows(data,p);if(!h)return panel('Historical POL token inventory','Comparable configured DAO positions only.','<p class="sub">No validated comparable LP history.</p>');
    const hourly=['1d','7d'].includes(p)&&h.hourlyRows.length>0,step=hourly?3600000:86400000,end=Math.floor(Date.parse(data.observed_at)/step)*step;
    const rows=hourly?h.hourlyRows.filter(r=>Date.parse(r.day)>=end-((p==='1d'?24:168)-1)*step):h.rows;
    const g=polPrincipalHistorySeries({...h,rows},chainFilter),u=polUsdcHistorySeries({...h,rows},chainFilter),combined=g.rows.map((r,i)=>({...r,...u.rows[i],observed_at:r.observed_at}));
    const fmtG=v=>compactAmountLabel(v)+' GNS',fmtU=v=>compactAmountLabel(v)+' USDC',fmtE=v=>compactAmountLabel(v)+' USDC.e';
    const graph=(title,k,f)=>chart(title,combined,k,f,null,step),last=combined.at(-1),first=combined[0];
    const changes=[['All GNS LP principal','gns',fmtG],['GNS in native USDC pairs','pairGns',fmtG],['Native USDC principal','native',fmtU],['Bridged USDC.e principal','bridged',fmtE]];
    return panel('Historical POL token inventory','Same validated position registry; native principal, including one-sided positions, is separate from collectibles. No current price substitutions or interpolation.',`<p class="sub">${combined.length} ${hourly?'hourly':'daily'} observations · ${g.gnsPositions} GNS position assets · ${g.pairPositions} native USDC pairs${!hourly&&['1d','7d'].includes(p)?' · hourly evidence not yet published; showing daily marks':''}${hourly?' · '+esc(h.hourlyPending??'—')+' archive sources pending':''}.</p>`+table(['Principal','First observed','Latest observed','Change %'],changes,([label,k,f])=>{const a=num(first?.[k]),b=num(last?.[k]);return [esc(label),a===null?'—':esc(f(a)),b===null?'—':esc(f(b)),combined.length>1&&a>0&&b!==null?pct((b-a)/a*100):'—'];})+chartGroup(graph('GNS LP principal','gns',fmtG),graph('Native USDC LP principal','native',fmtU),graph('GNS in native USDC pairs','pairGns',fmtG),graph('USDC-only LP principal','oneSided',fmtU))+researchDetails('treasury/pol-composition-detail','Collectibles, bridged USDC and matched-pair valuation',()=>chartGroup(graph('Collectible GNS','gnsCollectible',fmtG),graph('Collectible USDC','collectible',fmtU),graph('Bridged USDC.e LP principal','bridged',fmtE),graph('GNS side of native USDC pairs (USD)','pairGnsUsd',compact),graph('USDC side of native USDC pairs (USD)','pairUsdcUsd',compact),chart('GNS share of native USDC pair principal value',combined,r=>r.pairGnsUsd!==null&&r.pairUsdcUsd!==null?safeRatio(r.pairGnsUsd,r.pairGnsUsd+r.pairUsdcUsd,100):null,pct,null,step)))+researchDetails('treasury/pol-inventory-history','Exact native historical amounts',()=>table(['Observed','GNS principal','GNS in native USDC pairs','Native USDC','USDC-only','USDC.e','Collectible GNS','Collectible USDC'],combined.slice().reverse(),r=>[esc(dt(r.observed_at||r.day)),...['gns','pairGns','native','oneSided','bridged','gnsCollectible','collectible'].map(k=>esc(r[k]??'—'))])));
}
function polUsdcHistoryPanel(p=assetsPeriod,chainFilter=selectedChain){
    const h=treasuryLpRows(data,p);if(!h)return panel('Historical POL USDC','Identified treasury GNS LP positions.','<p class="sub">No validated comparable LP history.</p>');
    const {positions,rows}=polUsdcHistorySeries(h,chainFilter);
    return panel('Historical POL USDC','Same identified treasury GNS LP positions as the current validated registry. One-sided USDC is a subset of principal; collectibles are separate. Missing values stay gaps; older position sets are not inferred.',`<p class="sub">${positions} matching USDC / USDC.e position assets · ${rows.length} retained days.</p>`+chartGroup(chart('Native USDC LP principal',rows,'native',compactAmountLabel),chart('USDC-only LP principal',rows,'oneSided',compactAmountLabel),chart('Collectible USDC',rows,'collectible',compactAmountLabel),chart('Bridged USDC.e LP principal',rows,'bridged',compactAmountLabel)));
}
function polUsdcPanel(chainFilter='all'){
    const r=polUsdcInventory(data,chainFilter),n=r.native,b=r.bridged,amount=v=>vaultAmount(polUsdcText(v)),coverage=x=>x.reads+'/'+x.positions+' matched positions · observed subtotal';
    return panel('USDC in protocol-owned liquidity','Native USDC and bridged USDC.e principal in verified treasury-owned GNS LP positions. Includes all measured ranges, including one-sided positions; not whole-pool reserves or wallet balances.',kpis(tokenKpi('USDC LP principal',polUsdcText(n.principal),coverage(n),'Exact native USDC principal in identified GNS LP positions.'),tokenKpi('USDC-only LP principal',polUsdcText(n.oneSided),'Subset of native USDC principal · zero GNS principal','Includes out-of-range positions entirely allocated to USDC.'),tokenKpi('Collectible USDC',polUsdcText(n.collectible),n.claimReads+'/'+n.positions+' position readings · separate from principal'),tokenKpi('USDC.e LP principal',polUsdcText(b.principal),coverage(b),'Bridged USDC, never added to native USDC.'))+`<p class="sub">${r.verified}/${r.expected??'unknown'} identified treasury positions verified across configured chains. ${r.complete?'All reported position identities verified.':'Partial position identity coverage.'} The USDC contract allowlist covers Arbitrum, Base and Polygon; other chains or unrecognized variants are not inferred. A missing subtotal is not zero.</p>`+table(['Chain / asset','NFT','Principal units','Collectible units','Position range','USDC-only'],r.rows,x=>[esc(chain(x.chain))+' · '+assetContractCell(x.chain,x.address,x.variant),nftLink(x.position),amount(x.principal),amount(x.collectible),esc(x.range.replaceAll('_',' ')),x.principal===null?'—':x.oneSided?'Yes':'No']));
}
function treasuryLpInventoryPanel(chainFilter='all'){
    const r=treasuryLpInventory(data,chainFilter), groups=r.groups;
    const count=groups.reduce((n,g)=>n+g.positions.length,0), principalReads=groups.reduce((n,g)=>n+g.principalUsdReads,0), claimReads=groups.reduce((n,g)=>n+g.claimUsdReads,0);
    const principalUsd=principalReads?groups.reduce((n,g)=>n+g.principalUsd,0):null, collectibleUsd=claimReads?groups.reduce((n,g)=>n+g.collectibleUsd,0):null;
    const gns=groups.filter(g=>g.isGns), gnsReads=gns.reduce((n,g)=>n+g.principalReads,0), gnsExpected=gns.reduce((n,g)=>n+g.positions.length,0), gnsUnits=gnsReads?gns.reduce((n,g)=>n+g.principal,0):null;
    const cell=(value,reads,total,unit,usdValue=false)=>`${reads?(usdValue?vaultDollar(value):vaultAmount(value,unit)):'—'}${reads!==total?` <small class="sub" title="${reads} of ${total} position asset observations available">(${reads}/${total})</small>`:''}`;
    const label=g=>groups.some(x=>x.chain===g.chain&&x.address!==g.address&&x.label.toLowerCase()===g.label.toLowerCase())?g.label+' · '+g.address.slice(0,8)+'…'+g.address.slice(-4):g.label;
    const complete=r.complete&&count>0;
    return panel('Protocol-owned LP asset inventory','Current underlying position amounts, not whole-pool reserves. Principal and collectibles are separate; USD values are published snapshot valuations of verified GNS LP positions.',
        `<p class="sub">${r.verified} / ${r.expected??'unknown'} identified positions verified · ${r.gnsPositions} GNS LP positions shown · ${r.complete?'Full inventory coverage across configured chains':'Partial inventory coverage across configured chains'}.</p>`+
        (groups.length?kpis(kpi('LP principal · USD',compact(principalUsd),`${principalReads}/${count} asset observations valued${complete&&principalReads===count?'':' · Priced subset'}`,'Current principal in verified GNS liquidity positions, valued using published token marks. Excludes collectibles and other protocol assets.'),kpi('LP collectibles · USD',compact(collectibleUsd),`${claimReads}/${count} asset observations valued${complete&&claimReads===count?'':' · Priced subset'}`,'Collectible amounts are separate from liquidity principal and may include removed principal, not exclusively fees.'),tokenKpi('GNS in LP principal',gnsUnits,`${gnsReads}/${gnsExpected} GNS position observations${complete&&gnsReads===gnsExpected?'':' · Observed subset'}`,'Native GNS liquidity principal, summed across verified canonical GNS contracts in the selected networks. Excludes collectible GNS.'))+
            '<span class="flow-preserve-links"></span>'+table(['Network / asset','Principal units','Principal USD','Collectible units','Collectible USD','Positions'],groups,g=>[esc(chain(g.chain))+' · <span class="flow-asset-contract">'+flowAssetContract({chain:g.chain,token:g.address},false,label(g))+'</span>',cell(g.principal,g.principalReads,g.positions.length,g.label),cell(g.principalUsd,g.principalUsdReads,g.positions.length,'',true),cell(g.collectible,g.claimReads,g.positions.length,g.label),cell(g.collectibleUsd,g.claimUsdReads,g.positions.length,'',true),fmt(g.positions.length,0)])+
            '<p class="sub">Amounts are grouped by network and exact token contract. Fractions indicate incomplete asset observations. See DEX positions below for individual NFT amounts, pools and ranges.</p>':callout('No verified GNS LP positions with native asset observations.'))+
        '<p class="sub">Missing balances are not zero. Collectibles may include removed principal; see fee bounds below.</p>');
}
// A distinct operating address is displayed separately; never silently expand the treasury ownership scope.
function operatingGnsEvidence(d=data){
    const w=d?.aggregates?.operating_wallet||{}, address=addressKey(w.address), chains=arr(d.chains), rows=arr(w.chains), observed=[];
    if(!/^0x[0-9a-f]{40}$/.test(address||''))return {units:null,reads:0,expected:chains.length,address:null};
    for(const c of chains){
        const token=addressKey(c.token), owner=addressKey(c.configured_treasury), matches=rows.filter(r=>r.chain===c.chain);
        if(!token||!owner||owner===address||matches.length!==1)continue;
        const r=matches[0];
        if(!r.collected||addressKey(r.address)!==address||num(c.block)===null||num(r.block)!==num(c.block))continue;
        const ts=arr(r.tokens).filter(t=>addressKey(t.token)===token), raw=ts[0]?.amount, n=typeof raw==='string'&&!raw.trim()?null:num(raw);
        if(ts.length===1&&n!==null&&n>=0)observed.push(n);
    }
    return {units:observed.length?observed.reduce((a,b)=>a+b,0):null,reads:observed.length,expected:chains.length,address};
}
// Combined identified wallet and LP scope; not the broader gross asset composition.
function walletLpGnsTotal(g,op){
    return g.total!==null&&op.expected>0&&op.reads===op.expected&&op.units!==null?sum(g.total,op.units):null;
}
function treasuryGnsLiquidityPanel(){
    const g=treasuryGnsLiquidity(), op=operatingGnsEvidence(), coverage=(n,t)=>n+' / '+(t??'unknown'), total=walletLpGnsTotal(g,op);
    const share=safeRatio(g.lpComplete?g.principal:null,total,100);
    return panel('Protocol-owned GNS · Treasury liquidity','Identified treasury and operating wallets and directly owned LP positions; not total protocol-wide ownership.',
        kpis(tokenKpi('Total',total,'Identified GNS · Treasury + operating wallet + LP principal + collectibles'),kpi('GNS deployed in LPs · share',pct(share),'Of identified wallet & LP GNS total'))+
        bars([['Direct treasury GNS',g.direct],['LP principal',g.principal],['Collectibles',g.collectible],['Operating wallet GNS',op.units]],v=>num(v)===null?'—':compactAmountLabel(Number(v))+' GNS')+
        `<p class="sub">Coverage: treasury ${esc(coverage(g.walletReads,g.walletExpected))} wallets · LP ${esc(coverage(g.positionReads,g.positionExpected))} positions · collectibles ${esc(coverage(g.collectibleReads,g.positionExpected))} positions · operating wallet ${esc(coverage(op.reads,op.expected))} chains.</p>`+
        kpis(tokenKpi('In-range LP GNS',g.positionReads?g.inRange:null),tokenKpi('Out-of-range LP GNS',g.positionReads?g.outRange:null),tokenKpi('Range unknown',g.positionReads?g.unknownRange:null))+'<details class="holdings-detail"><summary>LP allocation by position</summary>'+table(['Chain / DEX','NFT','GNS principal','Collectible GNS','Range'],g.rows,r=>[esc(chain(r.position.chain)+' / '+r.position.dex),nftLink(r.position),vaultAmount(r.units),vaultAmount(r.claim),esc(r.range||'Unknown')])+'</details><p class="sub">Total and percentage require complete identified treasury, operating wallet and position coverage. Excludes pending governance fees, vault OC, lending and other unverified ownership. LP claims are already within DEX pool custody; never add them to market inventory. Collectibles are not necessarily earned fees.</p>');
}
// Presentation only: keep gross-asset accounting and the narrower verified wallet/LP scope separate.
function protocolAssetBars(rows,format){
    const ordered=rows.slice().sort((a,b)=>(num(b[1])??-Infinity)-(num(a[1])??-Infinity));
    return bars(ordered,format);
}
// Use the same effective-supply denominator as Token supply / market capitalization.
// This is an on-chain inventory proxy, not independently verified circulating supply.
function protocolGnsSupplyShare(units, denominator){
    const n=num(units), q=num(denominator);
    return n!==null&&n>=0&&q!==null&&q>0&&n<=q?safeRatio(n,q,100):null;
}
// Current confirmed vault claims are separate from OC and the legacy historical series.
function currentProtocolAssets(){
    const base=sum(assetsOC().total,operatingSubtotal()), vault=overviewVaultOwnership().usdmClaim;
    return {base,vault,total:base===null?null:vault===null?base:sum(base,vault)};
}
function protocolVaultInvestment(f){
    const r=f.investment,tip='Opening and closing conversion claims with direct ERC-4626 events and reconciled share mints/burns. Excludes OC. Not lifetime cost basis, verified wallet cash flow or realized profit.';
    if(r?.status!=='reconciled_interval')return '<p class="sub">Investment return: unavailable until share movements reconcile.</p>';
    const keys=['opening_claim','closing_claim','deposits','withdrawals','net_contributions','claim_change_less_flows'],v=keys.map(k=>num(r[k]));
    const [opening,closing,deposits,withdrawals,net,pnl]=v;
    const same=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b),opening,closing,deposits,withdrawals);
    if(v.some(x=>x===null||!Number.isFinite(x))||v.slice(0,4).some(x=>x<0)||![r.from_block,r.to_block,r.windows].every(Number.isSafeInteger)||r.from_block<f.from_block||r.to_block!==f.to_block||r.from_block>r.to_block||r.windows<1||r.windows>f.windows||deposits>num(f.totals.deposit_from_owner)||withdrawals>num(f.totals.withdraw_to_owner)||!same(net,deposits-withdrawals)||!same(pnl,closing-opening-deposits+withdrawals))return '<p class="sub">Investment return: inconsistent evidence.</p>';
    return '<h3>Reconciled vault investment · USDm</h3>'+kpis(tokenKpi('Opening claim',r.opening_claim),tokenKpi('Closing claim',r.closing_claim),tokenKpi('Net contributions',r.net_contributions),tokenKpi('Claim change less flows',r.claim_change_less_flows,'Interval return proxy',tip))+'<p class="sub">'+fmt(r.from_block,0)+'–'+fmt(r.to_block,0)+' · '+fmt(r.windows,0)+' reconciled windows</p>'+researchDetails('treasury/vault-investment','Investment evidence',()=>table(['Component','USDm'],[['Opening claim',r.opening_claim],['Direct deposit events',r.deposits],['Direct withdrawal events',r.withdrawals],['Closing claim',r.closing_claim],['Claim change less flows',r.claim_change_less_flows]],x=>[esc(x[0]),vaultAmount(x[1])])+'<p class="sub">'+esc(tip)+'</p>');
}
function protocolVaultFlows(){
    const f=a().protocol_vault_flows,pin=arr(data?.chains).find(r=>r.chain==='megaeth'),tip='Standard ERC-4626 events for treasury-held gUSDm shares only. Sender and receiver attribution is event evidence, not a reconciled wallet ledger. Excludes share transfers, OC and unscanned history.';
    const valid=f?.schema===1&&f.status==='observed_windows'&&f.chain==='megaeth'&&addressKey(f.vault)===GUSDM_VAULT&&addressKey(f.asset)===USDM_CONTRACT&&!!addressKey(f.owner)&&addressKey(f.owner)===addressKey(pin?.configured_treasury)&&f.snapshot_block===pin?.block&&[f.from_block,f.to_block,f.windows].every(Number.isSafeInteger)&&f.from_block>=0&&f.to_block>=f.from_block&&f.to_block<=pin.block&&f.windows>0;
    const t=f?.totals,keys=['deposit','withdraw','deposit_from_owner','withdraw_to_owner'];
    if(!valid||!keys.every(k=>num(t?.[k])!==null&&num(t[k])>=0)||num(t.deposit_from_owner)>num(t.deposit)||num(t.withdraw_to_owner)>num(t.withdraw))return panel('Vault deposits & withdrawals',tip,'<p class="empty">No verified scan results in this snapshot.</p>');
    const rows=arr(f.events).filter(r=>['deposit','withdraw'].includes(r.kind)&&Number.isSafeInteger(r.block)&&r.block>=f.from_block&&r.block<=f.to_block&&Number.isSafeInteger(r.timestamp)&&r.timestamp>=0&&r.timestamp*1000<=Date.parse(data.observed_at)&&num(r.assets)!==null&&num(r.assets)>=0&&num(r.shares)!==null&&num(r.shares)>=0&&typeof r.direct==='boolean');
    const label=r=>r.kind==='deposit'?(r.direct?'Treasury sender':'Other sender'):(r.direct?'Treasury receiver':'Other receiver');
    return panel('Vault deposits & withdrawals',tip,kpis(tokenKpi('Deposits · USDm',t.deposit,'Share-owner events'),tokenKpi('Withdrawals · USDm',t.withdraw,'Share-owner events'),tokenKpi('Treasury sender · USDm',t.deposit_from_owner),tokenKpi('Treasury receiver · USDm',t.withdraw_to_owner))+'<p class="sub">'+fmt(f.from_block,0)+'–'+fmt(f.to_block,0)+' · '+fmt(f.windows,0)+' windows · '+fmt(pin.block-f.to_block,0)+' blocks behind snapshot</p>'+protocolVaultInvestment(f)+researchDetails('treasury/vault-flows','Recent events &amp; coverage',()=>table(['Date','Action','USDm','Shares','Attribution','Transaction'],rows,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),r.kind==='deposit'?'Deposit':'Withdrawal',vaultAmount(r.assets),vaultAmount(r.shares),label(r),txLink('megaeth',r.tx)])+'<p class="sub">'+fmt(f.omitted_events,0)+' older events omitted. Scanned-window totals only; not original cost basis.</p>'));
}
function protocolVaultAssetsPanel(){
    const v=currentProtocolAssets().vault;
    return panel('Protocol vault assets','Redemption claims excluding OC.',kpis(dollarKpi('Protocol vault claims',v,v===null?'Not verified in snapshot':'Confirmed gUSDm only'))+table(['Network','Vault','Claim value','Ownership'],[{chain:'megaeth',contract:GUSDM_VAULT,vault:'gUSDm'}],r=>[esc(chain(r.chain)),vaultLink(r),usd(v),esc(usdmAttribution)])+'<p class="sub">Withdrawal restrictions unverified. Other vault holdings not assumed zero.</p>');
}
// Shared display-only subtotal; do not substitute for strict historical accounting.
function currentPricedAssets(){
    const op=operatingPricedEvidence(), {vault}=currentProtocolAssets();
    const oc=assetsOC(),baseParts=[s().wallet_erc20_usd,s().dex_principal_usd,s().dex_collectible_usd,s().pending_gov_usd,oc.knownOC];
    const parts=[...(oc.total===null?baseParts:[oc.total]),op.usd,vault].map(num).filter(v=>v!==null&&v>=0);
    const combined=parts.length?sum(...parts):null;
    const missing=[...arr(data.wallet_tokens).filter(t=>num(t.amount)!==0&&num(t.usd)===null).map(t=>({chain:t.chain,symbol:t.symbol||'Unknown token',amount:t.amount})),...op.missing];
    return {combined,missing,partial:oc.total===null||op.usd===null||!op.complete||missing.length>0||vault===null};
}
// Provisional Base wallet custody is not verified treasury or protocol-owned LP.
// This fixed identity is shared with the capital-migration research page.
const provisionalTreasuryAddress='0x1b10bb2958a3dfeca6f16919dba47f5bf4a2e2ea',provisionalBaseGns='0xfb1aaba03c31ea98a3eec7591808acb1947ee7ac',provisionalBaseUsdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',provisionalBaseManager='0x03a520b32c04bf3beef7beb72e919cf822ed34f1';
const confirmedWalletRoles={
    '0x467fa8933ec756a52b84bdcdd538b581450ba91f':['Operating wallet','operations'],
    '0x80fd0accc8da81b0852d2dca17b5ddab68f22253':['Current governance wallet','governance'],
    '0xc66fbe50dd33c9aadd65707f7088d597c86fe00f':['Historical governance wallet','governance'],
    '0xad85e25576a4e4ae7423d9c0ee1eccf6c99a20d6':['Unknown wallet','unknown'],
    '0xd39a38bd2d2d552f3908ff698a5530aa397fb92d':['Unknown wallet','unknown'],
    [provisionalTreasuryAddress]:['Protocol-owned liquidity wallet','liquidity']
};
function walletRoleEvidence(d=data){
    const e=d?.aggregates?.wallet_role_confirmation,at=Date.parse(e?.confirmed_at),observed=Date.parse(d?.observed_at);
    if(e?.schema!==1||at!==Date.parse('2026-12-15T13:09:00+02:00')||!Number.isFinite(observed)||observed<at||!Array.isArray(e.rows)||e.rows.length!==6)return [];
    const seen=new Set(),rows=[];
    for(const r of e.rows){const pair=confirmedWalletRoles[r?.address];if(!Object.hasOwn(confirmedWalletRoles,r?.address)||seen.has(r.address)||r.role!==pair[0]||r.category!==pair[1]||r.attribution!==(pair[1]==='unknown'?'unknown':'team_confirmed_role'))return [];seen.add(r.address);rows.push(r);}
    return rows;
}
// Current address-level role only; never a payment-purpose or historical ownership claim.
const historicalDevelopmentLabels={'0xad85e25576a4e4ae7423d9c0ee1eccf6c99a20d6':['Historical development distribution contract (observed)','User-supplied PolygonScan screenshot: deployer label and Claim Fees / Withdraw Dai activity; exact contract rules unverified.'],'0xd39a38bd2d2d552f3908ff698a5530aa397fb92d':['Deprecated development fund (explorer label)','User-supplied PolygonScan screenshot: Gains Network Dev Fund — Deprecated; payment purpose and ownership unverified.']};
function historicalDevelopmentRole(v){const k=addressKey(v);return k&&Object.hasOwn(historicalDevelopmentLabels,k)?historicalDevelopmentLabels[k][0]:null;}
function historicalDevelopmentRolePanel(){return panel('Historical development fund observations','Separate screenshot evidence, not a new team-confirmation or accounting ownership assertion.',table(['Wallet','Observed function','Evidence and limitation'],Object.entries(historicalDevelopmentLabels),([address,r])=>[addressLink('polygon',address,address),esc(r[0]),esc(r[1])])+'<p class="sub">Downstream payments are not added to original development fee receipts. Beneficiaries and compensation remain unverified.</p>');}
function confirmedRecipientRole(v,d=data){const key=addressKey(v);return key?walletRoleEvidence(d).find(r=>r.address===key&&r.attribution==='team_confirmed_role')?.role||null:null;}
function liquidityWalletConfirmed(d=data){return walletRoleEvidence(d).some(r=>r.address===provisionalTreasuryAddress&&r.category==='liquidity');}
function liquidityWalletLabel(d=data){return liquidityWalletConfirmed(d)?'Team-confirmed protocol-owned liquidity wallet':'Pending confirmation';}
function walletRolePanel(d=data){const rows=walletRoleEvidence(d);return rows.length?panel('Wallet role confirmations','Team confirmation · 15 December 2026. Address-level roles; network permissions and historical ownership are not established.',table(['Wallet','Role','Evidence'],rows,r=>[link('https://debank.com/profile/'+r.address,r.address),esc(r.role),r.attribution==='unknown'?'Unconfirmed':'Team-confirmed role'])+'<p class="sub">The two unknown wallets in the team confirmation are not attributed to individuals or included in protocol totals. Existing aggregate accounting retains its previous scope.</p>'):'';}
// A separately dated custody scope. Do not mix with the historical gross-assets series.
function expandedCustodyEvidence(d=data){
    const e=d?.aggregates?.confirmed_custody, roles=walletRoleEvidence(d), core=['arbitrum','base','megaeth','polygon'];
    if(!roles.length||e?.schema!==1||e.observed_at!==d.observed_at||e.expected_accounts!==17||e.expected_lp_groups!==5||!Array.isArray(e.accounts)||e.accounts.length>17||!Array.isArray(e.lp)||e.lp.length>5)return null;
    const pins=new Map(), accounts=[], lp=[], seen=new Set(), posSeen=new Set();
    const number=v=>typeof v==='string'&&v.length<=220&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
    for(const p of arr(d.chains)){
        if(!core.includes(p.chain))continue;
        if(pins.has(p.chain)||!Number.isSafeInteger(p.block)||p.block<=0||!/^0x[0-9a-f]{64}$/i.test(p.block_hash||'')||!addressKey(p.configured_treasury)||!addressKey(p.token))return null;
        pins.set(p.chain,p);
    }
    const pinned=r=>{const p=pins.get(r?.chain);return p&&r.block===p.block&&r.block_hash===p.block_hash?p:null;};
    const subtotal=vs=>{const values=vs.filter(v=>v!==null);if(!values.length)return null;const n=values.reduce((a,b)=>a+b,0);return Number.isFinite(n)?n:null;};
    for(const r of e.accounts){
        const p=pinned(r), id=r?.address, key=r?.chain+'/'+id;
        if(!p||id!==addressKey(id)||seen.has(key))return null;
        const role=roles.find(w=>w.address===id&&w.category!=='unknown');
        const isSafe=id===addressKey(p.configured_treasury);
        if((isSafe&&role)||r.role!==(isSafe?'DAO Safe':role?.role)||(!isSafe&&!role)||(role?.category==='liquidity'&&r.chain!=='base')||!Array.isArray(r.tokens)||!r.tokens.length||r.tokens.length>128)return null;
        seen.add(key); const tokenSeen=new Set(), tokens=[];
        for(const t of r.tokens){
            if(t?.token!==addressKey(t?.token)||tokenSeen.has(t.token)||t.native_gns!==(t.token===addressKey(p.token)))return null;
            if(role?.category==='liquidity'&&![provisionalBaseGns,provisionalBaseUsdc].includes(t.token))return null;
            tokenSeen.add(t.token);const amount=number(t.amount), mark=number(t.usd);
            const value=amount===null||(amount===0&&mark!==0)||(amount>0&&!(mark>0))?null:mark;
            tokens.push({token:t.token,symbol:typeof t.symbol==='string'?t.symbol:'Token',amount,usd:value,native_gns:t.native_gns});
        }
        if(!tokenSeen.has(addressKey(p.token))||(role?.category==='liquidity'&&tokenSeen.size!==2))return null;
        accounts.push({chain:r.chain,address:id,role:r.role,tokens,usd:subtotal(tokens.map(t=>t.usd)),complete:tokens.every(t=>t.usd!==null)});
    }
    // Each NFT group is a distinct, same-pin scope. Do not recombine the old gross assets.
    for(const r of e.lp){
        const p=pinned(r), key=r?.chain+'/'+r?.role;
        if(!p||posSeen.has(key)||!(r.role==='DAO Safe'||(r.chain==='base'&&r.role==='Protocol-owned liquidity wallet')))return null;
        posSeen.add(key); const gns=number(r.gns), mark=number(r.usd);lp.push({chain:r.chain,role:r.role,gns,usd:gns===null?null:mark});
    }
    const direct=subtotal(accounts.flatMap(a=>a.tokens.map(t=>t.usd))), principal=subtotal(lp.map(r=>r.usd)), combined=subtotal([direct,principal]);
    const complete=e.complete===true&&pins.size===4&&accounts.length===17&&lp.length===5&&accounts.every(a=>a.complete)&&lp.every(r=>r.usd!==null)&&Array.isArray(e.issues)&&!e.issues.length;
    const gnsParts=[...accounts.flatMap(a=>a.tokens.filter(t=>t.native_gns).map(t=>t.amount)),...lp.map(r=>r.gns)],gns=accounts.length===17&&lp.length===5&&gnsParts.every(v=>v!==null)?subtotal(gnsParts):null;
    return {accounts,lp,direct,principal,combined,gns,complete,lpComplete:lp.length===5&&lp.every(r=>r.usd!==null)&&Array.isArray(e.issues)&&!e.issues.length};
}
// Expanded asset stocks replace the current headline, never the historical Safe series.
const expandedAssetLabels={direct_erc20:'Direct ERC-20 custody',lp_principal:'Identified LP principal',lp_collectibles:'LP collectibles',pending_governance:'Pending governance fees',standard_vault_oc:'Standard vault OC (assumed ownership)',gusdm_claim:'Confirmed gUSDm conversion claim'};
function expandedAssetParts(row){
    const keys=Object.keys(expandedAssetLabels),parts={};
    if(!row?.components||Object.keys(row.components).length!==keys.length)return null;
    for(const k of keys){const v=row.components[k];if(v===null){parts[k]=null;continue;}if(typeof v!=='string'||!/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)||!Number.isFinite(Number(v))||Number(v)<0||Number(v)>=1e78)return null;parts[k]=Number(v);}
    return parts;
}
function expandedAssetEvidence(d=data){
    const r=d?.aggregates?.expanded_protocol_assets,c=expandedCustodyEvidence(d),parts=expandedAssetParts(r);
    if(!c||!parts||r.schema!==1||r.policy!=='expanded_configured_gross_v1'||r.observed_at!==d.observed_at||! /^[0-9a-f]{64}$/.test(r.basis||''))return null;
    const same=(a,b)=>a===null&&b===null||a!==null&&b!==null&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a),Math.abs(b));
    // Publisher may deliberately omit direct custody on a detected share overlap.
    if(parts.direct_erc20!==null&&!same(parts.direct_erc20,c.direct)||!same(parts.lp_principal,c.principal))return null;
    const known=Object.values(parts).filter(v=>v!==null),subtotal=known.length?known.reduce((a,b)=>a+b,0):null;
    const complete=c.complete&&r.complete===true&&r.custody_complete===true&&known.length===6;
    return {parts,subtotal,complete,basis:r.basis,gross:complete?subtotal:null,custody:c};
}
function expandedAssetHistoryRows(d=data){
    const e=expandedAssetEvidence(d),h=d?.aggregates?.expanded_asset_history,rows=new Map(),at=Date.parse(d?.observed_at),confirmation=Date.parse('2026-12-15T13:09:00+02:00');
    if(!e||h?.schema!==1||h.policy!=='expanded_configured_gross_v1')return [];
    for(const r of arr(h.days).slice(-365)){
        const t=Date.parse(r?.observed_at),p=expandedAssetParts(r);if(!p||!Number.isFinite(t)||t<confirmation||t>at||new Date(t).toISOString().slice(0,10)!==r.day||! /^[0-9a-f]{64}$/.test(r.basis||''))continue;
        if(rows.has(r.day)&&Date.parse(rows.get(r.day).observed_at)>=t)continue;
        const same=r.basis===e.basis,known=Object.values(p).filter(v=>v!==null),gross=same&&r.complete===true&&r.custody_complete===true&&known.length===6?known.reduce((a,b)=>a+b,0):null;
        rows.set(r.day,{day:r.day,observed_at:r.observed_at,gross,same,complete:gross!==null,parts:p});
    }
    const day=new Date(at).toISOString().slice(0,10);rows.set(day,{day,observed_at:d.observed_at,gross:e.gross,same:true,complete:e.complete,parts:e.parts});
    return [...rows.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
function expandedGrossAssetsPanel(d=data){
    const e=expandedAssetEvidence(d);if(!e)return '';
    const rows=expandedAssetHistoryRows(d),supply=arr(d.aggregates?.supply).find(r=>r.asset==='GNS')?.sum_effective_chain_supply;
    return panel('Protocol assets & GNS exposure','Expanded configured scope · current snapshot. Gross identified assets, not net equity or unrestricted cash.',kpis(dollarKpi(e.complete?'Estimated total protocol assets':'Priced protocol asset subtotal',e.subtotal,e.complete?'Six configured components':'Incomplete valuation'),tokenKpi('Direct & LP GNS',e.custody.gns),kpi('Direct & LP GNS / effective supply',pct(safeRatio(e.custody.gns,supply,100))))+table(['Asset component','USD'],Object.entries(expandedAssetLabels),([k,label])=>[esc(label),usd(e.parts[k])])+ '<p class="sub">Includes each direct balance and LP principal once. Collectibles may include removed principal; pending fees are not cash. OC ownership is assumed and shortfalls are not netted. Unknown-ownership OC, native gas, GFARM2 and other unverified positions excluded. GNS exposure here excludes collectibles and OC.</p>'+researchDetails('treasury/expanded-asset-history','Expanded gross assets history',()=>chart('Comparable complete expanded gross assets',rows,r=>r.gross)+table(['Date','Gross assets','Coverage'],rows.slice(-10).reverse(),r=>[esc(r.day),usd(r.gross),r.same?(r.complete?'Complete':'Incomplete'):'Different scope'])+'<p class="sub">Latest observation per day after role confirmation. Missing or changed-scope observations are gaps, not zeros. Balance and price changes are not income.</p>'));
}
// The combined LP groups already contain the Safe principal. Never add legacy totals.
function combinedPolPrincipal(d=data){
    const e=expandedCustodyEvidence(d);if(!e)return null;
    const gns=e.lp.length===5&&e.lp.every(r=>r.gns!==null)?sum(...e.lp.map(r=>r.gns)):null;
    return {e,gns};
}
// Native USDC and USDC.e remain separate. Only combine fully read Safe and
// confirmed Base GNS-pair inventories; missing amounts cannot imply zero.
function combinedPolTokenInventory(d=data){
    const combined=combinedPolPrincipal(d);if(!combined)return null;
    const g=treasuryGnsLiquidity(d),u=polUsdcInventory(d),base=provisionalTreasuryEvidence(d),group=combined.e.lp.find(r=>r.role==='Protocol-owned liquidity wallet');
    const core=['arbitrum','base','megaeth','polygon'],pins=arr(d.chains).filter(c=>core.includes(c.chain));
    const safeComplete=g.lpComplete&&pins.length===4&&pins.every(c=>g.managerScope.some(m=>m.chain===c.chain&&m.status==='read'))&&g.rows.every(r=>core.includes(r.position.chain));
    const safeAmount=(x,field,reads)=>safeComplete&&x[reads]===x.positions?(x.positions?x[field]:0n):null;
    const baseValid=base.lp&&group&&group.gns!==null&&Number(base.lp.gns)===group.gns&&d.aggregates.confirmed_custody.issues?.length===0;
    const positions=baseValid?provisionalPositionRows(d.aggregates.provisional_treasury?.lp_positions,base.lp.matched,base.lp.funded):null;
    const overlap=positions?.some(p=>arr(d.dex_positions).some(q=>q.chain==='base'&&addressKey(q.manager)===provisionalBaseManager&&/^\d+$/.test(String(q.id))&&BigInt(q.id)===BigInt(p.id)));
    const baseUsdc=baseValid&&!overlap?polUsdcRaw(base.lp.usdc):null;
    const baseClaims=positions!==null&&!overlap?positions.flatMap(p=>p.legs.filter(t=>t.token===provisionalBaseUsdc)):null;
    const claim=baseClaims&&baseClaims.every(t=>t.collectible!==null)?baseClaims.reduce((a,t)=>a+t.collectible,0n):null;
    const baseGnsClaim=positions!==null&&!overlap?polCollectibleRaw(positions,provisionalBaseGns):null;
    const safeGns=g.rows.map(({position:p})=>{const c=pins.find(c=>c.chain===p.chain),t=p.tokens.find(t=>addressKey(t.token)===addressKey(c?.token));return t?protocolGnsTradeRaw(t.collectible,18):0n;});
    const safeGnsClaim=safeComplete&&g.claimsComplete&&safeGns.every(v=>v!==null)?safeGns.reduce((a,b)=>a+b,0n):null;
    const add=(a,b)=>a===null||b===null?null:a+b;
    return {native:add(safeAmount(u.native,'principal','reads'),baseUsdc),bridged:safeAmount(u.bridged,'principal','reads'),collectible:add(safeAmount(u.native,'collectible','claimReads'),claim),gnsCollectible:add(safeGnsClaim,baseGnsClaim),bridgedCollectible:safeAmount(u.bridged,'collectible','claimReads'),safeComplete,baseComplete:baseUsdc!==null};
}
function polCollectibleRaw(positions,token){
    const values=positions.map(p=>p.legs.find(t=>t.token===token)?.collectible??null);
    return values.every(v=>v!==null)?values.reduce((a,b)=>a+b,0n):null;
}
// The Safe archive is a fixed current NFT registry; match the Base wallet's
// exact GNS/USDC NFT identity set and publication timestamp, not just its day.
// Normalize the Base hourly archive independently of the Safe archive. Never
// match timestamps across different slots, carry balances forward or use a
// conflicting observation. The daily reader remains the legacy fallback.
function polBaseHourlyRows(history,observed,period){
    const step=3600000,end=Date.parse(observed),edge=Math.floor(end/step)*step,slots=period==='1d'?24:168,rows=new Map(),conflicts=new Set();
    if(!Number.isFinite(end))return [];
    for(const r of arr(history?.hourly_rows)){
        const t=Date.parse(r?.observed_at),k=Date.parse(r?.hour);
        if(!Number.isFinite(t)||t>end||!Number.isFinite(k)||k!==Math.floor(t/step)*step||k<edge-(slots-1)*step)continue;
        const row={...r,day:new Date(k).toISOString()},old=rows.get(k);
        if(!old||t>Date.parse(old.observed_at)){rows.set(k,row);conflicts.delete(k);}
        else if(t===Date.parse(old.observed_at)&&JSON.stringify(old)!==JSON.stringify(row))conflicts.add(k);
    }
    return [...rows.entries()].filter(([k])=>!conflicts.has(k)).sort((a,b)=>a[0]-b[0]).map(([,r])=>r);
}
function combinedPolInventoryHistoryRows(d=data,period=assetsPeriod,h=treasuryLpRows(d,period),hourly=false){
    const base=provisionalTreasuryEvidence(d),history=d?.aggregates?.provisional_treasury_history,confirmed=Date.parse(d?.aggregates?.wallet_role_confirmation?.confirmed_at);
    if(!liquidityWalletConfirmed(d)||!h||!base.lp||history?.schema!==1||history.chain!=='base'||history.address!==provisionalTreasuryAddress||history.attribution!=='pending_confirmation')return [];
    const current=provisionalPositionRows(d.aggregates.provisional_treasury?.lp_positions,base.lp.matched,base.lp.funded);
    if(!current)return [];
    const key=p=>p.id+'/'+p.pool,cohort=current.map(key).sort().join('|');
    const safeIds=new Set(h.registry.filter(r=>r.chain==='base'&&addressKey(r.manager)===provisionalBaseManager).map(r=>String(BigInt(r.id))));
    if(current.some(r=>safeIds.has(r.id)))return [];
    const step=3600000,edge=Math.floor(Date.parse(d.observed_at)/step)*step,slots=period==='1d'?24:168;
    const safe=hourly?arr(h.hourlyRows).filter(r=>Date.parse(r.day)>=edge-(slots-1)*step&&Date.parse(r.day)<=edge):financialHistoryRows(h.rows,period,d.observed_at),extra=hourly?polBaseHourlyRows(history,d.observed_at,period):financialHistoryRows(history.days,period,d.observed_at),byDay=new Map(extra.map(r=>[r.day,r])),safeByDay=new Map(safe.map(r=>[r.day,r]));
    const identity=r=>[r.chain,r.owner,r.manager,r.id,r.pool].join('/'),gns=h.registry.filter(r=>r.native_gns===true),gnsIds=new Set(gns.map(identity)),usdc=h.registry.filter(r=>gnsIds.has(identity(r))&&POL_USDC_CONTRACTS[r.chain]?.[addressKey(r.token)]==='USDC'),bridged=h.registry.filter(r=>gnsIds.has(identity(r))&&POL_USDC_CONTRACTS[r.chain]?.[addressKey(r.token)]==='USDC.e');
    const sumRaw=(r,items,decimals,field='principal')=>{const vals=items.map(x=>protocolGnsTradeRaw(r.assets?.[x.key]?.[field],decimals));return vals.every(v=>v!==null)?vals.reduce((a,b)=>a+b,0n):null;};
    const add=(a,b,decimals)=>a===null||b===null?null:signedWalletRawUnits(a+b,decimals);
    return [...new Set([...safe,...extra].filter(r=>Date.parse(r.observed_at)>=confirmed).map(r=>r.day))].sort().map(day=>{
        const a=safeByDay.get(day),b=byDay.get(day),gap={day,gns:null,native:null,bridged:null,gnsCollectible:null,nativeCollectible:null,bridgedCollectible:null,principalUsd:null,observed_at:null,matched:false};
        if(!a||!b||Date.parse(a.observed_at)!==Date.parse(b.observed_at)||Date.parse(a.observed_at)<confirmed||!Number.isSafeInteger(b.block)||b.block<=0||!/^0x[0-9a-f]{64}$/i.test(b.block_hash||'')||!Number.isSafeInteger(b.nft_count)||b.nft_count<0||b.nft_count>20||b.matched_count>b.nft_count)return gap;
        const pos=provisionalPositionRows(b.positions,b.matched_count,b.funded_count),bg=protocolGnsTradeRaw(b.lp_gns,18),bu=protocolGnsTradeRaw(b.lp_usdc,6);
        if(!pos||pos.map(key).sort().join('|')!==cohort||bg===null||bu===null||b.funded_count===0&&(bg!==0n||bu!==0n))return gap;
        const safeUsd=treasuryCompositionValue(a,h.registry,'principal_usd'),baseUsd=financialNonnegative(b.lp_usd),principalUsd=safeUsd!==null&&baseUsd!==null?sum(safeUsd,baseUsd):null;
        return {day,gns:add(sumRaw(a,gns,18),bg,18),native:add(sumRaw(a,usdc,6),bu,6),bridged:add(sumRaw(a,bridged,6),0n,6),gnsCollectible:add(sumRaw(a,gns,18,'collectible'),polCollectibleRaw(pos,provisionalBaseGns),18),nativeCollectible:add(sumRaw(a,usdc,6,'collectible'),polCollectibleRaw(pos,provisionalBaseUsdc),6),bridgedCollectible:add(sumRaw(a,bridged,6,'collectible'),0n,6),principalUsd,observed_at:a.observed_at,matched:true};
    });
}
function combinedPolInventoryHistoryPanel(d=data,period=assetsPeriod){
    const rows=combinedPolInventoryHistoryRows(d,period),known=rows.filter(r=>r.gns!==null&&r.native!==null&&r.bridged!==null);
    return panel('Historical POL token inventory','All configured core networks · matched Safe and Base GNS-pair NFT cohorts after role confirmation. Daily observations only; network filter applies to depth and reference details, not these combined totals.',
        '<p class="sub">'+known.length+'/'+rows.length+' retained dates with complete combined principal. Missing timestamps, changed NFT cohorts and unavailable amounts are gaps, not zeros. Stock changes are not deposits or withdrawals.</p>'+(rows.length?chartGroup(chart('Combined GNS LP principal',rows,'gns',compactAmountLabel),chart('Combined native USDC LP principal',rows,'native',compactAmountLabel),chart('USDC.e LP principal',rows,'bridged',compactAmountLabel))+researchDetails('treasury/combined-token-history-rows','Daily combined token principal',()=>table(['Date','GNS','Native USDC','USDC.e','Evidence'],rows.slice().reverse(),r=>[esc(r.day),vaultAmount(r.gns),vaultAmount(r.native),vaultAmount(r.bridged),r.matched?'Matched cohort':'Missing / changed cohort'])):'<p class="sub">Awaiting comparable post-confirmation Safe and Base archive observations. Earlier Safe history remains in reference details.</p>'));
}
// Net collectible-stock movement, not fees earned. Only adjacent matched dates
// with complete token evidence; normalize by the actual elapsed observation time.
function polCollectibleIntervals(rows,cadence=86400000){
    const out=[];
    for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i],from=Date.parse(a.observed_at),to=Date.parse(b.observed_at);
        if(!a.matched||!b.matched||(a.block!==undefined||b.block!==undefined)&&(!Number.isSafeInteger(a.block)||!Number.isSafeInteger(b.block)||a.block>=b.block)||Date.parse(b.day)-Date.parse(a.day)!==cadence||!Number.isFinite(from)||!Number.isFinite(to)||to<=from)continue;
        const v=[protocolGnsTradeRaw(a.gnsCollectible,18),protocolGnsTradeRaw(b.gnsCollectible,18),protocolGnsTradeRaw(a.nativeCollectible,6),protocolGnsTradeRaw(b.nativeCollectible,6)];
        if(v.some(n=>n===null))continue;
        out.push({a,b,elapsed:to-from,gns:v[1]-v[0],usdc:v[3]-v[2]});
    }
    return out;
}
function polCollectibleRate(rows,cadence=86400000){
    let elapsed=0,gns=0n,usdc=0n,intervals=0,first=null,last=null;
    for(const x of polCollectibleIntervals(rows,cadence)){
        elapsed+=x.elapsed;gns+=x.gns;usdc+=x.usdc;intervals++;first??=x.a.observed_at;last=x.b.observed_at;
    }
    const rate=(v,d)=>elapsed?Number(signedWalletRawUnits(v,d))*86400000/elapsed:null;
    return {gns:rate(gns,18),usdc:rate(usdc,6),hours:elapsed/3600000,intervals,first,last};
}
// Current snapshot Base contract marks, not the change in the USD stock value.
// A missing/zero amount or missing mark cannot establish a token price.
function polCollectibleMarks(d=data){
    const e=expandedCustodyEvidence(d),accounts=e?.accounts.filter(a=>a.chain==='base')||[];
    const mark=token=>{
        const values=accounts.flatMap(a=>a.tokens).filter(t=>t.token===token&&t.amount>0&&t.usd>0).map(t=>t.usd/t.amount);
        return values.length&&values.every(v=>Number.isFinite(v)&&v>0&&Math.abs(v/values[0]-1)<1e-8)?values[0]:null;
    };
    return {gns:mark(provisionalBaseGns),usdc:mark(provisionalBaseUsdc)};
}
// Simple annualized net stock growth, not fee APR or total investment return.
// Use the SAME matched intervals for numerator and time-weighted average capital.
function polCollectibleApr(rows,marks,cadence=86400000){
    const empty={apr:null,dailyUsd:null,avgPrincipal:null,hours:0,intervals:0};
    if(!marks||![marks.gns,marks.usdc].every(v=>Number.isFinite(v)&&v>0))return empty;
    let elapsed=0,capitalTime=0,change=0,intervals=0;
    for(const x of polCollectibleIntervals(rows,cadence)){
        const a=financialNonnegative(x.a.principalUsd),b=financialNonnegative(x.b.principalUsd);
        if(!(a>0)||!(b>0))continue;
        const delta=Number(signedWalletRawUnits(x.gns,18))*marks.gns+Number(signedWalletRawUnits(x.usdc,6))*marks.usdc;
        if(!Number.isFinite(delta))continue;
        elapsed+=x.elapsed;capitalTime+=(a/2+b/2)*x.elapsed;change+=delta;intervals++;
    }
    if(!elapsed||!Number.isFinite(capitalTime)||!(capitalTime>0)||!Number.isFinite(change))return empty;
    const avgPrincipal=capitalTime/elapsed,dailyUsd=change*86400000/elapsed,apr=dailyUsd*365/avgPrincipal*100;
    return [avgPrincipal,dailyUsd,apr].every(Number.isFinite)?{apr,dailyUsd,avgPrincipal,hours:elapsed/3600000,intervals}:empty;
}
function polCollectiblesPanel(d=data,period=assetsPeriod){
    const t=combinedPolTokenInventory(d),daily=combinedPolInventoryHistoryRows(d,period),short=['1d','7d'].includes(period),hourly=short?combinedPolInventoryHistoryRows(d,period,treasuryLpRows(d,period),true):[],dailyRate=polCollectibleRate(daily),hourlyRate=polCollectibleRate(hourly,3600000);
    // A single recent hour must not displace a longer comparable daily history.
    // Choose one cadence for the headline; never add overlapping intervals.
    const useHourly=hourlyRate.intervals>0&&hourlyRate.hours>=dailyRate.hours,cadence=useHourly?3600000:86400000,rows=useHourly?hourly:daily,r=useHourly?hourlyRate:dailyRate,marks=polCollectibleMarks(d),apr=polCollectibleApr(rows,marks,cadence);
    const source=useHourly?'Matched hourly observations':(short?'Daily fallback — insufficient comparable hourly coverage':'Matched daily observations');
    const aprCoverage=apr.intervals?fmt(apr.hours,2)+' observed hours · '+apr.intervals+'/'+r.intervals+' priced intervals'+(apr.hours<168?' · short history':''):'Requires comparable priced principal and token marks';
    const coverage=r.intervals?fmt(r.hours,2)+' observed hours · '+r.intervals+' matched interval'+(r.intervals===1?'':'s'):'Requires two comparable observations';
    const rate=(v,symbol)=>v===null?'—':(v>0?'+':v<0?'−':'')+fmt(Math.abs(v),2)+' '+symbol+'/day';
    const stock=(label,v,symbol)=>v===null?kpi(label,'—','Separate from principal'):kpi(label,fmt(v,2)+' '+symbol,'Separate from principal').replace('<div class="value','<div title="'+esc(v+' '+symbol)+'" class="value');
    const native=polUsdcText(t?.collectible??null),gns=t?.gnsCollectible==null?null:signedWalletRawUnits(t.gnsCollectible,18);
    return panel('POL collectibles','All configured core networks and confirmed Base liquidity wallet. Current collectible token balances and average net change per 24 hours in the selected history period.',
        kpis(stock('Collectible GNS',gns,'GNS'),stock('Collectible native USDC',native,'USDC'),kpi('Avg. net GNS collectibles / day',rate(r.gns,'GNS'),coverage),kpi('Avg. net USDC collectibles / day',rate(r.usdc,'USDC'),coverage),kpi('Net collectible APR (indicative)',pct(apr.apr),aprCoverage),kpi('Avg. net collectibles / day (USD)',usd(apr.dailyUsd),apr.intervals?'Average LP principal: '+usd(apr.avgPrincipal):aprCoverage))+
        '<p class="sub">Collectible USDC.e (separate): '+vaultAmount(polUsdcText(t?.bridgedCollectible??null),'USDC.e')+'. '+(r.intervals?'Measured '+esc(dt(r.first))+' → '+esc(dt(r.last))+'. Only complete adjacent '+(useHourly?'hours':'dates')+' count; missing intervals are excluded. ':'')+esc(source)+'. Net stock change may be negative after collections. Collectibles may include removed principal; this is not gross fee accrual, realized income or a forecast.</p>'+
        '<p class="sub">Indicative APR = annualized GNS + native USDC net token growth, valued at current Base snapshot marks, divided by elapsed-time-weighted average combined LP principal (historical USD marks, endpoint average). Excludes USDC.e and other collectible assets, price appreciation and compounding. Only matched intervals with positive priced principal at both ends count. '+(apr.intervals?'APR coverage: '+esc(aprCoverage)+'. '+(apr.hours<168?'Less than seven days of usable observations; the annualization is highly sensitive to short-term activity. ':''):'Missing marks or principal withhold APR; not zero. ')+'Not a fee yield or total LP return.</p>'+
        (short&&!useHourly&&hourlyRate.intervals?'<p class="sub">Separate recent hourly evidence: '+esc(fmt(hourlyRate.hours,2)+' observed hours; '+rate(hourlyRate.gns,'GNS')+'; '+rate(hourlyRate.usdc,'USDC')+'. Not combined with the daily estimate.')+'</p>':'')+
        (rows.length?researchDetails('treasury/pol-collectible-history','Historical collectible balances',()=>chartGroup(chart('Collectible GNS',rows,'gnsCollectible',compactAmountLabel,null,cadence),chart('Collectible native USDC',rows,'nativeCollectible',compactAmountLabel,null,cadence))+table(['Observation','GNS','Native USDC','USDC.e'],rows.slice().reverse(),r=>[esc(r.observed_at?dt(r.observed_at):useHourly?dt(r.day):r.day),vaultAmount(r.gnsCollectible),vaultAmount(r.nativeCollectible),vaultAmount(r.bridgedCollectible)])):'') );
}
function expandedPolPrincipalPanel(d=data){
    const r=combinedPolPrincipal(d);if(!r)return '';
    const {e,gns}=r, tokens=combinedPolTokenInventory(d), ownership=d===data?overviewDexOwnership(true):null;
    return panel('POL health','Configured DAO Safe NFTs and team-confirmed Base GNS/USDC liquidity wallet. Principal and collectible balances shown separately; excludes unverified positions; any ownership ratio uses the modeled DEX subset only.',kpis(dollarKpi(e.lpComplete?'Combined identified principal':'Priced LP principal subtotal',e.principal,`${e.lp.filter(r=>r.usd!==null).length}/5 network / wallet groups`),tokenKpi('GNS principal',gns,'Combined configured LP groups'),tokenKpi('Native USDC principal',polUsdcText(tokens?.native??null),'Combined GNS pairs · recognized contracts'),tokenKpi('USDC.e principal',polUsdcText(tokens?.bridged??null),'Recognized bridged GNS pairs'),...(ownership?.baseMatched?[kpi('POL share of modeled DEX GNS',pct(ownership.gnsOwnership.minimum),ownership.modeled+'/'+(ownership.candidates??'—')+' candidate pools modeled')]:[]))+table(['Network','Wallet role','GNS principal','USD principal'],e.lp,r=>[esc(chain(r.chain)),esc(r.role),vaultAmount(r.gns,'GNS'),usd(r.usd)])+'<p class="sub">The Base liquidity wallet is included once in POL. The dated combined scope does not rewrite previous Safe-only inventory or market-depth history. Direct wallet balances are not deployed LP principal.</p>');
}
function expandedCustodyPanel(d=data){
    const e=expandedCustodyEvidence(d);if(!e)return walletRoleEvidence(d).length?panel('Expanded protocol custody','Dated configured-token inventory.','<p class="sub">Awaiting validated expanded custody observations.</p>'):'';
    const supply=arr(d?.aggregates?.supply).find(r=>r.asset==='GNS')?.sum_effective_chain_supply;
    return panel('Expanded protocol custody','Configured ERC-20 wallets plus identified LP principal; included in expanded gross assets. Do not add to the gross-assets headline.',kpis(dollarKpi(e.complete?'Configured custody value':'Priced custody subtotal',e.combined,`${e.accounts.filter(a=>a.complete).length}/17 wallet-network observations fully priced`),dollarKpi('Direct ERC-20 custody',e.direct),dollarKpi('LP principal',e.principal),tokenKpi('GNS custody & LP principal',e.gns),kpi('GNS / four-chain effective supply',pct(safeRatio(e.gns,supply,100))))+[...new Set(e.accounts.map(a=>a.role))].map(role=>{const rows=e.accounts.filter(a=>a.role===role),priced=rows.filter(a=>a.usd!==null);return researchDetails('treasury/expanded-custody-role/'+role,role+' · '+rows.length+' networks · '+usd(priced.length?sum(...priced.map(a=>a.usd)):null),()=>table(['Network','Wallet','Priced ERC-20 subtotal','Coverage'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.address,r.address),usd(r.usd),r.tokens.filter(t=>t.usd!==null).length+'/'+r.tokens.length+' priced']));}).join('')+researchDetails('treasury/expanded-custody-tokens','Exact configured token balances',()=>table(['Network','Wallet','Token','Balance','USD'],e.accounts.flatMap(a=>a.tokens.map(t=>({...t,chain:a.chain,role:a.role}))),r=>[esc(chain(r.chain)),esc(r.role),assetContractCell(r.chain,r.token,r.symbol),vaultAmount(r.amount,r.symbol),usd(r.usd)]))+'<p class="sub">Excludes native gas balances, GFARM2 (shown separately), collectible tokens, vault claims, pending fees, OC, other DeFi assets and unknown wallets. Four core chains; Base liquidity wallet only on Base. Internal transfers are not added. No historical ownership or unrestricted cash claim.</p>');
}
// Daily observations are separate from the legacy Safe-only scope.
function expandedHistoryDays(d,field,policy,period=assetsPeriod){
    const h=d?.aggregates?.[field], now=Date.parse(d?.observed_at),confirmation=Date.parse('2026-12-15T13:09:00+02:00');
    if(h?.schema!==1||h.policy!==policy||!Number.isFinite(now)||now<confirmation)return [];
    const start=Date.parse(new Date(now).toISOString().slice(0,10))-(Math.min(365,overviewPeriodDays(period)||365)-1)*86400000, rows=new Map(), conflicts=new Set();
    for(const r of arr(h.days).slice(-365)){
        const t=Date.parse(r?.observed_at);if(!Number.isFinite(t)||t>now||t<confirmation||Date.parse(r.day)<start||new Date(t).toISOString().slice(0,10)!==r.day||!Array.isArray(r.rows))continue;
        if(rows.has(r.day)){conflicts.add(r.day);continue;}rows.set(r.day,r);
    }
    return [...rows.values()].filter(r=>!conflicts.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day));
}
function expandedCustodyHistoryRows(d,account,period=assetsPeriod){
    const days=expandedHistoryDays(d,'expanded_custody_history','expanded_wallet_stocks_v1',period), ids=account.tokens.map(t=>t.token).sort(),gns=account.tokens.find(t=>t.native_gns)?.token;
    const value=v=>typeof v==='string'&&v.length<=220&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0&&Number(v)<1e78?Number(v):null;
    return days.map(day=>{
        const hits=day.rows.filter(r=>r?.chain===account.chain&&r.address===account.address),r=hits[0];
        const same=hits.length===1&&r.role===account.role&&r.gns_token===gns&&r.amounts&&Object.keys(r.amounts).sort().join('/')===ids.join('/')&&r.expected===ids.length&&Number.isSafeInteger(r.priced)&&r.priced>=0&&r.priced<=r.expected;
        const amounts=same?Object.fromEntries(ids.map(t=>[t,value(r.amounts[t])])):{};
        const usd=same&&r.priced===r.expected&&Object.values(amounts).every(v=>v!==null)?value(r.usd):null;
        return {day:day.day,amounts,gns:amounts[gns]??null,usd,same,priced:same?r.priced:null,expected:ids.length};
    });
}
function expandedCustodyHistoryPanel(d=data,scope=selectedChain,period=assetsPeriod){
    const e=expandedCustodyEvidence(d);if(!e)return '';
    return researchDetails('treasury/expanded-wallet-history','Historical balances by protocol wallet',()=>'<p class="sub">Latest retained daily stock per wallet and network since role confirmation. Token universe changes and missing valuations create gaps; balances are not cash flows. '+esc(period)+' · selected network.</p>'+e.accounts.filter(a=>scope==='all'||a.chain===scope).map(a=>researchDetails('treasury/wallet-history/'+a.chain+'/'+a.address,chain(a.chain)+' · '+a.role,()=>{
        const rows=expandedCustodyHistoryRows(d,a,period);
        return chart('Fully priced direct ERC-20 custody',rows,'usd')+chart('Direct GNS balance',rows,'gns',x=>compactAmountLabel(x)+' GNS')+table(['Date',...a.tokens.map(t=>t.symbol),'USD custody','Coverage'],rows.slice(-10).reverse(),r=>[esc(r.day),...a.tokens.map(t=>vaultAmount(r.amounts[t.token]??null)),usd(r.usd),r.same?esc(r.priced+'/'+r.expected+' priced'):'Missing / changed scope']);
    })).join(''));
}
function expandedPolHistoryRows(d,band,side,scope='all',period=assetsPeriod){
    const days=expandedHistoryDays(d,'expanded_pol_history','expanded_pol_daily_cohorts_v1',period);
    const parse=day=>{const hits=arr(day?.rows).filter(r=>r?.scope===scope&&r.band===band&&r.side===side),r=hits[0];if(hits.length!==1||! /^[0-9a-f]{64}$/.test(r.modeled_basis||'')||! /^[0-9a-f]{64}$/.test(r.matched_basis||'')||!Number.isSafeInteger(r.modeled)||r.modeled<1||!Number.isSafeInteger(r.matched)||r.matched<0||r.matched>r.modeled||!Number.isFinite(r.measured)||r.measured<=0)return null;
        if(r.matched===0)return r.own===null&&r.total===null?r:null;
        return Number.isFinite(r.own)&&r.own>=0&&Number.isFinite(r.total)&&r.total>0&&r.own<=r.total*(1+1e-10)&&r.total<=r.measured*(1+1e-10)?r:null;};
    const currentDay=days.find(r=>Date.parse(r.observed_at)===Date.parse(d.observed_at)), current=parse(currentDay);
    return days.map(day=>{const r=parse(day),same=!!(r&&current&&r.modeled_basis===current.modeled_basis&&r.matched_basis===current.matched_basis&&r.modeled===current.modeled&&r.matched===current.matched);
        return {day:day.day,matched:r?.matched??null,modeled:r?.modeled??null,same,own:same?r.own:null,share:same?safeRatio(r.own,r.total,100):null,minimum:same?safeRatio(r.own,r.measured,100):null};});
}
function expandedPolHistoryPanel(d=data,scope=selectedChain,period=assetsPeriod){
    if(expandedPolDepthMap(d,2,'sell',scope)===null)return '';
    return researchDetails('treasury/expanded-pol-history','Historical POL depth · combined scope',()=>'<p class="sub">Daily stocks for the current modeled and complete-attribution pool cohorts. A different pool or ownership scope creates a gap. Shares are for modeled CL pools, not the entire DEX market. '+esc(period)+'.</p>'+[2,1,5,10,25].map(b=>researchDetails('treasury/expanded-pol-history/'+b,'±'+b+'% buy / sell depth',()=>['sell','buy'].map(side=>{
        const rows=expandedPolHistoryRows(d,b,side,scope,period),label=(side==='sell'?'−':'+')+b+'%';
        return chart('Identified POL GNS · '+label,rows,'own',x=>compactAmountLabel(x)+' GNS')+chart('Minimum identified share · '+label,rows,'minimum',pct)+table(['Date','Identified GNS','Share · matched','Minimum share','Matched / modeled'],rows.slice(-10).reverse(),r=>[esc(r.day),vaultAmount(r.own),pct(r.share),pct(r.minimum),r.same?esc(r.matched+'/'+r.modeled):'Missing / changed cohort']);
    }).join(''))).join(''));
}
function governanceGfarm2Rows(d=data){
    const e=d?.aggregates?.governance_gfarm2, tokens={ethereum:'0x831091da075665168e01898c6dac004a867f1e1b',polygon:'0x7075cab6bcca06613e2d071bd918d1a0241379e2'};
    if(e?.schema!==1||!Array.isArray(e.rows))return [];
    const number=v=>typeof v==='string'&&v.length<=220&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null, out=[];
    for(const c of Object.keys(tokens))for(const [address,pair] of Object.entries(confirmedWalletRoles).filter(([,p])=>p[1]==='governance')){
        const pins=arr(d.legacy_tokens).filter(p=>p.chain===c),pin=pins[0],rs=e.rows.filter(r=>r?.chain===c&&r.address===address),r=rs[0];
        if(pins.length!==1||rs.length!==1||r.token!==tokens[c]||addressKey(pin.token)!==r.token||!Number.isSafeInteger(pin.block)||pin.block<=0||r.block!==pin.block||!/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')||r.block_hash!==pin.block_hash)continue;
        const amount=number(r.amount), price=number(r.price_usd), source='https://coins.llama.fi/prices/historical/'+pin.timestamp+'/'+c+':'+r.token+'?searchWidth=1h',valid=price>0&&Number.isSafeInteger(r.price_timestamp)&&Number.isSafeInteger(pin.timestamp)&&Math.abs(r.price_timestamp-pin.timestamp)<=3600&&r.price_source===source;
        const mark=amount===0?0:amount!==null&&valid&&Number.isFinite(amount*price)?amount*price:null;
        out.push({chain:c,address,role:pair[0],token:r.token,amount:amount===null?null:r.amount,price:valid?price:null,usd:mark,equivalent:amount===null?null:amount*1000,source:valid?source:null,stamp:valid?r.price_timestamp:null});
    }return out;
}
function governanceGfarm2Panel(d=data){const rows=governanceGfarm2Rows(d);if(!rows.length&&!walletRoleEvidence(d).length)return '';return panel('Governance wallet GFARM2','Legacy token balances; separate GFARM2 contract-specific market marks, not GNS or migration-implied pricing.',rows.length?table(['Wallet','Network','GFARM2 balance','GFARM2 USD / token','Marked USD value','Hypothetical GNS equivalent'],rows,r=>[addressLink(r.chain,r.address,r.role),esc(chain(r.chain)),vaultAmount(r.amount,'GFARM2'),r.price===null?'—':link(r.source,usd(r.price))+' <span class="sub">'+esc(dt(new Date(r.stamp*1000).toISOString()))+'</span>',usd(r.usd),vaultAmount(r.equivalent,'GNS')])+'<p class="sub">The historical 1:1,000 conversion ratio is not a market price or a live redemption promise. USD marks are external references, not executable proceeds. Missing quotes remain unavailable. Excluded from existing treasury totals.</p>':'<p class="sub">Awaiting pinned GFARM2 balance and contract-specific price observations.</p>');}
function provisionalTreasuryEvidence(d=data){
    const pins=arr(d?.chains).filter(c=>c.chain==='base'), pin=pins[0], row=d?.aggregates?.provisional_treasury;
    const overlap=addressKey(pin?.configured_treasury)===provisionalTreasuryAddress||addressKey(d?.aggregates?.operating_wallet?.address)===provisionalTreasuryAddress||arr(d?.wallet_tokens).some(t=>t.chain==='base'&&addressKey(t.wallet)===provisionalTreasuryAddress)||arr(d?.dex_positions).some(t=>t.chain==='base'&&addressKey(t.owner)===provisionalTreasuryAddress);
    const valid=pins.length===1&&!overlap&&row?.schema===1&&row.chain==='base'&&row.address===provisionalTreasuryAddress&&(row.attribution==='pending_confirmation'||(row.attribution==='team_confirmed_role'&&liquidityWalletConfirmed(d)))&&addressKey(pin.token)===provisionalBaseGns&&Number.isSafeInteger(pin.block)&&pin.block>0&&row.block===pin.block&&/^0x[0-9a-f]{64}$/i.test(pin.block_hash||'')&&row.block_hash===pin.block_hash;
    const quantity=v=>typeof v==='string'&&v.length<=220&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0?v:null;
    const tokens=[[provisionalBaseGns,'GNS'],[provisionalBaseUsdc,'USDC']].map(([token,symbol])=>{
        const matched=valid?arr(row.tokens).filter(t=>t?.token===token):[],r=matched.length===1?matched[0]:null;
        const amount=quantity(r?.amount),mark=quantity(r?.usd),usd=amount!==null&&(Number(amount)===0?Number(mark)===0&&mark!==null:Number(mark)>0)?mark:null;
        return {token,symbol,amount,usd};
    });
    const total=tokens.every(t=>t.usd!==null)?sum(...tokens.map(t=>t.usd)):null, published=valid?quantity(row.direct_erc20_usd):null;
    const subtotal=total!==null&&published!==null&&Math.abs(Number(published)-total)<=1e-10*Math.max(1,total)?total:null;
    const count=valid&&row.lp_manager===provisionalBaseManager&&typeof row.lp_nft_count==='string'&&/^\d{1,78}$/.test(row.lp_nft_count)&&BigInt(row.lp_nft_count)<(1n<<256n)?row.lp_nft_count:null;
    const lp=valid&&count!==null?row.lp_principal:null;
    const coverage=lp?.complete===true&&Number.isSafeInteger(lp.observed)&&lp.observed>=0&&lp.observed<=20&&BigInt(lp.observed)===BigInt(count)&&Number.isSafeInteger(lp.matched)&&lp.matched>=0&&lp.matched<=lp.observed&&Number.isSafeInteger(lp.funded)&&lp.funded>=0&&lp.funded<=lp.matched;
    const lpGns=coverage?quantity(lp.gns):null,lpUsdc=coverage?quantity(lp.usdc):null;
    const lpValid=lpGns!==null&&lpUsdc!==null&&(lp.funded>0||(Number(lpGns)===0&&Number(lpUsdc)===0));
    const lpMark=lpValid?quantity(lp.usd):null;
    const lpUsd=lpMark!==null&&((Number(lpGns)===0&&Number(lpUsdc)===0)?Number(lpMark)===0:Number(lpMark)>0)?lpMark:null;
    const depth=lpValid?row.depth:null, direct=tokens[0].amount;
    const combined=quantity(depth?.combined_gns), expected=direct!==null&&lpValid?Number(direct)+Number(lpGns):null;
    const combinedGns=depth?.schema===1&&combined!==null&&expected!==null&&Number.isFinite(expected)&&Math.abs(Number(combined)-expected)<=1e-10*Math.max(1,expected)?combined:null;
    const side=v=>v&&['total_gns','total_quote','identified_gns','identified_quote'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])&&v[k]>=0)&&v.total_gns>0&&v.total_quote>0&&v.identified_gns<=v.total_gns*(1+1e-12)&&v.identified_quote<=v.total_quote*(1+1e-12)?v:null;
    let depthRows=[], depthValid=false;
    if(depth?.schema===1&&Array.isArray(depth.pools)&&Number.isSafeInteger(depth.funded_pools)&&depth.funded_pools>=0&&depth.funded_pools<=lp.funded&&depth.pools.length===depth.funded_pools&&new Set(depth.pools.map(p=>p?.address)).size===depth.pools.length&&depth.pools.every(p=>/^0x[0-9a-f]{40}$/.test(p?.address||''))){
        depthRows=depth.pools.map(p=>({address:p.address,buy:side(p.buy),sell:side(p.sell)}));
        depthValid=Number.isSafeInteger(depth.matched_pools)&&depth.matched_pools===depthRows.filter(p=>p.buy&&p.sell).length&&((depth.status==='complete'&&depth.funded_pools>0&&depth.matched_pools===depth.funded_pools)||(depth.status==='partial'&&depth.matched_pools<depth.funded_pools)||(depth.status==='no_funded_positions'&&depth.funded_pools===0&&lp.funded===0));
    }
    return {visible:pins.length>0,overlap,valid,block:valid?row.block:null,tokens,gns:direct,subtotal,native:valid?quantity(row.native_balance):null,count,lp:lpValid?{gns:lpGns,usdc:lpUsdc,usd:lpUsd,matched:lp.matched,funded:lp.funded}:null,combinedGns,depth:depthValid?{rows:depthRows,matched:depth.matched_pools,funded:depth.funded_pools}:null};
}
// Keep NFT identity and fee arithmetic exact in raw token units. A failed
// collect simulation does not invalidate independently observed principal.
function provisionalPositionRows(rows,matched,funded){
    const uint=(v,bits)=>typeof v==='string'&&/^\d{1,78}$/.test(v)&&BigInt(v)<(1n<<BigInt(bits))?BigInt(v):null;
    if(!Number.isSafeInteger(matched)||!Number.isSafeInteger(funded)||funded<0||funded>matched||matched>20||!Array.isArray(rows)||rows.length!==matched)return null;
    const ids=new Set(),out=[];let active=0;
    for(const p of rows){
        const id=uint(p?.id,256),liquidity=uint(p?.liquidity_raw,128),pool=p?.pool;
        if(id===null||ids.has(String(id))||liquidity===null||!/^0x[0-9a-f]{40}$/.test(pool||'')||/^0x0{40}$/.test(pool)||!Array.isArray(p.legs)||p.legs.length!==2||p.legs[0]?.token!==provisionalBaseUsdc||p.legs[1]?.token!==provisionalBaseGns)return null;
        ids.add(String(id));if(liquidity>0n)active++;
        const legs=p.legs.map(t=>{
            const stored=uint(t.stored_raw,128),collectible=uint(t.collectible_raw,128);
            let lower=null,upper=null;
            if(stored!==null&&collectible!==null&&(liquidity>0n||collectible<=stored)){
                lower=collectible>stored?collectible-stored:0n;upper=collectible;
                if(uint(t.fee_lower_raw,128)!==lower||uint(t.fee_upper_raw,128)!==upper)lower=upper=null;
            }
            return {token:t.token,collectible:lower!==null?collectible:null,lower,upper};
        });
        out.push({id:String(id),pool,liquidity:String(liquidity),legs});
    }
    return active===funded?out:null;
}
// The per-NFT principal breakdown is optional on older publications. Verify
// identity and exact token sums against the independently validated LP subtotal.
// Decimal quantities may use scientific notation in Python's exact Decimal
// serialization (for example 1E-18). Reject fractional raw units and bound work.
function polPrincipalRawUnits(v,dec){
    const m=typeof v==='string'&&v.length<=220?/^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,3}))?$/.exec(v):null;
    if(!m)return null;
    const fraction=m[2]||'',shift=dec+Number(m[3]||0)-fraction.length;
    if(!Number.isSafeInteger(shift)||Math.abs(shift)>256)return null;
    let n=BigInt(m[1]+fraction);
    if(shift>=0)n*=10n**BigInt(shift);
    else{const divisor=10n**BigInt(-shift);if(n%divisor)return null;n/=divisor;}
    return n<(1n<<256n)?n:null;
}
function basePolPrincipalRows(d=data){
    const r=provisionalTreasuryEvidence(d), w=d?.aggregates?.provisional_treasury, evidence=w?.lp_principal_positions;
    if(!liquidityWalletConfirmed(d)||!r.valid||!r.lp||evidence?.schema!==1||evidence.complete!==true)return null;
    const inventory=provisionalPositionRows(w.lp_positions,r.lp.matched,r.lp.funded);
    if(inventory===null||!Array.isArray(evidence.rows)||evidence.rows.length!==inventory.length)return null;
    const ids=new Map(inventory.map(p=>[p.id,p])), seen=new Set(),out=[];
    const uint=v=>typeof v==='string'&&/^\d{1,78}$/.test(v)&&BigInt(v)<(1n<<256n)?BigInt(v):null;
    const units=polPrincipalRawUnits;
    let g=0n,u=0n;
    for(const p of evidence.rows){
        const prior=ids.get(p?.id),gns=uint(p?.gns_raw),usdc=uint(p?.usdc_raw);
        if(!prior||seen.has(p.id)||prior.pool!==p.pool||prior.liquidity!==p.liquidity_raw||gns===null||usdc===null||gns!==units(p.gns,18)||usdc!==units(p.usdc,6)||(prior.liquidity==='0'&&(gns!==0n||usdc!==0n)))return null;
        let status='unknown';const b=p.price_range;
        if(prior.liquidity==='0')status='empty';
        else if(b&&[b.tick_lower,b.tick_upper,b.current_tick].every(t=>Number.isSafeInteger(t)&&Math.abs(t)<=887272)&&b.tick_lower<b.tick_upper)status=b.tick_lower<=b.current_tick&&b.current_tick<b.tick_upper?'in_range':'out_of_range';
        if(status!==p.range_status)return null;
        seen.add(p.id);g+=gns;u+=usdc;out.push({...p,range_status:status});
    }
    if(g!==units(r.lp.gns,18)||u!==units(r.lp.usdc,6))return null;
    return out;
}
function basePolRangeCapital(rows,total){
    const known=rows.map(r=>financialNonnegative(r.usd));
    if(known.some(v=>v===null)||financialNonnegative(total)===null||Math.abs(known.reduce((a,b)=>a+b,0)-Number(total))>1e-8*Math.max(1,Number(total)))return null;
    const value=k=>rows.reduce((n,r,i)=>n+(r.range_status===k?known[i]:0),0);
    return {inRange:value('in_range'),outOfRange:value('out_of_range'),unknown:value('unknown'),empty:value('empty'),total:Number(total)};
}
// Archive v0.7.544 strips ticks but retains reconciled raw principal and
// the collector's range classification. Verify identity and native totals
// again; never infer older individual capital from the aggregate.
function basePolArchiveRow(r,current){
    const gap={day:r.day,observed_at:r.observed_at,block:r.block,block_hash:r.block_hash,positions:null,capital:null};
    if(!Number.isSafeInteger(r.block)||r.block<=0||!/^0x[0-9a-f]{64}$/i.test(r.block_hash||'')||!Number.isSafeInteger(r.nft_count)||r.nft_count<0||r.nft_count>20||r.matched_count>r.nft_count)return gap;
    const pos=provisionalPositionRows(r.positions,r.matched_count,r.funded_count),e=r.principal_positions;
    if(!pos||e?.schema!==1||e.complete!==true||!Array.isArray(e.rows)||e.rows.length!==pos.length||(current!==null&&pos.length!==current.length))return gap;
    const registry=new Map(pos.map(p=>[p.id,p])),ids=current===null?null:new Map(current.map(p=>[p.id,p.pool])),seen=new Set(),out=[];
    let g=0n,u=0n;
    for(const p of e.rows){
        const x=registry.get(p?.id),gns=polPrincipalRawUnits(p?.gns_raw,0),usdc=polPrincipalRawUnits(p?.usdc_raw,0);
        if(!x||seen.has(p.id)||(ids!==null&&x.pool!==ids.get(p.id))||p.pool!==x.pool||p.liquidity_raw!==x.liquidity||gns===null||usdc===null||!/^\d+$/.test(p.gns_raw)||!/^\d+$/.test(p.usdc_raw))return gap;
        const empty=x.liquidity==='0',usd=financialNonnegative(p.usd);
        if(empty&&(gns!==0n||usdc!==0n)||empty!== (p.range_status==='empty')||!['empty','in_range','out_of_range','unknown'].includes(p.range_status)||usd!==null&&((usd===0)!==(gns===0n&&usdc===0n)))return gap;
        seen.add(p.id);g+=gns;u+=usdc;
        const claim=(token,dec)=>{const v=x.legs.find(t=>t.token===token)?.collectible;return v==null?null:signedWalletRawUnits(v,dec);};
        out.push({id:p.id,pool:p.pool,liquidity:x.liquidity,range_status:p.range_status,usd,gnsCollectible:claim(provisionalBaseGns,18),nativeCollectible:claim(provisionalBaseUsdc,6)});
    }
    if(g!==polPrincipalRawUnits(r.lp_gns,18)||u!==polPrincipalRawUnits(r.lp_usdc,6))return gap;
    const capital=basePolRangeCapital(out,r.lp_usd);
    // Missing USD marks do not destroy otherwise valid native claims.
    return {...gap,positions:out.map(p=>({...p,principalUsd:capital?p.usd:null})),capital};
}
function basePolHistoricalRows(d=data,period=assetsPeriod,hourly=false,fixedCohort=true){
    const current=basePolPrincipalRows(d),history=d?.aggregates?.provisional_treasury_history,confirmed=Date.parse(d?.aggregates?.wallet_role_confirmation?.confirmed_at),now=Date.parse(d?.observed_at),w=d?.aggregates?.provisional_treasury;
    if(!current||!Number.isFinite(confirmed)||!Number.isFinite(now)||now<confirmed||history?.schema!==1||history.chain!=='base'||history.address!==provisionalTreasuryAddress||history.attribution!=='pending_confirmation')return [];
    if(current.some(r=>arr(d.dex_positions).some(q=>q.chain==='base'&&addressKey(q.manager)===provisionalBaseManager&&/^\d+$/.test(String(q.id))&&BigInt(q.id)===BigInt(r.id))))return [];
    // The current verified pin can supply the current slot even on legacy
    // archives which have not retained the per-position principal yet.
    const day=new Date(now).toISOString().slice(0,10),hour=new Date(Math.floor(now/3600000)*3600000).toISOString(),latest={day,hour,observed_at:d.observed_at,block:w.block,block_hash:w.block_hash,nft_count:Number(w.lp_nft_count),matched_count:w.lp_principal.matched,funded_count:w.lp_principal.funded,lp_gns:w.lp_principal.gns,lp_usdc:w.lp_principal.usdc,lp_usd:w.lp_principal.usd,positions:w.lp_positions,principal_positions:w.lp_principal_positions};
    const raw=hourly?polBaseHourlyRows({hourly_rows:[...arr(history.hourly_rows).filter(r=>Date.parse(r?.hour)!==Date.parse(hour)),latest]},d.observed_at,period):financialHistoryRows([...arr(history.days).filter(r=>r?.day!==day),latest],period,d.observed_at);
    return raw.filter(r=>Date.parse(r.observed_at)>=confirmed).map(r=>basePolArchiveRow(r.block>w.block||r.block===w.block&&r.block_hash!==w.block_hash?{...r,block:null}:r,fixedCohort?current:null));
}
// Wallet-level stocks may span NFT replacements. Never pass these rows into
// the fixed-cohort earnings calculations above/below.
function basePolInventoryTransitions(rows){
    const changes=[];
    for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i];
        if(!a.positions||!b.positions||!Number.isSafeInteger(a.block)||!Number.isSafeInteger(b.block)||a.block>=b.block||Date.parse(a.observed_at)>=Date.parse(b.observed_at))continue;
        const old=new Map(a.positions.map(p=>[p.id,p])),now=new Map(b.positions.map(p=>[p.id,p]));
        if(b.positions.some(p=>old.has(p.id)&&old.get(p.id).pool!==p.pool))continue;
        const appeared=b.positions.filter(p=>!old.has(p.id)).map(p=>p.id),absent=a.positions.filter(p=>!now.has(p.id)).map(p=>p.id),changed=b.positions.filter(p=>old.has(p.id)&&old.get(p.id).liquidity!==p.liquidity).map(p=>p.id);
        if(appeared.length||absent.length||changed.length)changes.push({from:a.observed_at,to:b.observed_at,fromBlock:a.block,toBlock:b.block,appeared,absent,changed,before:a.capital?.total??null,after:b.capital?.total??null});
    }
    return changes;
}
function basePolInventoryTimeline(d=data,period=assetsPeriod){
    const hourly=['1d','7d'].includes(period),rows=basePolHistoricalRows(d,period,hourly,false),changes=basePolInventoryTransitions(rows),cadence=hourly?3600000:86400000;
    const stocks=rows.map(r=>({day:r.day,principal:r.capital?.total??null,inRange:r.capital?.inRange??null,share:r.capital?.unknown===0?safeRatio(r.capital.inRange,r.capital.total,100):null,nfts:r.positions?.length??null}));
    const ids=xs=>xs.length?xs.map(basePolUniswapNftLink).join(' · '):'—';
    return panel('Base POL repositioning timeline','Wallet-scoped principal and inventory across verified NFT replacements, after role confirmation. Not a fee or transfer ledger.',
        '<p class="sub">'+esc(rows.filter(r=>r.positions!==null).length+'/'+rows.length)+' complete retained '+(hourly?'hourly':'daily')+' inventories. New and absent IDs identify differences between observations, not the exact transaction or intervening activity. Principal changes include price marks.</p>'+
        (changes.length?table(['Observation interval','Appeared NFTs','Absent NFTs','Liquidity changed','Principal before','Principal after'],changes.slice(-20).reverse(),r=>[esc(dt(r.from)+' → '+dt(r.to)),ids(r.appeared),ids(r.absent),ids(r.changed),usd(r.before),usd(r.after)]):'<p class="sub">No inventory change in comparable retained observations for this period. Missing history does not prove no repositioning.</p>')+
        researchDetails('treasury/base-wallet-stock-history','Wallet-wide principal &amp; in-range history',()=>chartGroup(chart('Base POL · total principal USD',stocks,'principal',usd,null,cadence),chart('Base POL · in-range principal USD (all retained cohorts)',stocks,'inRange',usd,null,cadence),chart('Base POL · in-range share (all retained cohorts)',stocks,'share',pct,'linear',cadence),chart('Base POL · matched NFTs',stocks,'nfts',v=>fmt(v,0),'linear',cadence,false,20))+'<p class="sub">Stock observations only. The earnings panel remains restricted to comparable current-NFT intervals, so a repositioning cannot appear as negative fee income.</p>'));
}
function basePolNftSeries(rows,id){
    return rows.map(r=>{const p=r.positions?.find(p=>p.id===id);return {day:r.day,observed_at:r.observed_at,block:r.block,block_hash:r.block_hash,matched:!!p,gnsCollectible:p?.gnsCollectible??null,nativeCollectible:p?.nativeCollectible??null,principalUsd:p?.principalUsd??null};});
}
// All retained events must be visible and reconcile to the independently
// published totals before interpreting an interval as collection-adjusted.
// A transfer invalidates protocol ownership attribution for that interval.
function basePolCompleteEvents(evidence){
    if(!evidence||evidence.omitted!==0)return null;
    for(const p of evidence.rows.filter(p=>p.status==='observed'))for(const k of ['IncreaseLiquidity','DecreaseLiquidity','Collect','Transfer']){
        const events=evidence.events.filter(x=>x.id===p.id&&x.kind===k),t=p.totals[k];
        if(events.length!==t.count)return null;
        if(k!=='Transfer'&&['gns','usdc'].some((a,i)=>events.reduce((n,x)=>n+BigInt(x[a+'_raw']),0n)!==polPrincipalRawUnits(t[a],i===0?18:6)))return null;
    }
    return evidence;
}
function basePolAdjustedApr(rows,id,marks,cadence,evidence){
    const unavailable={apr:null,dailyUsd:null,avgPrincipal:null,hours:0,intervals:0};
    const p=evidence?.rows.find(p=>p.id===id&&p.status==='observed');
    if(!p||!marks||![marks.gns,marks.usdc].every(v=>Number.isFinite(v)&&v>0))return unavailable;
    let elapsed=0,capitalTime=0,change=0,intervals=0;
    for(const x of polCollectibleIntervals(rows,cadence)){
        const a=financialPositive(x.a.principalUsd),b=financialPositive(x.b.principalUsd),from=x.a.block,to=x.b.block;
        if(a===null||b===null||!Number.isSafeInteger(from)||!Number.isSafeInteger(to)||from>=to||from+1<p.start||to>p.end||to===p.end&&x.b.block_hash!==p.end_hash)continue;
        const events=evidence.events.filter(e=>e.id===id&&e.block>from&&e.block<=to);
        if(events.some(e=>e.kind==='Transfer'))continue;
        let g=x.gns,u=x.usdc;
        for(const e of events){const sign=e.kind==='Collect'?1n:e.kind==='DecreaseLiquidity'?-1n:0n;g+=sign*BigInt(e.gns_raw);u+=sign*BigInt(e.usdc_raw);}
        if(g<0n||u<0n)continue;
        const delta=Number(signedWalletRawUnits(g,18))*marks.gns+Number(signedWalletRawUnits(u,6))*marks.usdc;
        if(!Number.isFinite(delta))continue;
        elapsed+=x.elapsed;capitalTime+=(a/2+b/2)*x.elapsed;change+=delta;intervals++;
    }
    if(!elapsed||!Number.isFinite(capitalTime)||!(capitalTime>0)||!Number.isFinite(change))return unavailable;
    const avgPrincipal=capitalTime/elapsed,dailyUsd=change*86400000/elapsed,apr=dailyUsd*365/avgPrincipal*100;
    return [avgPrincipal,dailyUsd,apr].every(Number.isFinite)?{apr,dailyUsd,avgPrincipal,hours:elapsed/3600000,intervals}:unavailable;
}
function basePolNftHistoryPanel(d=data,period=assetsPeriod){
    const current=basePolPrincipalRows(d);if(!current?.length)return '';
    const daily=basePolHistoricalRows(d,period),hourly=['1d','7d'].includes(period)?basePolHistoricalRows(d,period,true):[],marks=polCollectibleMarks(d),events=basePolCompleteEvents(provisionalEventEvidence(provisionalTreasuryEvidence(d),d));
    const stats=current.map(p=>{
        const day=basePolNftSeries(daily,p.id),hour=basePolNftSeries(hourly,p.id),dr=polCollectibleRate(day),hr=polCollectibleRate(hour,3600000),useHour=hr.intervals>0&&hr.hours>=dr.hours,rows=useHour?hour:day,cadence=useHour?3600000:86400000;
        const net=polCollectibleApr(rows,marks,cadence),da=basePolAdjustedApr(day,p.id,marks,86400000,events),ha=basePolAdjustedApr(hour,p.id,marks,3600000,events),adjustHour=ha.intervals>0&&ha.hours>=da.hours;
        return {id:p.id,rate:useHour?hr:dr,net,adjusted:adjustHour?ha:da,cadence,adjustCadence:adjustHour?3600000:86400000};
    });
    const priced=r=>r.apr===null?'—':pct(r.apr)+(r.hours<168?' · short history':'');
    const coverage=r=>r.intervals?fmt(r.hours,2)+' h / '+r.intervals+' intervals':'—';
    const rangeRows=hourly.filter(r=>r.capital).length>daily.filter(r=>r.capital).length?hourly:daily,rangeCadence=rangeRows===hourly?3600000:86400000;
    const range=rangeRows.map(r=>({day:r.day,inRange:r.capital?.inRange??null,share:r.capital?.unknown===0?safeRatio(r.capital.inRange,r.capital.total,100):null}));
    return panel('Base POL historical NFT earnings','Current verified NFT cohort only, after role confirmation. Uses per-position archived principal and native collectibles, never an allocation of aggregate balances.',
        table(['NFT ID','Net GNS / day','Net USDC / day','Net collectible APR','Net APR coverage','Collection-adjusted APR','Adjusted coverage'],stats,r=>[basePolUniswapNftLink(r.id),vaultAmount(r.rate.gns,'GNS',true),vaultAmount(r.rate.usdc,'USDC',true),esc(priced(r.net)),esc(coverage(r.net)+' · '+(r.cadence===3600000?'Hourly':'Daily')),esc(priced(r.adjusted)),esc(coverage(r.adjusted)+(r.adjusted.intervals?' · '+(r.adjustCadence===3600000?'Hourly':'Daily'):''))])+
        '<p class="sub">Net APR is annualized stock movement, not fee income. Adjusted APR uses net collectible change + Collect − DecreaseLiquidity native amounts over fully covered block intervals, with reconciled event totals, no omitted events and no ownership transfers. Negative adjusted token results are withheld. Both use current USD token marks and elapsed-time-weighted endpoint principal; intra-interval capital changes are not measured. Missing evidence is unavailable, not zero. Short history is not a forecast.</p>'+
        (!events?'<p class="sub">Collection-adjusted APR awaits complete retained event evidence (including all event amounts). </p>':'<p class="sub">Adjusted coverage may be shorter than net coverage; lagging NFT checkpoints leave intervals unavailable.</p>')+
        researchDetails('treasury/base-pol-range-history','Base historical in-range capital',()=>chartGroup(chart('Base POL · in-range principal USD',range,'inRange',usd,null,rangeCadence),chart('Base POL · in-range share of principal',range,'share',pct,'linear',rangeCadence))+'<p class="sub">Archived range classifications; USD principal reconciled to the retained NFT inventory. Unknown range status withholds the percentage. Missing observations are gaps.</p>'));
}
// Only call these explorer links for the validated Base Uniswap V3 inventory.
// A token ID alone does not identify a position across networks or managers.
function basePolUniswapNftLink(id){
    return typeof id==='string'&&/^(0|[1-9]\d{0,77})$/.test(id)&&BigInt(id)<(1n<<256n)?link('https://app.uniswap.org/positions/v3/base/'+id,'#'+id):esc(id);
}
function basePolUniswapPoolLink(pool){
    return typeof pool==='string'&&/^0x[0-9a-f]{40}$/.test(pool)&&!/^0x0{40}$/.test(pool)?link('https://app.uniswap.org/explore/pools/base/'+pool,'Uniswap pool'):'—';
}
// All input positions have already passed provisionalPositionRows. Sum native
// fee bounds exactly. Missing simulations/marks withhold full totals, not zero.
function basePolFeeSnapshot(positions,marks){
    const asset=(p,token)=>p.legs.find(t=>t.token===token),dec={gns:18,usdc:6},tokens={gns:provisionalBaseGns,usdc:provisionalBaseUsdc},keys=['gns','usdc'],fields=['collectible','lower','upper'];
    const dollars=raw=>{
        let total=0;
        for(const k of keys){
            if(raw[k]===null)return null;
            if(raw[k]===0n)continue;
            const price=marks?.[k];if(!Number.isFinite(price)||!(price>0))return null;
            total+=Number(signedWalletRawUnits(raw[k],dec[k]))*price;
        }
        return Number.isFinite(total)?total:null;
    };
    const make=raw=>Object.fromEntries(fields.map(f=>[f,{...Object.fromEntries(keys.map(k=>[k,raw[f][k]===null?null:signedWalletRawUnits(raw[f][k],dec[k])])),usd:dollars(raw[f])}]));
    const rawRows=positions.map(p=>({id:p.id,raw:Object.fromEntries(fields.map(f=>[f,Object.fromEntries(keys.map(k=>[k,asset(p,tokens[k])?.[f]??null]))]))}));
    const totals=Object.fromEntries(fields.map(f=>[f,Object.fromEntries(keys.map(k=>[k,rawRows.every(p=>p.raw[f][k]!==null)?rawRows.reduce((n,p)=>n+p.raw[f][k],0n):null]))]));
    return {rows:rawRows.map(p=>({id:p.id,...make(p.raw)})),...make(totals),covered:rawRows.filter(p=>keys.every(k=>p.raw.collectible[k]!==null)).length,expected:positions.length};
}
function basePolRangeBounds(r){
    const b=r.price_range;
    if(!b||b.quote_token!==provisionalBaseUsdc||![b.tick_lower,b.tick_upper,b.current_tick].every(t=>Number.isSafeInteger(t)&&Math.abs(t)<=887272)||b.tick_lower>=b.tick_upper||b.liquidity!==r.liquidity_raw)return null;
    // USDC is token0 (6 decimals), GNS token1 (18); invert the tick price.
    const lo=1e12/Math.pow(1.0001,b.tick_upper),hi=1e12/Math.pow(1.0001,b.tick_lower),l=financialNonnegative(b.lower_quote_per_gns),h=financialNonnegative(b.upper_quote_per_gns);
    return l>0&&h>l&&Math.abs(l/lo-1)<=1e-8&&Math.abs(h/hi-1)<=1e-8?{lower:l,upper:h}:null;
}
function basePolRangeText(r){
    const bounds=basePolRangeBounds(r);
    if(!bounds)return '—';
    const b=r.price_range;
    const price=v=>v<0.00001||v>=100000?v.toExponential(4):fmt(v,5);
    return '<span title="'+esc(b.lower_quote_per_gns+' – '+b.upper_quote_per_gns+' USDC/GNS')+'">'+esc(price(bounds.lower)+' – '+price(bounds.upper))+'</span>';
}
function basePolEventProgress(e,ids){
    const rows=arr(e?.rows).filter(p=>ids.includes(p.id)&&p.status==='observed'),known=rows.length;
    return {known,expected:ids.length,current:rows.filter(p=>p.lag_blocks===0).length,mint:rows.filter(p=>provisionalCollectionBounds(p)!==null).length,lag:known?rows.reduce((n,p)=>n+p.lag_blocks,0):null};
}
function basePolPrincipalPanel(d=data){
    const rows=basePolPrincipalRows(d);if(rows===null)return '';
    const count=k=>rows.filter(r=>r.range_status===k).length,base=provisionalTreasuryEvidence(d),capital=basePolRangeCapital(rows,base.lp?.usd),positions=provisionalPositionRows(d.aggregates.provisional_treasury.lp_positions,base.lp.matched,base.lp.funded);
    const fees=basePolFeeSnapshot(positions,polCollectibleMarks(d)),byId=new Map(fees.rows.map(p=>[p.id,p])),progress=basePolEventProgress(provisionalEventEvidence(base,d),rows.map(p=>p.id));
    const native=(r,k)=>vaultAmount(r?.[k],k==='gns'?'GNS':'USDC');
    const bounds=(r,k)=>r.lower[k]===null||r.upper[k]===null?'—':r.lower[k]===r.upper[k]?native(r.lower,k):native(r.lower,k)+' – '+native(r.upper,k);
    const dollarBounds=r=>r.lower.usd===null||r.upper.usd===null?'—':r.lower.usd===r.upper.usd?usd(r.lower.usd):usd(r.lower.usd)+' – '+usd(r.upper.usd);
    const coverage=fees.covered+'/'+fees.expected+' NFTs with both simulations';
    return panel('Base POL positions','Verified per-NFT deployed GNS/USDC principal. Breakdown of POL, not additional assets. NFT IDs open the corresponding Uniswap V3 position (live external view).',
        kpis(kpi('In range',fmt(count('in_range'),0)),kpi('Out of range',fmt(count('out_of_range'),0)),kpi('Empty',fmt(count('empty'),0)),kpi('Range unknown',fmt(count('unknown'),0)),dollarKpi('In-range principal',capital?.inRange??null,capital?pct(safeRatio(capital.inRange,capital.total,100))+' of deployed principal':'Requires reconciled per-NFT USD marks'),dollarKpi('Out-of-range principal',capital?.outOfRange??null,capital?pct(safeRatio(capital.outOfRange,capital.total,100))+' of deployed principal':'Requires reconciled per-NFT USD marks'))+
        table(['NFT ID / Uniswap','Pool','GNS principal','USDC principal','Principal USD','Collectible GNS','Collectible USDC','Range'],rows,r=>[basePolUniswapNftLink(r.id),assetContractCell('base',r.pool,r.pool.slice(0,10)+'…')+' · '+basePolUniswapPoolLink(r.pool),vaultAmount(r.gns,'GNS'),vaultAmount(r.usdc,'USDC'),usd(capital?financialNonnegative(r.usd):null),native(byId.get(r.id)?.collectible,'gns'),native(byId.get(r.id)?.collectible,'usdc'),esc(({in_range:'In range',out_of_range:'Out of range',empty:'Empty',unknown:'Unknown'})[r.range_status])])+
        '<p class="sub">Same-pin range status from the pool tick. Collectibles remain separate. Only the configured Base GNS/USDC inventory is covered here. '+(capital?'Unknown-range principal: '+usd(capital.unknown)+'.':'Per-NFT USD totals unavailable or not reconciled.')+' Live Uniswap values may differ from the snapshot.</p>'+
        '<h3>Base POL collectible balances &amp; current fee bounds</h3>'+kpis(tokenKpi('Base collectible GNS',fees.collectible.gns,coverage),tokenKpi('Base collectible USDC',fees.collectible.usdc,coverage),dollarKpi('Base collectible USD',fees.collectible.usd,coverage),kpi('Currently collectible fee bounds (USD)',dollarBounds(fees),'Not historical earnings'))+
        '<p class="sub">'+esc(dt(d.observed_at))+' · Base block '+esc(fmt(base.block,0))+' · Current snapshot token marks. Lower bound = collectible minus stored owed tokens (floored at zero); upper = collectible. Stored owed tokens can include removed principal. Missing simulations or marks withhold full totals; these balances are not additional assets or realized fees.</p>'+
        researchDetails('treasury/base-pol-fee-snapshot','Position price ranges &amp; collectible fee bounds',()=>table(['NFT ID / Uniswap','Price range (USDC/GNS)','Collectible USD','GNS fee bounds','USDC fee bounds','USD fee bounds'],rows,r=>{const f=byId.get(r.id);return [basePolUniswapNftLink(r.id),basePolRangeText(r),usd(f.collectible.usd),bounds(f,'gns'),bounds(f,'usdc'),dollarBounds(f)];})+'<p class="sub">Price bounds validated against the observed Uniswap ticks and native token identities. USD marks are indicative; Uniswap can use different prices and a newer block.</p>')+
        '<p class="sub"><strong>Historical event recovery:</strong> '+esc(progress.known+'/'+progress.expected+' observed · '+progress.current+'/'+progress.expected+' at current pin · '+progress.mint+'/'+progress.expected+' mint-to-pin reconciled')+(progress.lag===null?'': ' · '+esc(fmt(progress.lag,0))+' known forward NFT-blocks remaining')+'. NFT-blocks sum across positions, not unique network blocks. Missing windows are not counted as complete. See Base liquidity wallet position and balance evidence for event details.</p>');
}
function provisionalPositionPanel(r,d=data){
    if(!r.valid||!r.lp)return '';
    const rows=provisionalPositionRows(d?.aggregates?.provisional_treasury?.lp_positions,r.lp.matched,r.lp.funded);
    if(rows===null)return '<p class="sub">NFT collectible and fee evidence unavailable.</p>';
    const native=(v,token)=>{
        if(v===null)return '—';const dec=token===provisionalBaseGns?18:6,t=v.toString().padStart(dec+1,'0');
        return vaultAmount(t.slice(0,-dec)+'.'+t.slice(-dec),token===provisionalBaseGns?'GNS':'USDC');
    };
    const range=t=>t.lower===null?'—':native(t.lower,t.token)+' – '+native(t.upper,t.token);
    const totals=[provisionalBaseUsdc,provisionalBaseGns].map(token=>{
        const legs=rows.flatMap(p=>p.legs.filter(t=>t.token===token));
        const total=k=>legs.every(t=>t[k]!==null)?legs.reduce((a,t)=>a+t[k],0n):null;
        return {token,collectible:total('collectible'),lower:total('lower'),upper:total('upper'),covered:legs.filter(t=>t.lower!==null).length};
    });
    return researchDetails('assets/provisional-fees','Provisional NFT collectible balances & fee bounds',()=>'<p class="sub">Independent collect simulation at the same block as principal; collectible tokens may contain previously removed principal. Bounds on currently collectible fees, not historical fee income, realized earnings or confirmed POL. Missing simulations are not zero.</p>'+table(['Asset','Collectible','Fee bounds','NFT coverage'],totals,t=>[t.token===provisionalBaseGns?'GNS':'USDC',native(t.collectible,t.token),range(t),esc(t.covered+' / '+rows.length)])+table(['NFT ID','Pool','Liquidity','Asset','Collectible','Fee bounds'],rows.flatMap(p=>p.legs.map(t=>({...t,id:p.id,pool:p.pool,liquidity:p.liquidity}))),t=>[basePolUniswapNftLink(t.id),assetContractCell('base',t.pool,t.pool),t.liquidity==='0'?'Empty':'Funded',t.token===provisionalBaseGns?'GNS':'USDC',native(t.collectible,t.token),range(t)]));
}
function provisionalPositionChanges(rows){
    return rows.map((r,i)=>{
        const prev=rows[i-1];if(!prev?.positions||!r.positions||r.block<=prev.block)return {...r,appeared:null,absent:null,changed:null};
        const old=new Map(prev.positions.map(p=>[p.id,p])),now=new Map(r.positions.map(p=>[p.id,p]));
        const comparable=r.positions.every(p=>!old.has(p.id)||old.get(p.id).pool===p.pool);
        if(!comparable)return {...r,appeared:null,absent:null,changed:null};
        return {...r,appeared:r.positions.filter(p=>!old.has(p.id)).length,absent:prev.positions.filter(p=>!now.has(p.id)).length,changed:r.positions.filter(p=>old.has(p.id)&&old.get(p.id).liquidity!==p.liquidity).length};
    });
}
function provisionalTreasuryDepth(r,effectiveSupply){
    if(!r.lp)return '';
    const combined='<p class="sub">Direct + deployed GNS (GNS/USDC principal only): <strong>'+vaultAmount(r.combinedGns,'GNS')+'</strong> · '+esc(pct(protocolGnsSupplyShare(r.combinedGns,effectiveSupply)))+' of effective supply. '+esc(liquidityWalletLabel())+'.</p>';
    if(!r.depth)return combined+'<p class="sub">±2% pool depth: unavailable.</p>';
    if(!r.depth.funded)return combined+'<p class="sub">No funded GNS/USDC LP positions in the verified inventory.</p>';
    const cell=(v,k)=>v?esc(compactAmountLabel(v[k])):'—';
    return combined+'<p><strong>'+esc(liquidityWalletConfirmed()?'Protocol liquidity wallet contribution to ±2% pool depth':'Provisional contribution to ±2% pool depth')+'</strong></p>'+table(['Base pool','Buy GNS (+2%)','Sell GNS (−2%)','Sell USDC (−2%)','Share of pool sell depth'],r.depth.rows,p=>[assetContractCell('base',p.address,p.address),cell(p.buy,'identified_gns'),cell(p.sell,'identified_gns'),cell(p.sell,'identified_quote'),esc(pct(p.sell?safeRatio(p.sell.identified_gns,p.sell.total_gns,100):null))])+'<p class="sub">'+esc(r.depth.matched)+' / '+esc(r.depth.funded)+' funded pools matched on both sides. Pool-relative modeled depth, before fees; not an executable quote or confirmed POL. Missing sides are unavailable.</p>';
}
function provisionalTreasuryHistory(d=data){
    const h=d?.aggregates?.provisional_treasury_history, end=Date.parse(d?.observed_at);
    if(h?.schema!==1||h.chain!=='base'||h.address!==provisionalTreasuryAddress||h.attribution!=='pending_confirmation'||!Number.isFinite(end))return '';
    const validQty=v=>typeof v==='string'&&v.length<=220&&/^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null;
    const days=arr(h.days),seen=new Set(),dups=new Set();for(const r of days){if(seen.has(r?.day))dups.add(r.day);seen.add(r?.day);}
    const rows=days.filter(r=>r&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&!dups.has(r.day)&&Number.isFinite(Date.parse(r.observed_at))&&Date.parse(r.observed_at)<=end&&new Date(r.observed_at).toISOString().slice(0,10)===r.day&&Date.parse(r.day)>=Date.parse(new Date(end).toISOString().slice(0,10))-364*86400000).map(r=>{
        const pin=Number.isSafeInteger(r.block)&&r.block>0&&/^0x[0-9a-f]{64}$/i.test(r.block_hash||'');
        const count=pin&&Number.isSafeInteger(r.nft_count)&&r.nft_count>=0?r.nft_count:null;
        let funded=pin&&Number.isSafeInteger(r.funded_count)&&r.funded_count>=0&&count!==null&&count<=20&&r.funded_count<=count?r.funded_count:null;
        const direct=pin?validQty(r.direct_gns):null, directUsdc=pin?validQty(r.direct_usdc):null;
        let lpGns=funded!==null?validQty(r.lp_gns):null,lpUsdc=funded!==null?validQty(r.lp_usdc):null,lpUsd=funded!==null?validQty(r.lp_usd):null;
        if(lpGns===null||lpUsdc===null||(funded===0&&(lpGns!==0||lpUsdc!==0))){funded=lpGns=lpUsdc=lpUsd=null;}
        if(lpUsd!==null&&(lpUsd===0)!==(lpGns===0&&lpUsdc===0))lpUsd=null;
        const combined=direct!==null&&lpGns!==null&&Number.isFinite(direct+lpGns)?direct+lpGns:null;
        const positions=funded!==null&&Number.isSafeInteger(r.matched_count)&&r.matched_count<=count?provisionalPositionRows(r.positions,r.matched_count,funded):null;
        return {day:r.day,observed_at:r.observed_at,block:pin?r.block:null,direct,directUsdc,lpGns,lpUsdc,lpUsd,count,funded,combined,positions};
    }).sort((a,b)=>a.day.localeCompare(b.day));
    if(!rows.length)return '';
    return researchDetails('assets/provisional-history','Provisional treasury history',()=>'<p class="sub">Latest retained observation per accounting date · '+esc(rows.length)+' days retained. '+esc(liquidityWalletLabel(d))+'. Historical ownership not inferred. Changes in token stocks are not deposits, withdrawals or realized earnings. Missing days and incomplete observations are not zero.</p>'+table(['Date','Direct GNS','Direct USDC','LP GNS','LP USDC','LP value','Funded / total NFTs','Combined GNS'],rows.slice(-10).reverse(),r=>[esc(r.day),vaultAmount(r.direct,'GNS'),vaultAmount(r.directUsdc,'USDC'),vaultAmount(r.lpGns,'GNS'),vaultAmount(r.lpUsdc,'USDC'),usd(r.lpUsd),r.funded===null||r.count===null?'—':esc(r.funded+' / '+r.count),vaultAmount(r.combined,'GNS')])+chartGroup(chart('Deployed GNS',rows,'lpGns',compactAmountLabel),chart('Deployed USDC',rows,'lpUsdc',compactAmountLabel),chart('Combined GNS',rows,'combined',compactAmountLabel),chart('LP principal USD mark',rows,'lpUsd'))+researchDetails('assets/provisional-nft-stocks','NFT inventory changes',()=>'<p class="sub">Between successive retained observations only: appeared and absent NFT IDs and changed raw liquidity. Not transfer, mint, burn or fee-event history; intervening changes may be missed.</p>'+table(['Date','Observed GNS/USDC NFTs','Appeared','Absent','Liquidity changed'],provisionalPositionChanges(rows).slice(-10).reverse(),r=>[esc(r.day),r.positions===null?'—':esc(r.positions.map(p=>p.id).join(', ')||'None'),r.appeared===null?'—':esc(r.appeared),r.absent===null?'—':esc(r.absent),r.changed===null?'—':esc(r.changed)])));
}
// Observed event amounts are not transfers, historical ownership or fee income.
function provisionalEventEvidence(r,d=data){
    const e=d?.aggregates?.provisional_treasury_events,pin=(d?.chains||[]).find(p=>p.chain==='base');
    if(!r.valid||!r.lp||e?.schema!==1||e.chain!=='base'||e.address!==provisionalTreasuryAddress||e.attribution!=='pending_confirmation'||e.manager!=='0x03a520b32c04bf3beef7beb72e919cf822ed34f1'||e.block!==r.block||e.block_hash!==pin?.block_hash||!Array.isArray(e.rows)||e.rows.length>20)return null;
    const positions=provisionalPositionRows(d?.aggregates?.provisional_treasury?.lp_positions,r.lp.matched,r.lp.funded);
    if(positions===null)return null;
    const ids=new Map(positions.map(p=>[p.id,p.pool])),seen=new Set(),rows=[],kinds=['IncreaseLiquidity','DecreaseLiquidity','Collect','Transfer'];
    const num=v=>typeof v==='string'&&/^\d{1,78}(?:\.\d{1,18})?$/.test(v)&&Number.isFinite(Number(v));
    const raw=v=>typeof v==='string'&&/^\d{1,78}$/.test(v)&&BigInt(v)<(1n<<256n);
    const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v);
    for(const p of e.rows){
        if(!p||!ids.has(p.id)||ids.get(p.id)!==p.pool||seen.has(p.id))return null;
        seen.add(p.id);
        if(p.status==='unavailable'||p.status==='conflict'){rows.push({id:p.id,status:p.status});continue;}
        if(p.status!=='observed'||![p.start,p.end,p.lag_blocks].every(Number.isSafeInteger)||p.start<0||p.start>p.end||p.end>r.block||p.lag_blocks!==r.block-p.end||!hash(p.end_hash)||(p.end===r.block&&p.end_hash!==e.block_hash)||Object.keys(p.totals||{}).length!==kinds.length||!kinds.every(k=>Number.isSafeInteger(p.totals?.[k]?.count)&&p.totals[k].count>=0&&(k==='Transfer'?(p.totals[k].gns===null&&p.totals[k].usdc===null):(num(p.totals[k].gns)&&num(p.totals[k].usdc)&&(p.totals[k].count!==0||(Number(p.totals[k].gns)===0&&Number(p.totals[k].usdc)===0))))))return null;
        rows.push(p);
    }
    if(e.status==='observed'&&seen.size!==ids.size)return null;
    if(!Array.isArray(e.recent_events)||e.recent_events.length>30||!Number.isSafeInteger(e.omitted_events)||e.omitted_events<0)return null;
    const byId=new Map(rows.filter(p=>p.status==='observed').map(p=>[p.id,p])),keys=new Set(),events=[],counts=new Map();
    const addr=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/.test(v);
    for(const x of e.recent_events){
        const p=byId.get(x?.id),key=x?.tx_hash+':'+x?.log_index;
        if(!p||!kinds.includes(x.kind)||!Number.isSafeInteger(x.block)||x.block<p.start||x.block>p.end||!Number.isSafeInteger(x.log_index)||x.log_index<0||!hash(x.tx_hash)||!hash(x.block_hash)||keys.has(key)||(x.block===p.end&&x.block_hash!==p.end_hash)||(x.kind!=='Transfer'&&(!raw(x.gns_raw)||!raw(x.usdc_raw)))||(x.kind==='Transfer'&&(!addr(x.from_owner)||!addr(x.to_owner)))||(x.kind==='Collect'&&!addr(x.recipient)))return null;
        const ck=x.id+':'+x.kind,n=(counts.get(ck)||0)+1;if(n>p.totals[x.kind].count)return null;counts.set(ck,n);
        keys.add(key);events.push(x);
    }
    const count=[...byId.values()].reduce((sum,p)=>sum+kinds.reduce((n,k)=>n+p.totals[k].count,0),0);
    if(!Number.isSafeInteger(count)||count!==events.length+e.omitted_events)return null;
    return {rows,events,omitted:e.omitted_events};
}
// Validate the native bounds against the independently displayed event totals.
// A mint anchor and current-pin liquidity reconciliation are monitor evidence;
// this is lifetime event accounting, not wallet receipts or realized income.
function provisionalCollectionBounds(p){
    const b=p?.collection_fee_bounds;
    if(p?.status!=='observed'||p.lag_blocks!==0||b?.status!=='mint_to_pin_event_bounds'||!Number.isSafeInteger(b.mint_block)||b.mint_block<p.start||b.mint_block>p.end||p.totals?.Transfer?.count<1)return null;
    const units=(v,d)=>{
        if(typeof v!=='string'||!/^\d{1,78}(?:\.\d{1,18})?$/.test(v))return null;
        const [i,f='']=v.split('.');return f.length>d?null:BigInt(i)*10n**BigInt(d)+BigInt(f.padEnd(d,'0')||'0');
    };
    for(const [a,d] of [['gns',18],['usdc',6]]){
        const c=units(p.totals?.Collect?.[a],d),r=units(p.totals?.DecreaseLiquidity?.[a],d),lo=units(b[a]?.lower,d),hi=units(b[a]?.upper,d);
        if([c,r,lo,hi].some(v=>v===null)||hi!==c||lo!==(c>r?c-r:0n))return null;
    }
    return b;
}
// Closed-position accrual is independent of the current inventory. Validate
// native totals and coverage before displaying any historical fee subtotal.
function basePolRetiredEvidence(d=data){
    const base=provisionalTreasuryEvidence(d),e=d?.aggregates?.provisional_treasury_events,h=e?.retired;
    if(!liquidityWalletConfirmed(d)||!provisionalEventEvidence(base,d)||h?.schema!==1||!Array.isArray(h.rows)||h.rows.length>100||!Number.isSafeInteger(h.expected)||h.expected<0||!Number.isSafeInteger(h.omitted)||h.omitted<0||h.expected!==h.rows.length+h.omitted)return null;
    const current=new Set(provisionalPositionRows(d.aggregates.provisional_treasury.lp_positions,base.lp.matched,base.lp.funded).map(p=>p.id)),seen=new Set(),rows=[];
    const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v),id=v=>typeof v==='string'&&/^(0|[1-9]\d{0,77})$/.test(v)&&BigInt(v)<(1n<<256n);
    const assets=[['gns',18],['usdc',6]],kinds=['IncreaseLiquidity','DecreaseLiquidity','Collect','Transfer'];
    const sums={gns:0n,usdc:0n};let reconciled=0;
    for(const p of h.rows){
        if(!id(p?.id)||current.has(p.id)||seen.has(p.id)||!/^0x[0-9a-f]{40}$/.test(p.pool||'')||/^0x0{40}$/.test(p.pool)||!Number.isSafeInteger(p.absent_block)||p.absent_block<=0||p.absent_block>base.block||!hash(p.absent_hash)||(p.absent_block===base.block&&p.absent_hash!==e.block_hash))return null;
        seen.add(p.id);
        if(['unavailable','conflict'].includes(p.status)){if(p.fee_event_amounts!=null)return null;rows.push({...p,fee:null});continue;}
        if(p.status!=='observed'||![p.start,p.end,p.lag_blocks].every(Number.isSafeInteger)||p.start<0||p.start>p.end||p.end>p.absent_block||p.lag_blocks!==p.absent_block-p.end||!hash(p.end_hash)||(p.end===p.absent_block&&p.end_hash!==p.absent_hash)||Object.keys(p.totals||{}).length!==4)return null;
        for(const k of kinds){const t=p.totals[k];if(!Number.isSafeInteger(t?.count)||t.count<0)return null;for(const [a,dec] of assets){const v=k==='Transfer'?null:polPrincipalRawUnits(t[a],dec);if(k==='Transfer'?t[a]!==null:v===null||t.count===0&&v!==0n)return null;}}
        const f=p.fee_event_amounts;let fee=null;
        if(f!=null){
            if(f.status!=='wallet_mint_to_burn_event_reconciled'||p.lag_blocks!==0||p.totals.Transfer.count!==2||![f.mint_block,f.burn_block].every(Number.isSafeInteger)||f.mint_block<p.start||f.mint_block>f.burn_block||f.burn_block>p.end||!hash(f.burn_tx))return null;
            const amounts={};for(const [a,dec] of assets){const c=polPrincipalRawUnits(p.totals.Collect[a],dec),r=polPrincipalRawUnits(p.totals.DecreaseLiquidity[a],dec),v=polPrincipalRawUnits(f[a],dec);if(v===null||c<r||v!==c-r)return null;amounts[a]=v;}
            for(const [a] of assets)sums[a]+=amounts[a];reconciled++;fee=f;
        }
        rows.push({...p,fee});
    }
    const total=Object.fromEntries(assets.map(([a,dec])=>[a,reconciled||h.expected===0?signedWalletRawUnits(sums[a],dec):null]));
    const published=h.closed_fee_subtotal;
    if(published!=null&&(published.reconciled!==reconciled||published.expected!==h.expected||published.complete!==(reconciled===h.expected)||assets.some(([a,dec])=>total[a]===null?published[a]!==null:polPrincipalRawUnits(published[a],dec)!==sums[a])))return null;
    return {rows,expected:h.expected,omitted:h.omitted,reconciled,total};
}
// A bounded feed of manager logs, not a transaction receipt or full tx trace.
function basePolRetiredEvents(h,source){
    if(!h||!Array.isArray(source?.recent_events)||source.recent_events.length>30||!Number.isSafeInteger(source.omitted_events)||source.omitted_events<0)return null;
    const byId=new Map(h.rows.filter(p=>p.status==='observed').map(p=>[p.id,p])),keys=new Set(),counts=new Map(),sums=new Map(),kinds=['IncreaseLiquidity','DecreaseLiquidity','Collect','Transfer'];
    const hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v),addr=v=>typeof v==='string'&&/^0x[0-9a-f]{40}$/.test(v),uint=v=>typeof v==='string'&&/^\d{1,78}$/.test(v)&&BigInt(v)<(1n<<256n);
    for(const x of source.recent_events){
        const p=byId.get(x?.id),key=x?.tx_hash+':'+x?.log_index;
        if(!p||!kinds.includes(x.kind)||!Number.isSafeInteger(x.block)||x.block<p.start||x.block>p.end||!Number.isSafeInteger(x.log_index)||x.log_index<0||!hash(x.tx_hash)||!hash(x.block_hash)||keys.has(key)||(x.block===p.end&&x.block_hash!==p.end_hash)||(x.kind!=='Transfer'&&(!uint(x.gns_raw)||!uint(x.usdc_raw)))||(x.kind==='Transfer'&&(!addr(x.from_owner)||!addr(x.to_owner)))||(x.kind==='Collect'&&!addr(x.recipient)))return null;
        keys.add(key);const k=x.id+':'+x.kind,n=(counts.get(k)||0)+1;counts.set(k,n);if(n>p.totals[x.kind].count)return null;
        if(x.kind!=='Transfer'){const v=sums.get(k)||[0n,0n];v[0]+=BigInt(x.gns_raw);v[1]+=BigInt(x.usdc_raw);sums.set(k,v);}
    }
    let total=0;
    for(const p of byId.values())for(const k of kinds){
        const t=p.totals[k],key=p.id+':'+k,n=counts.get(key)||0;total+=t.count;
        if(k==='Transfer')continue;
        const actual=sums.get(key)||[0n,0n],expected=[polPrincipalRawUnits(t.gns,18),polPrincipalRawUnits(t.usdc,6)];
        if(actual.some((v,i)=>v>expected[i]||n===t.count&&v!==expected[i]))return null;
    }
    return Number.isSafeInteger(total)&&total===source.recent_events.length+source.omitted_events?{events:source.recent_events,omitted:source.omitted_events}:null;
}
function basePolTransactionGroups(current,retired){
    if(!current||!retired)return null;
    const groups=new Map(),seen=new Set();
    for(const x of [...current.events,...retired.events]){
        const key=x.tx_hash+':'+x.log_index;if(seen.has(key))return null;seen.add(key);
        let t=groups.get(x.tx_hash);
        if(!t){t={tx:x.tx_hash,block:x.block,hash:x.block_hash,ids:new Set(),kinds:new Set(),logs:0,amounts:Object.fromEntries(['IncreaseLiquidity','DecreaseLiquidity','Collect'].map(k=>[k,[0n,0n]]))};groups.set(x.tx_hash,t);}
        if(t.block!==x.block||t.hash!==x.block_hash)return null;
        t.ids.add(x.id);t.kinds.add(x.kind);t.logs++;
        if(x.kind!=='Transfer'){t.amounts[x.kind][0]+=BigInt(x.gns_raw);t.amounts[x.kind][1]+=BigInt(x.usdc_raw);}
    }
    return [...groups.values()].sort((a,b)=>b.block-a.block||a.tx.localeCompare(b.tx)).map(t=>({...t,ids:[...t.ids].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})),kinds:[...t.kinds],amounts:Object.fromEntries(Object.entries(t.amounts).map(([k,v])=>[k,t.kinds.has(k)?{gns:signedWalletRawUnits(v[0],18),usdc:signedWalletRawUnits(v[1],6)}:null]))}));
}
function basePolTransactionPanel(d=data,h=basePolRetiredEvidence(d)){
    const current=provisionalEventEvidence(provisionalTreasuryEvidence(d),d),retired=basePolRetiredEvents(h,d?.aggregates?.provisional_treasury_events?.retired),groups=basePolTransactionGroups(current,retired);
    if(groups===null)return '<p class="sub">Combined current/retired transaction evidence awaits Monitor 0.7.555 or newer and validated event feeds.</p>';
    const cell=(r,k)=>r.amounts[k]?vaultAmount(r.amounts[k].gns,'GNS')+' · '+vaultAmount(r.amounts[k].usdc,'USDC'):'—';
    return '<p class="sub">Recent manager logs grouped by transaction hash across current and retired NFTs. '+esc(fmt(current.omitted+retired.omitted,0))+' older logs omitted in displayed inventories; other manager or token transfers may be missing. Same-transaction increases and decreases are observations, not proof of reinvestment, receipt amounts or net profit.</p>'+table(['Transaction','Block','NFT IDs','Added principal','Removed principal','Collected tokens','Observed logs'],groups,r=>[link('https://basescan.org/tx/'+r.tx,'View transaction'),fmt(r.block,0),r.ids.map(basePolUniswapNftLink).join(' · '),cell(r,'IncreaseLiquidity'),cell(r,'DecreaseLiquidity'),cell(r,'Collect'),fmt(r.logs,0)]);
}
// Receipt-local native transfers are independent of manager event amounts.
// A missing receipt is not a zero collection, and wallet outflow is not redeployment.
function basePolReceiptEvidence(source,h,pin){
    const keys=['matched','unmatched','unavailable','other_recipient','pending'],statuses=keys.slice(0,-1),validCount=n=>Number.isSafeInteger(n)&&n>=0,hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v);
    if(!h||!pin||source?.schema!==1||!validCount(source.transactions)||!validCount(source.omitted)||!keys.every(k=>validCount(source.counts?.[k]))||keys.reduce((s,k)=>s+source.counts[k],0)!==source.transactions||!Array.isArray(source.rows)||source.rows.length>50||source.rows.length+source.omitted!==source.transactions-source.counts.pending)return null;
    const tokens=new Map([['0xfb1aaba03c31ea98a3eec7591808acb1947ee7ac',['GNS',18]],['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',['USDC',6]]]);
    const seen=new Set(),counts=Object.fromEntries(statuses.map(k=>[k,0])),rows=[];
    const raw=(v,signed=false)=>typeof v==='string'&&(signed?/^-?\d{1,100}$/:/^\d{1,100}$/).test(v)?BigInt(v):null;
    for(const r of source.rows){
        if(!hash(r?.tx)||seen.has(r.tx)||!hash(r.block_hash)||!hash(r.verified_at_hash)||!validCount(r.block)||!validCount(r.verified_at_block)||r.block>r.verified_at_block||r.verified_at_block>pin.block||(r.verified_at_block===pin.block&&r.verified_at_hash!==pin.block_hash)||(r.block===pin.block&&r.block_hash!==pin.block_hash)||!statuses.includes(r.status)||!Array.isArray(r.movements)||r.movements.length!==(['matched','unmatched'].includes(r.status)?2:0))return null;
        seen.add(r.tx);if(++counts[r.status]>source.counts[r.status])return null;
        const tokenSeen=new Set(),legs=[];
        for(const m of r.movements){
            if(m?.owner!==provisionalTreasuryAddress||!tokens.has(m.token)||tokenSeen.has(m.token))return null;
            const [symbol,decimals]=tokens.get(m.token);tokenSeen.add(m.token);
            const v=['inflow_raw','outflow_raw','matched_direct_collection_inflow_raw','net_raw','net_less_matched_collection_raw'].map((k,i)=>raw(m[k],i>=3));
            if(v.some(n=>n===null)||v[2]>v[0]||v[0]-v[1]!==v[3]||v[3]-v[2]!==v[4])return null;
            legs.push({symbol,inflow:signedWalletRawUnits(v[0],decimals),outflow:signedWalletRawUnits(v[1],decimals),matched:r.status==='matched'?signedWalletRawUnits(v[2],decimals):null,net:signedWalletRawUnits(v[3],decimals)});
        }
        rows.push({...r,legs});
    }
    let closed=null;
    const sub=source.closed_fee_subtotal;
    if(sub!=null){
        if(!Array.isArray(sub.ids)||sub.ids.length>h.rows.length||new Set(sub.ids).size!==sub.ids.length||sub.reconciled!==sub.ids.length||sub.expected!==h.expected||sub.complete!==(sub.reconciled===sub.expected))return null;
        const ids=new Map(h.rows.filter(p=>p.fee).map(p=>[p.id,p.fee]));
        if(sub.ids.some(id=>!ids.has(id)))return null;
        const values={};for(const [a,dec] of [['gns',18],['usdc',6]]){
            const total=sub.ids.reduce((s,id)=>s+polPrincipalRawUnits(ids.get(id)[a],dec),0n);
            if(!sub.ids.length&&h.expected>0){if(sub[a]!==null)return null;values[a]=null;}
            else {if(polPrincipalRawUnits(sub[a],dec)!==total)return null;values[a]=signedWalletRawUnits(total,dec);}
        }
        closed={...sub,...values};
    }
    return {rows,counts:source.counts,transactions:source.transactions,omitted:source.omitted,closed};
}
function basePolReceiptPanel(d,h){
    const source=d?.aggregates?.provisional_treasury_events?.collection_receipts,pin=arr(d?.chains).find(c=>c.chain==='base'),r=basePolReceiptEvidence(source,h,pin);
    if(!r)return '<p class="sub">Collection receipt verification unavailable. Requires Monitor 0.7.556 or newer and explicit receipt recovery. No missing receipts counted as zero.</p>';
    const c=r.closed,coverage=c?c.reconciled+'/'+c.expected+' retired lifecycles':null;
    const closed=c?kpis(kpi('Receipt-backed closed IDs',fmt(c.reconciled,0),coverage),tokenKpi('Receipt-backed closed fee events · GNS',c.gns,coverage),tokenKpi('Receipt-backed closed fee events · USDC',c.usdc,coverage))+'<p class="sub">Subset of the closed fee-event subtotal, not additional earnings. Every retained collection transaction in a reconciled closed lifecycle must match. Not net profit or a complete wallet ledger.</p>':'';
    return closed+kpis(kpi('Matched transactions',fmt(r.counts.matched,0),fmt(r.transactions,0)+' retained collection transactions'),kpi('Pending receipts',fmt(r.counts.pending,0)),kpi('Unmatched / unavailable',fmt(r.counts.unmatched+r.counts.unavailable,0)),kpi('Other recipient',fmt(r.counts.other_recipient,0)))+
        '<p class="sub">Direct pool-to-wallet collection transfers matched against successful receipts. Amounts may include removed principal. Wallet inflows/outflows cover only these transactions; unrelated transfers may be present. Outflows are not proof of reinvestment. '+esc(fmt(r.omitted,0))+' older attempted receipts omitted.</p>'+
        table(['Transaction','Block','Receipt status','Asset','Matched collection','Wallet inflow','Wallet outflow','Wallet net'],r.rows.flatMap(x=>x.legs.length?x.legs.map(m=>({...m,...x})): [{...x}]),x=>[link('https://basescan.org/tx/'+x.tx,'View transaction'),fmt(x.block,0),esc(x.status.replaceAll('_',' ')),esc(x.symbol||'—'),vaultAmount(x.matched,x.symbol||''),vaultAmount(x.inflow,x.symbol||''),vaultAmount(x.outflow,x.symbol||''),vaultAmount(x.net,x.symbol||'',true)]);
}

// Direct new NFT principal payments are independent from collection receipts.
// A chronological possible-reuse upper bound is not a funding attribution.
function basePolDepositEvidence(source,positions,pin){
    const keys=['matched','unmatched','unavailable','pending'],statuses=keys.slice(0,-1),validCount=n=>Number.isSafeInteger(n)&&n>=0,hash=v=>typeof v==='string'&&/^0x[0-9a-f]{64}$/.test(v);
    if(!pin||source?.schema!==1||!validCount(source.transactions)||!validCount(source.omitted)||!keys.every(k=>validCount(source.counts?.[k]))||keys.reduce((s,k)=>s+source.counts[k],0)!==source.transactions||!Array.isArray(source.rows)||source.rows.length>50||source.rows.length+source.omitted!==source.transactions-source.counts.pending)return null;
    const known=new Map(positions.filter(p=>p.status==='observed').map(p=>[p.id,p])),tokens=new Map([['0xfb1aaba03c31ea98a3eec7591808acb1947ee7ac',['GNS',18]],['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',['USDC',6]]]);
    const raw=v=>typeof v==='string'&&/^\d{1,100}$/.test(v)?BigInt(v):null;
    const seen=new Set(),counts=Object.fromEntries(statuses.map(k=>[k,0])),rows=[];
    for(const r of source.rows){
        if(!hash(r?.tx)||seen.has(r.tx)||!hash(r.block_hash)||!hash(r.verified_at_hash)||!validCount(r.block)||!validCount(r.verified_at_block)||r.block>r.verified_at_block||r.verified_at_block>pin.block||(r.verified_at_block===pin.block&&r.verified_at_hash!==pin.block_hash)||(r.block===pin.block&&r.block_hash!==pin.block_hash)||!statuses.includes(r.status))return null;
        seen.add(r.tx);if(++counts[r.status]>source.counts[r.status])return null;
        if(r.status!=='matched'){if(r.proof!==null)return null;rows.push({...r,ids:[],legs:[]});continue;}
        const p=r.proof;
        if(p?.schema!==1||typeof p.same_tx_collection!=='boolean'||!/^0x[0-9a-f]{40}$/.test(p.pool||'')||!Array.isArray(p.ids)||!p.ids.length||p.ids.length>positions.length||new Set(p.ids).size!==p.ids.length||p.ids.some(id=>!known.has(id)||known.get(id).pool!==p.pool||r.block<known.get(id).start||r.block>known.get(id).end)||!Array.isArray(p.legs)||p.legs.length!==2)return null;
        const legs=[],tokenSeen=new Set();let positive=false,collected=false;
        for(const m of p.legs){
            if(!tokens.has(m?.token)||tokenSeen.has(m.token))return null;
            const [symbol,dec]=tokens.get(m.token);tokenSeen.add(m.token);
            const v=['added_raw','direct_payment_raw','matched_collection_raw'].map(k=>raw(m[k])),upper=raw(m.possible_reuse_upper_raw);
            if(v.some(n=>n===null)||v[0]!==v[1]||(p.same_tx_collection?(upper===null||upper>v[0]||upper>v[2]):(m.possible_reuse_upper_raw!==null||v[2]!==0n)))return null;
            // Compare against the retained manager additions for these IDs;
            // the receipt cannot exceed the full indexed event interval.
            const asset=symbol.toLowerCase(),totals=p.ids.map(id=>polPrincipalRawUnits(known.get(id).totals?.IncreaseLiquidity?.[asset],dec));
            if(totals.some(n=>n===null)||v[0]>totals.reduce((a,b)=>a+b,0n))return null;
            positive=positive||v[0]>0n;collected=collected||v[2]>0n;
            legs.push({symbol,added:signedWalletRawUnits(v[0],dec),collected:signedWalletRawUnits(v[2],dec),upper:upper===null?null:signedWalletRawUnits(upper,dec)});
        }
        if(!positive||p.same_tx_collection!==collected)return null;
        rows.push({...r,ids:p.ids,legs});
    }
    return {rows,counts:source.counts,transactions:source.transactions,omitted:source.omitted};
}
function basePolDepositPanel(d,h){
    const source=d?.aggregates?.provisional_treasury_events?.deposit_receipts,pin=arr(d?.chains).find(c=>c.chain==='base'),current=provisionalEventEvidence(provisionalTreasuryEvidence(d),d),r=current?basePolDepositEvidence(source,current.rows.concat(h.rows),pin):null;
    if(!r)return '<p class="sub">New-position payment verification unavailable. Requires Monitor 0.7.558 or newer and explicit deposit receipt recovery.</p>';
    return kpis(kpi('Matched new-position transactions',fmt(r.counts.matched,0),fmt(r.transactions,0)+' retained mint candidates'),kpi('Pending deposit receipts',fmt(r.counts.pending,0)),kpi('Unmatched / unavailable',fmt(r.counts.unmatched+r.counts.unavailable,0)))+
        '<p class="sub">Direct wallet payments matched to pool Mint and NFT IncreaseLiquidity records in successful pinned receipts. Same-transaction collection reuse is only a chronological upper bound (actual reused amount unknown). Separate-transaction funding and indirect transfers remain unresolved. '+esc(fmt(r.omitted,0))+' older attempted receipts omitted. No missing receipts counted as zero.</p>'+
        table(['Transaction','Block','NFT IDs','Receipt status','Asset','Verified new principal','Same-tx collections','Possible reuse upper bound'],r.rows.flatMap(x=>x.legs.length?x.legs.map(m=>({...m,...x})): [{...x}]),x=>[link('https://basescan.org/tx/'+x.tx,'View transaction'),fmt(x.block,0),x.ids.map(basePolUniswapNftLink).join(' · ')||'—',esc(x.status),esc(x.symbol||'—'),vaultAmount(x.added,x.symbol||''),vaultAmount(x.collected,x.symbol||''),vaultAmount(x.upper,x.symbol||'')]);
}

// Verify native-unit funding envelope against validated receipt counts and previews.
function basePolRedeploymentEvidence(source,collections,deposits,pin){
    if(!collections||!deposits||!pin||source?.schema!==1||source.block!==pin.block||source.block_hash!==pin.block_hash)return null;
    const cm=collections.counts.matched,dm=deposits.counts.matched,shared=source.shared_matched_transactions;
    if(source.collection_candidates!==collections.transactions||source.deposit_candidates!==deposits.transactions||source.collection_matched!==cm||source.deposit_matched!==dm||!Number.isSafeInteger(shared)||shared<0||shared>Math.min(cm,dm)||!Array.isArray(source.legs)||source.legs.length!==2)return null;
    const cr=collections.rows.filter(r=>r.status==='matched'),dr=deposits.rows.filter(r=>r.status==='matched');
    const visibleShared=cr.filter(r=>dr.some(x=>x.tx===r.tx)).length;
    if(shared<visibleShared||(!collections.omitted&&!deposits.omitted&&shared!==visibleShared))return null;
    const specs=[['0xfb1aaba03c31ea98a3eec7591808acb1947ee7ac','GNS',18],['0x833589fcd6edb6e08f4c7c32d4f71b54bda02913','USDC',6]],legs=[];
    const raw=v=>typeof v==='string'&&/^\d{1,100}$/.test(v)?BigInt(v):null;
    for(const [token,symbol,dec] of specs){
        const l=source.legs.find(x=>x?.token===token);if(!l)return null;
        const keys=['collected_raw','deposited_raw','earlier_block_scenario_raw','including_same_block_upper_raw'],v=keys.map(k=>raw(l[k])),required=[cm>0,dm>0,cm>0&&dm>0,cm>0&&dm>0];
        if(v.some((n,i)=>required[i]?n===null:l[keys[i]]!==null))return null;
        if(required[2]&&(v[2]>v[3]||v[3]>v[0]||v[3]>v[1]))return null;
        const flow=new Map();let ci=0n,di=0n;
        for(const [rows,key,side] of [[cr,'matched',0],[dr,'added',1]])for(const row of rows){
            const n=polPrincipalRawUnits(row.legs.find(x=>x.symbol===symbol)?.[key],dec);if(n===null)return null;
            const f=flow.get(row.block)||[0n,0n];f[side]+=n;flow.set(row.block,f);if(side===0)ci+=n;else di+=n;
        }
        if(cm&&(v[0]<ci||(!collections.omitted&&v[0]!==ci))||dm&&(v[1]<di||(!deposits.omitted&&v[1]!==di)))return null;
        let strict=0n,relaxed=0n,a=0n,b=0n;
        for(const [,f] of [...flow.entries()].sort((x,y)=>x[0]-y[0])){const [incoming,paid]=f;let used=a<paid?a:paid;strict+=used;a+=incoming-used;b+=incoming;used=b<paid?b:paid;relaxed+=used;b-=used;}
        if(required[2]&&(v[2]<strict||v[3]<relaxed||(!collections.omitted&&!deposits.omitted&&(v[2]!==strict||v[3]!==relaxed))))return null;
        legs.push({symbol,collected:v[0]===null?null:signedWalletRawUnits(v[0],dec),deposited:v[1]===null?null:signedWalletRawUnits(v[1],dec),earlier:v[2]===null?null:signedWalletRawUnits(v[2],dec),upper:v[3]===null?null:signedWalletRawUnits(v[3],dec)});
    }
    return {legs,cm,dm,shared,collectionCandidates:collections.transactions,depositCandidates:deposits.transactions};
}
function basePolRedeploymentPanel(d,h){
    const events=d?.aggregates?.provisional_treasury_events,pin=arr(d?.chains).find(c=>c.chain==='base'),current=provisionalEventEvidence(provisionalTreasuryEvidence(d),d),collections=basePolReceiptEvidence(events?.collection_receipts,h,pin),deposits=current?basePolDepositEvidence(events?.deposit_receipts,current.rows.concat(h.rows),pin):null,r=basePolRedeploymentEvidence(events?.redeployment,collections,deposits,pin);
    if(!r)return '<p class="sub">Chronological funding evidence unavailable. Requires Monitor 0.7.559+ and collection/deposit receipt recovery. Missing evidence is not zero.</p>';
    return kpis(kpi('Matched collections',fmt(r.cm,0),fmt(r.collectionCandidates,0)+' retained candidates'),kpi('Matched new-mint payments',fmt(r.dm,0),fmt(r.depositCandidates,0)+' retained candidates'),kpi('Shared transactions',fmt(r.shared,0)))+
        table(['Asset','Matched collections','Verified new principal','Earlier-block scenario max','Same-block-inclusive upper bound'],r.legs,x=>[esc(x.symbol),vaultAmount(x.collected,x.symbol),vaultAmount(x.deposited,x.symbol),vaultAmount(x.earlier,x.symbol),vaultAmount(x.upper,x.symbol)])+
        '<p class="sub">Maximum possible reuse within the matched receipt subset, not actual reinvestment. Earlier-block scenario excludes same-block collections; the relaxed upper bound assumes all collections within each block precede deposits. Actual reused amount may be zero. Opening balances, unrelated spending, missing receipts and indirect transfers are unresolved. Collections include removed principal. Includes same-transaction overlap; never add the separate same-transaction subtotal.</p>';
}

function basePolRetiredPanel(d=data){
    const h=basePolRetiredEvidence(d);if(!h)return panel('Previous Base POL positions','Historical wallet NFT coverage','<p class="sub">Retired NFT evidence unavailable. Requires Monitor 0.7.553 or newer and a complete current inventory. Unknown is not zero.</p>');
    const coverage=h.reconciled+'/'+h.expected+' retired IDs reconciled';
    return panel('Previous Base POL positions','NFTs absent from a later complete inventory. Absence is not a burn or proof of reinvestment.',
        kpis(kpi('Retired IDs',fmt(h.expected,0)),kpi('Reconciled closed IDs',fmt(h.reconciled,0),coverage),tokenKpi('Closed fee events · GNS',h.total.gns,coverage),tokenKpi('Closed fee events · USDC',h.total.usdc,coverage))+
        '<p class="sub">Native fee-event subtotal only for verified mint-to-burn lifecycles: Collect − DecreaseLiquidity. Not wallet receipts, USD realized income, or complete lifetime POL earnings. Current collectibles are separate. Missing lifecycles are excluded, not zero.</p>'+
        table(['NFT ID / Uniswap','Observed absent by block','Forward lag','Lifecycle','GNS fees','USDC fees','Burn transaction'],h.rows,p=>[basePolUniswapNftLink(p.id),fmt(p.absent_block,0),p.status==='observed'?fmt(p.lag_blocks,0):'—',p.fee?'Mint-to-burn reconciled':esc(p.status==='observed'?'Unreconciled':p.status),vaultAmount(p.fee?.gns,'GNS'),vaultAmount(p.fee?.usdc,'USDC'),p.fee?link('https://basescan.org/tx/'+p.fee.burn_tx,'View burn'):'—'])+
        (h.omitted?'<p class="sub">'+esc(fmt(h.omitted,0))+' older retired IDs omitted; subtotal is incomplete.</p>':'')+
        researchDetails('treasury/base-retired-flow','Retired position event amounts',()=>table(['NFT ID','Event','GNS','USDC','Logs'],h.rows.filter(p=>p.status==='observed').flatMap(p=>['IncreaseLiquidity','DecreaseLiquidity','Collect'].map(k=>({id:p.id,kind:k,...p.totals[k]}))),p=>[basePolUniswapNftLink(p.id),esc(p.kind),vaultAmount(p.gns,'GNS'),vaultAmount(p.usdc,'USDC'),fmt(p.count,0)])+'<p class="sub">Amounts are from each retained NFT block interval. They are not verified wallet transfers or a reinvestment ledger.</p>')+researchDetails('treasury/base-pol-rebalance-transactions','Recent current &amp; retired NFT transactions',()=>basePolTransactionPanel(d,h))+researchDetails('treasury/base-pol-collection-receipts','Collection receipts &amp; wallet movements',()=>basePolReceiptPanel(d,h))+researchDetails('treasury/base-pol-deposit-receipts','New position payments &amp; possible reuse',()=>basePolDepositPanel(d,h))+researchDetails('treasury/base-pol-redeployment','Chronological funding evidence',()=>basePolRedeploymentPanel(d,h)));
}
function provisionalEventPanel(r,d=data){
    if(!r.valid||!r.lp)return '';
    const h=provisionalEventEvidence(r,d);
    return researchDetails('assets/provisional-events','Provisional NFT event history',()=>{
        if(!h||!h.rows.length)return '<p class="sub">No eligible retained event windows yet. Unknown is not zero.</p>';
        const units=(v,dec)=>{const t=v.padStart(dec+1,'0');return t.slice(0,-dec)+'.'+t.slice(-dec);};
        const bounds=h.rows.map(p=>({id:p.id,b:provisionalCollectionBounds(p)}));
        const feeTable='<h4>Mint-to-pin collection event fee bounds</h4><p class="sub">Lifetime NFT event amounts, not actual token receipts or protocol-period earnings. Bounds subtract all recorded decreases from collections for the lower estimate. Missing mint, current pin or liquidity reconciliation means unavailable.</p>'+table(['NFT ID','Mint block','GNS lower','GNS upper','USDC lower','USDC upper'],bounds,r=>[basePolUniswapNftLink(r.id),r.b?esc(fmt(r.b.mint_block,0)):'—',vaultAmount(r.b?.gns.lower,'GNS'),vaultAmount(r.b?.gns.upper,'GNS'),vaultAmount(r.b?.usdc.lower,'USDC'),vaultAmount(r.b?.usdc.upper,'USDC')]);
        return feeTable+'<p class="sub">Contiguous retained block windows for currently verified GNS/USDC NFT IDs only. Historical ownership is not established. Collect event amounts may include removed principal and differ from transfers; not realized fee income or protocol assets. Each NFT has its own coverage interval.</p>'+table(['NFT ID','Coverage','Blocks behind','Events'],h.rows,p=>[basePolUniswapNftLink(p.id),p.status==='observed'?esc(fmt(p.start,0)+' – '+fmt(p.end,0))+(p.retry?' (retry pending)':''):esc(p.status),p.status==='observed'?esc(fmt(p.lag_blocks,0)):'—',p.status==='observed'?esc(Object.values(p.totals).reduce((n,t)=>n+t.count,0)):'—'])+table(['NFT ID','Event','Logs','GNS','USDC'],h.rows.filter(p=>p.status==='observed').flatMap(p=>Object.entries(p.totals).map(([kind,t])=>({id:p.id,kind,...t}))),t=>[basePolUniswapNftLink(t.id),esc(t.kind),esc(t.count),vaultAmount(t.gns,'GNS'),vaultAmount(t.usdc,'USDC')])+ '<p class="sub">Latest '+esc(h.events.length)+' retained events · '+esc(h.omitted)+' older events not shown.</p>'+table(['NFT ID','Block','Event','GNS','USDC','Recipient / destination','Transaction'],h.events,x=>[basePolUniswapNftLink(x.id),esc(fmt(x.block,0)),esc(x.kind),x.kind==='Transfer'?'—':vaultAmount(units(x.gns_raw,18),'GNS'),x.kind==='Transfer'?'—':vaultAmount(units(x.usdc_raw,6),'USDC'),x.kind==='Collect'?assetContractCell('base',x.recipient,x.recipient):x.kind==='Transfer'?assetContractCell('base',x.to_owner,x.to_owner):'—','<a href="https://basescan.org/tx/'+esc(x.tx_hash)+'" target="_blank" rel="noopener noreferrer">View transaction</a>']);
    });
}
function provisionalTreasurySummary(effectiveSupply,polReference=false){
    const r=provisionalTreasuryEvidence();if(!r.visible)return '';
    const identity='<strong>Protocol Treasury · Base</strong> <span class="protocol-wallet-provisional">'+esc(liquidityWalletLabel())+'</span> · '+assetContractCell('base',provisionalTreasuryAddress,provisionalTreasuryAddress);
    const share=protocolGnsSupplyShare(r.gns,effectiveSupply);
    return '<div class="protocol-assets-provisional"><p>'+identity+'</p>'+
        (r.overlap?'<p class="sub">Already listed in another account; no separate subtotal.</p>':
        table(['Observed asset','Direct balance','USD'],r.tokens,t=>[assetContractCell('base',t.token,t.symbol),vaultAmount(t.amount,t.symbol),usd(t.usd)])+
        '<div class="protocol-assets-liquidity"><span>Direct GNS + USDC subtotal <strong>'+esc(compact(r.subtotal))+'</strong></span><span>Direct GNS / effective supply <strong>'+esc(pct(share))+'</strong></span><span>Native ETH (unpriced) <strong>'+esc(r.native===null?'—':compactAmountLabel(r.native))+'</strong></span><span>Uniswap LP NFTs <strong>'+esc(r.count===null?'—':r.count)+'</strong></span></div>'+
        '<p class="sub">'+(r.valid?'Base block '+esc(fmt(r.block,0))+' · ':'Awaiting same-block observation · ')+(polReference?'Direct wallet balances are not deployed POL principal. Position evidence is a breakdown, not an additional total.':'Separate from the protocol asset estimate and POL totals. LP principal not included in direct balance subtotal.')+'</p>'+
        (r.lp?'<p><strong>GNS/USDC LP principal · '+esc(liquidityWalletLabel())+'</strong></p>'+table(['Asset','Deployed principal'],[{symbol:'GNS',amount:r.lp.gns},{symbol:'USDC',amount:r.lp.usdc}],t=>[esc(t.symbol),vaultAmount(t.amount,t.symbol)])+'<p class="sub">'+esc(r.lp.funded)+' funded / '+esc(r.lp.matched)+' matched NFTs · Principal USD: '+esc(compact(r.lp.usd))+' · Full-decrease simulation, excluding collectible tokens.'+(polReference?' Reference position evidence; do not add to combined POL.':' Excluded from confirmed POL totals.')+'</p>':'<p class="sub">GNS/USDC LP principal: unavailable (awaiting complete verified inventory).</p>')+provisionalTreasuryDepth(r,effectiveSupply)+provisionalPositionPanel(r)+provisionalEventPanel(r)+provisionalTreasuryHistory())+'</div>';
}
function protocolAssetsPanel(){
    const expanded=expandedGrossAssetsPanel();
    return expanded?expanded+researchDetails('treasury/legacy-asset-scope','Previous asset scope (reference only; do not add)',()=>legacyProtocolAssetsPanel(true)):legacyProtocolAssetsPanel();
}
function legacyProtocolAssetsPanel(reference=false){
    const z=s(),oc=assetsOC(),pa=a().protocol_assets||{},opEvidence=operatingPricedEvidence(),op=opEvidence.usd,{vault}=currentProtocolAssets();
    const {combined,missing,partial}=currentPricedAssets();
    const valuationNote=partial?'Priced subtotal · incomplete valuation'+(missing.length?' · unpriced: '+missing.map(t=>chain(t.chain)+' '+t.symbol+' ('+fmt(t.amount,4)+')').join(', '):''):'';
    const g=ownGnsComposition(),lp=treasuryGnsLiquidity(),operating=operatingGnsEvidence(),walletLp=walletLpGnsTotal(lp,operating),lpShare=safeRatio(lp.lpComplete?lp.principal:null,walletLp,100);
    const valuation=audit().valuation||{}, effectiveSupply=valuation.effective_supply_gns??audit().four_chain_effective_supply??supply().sum_effective_chain_supply;
    const supplyShare=protocolGnsSupplyShare(g.combined.units,effectiveSupply), supplyBasis=valuation.apechain_included?'Escrow-adjusted 5-chain supply':'4-chain effective supply';
    const other=num(combined)!==null&&num(g.combined.usd)!==null&&combined>=g.combined.usd?combined-g.combined.usd:null;
    const dollars=[['Treasury token balances',z.wallet_erc20_usd],['DEX principal',z.dex_principal_usd],['DEX collectibles',z.dex_collectible_usd],['Pending governance fees',z.pending_gov_usd],['Protocol vault assets',vault],[oc.oc===null?'Estimated protocol-owned OC (priced subset)':'Estimated protocol-owned OC',oc.oc??oc.knownOC],['Operating wallet',op]];
    const gns=[...g.rows,g.op],gnsLabel=v=>num(v)===null?'—':compactAmountLabel(Number(v))+' GNS',coverage=(n,t)=>n+' / '+(t??'unknown');
    const description='Gross identified assets, not net equity or unrestricted cash. Includes confirmed gUSDm claims separately from assumed standard-vault OC.';
    const details='<h3>Asset quantities and USD values</h3>'+table(['Included component','GNS units','GNS USD'],[...gns,g.combined],r=>[esc(r.label),vaultAmount(r.units),usd(r.usd)])+table(['Asset component','USD value'],[...dollars,[partial?'Total including operating wallet (priced subtotal)':'Total including operating wallet',combined]],r=>[esc(r[0]),usd(r[1])])+
        '<h3>Verified wallet and LP GNS</h3>'+table(['Component','GNS units'],[['Direct treasury GNS',lp.direct],['Operating wallet GNS',operating.units],['LP principal',lp.principal],['Collectibles',lp.collectible],['Wallet & LP total',walletLp]],r=>[esc(r[0]),vaultAmount(r[1])])+
        '<h3>LP allocation by position</h3>'+table(['Chain / DEX','NFT','GNS principal','Collectible GNS','Range'],lp.rows,r=>[esc(chain(r.position.chain)+' / '+r.position.dex),nftLink(r.position),vaultAmount(r.units),vaultAmount(r.claim),esc(r.range||'Unknown')])+
        `<p class="sub">Coverage: treasury ${esc(coverage(lp.walletReads,lp.walletExpected))} wallets · LP ${esc(coverage(lp.positionReads,lp.positionExpected))} positions · collectibles ${esc(coverage(lp.collectibleReads,lp.positionExpected))} positions · operating wallet ${esc(coverage(operating.reads,operating.expected))} chains.</p>`+
        `<p class="sub">Validated OC coverage: ${oc.covered}/${oc.count} standard vaults · OC of unknown ownership (excluded): ${usd(oc.unknown)} · Standard vault shortfalls (not netted): ${usd(oc.shortfall)}</p>`+
        `<h3>Calculation, ownership and exclusions</h3><p>${esc(pa.scope||'Wallet balances + DEX principal and collectibles + pending governance fees + positive standard-vault OC. gBTCUSD and gUSDm OC excluded because ownership is not established. Address-held LP positions are reported separately.')}</p><p>Vault OC ownership is a research assumption. Monetary OC requires a validated reward-inclusive capital basis; unverified amounts are excluded from priced subtotals. Pending governance fees and LP claims are not liquid cash. Collectibles are not necessarily earned fees. LP claims are already within DEX pool custody; never add them to market inventory. User staking custody, unpriced native currencies and other unverified DeFi positions are excluded. The total includes priced ERC-20 holdings of the operating wallet, assuming no overlap with assets already included. Operating wallet role confirmed on Arbitrum; MegaETH USDm balance attributed to protocol by maintainer; other network roles unverified. Confirmed treasury gUSDm redemption claims are added once to the current estimate, not to OC. The historical gross asset series excludes these claims for comparability. Missing components are not assumed to be zero.</p>`+
        `<p class="sub"><a href="#treasury">Treasury balances &amp; asset history</a> · <a href="#vaults">Vault collateralization</a> · <a href="#sources">Pinned block &amp; pricing evidence</a> · ${link('https://gains.trade/vaults','Official vaults')}</p>`;
    return panel(reference?'Previous-scope asset and GNS breakdown':'Protocol assets & GNS exposure',reference?'Reference only: narrower accounting scope. Do not add to the expanded total. '+description:description,
        `<div class="protocol-assets-unified"><div class="protocol-assets-hero"><span class="sub">${reference?(partial?'Previous-scope priced subtotal':'Previous-scope estimated assets'):(partial?'Priced protocol asset subtotal':'Estimated total protocol assets')}</span><div class="valuehero">${vaultDollar(combined)}</div><p class="sub">Total including operating wallet · ${vault===null?'vault claim unavailable · ':''}${esc(dt(data.observed_at))}${partial?' · '+esc(valuationNote):''}</p></div>`+
        kpis(tokenKpi('Own GNS units',g.combined.units,'Gross asset scope'),kpi('Own GNS USD',usd(g.combined.usd)),kpi('GNS share of assets',pct(safeRatio(g.combined.usd,combined,100)),partial?'Share of priced subtotal':'USD composition'),kpi('Own GNS / effective supply',pct(supplyShare),`${supplyBasis} · ${gnsLabel(effectiveSupply)}`,'Estimated own GNS units divided by effective GNS supply, excluding identified burn sinks. Effective supply is a proxy for circulation, not verified circulating supply. Includes assumed standard-vault OC; missing or inconsistent inputs are not treated as zero.'),kpi('GNS deployed in LPs · share',pct(lpShare),'Of verified wallet & LP GNS'))+
        '<div class="protocol-assets-composition"><div><h3>Asset composition · USD</h3>'+protocolAssetBars(dollars,usd)+'</div><div><h3>GNS component breakdown</h3>'+protocolAssetBars(gns.map(r=>[r.label,r.units]),gnsLabel)+'</div></div>'+
        `<div class="protocol-assets-liquidity"><span>Wallet &amp; LP GNS <strong>${esc(gnsLabel(walletLp))}</strong></span><span>In-range LP <strong>${esc(gnsLabel(lp.positionReads?lp.inRange:null))}</strong></span><span>Out-of-range LP <strong>${esc(gnsLabel(lp.positionReads?lp.outRange:null))}</strong></span><span>Range unknown <strong>${esc(gnsLabel(lp.positionReads?lp.unknownRange:null))}</strong></span><span>${partial?'Other priced assets':'Other assets'} <strong>${esc(usd(other))}</strong></span></div>`+
        '<p class="sub">Gross estimate includes confirmed vault claims where available; OC remains separate. GNS composition is already included.</p>'+(lp.managerScope.some(r=>r.status!=='read')?polManagerScopeNote(lp):'')+
        provisionalTreasurySummary(effectiveSupply)+researchDetails('assets/unified','Exact quantities, LP allocation, coverage and assumptions',details)+'</div>');
}
// Anonymous position rows. Legacy snapshots expose only ranked subsets.
let positionRiskFilter='all',positionRiskOrder='size',positionRiskPage='1',positionRiskAsset='all',positionRiskSide='all',positionRiskMarket='all',positionRiskTableView=false,positionRiskPageSize=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&window.matchMedia('(max-width:900px)').matches?'25':'100';
function riskNumber(v){return (typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v))?Number(v):null;}
function positionGrossPct(r){const p=riskNumber(r.gross_pnl_usd),c=riskNumber(r.collateral_usd);return p!==null&&c>0&&Number.isFinite(p/c*100)?p/c*100:null;}
// Native gross price-move PnL uses the published validated collateral and mark inputs.
// A missing USD collateral quote is not a missing native amount. Never infer net PnL.
function positionNativePnl(r,observed){
    const amount=riskNumber(r.collateral_units),lev=riskNumber(r.leverage),entry=riskNumber(r.entry_price),mark=riskNumber(r.mark_price),ts=riskNumber(r.mark_timestamp),at=Date.parse(observed)/1000;
    if(!Number.isSafeInteger(r.collateral_index)||r.collateral_index<=0||typeof r.collateral_symbol!=='string'||! /^[A-Za-z0-9._-]{1,20}$/.test(r.collateral_symbol)||!(amount>0&&lev>0&&entry>0&&mark>0)||!['long','short'].includes(r.side)||!Number.isSafeInteger(ts)||!Number.isFinite(at))return null;
    const kind=positionMarkKind(r),native=kind==='Gains trade v4'||kind==='Gains trade snapshot',external=(kind==='External crypto'&&typeof r.mark_source==='string'&&r.mark_source.startsWith('https://coins.llama.fi/prices/current/coingecko:'))||(kind==='External forex'&&r.mark_source==='https://www.live-rates.com/rates'&&['USD/JPY','GBP/USD','GBP/CAD','USD/CAD'].includes(r.pair));
    if(!(native||external)||at-ts>(native?60:900)||ts-at>(native?5:60))return null;
    const roi=(mark/entry-1)*lev*(r.side==='long'?100:-100),units=amount*roi/100;
    if(!Number.isFinite(roi)||!Number.isFinite(units)||Math.abs(units)>=1e30)return null;
    const reported=positionGrossPct(r);
    // Do not recover a conflicting or explicitly rejected USD-valued row.
    if(reported!==null&&Math.abs(reported-roi)>1e-7*Math.max(1,Math.abs(roi)))return null;
    if(reported===null&&riskNumber(r.collateral_usd)!==null)return null;
    return {units,roi,symbol:displayTokenSymbol(r.collateral_symbol)||r.collateral_symbol};
}
function positionSignedCell(value,label){const n=riskNumber(value);return n===null?'—':`<span class="position-signed${tone(n)}" title="${esc(String(n))}" data-sort-number="${esc(String(n))}">${esc((n>0?'+':'')+label(n))}</span>`;}
function positionNativeCell(r,numeric=true){const v=r.nativePnl;if(!v)return '—';const text=(v.units>0?'+':'')+compactAmountLabel(v.units)+' '+v.symbol;return `<span class="position-signed${tone(v.units)}" title="${esc(String(v.units)+' '+v.symbol)}"${numeric?' data-sort-number="'+esc(String(v.units))+'"':''}>${esc(text)}</span>`;}
function positionLiquidation(r,observed){
    // Explicit, versioned protocol result only. Never infer from stop-loss or leverage.
    const price=riskNumber(r.liquidation_price),mark=riskNumber(r.index_price),t=Date.parse(observed),lt=riskNumber(r.liquidation_timestamp),mt=riskNumber(r.index_timestamp);
    if(r.liquidation_status!=='protocol_calculated'||r.index_source!=='wss://backend-pricing.eu.gains.trade/v4'||typeof r.liquidation_source!=='string'||!r.liquidation_source.startsWith('https://')||!['long','short'].includes(r.side)||!(price>0&&mark>0)||lt===null||mt===null||!Number.isFinite(t)||t/1000-lt>900||lt-t/1000>60||t/1000-mt>60||mt-t/1000>5||Math.abs(lt-mt)>60)return null;
    const gap=(mark-price)*(r.side==='long'?1:-1),distance=gap/mark*100;return Number.isFinite(distance)?{price,gap,distance}:null;
}
function positionRiskData(chains=filtered(data.chains)){
    const source=a().position_risk, feed=source?.schema===1?arr(source.chains):[], result={rows:[],observed:0,known:0,fullChains:0,rankedChains:0,omitted:0,excluded:0,diagnostics:[]};
    for(const c of chains){const r=arr(a().gns_distribution?.trader_staking).find(x=>x.chain===c.chain),e=r?.open_pnl_estimate,n=r?.open_position_count;
        if(Number.isSafeInteger(n)&&n>=0&&r.open_positions_status!=='unavailable'){result.observed+=n;result.known++;}
        const candidates=feed.filter(x=>x.chain===c.chain),f=candidates.length===1?candidates[0]:null;
        const countsOk=f&&[f.observed_rows,f.unique_rows,f.excluded_identity_rows,f.omitted_rows].every(x=>Number.isSafeInteger(x)&&x>=0)&&f.observed_rows===n&&f.unique_rows+f.excluded_identity_rows===n&&Array.isArray(f.rows)&&f.rows.length+f.omitted_rows===f.unique_rows&&f.rows.length<=5000&&f.observed_at===e?.observed_at;
        let rows=[];
        if(countsOk){result.fullChains++;result.omitted+=f.omitted_rows;result.excluded+=f.excluded_identity_rows;rows=f.rows;result.diagnostics.push({chain:c.chain,unique:f.unique_rows,inputs:f.liquidation_input_presence||{}});}
        else if(e){result.rankedChains++;rows=[...arr(e.top_gainers),...arr(e.top_losers)];}
        for(const row of rows){if(!row||typeof row!=='object'||Array.isArray(row))continue;const nativePnl=positionNativePnl(row,e?.observed_at);result.rows.push({...row,chain:c.chain,observation:e?.observed_at,nativePnl,roi:positionGrossPct(row)??nativePnl?.roi??null,liq:positionLiquidation(row,e?.observed_at)});}
    }return result;
}
function positionRiskCell(value,label){const n=riskNumber(value);return n===null?'—':`<span title="${esc(String(value))}" data-sort-number="${esc(String(n))}">${esc(label(n))}</span>`;}
function positionMarkKind(row){
    if(row.mark_kind==='gtrade_v4_mark'&&row.mark_source==='wss://backend-pricing.eu.gains.trade/v4')return 'Gains trade v4';
    if(row.mark_kind==='gtrade_charts_mark'&&row.mark_source==='https://backend-pricing.eu.gains.trade/charts')return 'Gains trade snapshot';
    if(row.mark_kind==='external_crypto_reference')return 'External crypto';
    if(row.mark_kind==='external_forex_reference'&&row.mark_source==='https://www.live-rates.com/rates')return 'External forex';
    return riskNumber(row.mark_price)>0?'Legacy / unspecified':'—';
}
function positionMarkSources(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking), result=[];
    for(const c of chains){const e=source.find(r=>r.chain===c.chain)?.open_pnl_estimate, f=e?.input_status?.protocol_feed;if(!e||!Array.isArray(e.mark_coverage))continue;
        const groups=e.mark_coverage,lookup=k=>{const matches=groups.filter(r=>r?.kind===k);return matches.length===1?matches[0]:null;};
        const n=lookup('gtrade_v4_mark'),h=lookup('gtrade_charts_mark'),x=lookup('external_crypto_reference'),fx=lookup('external_forex_reference'), valid=r=>r===null||Number.isSafeInteger(r.positions)&&r.positions>=0&&riskNumber(r.nominal_exposure_usd)!==null&&riskNumber(r.nominal_exposure_usd)>=0;
        if(!valid(n)||!valid(h)||!valid(x)||!valid(fx)||groups.length!==(n?1:0)+(h?1:0)+(x?1:0)+(fx?1:0)||(n?.positions||0)+(h?.positions||0)+(x?.positions||0)+(fx?.positions||0)!==e.included_rows)continue;
        result.push({chain:c.chain,native:(n?.positions||0)+(h?.positions||0),stream:n?.positions||0,snapshot:h?.positions||0,external:(x?.positions||0)+(fx?.positions||0),externalCrypto:x?.positions||0,externalForex:fx?.positions||0,nativeUsd:(n?riskNumber(n.nominal_exposure_usd):0)+(h?riskNumber(h.nominal_exposure_usd):0),externalUsd:(x?riskNumber(x.nominal_exposure_usd):0)+(fx?riskNumber(fx.nominal_exposure_usd):0),feed:f?.status||'Unknown',pairs:f?.active_pair_count,markPairs:f?.mark_pairs,indexPairs:f?.index_pairs,mismatch:f?.registry_mismatch_pairs});
    }
    return result;
}
function positionMarkSourcePanel(chains=filtered(data.chains)){
    const rows=positionMarkSources(chains);if(!rows.length)return '<p class="sub">Price-source breakdown is not included in this snapshot. Update Monitor and collect fresh data.</p>';
    return '<h3>Position price sources</h3>'+table(['Network','Gains trade priced positions','Stream / snapshot','External priced positions','Crypto / forex','Gains trade nominal exposure','External nominal exposure','Feed mark / active pairs','Feed index / active pairs','Registry mismatches','Feed status'],rows,r=>[esc(chain(r.chain)),fmt(r.native,0),fmt(r.stream,0)+' / '+fmt(r.snapshot,0),fmt(r.external,0),fmt(r.externalCrypto,0)+' / '+fmt(r.externalForex,0),compact(r.nativeUsd),compact(r.externalUsd),fmt(r.markPairs,0)+' / '+fmt(r.pairs,0),fmt(r.indexPairs,0)+' / '+fmt(r.pairs,0),fmt(r.mismatch,0),esc(r.feed)])+'<p class="sub">Gross estimates use timestamped Gains trade v4 marks or current official chart snapshots when available, with explicit external crypto or forex fallback. Core-market skew, closing fees, funding and realized adjustments are not calculated. Feed counts measure observed prices, not verified net valuations. '+link('https://docs.gains.trade/developer/integrators/guides/mark-%2B-index-introduction','Mark/index methodology')+'</p>';
}
function positionRiskPanel(chains=filtered(data.chains)){
    const d=positionRiskData(chains),priced=d.rows.filter(r=>riskNumber(r.gross_pnl_usd)!==null),native=d.rows.filter(r=>r.nativePnl!==null),liq=d.rows.filter(r=>r.liq!==null),near=liq.filter(r=>r.liq.distance>0&&r.liq.distance<=2),crossed=liq.filter(r=>r.liq.distance<=0);
    const assetKey=r=>displayTokenSymbol(r.collateral_symbol)||'Unknown',assets=[...new Set(d.rows.map(assetKey))].sort(),markets=[...new Set(d.rows.map(r=>String(r.pair||'Unknown')))].sort();
    const asset=assets.includes(positionRiskAsset)?positionRiskAsset:'all',market=markets.includes(positionRiskMarket)?positionRiskMarket:'all';
    const filters=[['all','All published rows'],['priced','USD PnL available'],['unpriced','USD PnL unavailable'],['near','Within 2% of liquidation'],['crossed','Threshold crossed'],['unknown','Liquidation unavailable']];
    const orders=[['size','Largest notional'],['loss','Lowest PnL %'],['gain','Highest PnL %'],['usdLoss','Lowest USD PnL'],['usdGain','Highest USD PnL'],['leverage','Highest leverage'],['liq','Closest liquidation'],['pair','Market'],...(asset==='all'?[]:[['nativeGain','Highest asset PnL'],['nativeLoss','Lowest asset PnL']])];
    const order=orders.some(x=>x[0]===positionRiskOrder)?positionRiskOrder:'size';
    const selected=d.rows.filter(r=>(asset==='all'||assetKey(r)===asset)&&(market==='all'||String(r.pair||'Unknown')===market)&&(positionRiskSide==='all'||r.side===positionRiskSide)&&(positionRiskFilter==='priced'?riskNumber(r.gross_pnl_usd)!==null:positionRiskFilter==='unpriced'?riskNumber(r.gross_pnl_usd)===null:positionRiskFilter==='near'?r.liq&&r.liq.distance>0&&r.liq.distance<=2:positionRiskFilter==='crossed'?r.liq&&r.liq.distance<=0:positionRiskFilter==='unknown'?r.liq===null:true));
    const key=r=>order==='liq'?r.liq?.distance??null:order==='size'?riskNumber(r.notional_usd):order==='leverage'?riskNumber(r.leverage):order.startsWith('usd')?riskNumber(r.gross_pnl_usd):order.startsWith('native')?r.nativePnl?.units??null:r.roi;
    selected.sort((x,y)=>{if(order==='pair')return String(x.pair).localeCompare(String(y.pair));const a=key(x),b=key(y);return a===null?b===null?0:1:b===null?-1:(['gain','size','usdGain','nativeGain','leverage'].includes(order)?b-a:a-b);});
    const pageSize=[25,50,100].includes(Number(positionRiskPageSize))?Number(positionRiskPageSize):100,pages=Math.max(1,Math.ceil(selected.length/pageSize)),page=Math.min(pages,Math.max(1,Math.trunc(Number(positionRiskPage)||1)));
    const priceCell=v=>positionRiskCell(v,n=>Math.abs(n)<0.0001&&n!==0?n.toExponential(4):fmt(n,Math.abs(n)<10?8:4));
    const timestamp=v=>Number.isSafeInteger(v)&&v>0&&v<1e11?dt(new Date(v*1000).toISOString()):'—';
    const columns=['#','Chain','Market','Side','Size USD','Collateral','Lev','Entry','Liq','Gross PnL USD','Gross PnL (asset)','Gross PnL %','Price details'];
    const details=r=>`<details class="position-row-details"><summary>Details</summary><div>Mark price: ${priceCell(r.mark_price)} · ${esc(positionMarkKind(r))}<br>Mark time: ${esc(timestamp(r.mark_timestamp))}<br>Index price: ${priceCell(r.index_price)}<br>Index time: ${esc(timestamp(r.index_timestamp))}<br>Collateral USD: ${positionRiskCell(r.collateral_usd,usd)}<br>Distance to liq. %: ${r.liq?positionRiskCell(r.liq.distance,n=>fmt(n,4)+'%'):'—'}<br>Liquidation: ${r.liq?r.liq.distance<=0?'Threshold crossed':r.liq.distance<=2?'Within 2%':'Observed above threshold':'Not verified'}</div></details>`;
    const summary=new Map();for(const r of selected){const asset=assetKey(r),k=JSON.stringify([r.chain,r.collateral_index,asset]),g=summary.get(k)||{chain:r.chain,asset,index:r.collateral_index,rows:0,n:0,net:0};g.rows++;if(r.nativePnl){g.n++;g.net+=r.nativePnl.units;}summary.set(k,g);}
    const compactTable=table(columns,selected.slice((page-1)*pageSize,page*pageSize).map((r,i)=>({...r,rank:(page-1)*pageSize+i+1})),r=>[fmt(r.rank,0),`<span class="position-chain" title="${esc(chain(r.chain))}">${esc(({arbitrum:'ARB',base:'BASE',polygon:'POLY',megaeth:'MEGA',apechain:'APE'})[r.chain]||chain(r.chain))}</span>`,esc(r.pair),`<span class="position-side${r.side==='long'?' metric-good':r.side==='short'?' metric-bad':''}">${esc(r.side?.toUpperCase()||'—')}</span>`,positionRiskCell(r.notional_usd,usd),positionRiskCell(r.collateral_units,n=>compactAmountLabel(n)+' '+assetKey(r)),positionRiskCell(r.leverage,n=>fmt(n,3)+'×'),priceCell(r.entry_price),r.liq?priceCell(r.liq.price):'—',positionSignedCell(r.gross_pnl_usd,usd),positionNativeCell(r,asset!=='all'),positionSignedCell(r.roi,n=>fmt(n,2)+'%'),details(r)],'positions').replace('<input type="checkbox">',`<input id="positionRiskTableView" type="checkbox"${positionRiskTableView?' checked':''}>`).replace('<div class="tablewrap">','<div class="tablewrap positions-terminal">').replace('<th scope="col" role="columnheader" class="num">Gross PnL (asset)</th>',`<th scope="col" role="columnheader" class="num"${asset==='all'?' data-no-sort="true" title="Select one collateral asset to sort native amounts"':''}>Gross PnL (asset)</th>`);
    return panel('Open positions · PnL and risk','Indicative gross price-move PnL before fees, funding, realized adjustments and execution effects. Native PnL = collateral units × leverage × signed mark/entry return. Liquidation requires a verified protocol threshold and index price.',
        kpis(kpi('Published position rows',fmt(d.rows.length,0),'Returned: '+(d.known?fmt(d.observed,0):'—')+' · '+d.known+'/'+chains.length+' networks'),kpi('USD PnL coverage',d.rows.length?fmt(priced.length,0)+' / '+fmt(d.rows.length,0):'—','Published rows only'),kpi('Native PnL coverage',d.rows.length?fmt(native.length,0)+' / '+fmt(d.rows.length,0):'—','Published rows only'),kpi('Liquidation price coverage',d.rows.length?fmt(liq.length,0)+' / '+fmt(d.rows.length,0):'—','Protocol-calculated only'),kpi('Within 2% of liquidation',liq.length?fmt(near.length,0):'—','Verified threshold subset'),kpi('At / beyond threshold',liq.length?fmt(crossed.length,0):'—','Gains trade index price'))+
        (d.rankedChains?callout('Older snapshot or unavailable position inventory: ranked gainers/losers only on '+d.rankedChains+' network(s). The published rows do not represent all returned positions. Refresh Monitor after updating.'): '')+
        (d.excluded||d.omitted?`<p class="sub">${fmt(d.excluded,0)} ambiguous identity rows excluded · ${fmt(d.omitted,0)} rows omitted by publication limit.</p>`:'')+
        (!liq.length?'<p class="sub">Liquidation thresholds are not verified in these observations. Missing values are not interpreted as safe positions.</p>':'')+
        filterRow(selector('positionRiskFilter',filters,positionRiskFilter),selector('positionRiskAsset',[['all','All collateral'],...assets.map(x=>[x,x])],asset),selector('positionRiskMarket',[['all','All markets'],...markets.map(x=>[x,x])],market),selector('positionRiskSide',[['all','Both sides'],['long','LONG'],['short','SHORT']],positionRiskSide),selector('positionRiskOrder',orders,order),selector('positionRiskPageSize',[['25','25'],['50','50'],['100','100']],String(pageSize)),selector('positionRiskPage',Array.from({length:pages},(_,i)=>[String(i+1),'Page '+(i+1)+' / '+pages]),String(page)))+
        `<p class="sub">${fmt(selected.length,0)} matching published rows · Page ${page}/${pages} · ${pageSize} rows per page · Sort all positions above; table view sorts this page. Select one collateral asset to sort native PnL.</p>`+compactTable+
        researchDetails('trading/native-pnl','Gross native PnL by collateral · filtered published rows',()=>table(['Chain','Collateral asset','Native priced / rows','Observed gross native net'],[...summary.values()],r=>[esc(chain(r.chain)),esc(r.asset+(r.index?' #'+r.index:'')),fmt(r.n,0)+' / '+fmt(r.rows,0),positionSignedCell(r.n?r.net:null,n=>compactAmountLabel(n)+' '+r.asset)]).replace('<th scope="col" class="num">Observed gross native net</th>','<th scope="col" class="num" data-no-sort="true">Observed gross native net</th>'))+
        (d.diagnostics.length?researchDetails('trading/risk-inputs','Liquidation input diagnostics',()=>table(['Network','Unique rows','Liquidation params','Trade fees data','Realized PnL data','Initial fee data','Trade info'],d.diagnostics,r=>[esc(chain(r.chain)),fmt(r.unique,0),...['liquidationParams','tradeFeesData','uiRealizedPnlData','initialAccFees','tradeInfo'].map(k=>fmt(r.inputs[k],0))])+'<p class="sub">Counts of nonempty backend input objects, not verified or sufficient liquidation calculations.</p>'):'')+
        '<p class="sub">Position size is nominal collateral × leverage. Anonymous observations; feed marks and external references are historical observations, not live oracle liquidation signals. Liquidation distance requires a fresh protocol index price as well as a verified threshold. No trader addresses or position identifiers published. '+link('https://docs.gains.trade/developer/technical-reference/contracts/changelogs/v10-update','Protocol liquidation methodology')+'</p>');
}

// Counts and nominal exposure have separate denominators. Never extrapolate PnL
// to unpriced positions, use ranked rows as a census, or call gross marks net PnL.
function pnlCoverageSummary(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking),inventory=a().position_risk;
    const count=v=>Number.isSafeInteger(v)&&v>=0;
    const rows=chains.map(c=>{
        const matches=source.filter(r=>r.chain===c.chain),r=matches.length===1?matches[0]:{},e=r.open_pnl_estimate;
        const returned=count(r.open_position_count)&&r.open_positions_status!=='unavailable'?r.open_position_count:null;
        const priced=returned!==null&&e?.observed_rows===returned&&count(e.included_rows)&&e.included_rows<=returned?e.included_rows:null;
        const fs=inventory?.schema===1?arr(inventory.chains).filter(f=>f.chain===c.chain):[],f=fs.length===1?fs[0]:null;
        let exposure=null,pricedExposure=null,missing=[],missingComplete=false;
        const summary=e?.exposure_coverage;
        if(summary!==undefined){
            const validAmount=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
            const total=summary?.total_nominal_usd,covered=summary?.priced_nominal_usd,unpriced=summary?.unpriced_nominal_usd;
            const close=(x,y)=>Math.abs(x-y)<=Math.max(1e-8,Math.abs(y)*1e-12);
            if(priced!==null&&summary?.schema===1&&summary.status==='complete_returned_rows'&&summary.observed_at===e.observed_at&&typeof summary.observed_at==='string'&&Number.isFinite(Date.parse(summary.observed_at))&&summary.returned_rows===returned&&summary.size_validated_rows===returned&&summary.priced_rows===priced&&[total,covered,unpriced].every(validAmount)&&covered<=total&&close(covered+unpriced,total)&&(returned===0?total===0:total>0)&&(priced===0?covered===0:covered>0)&&(priced===returned?unpriced===0:unpriced>0)){
                exposure=total;pricedExposure=covered;
                const ms=summary.unpriced_markets,seen=new Set();
                if(summary.unpriced_markets_omitted===0&&Array.isArray(ms)&&ms.length<=100&&ms.every(x=>{if(!x||typeof x.pair!=='string'||!x.pair||x.pair.length>80||!count(x.positions)||x.positions===0||!validAmount(x.exposure_usd)||x.exposure_usd===0||seen.has(x.pair))return false;seen.add(x.pair);return true;})&&ms.reduce((n,x)=>n+x.positions,0)===returned-priced&&close(ms.reduce((n,x)=>n+x.exposure_usd,0),unpriced)){
                    missing=ms.map(x=>({pair:x.pair,positions:x.positions,exposure:x.exposure_usd}));missingComplete=true;
                }
            }
        }else if(priced!==null&&f&&f.observed_at===e.observed_at&&typeof f.observed_at==='string'&&Number.isFinite(Date.parse(f.observed_at))&&f.observed_rows===returned&&f.unique_rows===returned&&f.excluded_identity_rows===0&&f.omitted_rows===0&&Array.isArray(f.rows)&&f.rows.length===returned&&f.rows.every(x=>x&&riskNumber(x.notional_usd)!==null&&riskNumber(x.notional_usd)>=0)){
            const marked=f.rows.filter(x=>riskNumber(x.gross_pnl_usd)!==null&&riskNumber(x.mark_price)>0);
            if(marked.length===priced){
                exposure=f.rows.reduce((n,x)=>n+riskNumber(x.notional_usd),0);pricedExposure=marked.reduce((n,x)=>n+riskNumber(x.notional_usd),0);
                if(!Number.isFinite(exposure)||!Number.isFinite(pricedExposure)||pricedExposure>exposure+1e-8){exposure=pricedExposure=null;}
                else {const m=new Map();for(const x of f.rows){if(riskNumber(x.gross_pnl_usd)!==null&&riskNumber(x.mark_price)>0)continue;const k=String(x.pair||'Unknown market'),v=m.get(k)||{pair:k,positions:0,exposure:0};v.positions++;v.exposure+=riskNumber(x.notional_usd);m.set(k,v);}missing=[...m.values()];missingComplete=true;}
            }
        }
        const groups=Array.isArray(e?.rows)?e.rows:[],valid=priced!==null&&priced>0&&groups.every(g=>g&&count(g.positions)&&riskNumber(g.gross_net_usd)!==null)&&groups.reduce((n,g)=>n+g.positions,0)===priced;
        return {chain:c.chain,returned,priced,exposure,pricedExposure,missing,missingComplete,gross:valid?groups.reduce((n,g)=>n+riskNumber(g.gross_net_usd),0):null,observed:r.open_positions_observed_at||e?.observed_at,blockUtc:c.utc};
    });
    const complete=key=>rows.length>0&&rows.every(r=>r[key]!==null),total=key=>complete(key)?rows.reduce((n,r)=>n+r[key],0):null;
    const returned=total('returned'),priced=total('priced'),exposure=total('exposure'),pricedExposure=total('pricedExposure');
    const missingComplete=exposure!==null&&rows.every(r=>r.missingComplete);const missing=new Map();if(missingComplete)for(const r of rows)for(const x of r.missing){const v=missing.get(x.pair)||{pair:x.pair,positions:0,exposure:0};v.positions+=x.positions;v.exposure+=x.exposure;missing.set(x.pair,v);}
    return {rows,returned,priced,exposure,pricedExposure,missingComplete,countPct:returned>0&&priced!==null?priced/returned*100:null,exposurePct:exposure>0&&pricedExposure!==null?pricedExposure/exposure*100:null,missing:[...missing.values()].sort((a,b)=>b.exposure-a.exposure)};
}
function pnlCoverageDetails(d){
    return kpis(kpi('PnL price coverage',pct(d.countPct),fmt(d.priced,0)+' / '+fmt(d.returned,0)+' returned positions'),kpi('Priced nominal exposure',pct(d.exposurePct),compact(d.pricedExposure)+' / '+compact(d.exposure)),kpi('Unpriced nominal exposure',compact(d.exposure===null?null:Math.max(0,d.exposure-d.pricedExposure)),'Not a loss estimate'),kpi('Net trader open PnL','—','Protocol calculation not verified'))+
        callout('Gross price-move estimates are not net trader PnL or vault liabilities. Missing markets, fees, realized adjustments and execution effects can materially change the result.')+
        table(['Network','Priced / returned','Priced nominal exposure','Total nominal exposure','Gross PnL · priced subset','Position observation','Pinned chain'],d.rows,r=>[esc(chain(r.chain)),fmt(r.priced,0)+' / '+fmt(r.returned,0),compact(r.pricedExposure),compact(r.exposure),colored(usd(r.gross),r.gross),esc(dt(r.observed)),esc(dt(r.blockUtc))])+
        positionMarkSourcePanel(d.rows)+(d.exposure===null?'<p class="sub">Exposure-weighted coverage unavailable: complete returned-position size accounting required. Ranked rows are not a census.</p>':'')+
        (d.exposure!==null&&d.priced<d.returned&&!d.missingComplete?'<p class="sub">Complete unpriced-market breakdown unavailable.</p>':'')+
        (d.missing.length?'<h3>Unpriced markets by nominal exposure</h3>'+table(['Market','Unpriced positions','Unpriced nominal exposure'],d.missing,r=>[esc(r.pair),fmt(r.positions,0),compact(r.exposure)]):'');
}

// Use reconciled collector counts, including collateral not represented by a vault row.
function pnlCollateralCoverage(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking), result=[];
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    for(const c of chains){const matches=source.filter(r=>r.chain===c.chain),r=matches.length===1?matches[0]:{},e=r.open_pnl_estimate, rows=e?.collateral_coverage;
        if(!Array.isArray(rows)||!count(e.observed_rows)||!count(e.included_rows)||e.observed_rows!==r.open_position_count||r.open_positions_status==='unavailable')continue;
        const ids=new Set();let valid=true;
        for(const x of rows){const id=x?.collateral_index;if(!x||!(id===null||count(id)&&id<=255)||ids.has(id)||!count(x.returned_rows)||!count(x.priced_rows)||x.priced_rows>x.returned_rows){valid=false;break;}ids.add(id);}
        if(!valid||rows.reduce((n,x)=>n+x.returned_rows,0)!==e.observed_rows||rows.reduce((n,x)=>n+x.priced_rows,0)!==e.included_rows)continue;
        for(const x of rows){const vs=arr(data.vaults).filter(v=>v.chain===c.chain&&x.collateral_index!==null&&v.collateral_index===x.collateral_index), gs=arr(e.vaults).filter(v=>v.collateral_index===x.collateral_index), g=gs.length===1?gs[0]:null;
            const registry=arr(e.trading_collateral_registry).filter(v=>v.collateral_index===x.collateral_index);
            const identity=registry.length===1&&registry[0].status==='verified'&&typeof registry[0].asset==='string'&&/^0x[0-9a-f]{40}$/i.test(registry[0].asset)?registry[0]:null;
            const unknown='Collateral #'+(x.collateral_index??'unknown');
            const label=registry.length&&!identity?unknown:vs.length===1?(vs[0].asset_symbol||vs[0].vault):identity&&typeof identity.asset_symbol==='string'&&/^[A-Za-z0-9._-]{1,20}$/.test(identity.asset_symbol)?identity.asset_symbol:unknown;
            const reasons={identity:'Duplicate or invalid position identity',market_mark:'Market mark unavailable',collateral_identity:'Collateral identity unverified',collateral_mark:'Collateral valuation unavailable',trade_fields:'Invalid position inputs',outlier:'Outlier rejected'};
            const raw=x.excluded, exclusions=raw&&typeof raw==='object'&&!Array.isArray(raw)?Object.entries(raw):null;
            const missing=exclusions&&exclusions.every(([key,n])=>Object.hasOwn(reasons,key)&&count(n))&&exclusions.reduce((n,[,v])=>n+v,0)===x.returned_rows-x.priced_rows?exclusions.filter(([,n])=>n>0).map(([key,n])=>({label:reasons[key],count:n})):null;
            result.push({chain:c.chain,label,returned:x.returned_rows,priced:x.priced_rows,missing,gross:g&&g.positions===x.priced_rows&&x.priced_rows>0?riskNumber(g.gross_net_usd):null});}
    }return result;
}
function pnlSideRows(chains=filtered(data.chains)){
    const source=arr(a().gns_distribution?.trader_staking), result=[];
    for(const c of chains){
        const matches=source.filter(r=>r.chain===c.chain), r=matches.length===1?matches[0]:null,e=r?.open_pnl_estimate;
        if(!e||r.open_positions_status==='unavailable'||!Array.isArray(e.side_pnl)||!Number.isSafeInteger(e.included_rows)||e.included_rows<=0||!Number.isSafeInteger(e.observed_rows)||e.observed_rows!==r.open_position_count||e.included_rows>e.observed_rows)continue;
        const seen=new Set(), rows=e.side_pnl;
        if(!rows.every(x=>{if(!x||!['long','short'].includes(x.side)||seen.has(x.side)||!Number.isSafeInteger(x.positions)||x.positions<=0)return false;seen.add(x.side);const g=riskNumber(x.gross_gains_usd),l=riskNumber(x.gross_losses_usd),n=riskNumber(x.gross_net_usd);return g!==null&&l!==null&&n!==null&&g>=0&&l<=0&&Math.abs(g+l-n)<=Math.max(1e-6,Math.abs(g)*1e-12,Math.abs(l)*1e-12);})||rows.reduce((n,x)=>n+x.positions,0)!==e.included_rows)continue;
        const groups=arr(e.rows);if(!groups.length||groups.some(x=>!Number.isSafeInteger(x.positions)||x.positions<=0||riskNumber(x.gross_net_usd)===null)||groups.reduce((n,x)=>n+x.positions,0)!==e.included_rows)continue;
        const net=rows.reduce((n,x)=>n+riskNumber(x.gross_net_usd),0), other=groups.reduce((n,x)=>n+riskNumber(x.gross_net_usd),0);
        if(Math.abs(net-other)>Math.max(1e-6,rows.reduce((n,x)=>n+Math.abs(x.gross_gains_usd)+Math.abs(x.gross_losses_usd),0)*1e-12))continue;
        const sides=Object.fromEntries(rows.map(x=>[x.side,{positions:x.positions,gains:riskNumber(x.gross_gains_usd),losses:riskNumber(x.gross_losses_usd),net:riskNumber(x.gross_net_usd)}]));
        const empty={positions:0,gains:0,losses:0,net:0};
        result.push({chain:c.chain,priced:e.included_rows,returned:e.observed_rows,long:sides.long||empty,short:sides.short||empty,net});
    }
    return result;
}
function pnlNetBar(value,max){
    if(!Number.isFinite(value))return '—';
    const width=max>0?Math.min(50,Math.abs(value)/max*50):0;
    return `<span class="pnl-net-cell" data-sort-number="${esc(value)}" title="${esc(usd(value))}"><span class="pnl-net-track" aria-hidden="true"><span class="pnl-net-zero"></span><span class="pnl-net-fill ${value<0?'negative':'positive'}" style="left:${value<0?50-width:50}%;width:${width}%"></span></span>${positionSignedCell(value,compact)}</span>`;
}
function pnlSidePanel(chains=filtered(data.chains)){
    const rows=pnlSideRows(chains);
    if(!rows.length)return panel('Open PnL by direction','Current priced positions only; before fees and realized adjustments.','<p class="sub">Reconciled direction data unavailable. Refresh after updating Monitor.</p>');
    const total={chain:'Total',is_total:true,priced:0,returned:0,long:{positions:0,gains:0,losses:0,net:0},short:{positions:0,gains:0,losses:0,net:0},net:0};
    for(const r of rows){total.priced+=r.priced;total.returned+=r.returned;total.net+=r.net;for(const side of ['long','short'])for(const k of ['positions','gains','losses','net'])total[side][k]+=r[side][k];}
    const max=Math.max(0,...rows.flatMap(r=>[Math.abs(r.long.net),Math.abs(r.short.net)]));
    const display=rows.length>1?[...rows,{...total,chain:rows.length===chains.length?'Total':'Observed subtotal'}]:rows;
    const coverage=r=>fmt(r.priced,0)+' / '+fmt(r.returned,0);
    const detail=rows.flatMap(r=>['long','short'].filter(side=>r[side].positions>0).map(side=>({chain:r.chain,side,...r[side]})));
    return panel('Open PnL by direction','Current priced positions only; before fees and realized adjustments.',
        '<p class="sub">Trader perspective · '+fmt(total.priced,0)+' / '+fmt(total.returned,0)+' positions on '+rows.length+'/'+chains.length+' selected networks with reconciled direction data. Positive = trader gains; negative = trader losses.</p>'+
        '<div class="pnl-direction-table">'+table(['Network','Long positions','Long PnL','Short positions','Short PnL','Combined PnL','Priced / returned'],display,r=>[esc(chain(r.chain)),fmt(r.long.positions,0),r.is_total?positionSignedCell(r.long.net,compact):pnlNetBar(r.long.net,max),fmt(r.short.positions,0),r.is_total?positionSignedCell(r.short.net,compact):pnlNetBar(r.short.net,max),positionSignedCell(r.net,compact),coverage(r)])+'</div>'+
        researchDetails('trading/pnl-side-details','Gross gains and losses by direction',()=>table(['Network','Direction','Priced positions','Gross gains','Gross losses','Gross net'],detail,r=>[esc(chain(r.chain)),esc(r.side==='long'?'Long':'Short'),fmt(r.positions,0),positionSignedCell(r.gains,compact),positionSignedCell(r.losses,compact),positionSignedCell(r.net,compact)])));
}
function pnlCollateralPanel(chains=filtered(data.chains)){
    const rows=pnlCollateralCoverage(chains);if(!rows.length)return panel('Open PnL by collateral','Returned backend positions, not an on-chain census.','<p class="sub">Collateral coverage unavailable. Refresh after updating Monitor.</p>');
    const covered=new Set(rows.map(r=>r.chain)).size,max=Math.max(0,...rows.map(r=>Math.abs(r.gross??0)));
    const ordered=rows.slice().sort((a,b)=>a.chain.localeCompare(b.chain)||b.returned-a.returned);
    return panel('Open PnL by collateral','Gross price-move estimates for priced positions only; not net profit. Returned positions are not an on-chain census.',
        '<p class="sub">Coverage records on '+covered+'/'+chains.length+' selected networks. Unpriced positions are not zero PnL.</p>'+
        '<div class="pnl-collateral-table">'+table(['Network / collateral','Positions','Priced','Coverage','Gross PnL','Unpriced','Missing reason'],ordered,r=>[esc(chain(r.chain)+' / '+r.label),fmt(r.returned,0),fmt(r.priced,0),r.returned?pct(r.priced/r.returned*100):'—',pnlNetBar(r.gross,max),r.returned>r.priced?colored(fmt(r.returned-r.priced,0),-1):'0',r.missing?.length?r.missing.map(x=>esc(x.label)+': '+fmt(x.count,0)).join(' · '):r.returned>r.priced?'Not verified':'—'])+'</div>');
}
function pnlPricingGapsPanel(d){
    const rows=d.rows.flatMap(r=>r.missingComplete?r.missing.map(x=>({...x,chain:r.chain})):[]).sort((a,b)=>b.exposure-a.exposure);
    const missing=d.returned!==null&&d.priced!==null?d.returned-d.priced:null;
    const unpriced=d.exposure!==null&&d.pricedExposure!==null?Math.max(0,d.exposure-d.pricedExposure):null;
    const coverage=missing===0?'All returned positions priced.':missing===null?'Position-count coverage incomplete.':fmt(missing,0)+' unpriced positions · '+compact(unpriced)+' nominal exposure without PnL valuation (not a loss estimate).';
    return panel('Pricing gaps','Unpriced returned positions. Exposure is nominal position size, not a PnL estimate.',
        '<p class="sub">'+esc(coverage)+'</p>'+(rows.length?table(['Network','Market','Unpriced positions','Nominal exposure'],rows,r=>[esc(chain(r.chain)),esc(r.pair),fmt(r.positions,0),positionSignedCell(r.exposure,compact)]):'')+
        (!d.missingComplete&&missing!==0?'<p class="sub">Complete market breakdown unavailable; shown rows cover only reconciled networks.</p>':'')+
        '<p><a href="#trading/positions'+(selectedChain!=='all'?'?chain='+encodeURIComponent(selectedChain):'')+'">Inspect positions →</a> · <a href="#trading/coverage'+(selectedChain!=='all'?'?chain='+encodeURIComponent(selectedChain):'')+'">Data coverage →</a></p>');
}
function openPnlPanel(chains=arr(data.chains)){
    const records=chains.map(c=>({chain:c.chain,...arr(a().gns_distribution?.trader_staking).find(r=>r.chain===c.chain)})), estimates=records.filter(r=>r.open_pnl_estimate), groups=estimates.flatMap(r=>arr(r.open_pnl_estimate.rows).map(x=>({...x,chain:r.chain}))), covered=estimates.reduce((n,r)=>n+(num(r.open_pnl_estimate.included_rows)||0),0), returned=records.reduce((n,r)=>n+(num(r.open_pnl_estimate?.observed_rows)??num(r.open_position_count)??0),0);
    const missingMarks=estimates.flatMap(r=>arr(r.open_pnl_estimate.missing_market_marks).map(x=>({...x,chain:r.chain}))).sort((a,b)=>b.positions-a.positions);
    const missingDetails=missingMarks.length?'<details class="holdings-detail"><summary>Unpriced markets</summary>'+table(['Network','Market','Positions','Reason'],missingMarks,r=>[esc(chain(r.chain)),esc(r.pair),fmt(r.positions,0),esc(({unmapped_market:'Not mapped',missing_or_invalid_mark:'Missing / invalid price',stale_or_future_mark:'Stale / future price',protocol_mark_unavailable:'Gains trade feed price unavailable'})[r.reason]||r.reason)])+'</details>':'';
    const top=(key,sign)=>estimates.flatMap(r=>arr(r.open_pnl_estimate[key]).map(x=>({...x,chain:r.chain}))).filter(x=>num(x.gross_pnl_usd)!==null&&sign*x.gross_pnl_usd>0).sort((a,b)=>sign*(b.gross_pnl_usd-a.gross_pnl_usd)).slice(0,10);
    const collateralLabel=r=>{const matches=arr(data.vaults).filter(v=>v.chain===r.chain&&num(v.collateral_index)!==null&&num(v.collateral_index)===num(r.collateral_index));return matches.length===1?(displayTokenSymbol(matches[0].asset_symbol)||r.collateral_symbol||matches[0].vault):r.collateral_symbol|| (num(r.collateral_index)!==null?'Collateral #'+r.collateral_index:'—');};
    const rows=(key,sign)=>table(['Network','Market','Position','Collateral asset','Collateral size','Collateral USD','Leverage','Position size','Gross PnL','Gross PnL (asset)','Gross PnL %'],top(key,sign),r=>[esc(chain(r.chain)),esc(r.pair),esc(r.side),esc(collateralLabel(r)),vaultAmount(r.collateral_units),usd(r.collateral_usd),num(r.leverage)>0?fmt(r.leverage,2)+'×':'—',usd(r.notional_usd),colored(usd(r.gross_pnl_usd),r.gross_pnl_usd),positionNativeCell({...r,nativePnl:positionNativePnl(r,estimates.find(e=>e.chain===r.chain)?.open_pnl_estimate?.observed_at)},false),positionRiskCell(positionGrossPct(r),n=>(n>0?'+':'')+compactAmountLabel(n)+'%')]).replace('<th scope="col" class="num">Gross PnL (asset)</th>','<th scope="col" class="num" data-no-sort="true">Gross PnL (asset)</th>');
    const vs=arr(data.vaults).filter(v=>chains.some(c=>c.chain===v.chain)), vaultGroups=estimates.flatMap(r=>arr(r.open_pnl_estimate.vaults).map(x=>({...x,chain:r.chain})));
    const help='Indicative gross unrealized trader PnL on covered markets from the Gains backend using timestamped Gains trade feed or external crypto / forex references. Core-market skew is not calculated. Not actual net PnL: funding, borrowing, closing fees, realized adjustments and liquidation are excluded. Unpriced positions and duplicate identities are excluded. Rankings are positions, not wallets.';
    const values=covered?groups.map(x=>num(x.gross_net_usd)):[], total=values.length&&values.every(x=>x!==null)?values.reduce((n,x)=>n+x,0):null;
    if(!estimates.length)return panel('Open PnL · indicative trader marks',help,'<p class="empty">Open PnL estimates are not included in this snapshot. Position counts remain available under trading activity.</p>');
    if(!covered)return panel('Open PnL · indicative trader marks',help,'<p class="empty">No positions with validated price marks in this snapshot.</p>'+table(['Network','Priced / returned','Coverage'],records,r=>[esc(chain(r.chain)),r.open_pnl_estimate?fmt(r.open_pnl_estimate.included_rows,0)+' / '+fmt(r.open_pnl_estimate.observed_rows,0):'—',esc([r.open_pnl_estimate?.status||'Not collected',r.open_pnl_estimate?.reason].filter(Boolean).join(' · '))])+missingDetails);
    return panel('Open PnL · indicative trader marks',help,kpis(kpi('Covered positions',estimates.length?fmt(covered,0)+' / '+fmt(returned,0):'—','Returned rows on '+estimates.length+'/'+records.length+' networks'),kpi('Gross PnL sum · priced subset',usd(total),'Indicative price moves only; not net PnL or liabilities'),kpi('Data source','Hourly','Backend positions and observed price marks'))+table(['Network','Priced / returned','Observation','Coverage'],records,r=>[esc(chain(r.chain)),r.open_pnl_estimate?fmt(r.open_pnl_estimate.included_rows,0)+' / '+fmt(r.open_pnl_estimate.observed_rows,0):'—',esc(dt(r.open_pnl_estimate?.observed_at)),esc(r.open_pnl_estimate?.status||'Awaiting new Monitor data')])+table(['Network / vault','Priced positions','Gross gains','Gross losses','Gross net'],vs,v=>{const r=vaultGroups.find(x=>x.chain===v.chain&&x.collateral_index===v.collateral_index);return [link(v.contract,chain(v.chain)+' / '+v.vault),fmt(r?.positions,0),usd(r?.gross_gains_usd),usd(r?.gross_losses_usd),colored(usd(r?.gross_net_usd),r?.gross_net_usd)];})+`<h3>Top open PnL gainers · priced positions</h3>${rows('top_gainers',1)}<h3>Top open PnL losers · priced positions</h3>${rows('top_losers',-1)}`+'<details class="holdings-detail"><summary>Open PnL by market and chain</summary>'+table(['Network','Market','Positions','Gross gains','Gross losses','Gross net'],groups.sort((a,b)=>Math.abs(b.gross_net_usd)-Math.abs(a.gross_net_usd)),r=>[esc(chain(r.chain)),esc(r.pair),fmt(r.positions,0),usd(r.gross_gains_usd),usd(r.gross_losses_usd),colored(usd(r.gross_net_usd),r.gross_net_usd)])+'</details>'+missingDetails);
}
let liveVolumeRows=[],liveVolumeSource=null;
function validateLiveVolume(payload,chainName,now=Date.now()){
    const v=num(payload?.totalVolume),t=payload?.updatedAt,n=payload?.totalTrades;
    if(v===null||v<0||!Number.isSafeInteger(t)||t<=0||!Number.isSafeInteger(n)||n<0)return null;
    const ts=t>=1e12?t:t*1000;if(now-ts>7200000||now-ts< -300000)return null;
    return {chain:chainName,volume_usd:v,trades:n,updated_at_raw:t,utc:new Date(ts).toISOString(),retrieved_at:now};
}
async function refreshLiveVolume(source){
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326};
    const rows=await Promise.all(Object.entries(ids).map(async([c,id])=>{try{const r=await fetch('https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+id,{signal:AbortSignal.timeout(10000),cache:'no-store'});return r.ok?validateLiveVolume(await r.json(),c):null;}catch{return null;}}));
    if(data===source){liveVolumeRows=rows.filter(Boolean);liveVolumeSource=source;}
}
function currentNativeVolume(){
    const rows=liveVolumeSource===data?liveVolumeRows.filter(r=>Date.now()-r.retrieved_at<=600000&&Date.now()-Date.parse(r.utc)<=7200000):[];
    if(rows.length===4)return {volume_usd:sum(...rows.map(r=>r.volume_usd)),trades:sum(...rows.map(r=>r.trades)),covered_chains:4,rows,live:true};
    return {...nativeVolume(),live:false,rows:[]};
}
// Completed UTC-day histories: keep providers separate and reject conflicting dates.
const activityFields=['volume','fees','revenue'];
const activityCore=['arbitrum','base','polygon','megaeth'];
const activityDayMs=86400000;
const activityValid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const activityCount=v=>Number.isSafeInteger(v)&&v>=0;
function activityDay(value){
    if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
    const t=Date.parse(value);return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===value?t:null;
}
function activityDayMap(rows,end){
    const result=new Map(), conflicts=new Set();
    if(end===null)return result;
    for(const row of arr(rows)){
        if(!Array.isArray(row))continue;
        const [day,value]=row,t=activityDay(day);
        if(t===null||t>=end||!activityValid(value)||conflicts.has(t))continue;
        if(result.has(t)&&result.get(t)!==value){result.delete(t);conflicts.add(t);}else result.set(t,value);
    }
    return result;
}
function activityWindow(map,end,days){
    const valid=end!==null&&Number.isSafeInteger(days)&&days>0;
    const start=valid?end-days*activityDayMs:null, rows=[];
    if(valid)for(const [t,value] of map)if(t>=start&&t<end)rows.push({day:new Date(t).toISOString().slice(0,10),value});
    rows.sort((a,b)=>a.day.localeCompare(b.day));
    const observed=rows.length,total=observed?rows.reduce((s,r)=>s+r.value,0):null;
    return {days,observed,total,complete:valid&&observed===days,average:observed?total/observed:null,rows};
}
function activityStatistics(metrics){
    const ag=metrics.aggregates||{}, h=ag.market_history?.protocols?.['gains-network']||{}, free=ag.free_volume_history||{};
    // Use the published snapshot's completed-day cutoff, not the browser clock.
    const end=activityDay(typeof metrics.window_utc?.[1]==='string'?metrics.window_utc[1].slice(0,10):'');
    const maps={volume:activityDayMap(free.venues?.gains?.days,end),fees:activityDayMap(h.fees?.days,end),revenue:activityDayMap(h.revenue?.days,end)};
    const windows=days=>Object.fromEntries(activityFields.map(k=>[k,activityWindow(maps[k],end,days)]));
    const periods=[1,7,30,365].map(days=>{
        const values=windows(days);
        for(const k of activityFields){const cur=values[k],prev=activityWindow(maps[k],end===null?null:end-days*activityDayMs,days);cur.growth=cur.complete&&prev.complete&&prev.total>0?(cur.total/prev.total-1)*100:null;}
        return {days,values};
    });
    const first=Object.fromEntries(activityFields.map(k=>[k,maps[k].size?Math.min(...maps[k].keys()):null]));
    const firsts=Object.values(first).filter(t=>t!==null), allDays=end!==null&&firsts.length?(end-Math.min(...firsts))/activityDayMs:0;
    const financial=arr(metrics.financials).find(r=>r.protocol==='gains-network')||{}, page=arr(ag.volume_sources?.pages).find(r=>r.provider==='gains'&&r.status==='available');
    const lifetime={volume:page?.values?.all?.value_usd,fees:financial.fees_all,revenue:financial.revenue_all};
    for(const k of activityFields)if(!activityValid(lifetime[k]))lifetime[k]=null;
    return {end,maps,periods,windows,allDays,lifetime};
}
function activityMoney(value){return activityValid(value)?`<span title="${esc('$'+String(value))}" data-sort-number="${esc(value)}">${esc(compact(value))}</span>`:'—';}
function activityCoverageCell(w){return activityMoney(w.total)+(w.complete?'':` <small class="sub">${w.observed?`Observed ${w.observed}/${w.days}d`:'Unavailable'}</small>`);}
function activityGrowthCell(w){return w.growth===null?'—':colored(signed(w.growth)+'%',w.growth);}
function activityLookback(s){return activityLookbackDays==='all'?s.allDays:Number(activityLookbackDays);}
function activityLookbackControl(){return `<div class="filters"><label for="activityLookbackDays">History lookback</label><select id="activityLookbackDays">${[['7','7 days'],['30','30 days'],['90','90 days'],['365','365 days'],['all','All retained days']].map(([v,l])=>`<option value="${v}"${v===activityLookbackDays?' selected':''}>${l}</option>`).join('')}</select></div>`;}
function activityPositionCounts(){
    const chains=activityCore.filter(c=>selectedChain==='all'||selectedChain===c),rows=arr(a().gns_distribution?.trader_staking);
    const expected=chains.length, scoped=chains.map(c=>{const rs=rows.filter(r=>r.chain===c);return rs.length===1?rs[0]:{};});
    const known=scoped.filter(r=>activityCount(r.open_position_count)&&r.open_positions_status!=='unavailable');
    const observed=known.length?known.reduce((n,r)=>n+r.open_position_count,0):null;
    const coverage=key=>{const valid=known.filter(r=>r[key]?.observed_rows===r.open_position_count&&activityCount(r[key]?.included_rows)&&r[key].included_rows<=r.open_position_count);return {included:valid.length?valid.reduce((n,r)=>n+r[key].included_rows,0):null,observed:valid.length?valid.reduce((n,r)=>n+r.open_position_count,0):null,chains:valid.length};};
    return {expected,known:known.length,observed,exposure:coverage('position_exposure'),pnl:coverage('open_pnl_estimate')};
}
function protocolActivitySections(stats=activityStatistics(data),showLookback=true){
    const n=currentNativeVolume();
    const ratio=(left,right,factor)=>left.complete&&right.complete&&right.total>0?left.total/right.total*factor:null;
    const pctCoverage=r=>r.observed>0?pct(r.included/r.observed*100):'—';
    const labels={volume:'Volume',fees:'Fees',revenue:'Revenue'};

    const core=()=>panel('Protocol activity · fees, revenue and volume','Global financial totals; rolling official Gains API is separate from completed UTC-day OpenChainBench volume and DeFiLlama fees/revenue. Revenue is not verified holder distribution.',
        '<p class="sub">Global protocol totals · '+(stats.end===null?'Completed-day cutoff unavailable':'Completed UTC days through '+esc(new Date(stats.end-activityDayMs).toISOString().slice(0,10)))+'</p>'+
        kpis(kpi('Rolling 24h volume',compact(n.volume_usd),n.covered_chains+'/4 chains · '+(n.live?'Direct Gains API':'Hourly snapshot')),kpi('Reported activity · 24h',fmt(n.trades,0),'Gains API · not unique traders'),kpi('7D volume',compact(stats.periods[1].values.volume.complete?stats.periods[1].values.volume.total:null),'OpenChainBench'),kpi('7D fees',compact(stats.periods[1].values.fees.complete?stats.periods[1].values.fees.total:null),'DeFiLlama'),kpi('7D revenue',compact(stats.periods[1].values.revenue.complete?stats.periods[1].values.revenue.total:null),'DeFiLlama'),kpi('Volume / reported record',compact(safeRatio(n.volume_usd,n.trades)),'Rolling 24h')));
    const periodPanel=()=>panel('Period totals & growth','Completed UTC days and provider-reported lifetime counters. Global protocol scope.',
        table(['Completed period','Volume','Δ volume','Fees','Δ fees','Revenue','Δ revenue'],stats.periods,r=>[esc(({1:'1 day',7:'7 days',30:'30 days',365:'365 days'})[r.days]),...activityFields.flatMap(k=>[activityCoverageCell(r.values[k]),activityGrowthCell(r.values[k])])])+
        '<p class="sub">Change versus preceding equal-length period, only when both windows are complete. Partial sums are explicitly labelled.</p>'+
        table(['Lifetime counters','Volume · Gains','Fees · DeFiLlama','Revenue · DeFiLlama'],[stats.lifetime],r=>['Reported lifetime',...activityFields.map(k=>activityMoney(r[k]))]));
    const efficiencyPanel=()=>{const lookback=activityLookback(stats),avg=stats.windows(lookback);return panel('Average activity & fee efficiency','Observed-day averages and comparable-window efficiency; global protocol scope.',(showLookback?activityLookbackControl():'')+
        table(['Metric','Days observed','Daily avg','7D equiv.','30D equiv.','365D equiv.'],activityFields,k=>[esc(labels[k]),esc(avg[k].observed+' / '+lookback),...[1,7,30,365].map(d=>activityMoney(avg[k].average===null?null:avg[k].average*d))])+
        '<p class="sub">Averages use observed days only; longer equivalents are arithmetic rates, not actual period totals or forecasts.</p>'+
        kpis(kpi('Fees / $1M volume',compact(ratio(avg.fees,avg.volume,1e6)),'Cross-provider estimate'),kpi('Revenue / $1M volume',compact(ratio(avg.revenue,avg.volume,1e6)),'Cross-provider estimate'),kpi('Fee rate',ratio(avg.fees,avg.volume,10000)===null?'—':fmt(ratio(avg.fees,avg.volume,10000),3)+' bps','Cross-provider estimate'),kpi('Revenue / fees',pct(ratio(avg.revenue,avg.fees,100)),'DeFiLlama'))+
        '<p class="sub">Efficiency requires complete matching UTC windows; volume and fee provider definitions may differ.</p>');};
    const chainPanel=()=>panel('Activity by network','Rolling 24h volume and counts, plus completed 7D fees/revenue. Network selection does not change global totals.',table(['Network','Rolling 24h volume','Reported records','Volume source','7D fees','7D revenue'],filtered(data.chains),c=>{const rows=arr(a().native_volume).filter(r=>r.chain===c.chain&&r.window==='24h'),r=n.live?n.rows.find(x=>x.chain===c.chain):rows.length===1?rows[0]:{},t=num(r?.updated_at_raw),age=t===null?Infinity:(n.live?Date.now():Date.parse(data.observed_at))-(t>=1e12?t:t*1000),ok=age>=-300000&&age<=7200000,f=arr(a().fee_flows_by_chain).find(r=>r.chain===c.chain);return [esc(chain(c.chain)),activityMoney(ok?r.volume_usd:null),fmt(ok?r.trades:null,0),ok?esc(dt(new Date(t>=1e12?t:t*1000).toISOString())):'—',activityMoney(f?.fees_7d),activityMoney(f?.revenue_7d)];}));
    const positionPanel=()=>{const positions=activityPositionCounts(),scope=selectedChain==='all'?'Four configured chains':'Selected network: '+chain(selectedChain),positionDetail=r=>fmt(r.included,0)+' / '+fmt(r.observed,0)+' returned rows · '+r.chains+'/'+positions.expected+' networks';return panel('Open positions','Backend-returned rows, not a complete global position census. Exposure validation and price-mark coverage are different measures.',kpis(kpi('Returned positions',fmt(positions.observed,0),scope+' · '+positions.known+'/'+positions.expected+' networks'),kpi('Validated exposure rows',pctCoverage(positions.exposure),positionDetail(positions.exposure)))+pnlCoverageDetails(pnlCoverageSummary()));};
    return {get core(){return core();},get periodPanel(){return periodPanel();},get efficiencyPanel(){return efficiencyPanel();},get chainPanel(){return chainPanel();},get positionPanel(){return positionPanel();}};
}
function reconciledActivityPanel(){
    const rows=filtered(arr(a().granular_volume?.chains)), verified=rows.filter(r=>['count_reconciled','empty_reconciled'].includes(r.activity?.status)&&activityCount(r.activity.activity_records));
    const byAction=verified.flatMap(r=>Object.entries(r.activity.action_counts||{}).filter(([,n])=>activityCount(n)).map(([action,count])=>({chain:r.chain,action,count})));
    const byClass=verified.flatMap(r=>arr(r.activity.classes).map(x=>({...x,chain:r.chain}))), byPair=verified.flatMap(r=>arr(r.activity.rows).map(x=>({...x,chain:r.chain}))).sort((a,b)=>b.activity_records-a.activity_records);
    const count=verified.length?verified.reduce((s,r)=>s+r.activity.activity_records,0):null;
    const actions={opened:'Open',closed:'Close',liquidated:'Liquidation',size_increase:'Increase',size_decrease:'Decrease',leverage_update:'Leverage update',pnl_realized:'PnL realized',other_action:'Other action'};
    return panel('Reconciled trading activity · rolling 72h','Monitor v0.6.96+ count reconciliation. Activity records include position updates and are not unique trades or USD volume. Unique address counts are per network and never summed across networks.',
        kpis(kpi('Verified activity records',fmt(count,0),verified.length+'/'+rows.length+' returned network datasets reconciled'))+
        table(['Network','Activity records','Unique observed addresses','Registry-matched records','Status'],rows,r=>{const ok=verified.includes(r);return [esc(chain(r.chain)),fmt(ok?r.activity.activity_records:null,0),fmt(ok?r.activity.unique_observed_addresses:null,0),fmt(ok?r.activity.registry_matched_records:null,0),esc(r.activity?.status||'Not collected')];})+
        (verified.length?table(['Network','Action','Records'],byAction,r=>[esc(chain(r.chain)),esc(actions[r.action]||r.action.replaceAll('_',' ')),fmt(r.count,0)])+table(['Network','Asset class','Records'],byClass,r=>[esc(chain(r.chain)),esc(r.asset_class),fmt(r.activity_records,0)])+`<details class="holdings-detail"><summary>Market activity counts (${byPair.length} rows)</summary>${table(['Network','Market','Asset class','Records'],byPair,r=>[esc(chain(r.chain)),esc(r.pair),esc(r.asset_class),fmt(r.activity_records,0)])}</details>`:callout('No count-reconciled activity in this snapshot. Update Monitor and publish new metrics.')));
}
function activityHistoryPanel(stats){
    const w=stats.windows(activityLookback(stats));return panel('Protocol activity history','Completed UTC days, global protocol scope. Missing observations are gaps, never zero. The history lookback controls these volume, fee and revenue charts; P&L series retain 30 completed days.',chartGroup(chart('Daily volume · OpenChainBench',w.volume.rows,'value'),chart('Daily fees · DeFiLlama',w.fees.rows,'value'),chart('Daily revenue · DeFiLlama',w.revenue.rows,'value')));
}
// Compare like-for-like provider windows. This is arithmetic reconciliation,
// not an independent event-level verification of fees or revenue.
function revenueReconciliation(metrics,stats=activityStatistics(metrics)){
    const ag=metrics.aggregates||{}, financial=arr(metrics.financials).find(r=>r.protocol==='gains-network')||{};
    const periods=stats.periods.flatMap(p=>['fees','revenue'].map(field=>{
        const w=p.values[field], key=field+'_'+p.days+'d', reported=activityValid(financial[key])?financial[key]:null;
        return {days:p.days,field,observed:w.observed,subtotal:w.total,reported,delta:w.complete&&reported!==null?w.total-reported:null};
    }));
    const chains=arr(ag.fee_flows_by_chain), core=activityCore.map(c=>{const rs=chains.filter(r=>r.chain===c);return rs.length===1?rs[0]:{chain:c};});
    const byChain=['fees','revenue'].map(field=>{const k=field+'_7d',known=core.filter(r=>activityValid(r[k])),total=known.length?known.reduce((n,r)=>n+r[k],0):null,reported=activityValid(financial[k])?financial[k]:null;return {field,known:known.length,total,reported,delta:known.length===core.length&&reported!==null?total-reported:null};});
    const evidence=arr(ag.vault_reward_counters),pending=arr(metrics.governance_fees);
    const observedSum=(rows,key)=>{const known=rows.filter(r=>typeof r[key]==='number'&&Number.isFinite(r[key]));return {known:known.length,expected:rows.length,total:known.length?known.reduce((n,r)=>n+r[key],0):null};};
    const days=stats.windows(7), dates=[...new Set(['fees','revenue','volume'].flatMap(k=>days[k].rows.map(r=>r.day)))].sort();
    const daily=dates.map(day=>Object.fromEntries([['day',day],...['fees','revenue','volume'].map(k=>[k,days[k].rows.find(r=>r.day===day)?.value??null])]));
    return {periods,byChain,chains,daily,evidence,pending:observedSum(pending,'usd'),accrual:observedSum(evidence,'implied_gov_accrual_current_mark_usd'),reward:observedSum(evidence,'reward_delta_current_mark_usd')};
}
function revenueReconciliationPanel(stats){
    const r=revenueReconciliation(data,stats), label=k=>k==='fees'?'Fees':'Revenue', difference=v=>v===null?'—':usd(v), coverage=x=>x.known+'/'+x.expected+' observed rows';
    return panel('Revenue reconciliation','Provider totals are checked against retained completed UTC days. Agreement is not independent proof of event completeness.',
        revenueReliabilityPanel(gains())+'<p class="sub">DeFiLlama revenue is source-defined, not treasury cash, net earnings or verified holder distributions. '+link('https://defillama.com/protocol/gains-network','Financial source')+'</p>'+
        table(['Period','Metric','Daily coverage','Observed subtotal','Published period','Difference'],r.periods,x=>[x.days+'D',label(x.field),x.observed+'/'+x.days,activityMoney(x.subtotal),activityMoney(x.reported),difference(x.delta)])+
        '<p class="sub">Differences are available only for complete matching daily windows. Missing days are not zero; partial subtotals are not complete totals.</p>'+
        table(['7D chain reconciliation','Configured chains','Four-chain subtotal','Global provider total','Difference'],r.byChain,x=>[label(x.field),x.known+'/4',activityMoney(x.total),activityMoney(x.reported),difference(x.delta)])+
        '<p class="sub">Four-chain subtotal excludes ApeChain. A difference may reflect scope or rounding; no missing chain is assumed zero.</p>'+
        table(['day','Volume · OCB','Fees','Revenue','Fees / $1M volume','Revenue / $1M volume'],r.daily,x=>[esc(x.day),activityMoney(x.volume),activityMoney(x.fees),activityMoney(x.revenue),activityMoney(safeRatio(x.fees,x.volume,1e6)),activityMoney(safeRatio(x.revenue,x.volume,1e6))])+
        '<p class="sub">Cross-provider fee efficiency is diagnostic only; volume and fee definitions may differ.</p>'+
        kpis(kpi('Pending governance fees',compact(r.pending.total),coverage(r.pending)+' · current balance'),kpi('Implied governance accrual',compact(r.accrual.total),coverage(r.accrual)+' · snapshot interval'),kpi('Vault reward increase',compact(r.reward.total),coverage(r.reward)+' · snapshot interval'))+
        table(['Network','Vault','From','To','Implied governance accrual','Vault rewards'],r.evidence,x=>[esc(chain(x.chain)),esc(x.vault),esc(dt(x.from_utc)),esc(dt(x.to_utc)),usd(x.implied_gov_accrual_current_mark_usd),usd(x.reward_delta_current_mark_usd)])+
        '<p class="sub">Implied accrual = pending balance change + indexed claims, at current collateral marks; other adjustments not ruled out. Snapshot intervals and provider calendar windows are different. Do not add these amounts or treat them as independently verified protocol revenue.</p>');
}
// Same-record input coverage does not establish a net P&L amount.
function traderRealizationEvidence(){
    const source=arr(a().granular_volume?.chains), networks=['arbitrum','base','polygon','megaeth','apechain'];
    const fields=['records','numeric_pnl','positive_price','valid_collateral_index','joint_inputs'];
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    const valid=x=>x&&fields.every(k=>count(x[k]))&&fields.slice(1).every(k=>x[k]<=x.records)&&x.joint_inputs<=Math.min(x.numeric_pnl,x.positive_price,x.valid_collateral_index)&&x.joint_inputs>=Math.max(0,x.numeric_pnl+x.positive_price+x.valid_collateral_index-2*x.records);
    const rows=networks.map(network=>{const found=source.filter(r=>r.chain===network),e=found.length===1?found[0].trader_pnl_evidence:null,c=e?.realization_input_coverage;return {network,c: ['schema_observed','empty_reconciled'].includes(e?.status)&&e.source_window==='72h'&&valid(c)&&count(e.records)&&count(c.unknown_action_records)&&c.records+c.unknown_action_records<=e.records?c:null};});
    const cell=(r,k)=>r.c?fmt(r.c[k],0):'—';
    const details=rows.flatMap(r=>arr(r.c?.by_collateral).filter(x=>valid(x)&&(x.collateral_index===null||Number.isInteger(x.collateral_index)&&x.collateral_index>=0&&x.collateral_index<256)).map(x=>({...x,network:r.network})));
    return panel('Trader realization evidence · 72h','Backend action records; units, fee treatment and settlement semantics unverified.',table(['Network','Candidate records','Numeric PnL','Positive price','Collateral index','All inputs on same record','Unknown actions'],rows,r=>[esc(chain(r.network)),...fields.map(k=>cell(r,k)),cell(r,'unknown_action_records')])+researchDetails('trading/realization-inputs','Collateral-index input coverage',()=>table(['Network','Backend collateral index','Records','Numeric PnL','Positive price','All inputs'],details,r=>[esc(chain(r.network)),r.collateral_index===null?'Unknown':fmt(r.collateral_index,0),fmt(r.records,0),fmt(r.numeric_pnl,0),fmt(r.positive_price,0),fmt(r.joint_inputs,0)]))+'<p class="sub">Includes full closes, liquidations, resizes, leverage updates and explicit realization candidates. Historical token identity and event semantics are not verified. Net trader P&amp;L remains unavailable; no amounts or wallet identities published.</p>');
}
function traderPnlPanel(overviewMode=false, selected=valuationPeriod, showLink=overviewMode){
    const d=a().trader_pnl_periods||{}, periods=d.schema===1?(overviewMode?d.calendar_periods:d.periods)||{}:{};
    const boundary=Math.floor(Date.parse(data.observed_at)/86400000)*86400;
    const keyForPeriod={'1d':'24h','7d':'7d','30d':'30d','365d':'365d',all:'all'};
    const keys=overviewMode?['24h','7d','30d','365d','all']:['24h','7d','30d'];
    const blocks=keys.map(key=>{
        const p=periods[key]||{}, n=num(p.expected_vaults), priced=num(p.oc_adjusted_priced_vaults), v=num(p.oc_adjusted_subtotal_usd);
        const duration={'24h':86400,'7d':604800,'30d':2592000,'365d':31536000}[key];
        const from=p.target_from_timestamp, all=key==='all', allAligned=p.scope==='earliest_common_recovered_boundary'&&Number.isSafeInteger(from)&&from>0&&from<boundary&&from%86400===0;
        const aligned=!overviewMode||(Number.isFinite(boundary)&&p.target_to_timestamp===boundary&&(all?allAligned:from===boundary-duration));
        const valid=aligned&&n!==null&&Number.isInteger(n)&&n>0&&priced!==null&&Number.isInteger(priced)&&priced>0&&priced<=n&&v!==null&&(!all||priced===n);
        const periodLabel=overviewMode?(all?'All recovered':overviewPeriodLabel(Object.keys(keyForPeriod).find(k=>keyForPeriod[k]===key))):key;
        const dates=overviewMode&&aligned?' · '+new Date(from*1000).toISOString().slice(0,10)+' to '+new Date((boundary-86400)*1000).toISOString().slice(0,10):'';
        const reviewed=p.oc_reviewed_vaults;
        const reviewCoverage=Number.isSafeInteger(reviewed)&&reviewed>=0&&reviewed<=n?' · '+reviewed+'/'+n+' OC reviewed':'';
        const subtitle=valid?priced+'/'+n+' vaults priced · '+(priced===n?'configured scope':'partial subtotal')+reviewCoverage+dates:aligned?'Awaiting OC funding review or pricing'+reviewCoverage+dates:'Awaiting matching UTC boundary observations';
        const card=kpi(periodLabel+' · adjusted settlement',valid?(v>0?'+':'')+compact(v):'—',subtitle,all?'Earliest common recovered UTC boundary; not lifetime.':'Signed counter change valued at the end observation; not after-fee trader profit.');
        return overviewMode&&key===keyForPeriod[selected]?card.replace('class="kpi','class="kpi overview-selected-period'):card;
    });
    return panel('Trader P&L · vault settlement proxy'+(overviewMode?' · '+overviewPeriodLabel(selected):''),'The settlement proxy removes direct funding receipts from known team and treasury wallets. Values use '+(overviewMode?'end-observation':'current')+' collateral marks and require a completed funding scan for each included vault.',kpis(...blocks)+
        '<p class="sub">'+(overviewMode?'Completed UTC-day windows; All recovered starts at the earliest common recovered boundary, not protocol inception. Selected reporting period is outlined. Nearest pinned observations may differ from each boundary by up to 15 minutes.':'Global configured vault scope · rolling 24h / 7d / 30d relative to the snapshot.')+' Baseline tolerance 15 minutes; missing observations are not zero. Counter continuity between endpoints has not been independently verified.</p>'+ (showLink?'<p><a href="#trading/settlements">View per-vault P&amp;L breakdown →</a></p>':''));
}
// Detailed signed counter changes are intentionally separate from headline trader profit.
function traderPnlBreakdown(){
    const d=a().trader_pnl_periods||{}, periods=d.schema===1?d.periods||{}:{};
    const status={missing_current:'Missing current observation',missing_matching_baseline:'Missing matching baseline',conflicting_baseline:'Conflicting baseline',identity_changed:'Contract identity changed',counter_delta_observed:'Counter change observed'};
    return panel('Vault P&L counter breakdown','Signed counter movements, not verified net trader profit. USD uses current marks. Native quantities are not summed across collateral assets.', ['24h','7d','30d'].map(key=>{
        const p=periods[key]||{}, rows=arr(p.rows);
        return '<h3>'+esc(key)+'</h3>'+bars(rows.map(r=>[chain(r.chain)+' · '+r.vault,r.status==='counter_delta_observed'?r.current_mark_usd:null]),v=>num(v)===null?'—':(num(v)>0?'+':'')+compact(v))+
            researchDetails('trading/counter-'+key,'Vault evidence · '+key,table(['Vault','Native counter change','Current-mark USD','Elapsed hours','Status'],rows,r=>[esc(chain(r.chain)+' · '+r.vault),esc(r.status==='counter_delta_observed'?signed(r.delta_units):'—'),esc(r.status==='counter_delta_observed'?compact(r.current_mark_usd):'—'),esc(num(r.elapsed_seconds)===null?'—':fmt(num(r.elapsed_seconds)/3600)),esc(status[r.status]||'Unknown') ]));
    }).join(''));
}
const settlementEvidenceLabels={
    missing_current:'Missing current observation',missing_calendar_endpoint:'Missing end observation',
    missing_matching_baseline:'Missing baseline',conflicting_endpoint:'Conflicting endpoint',
    conflicting_baseline:'Conflicting baseline',identity_changed:'Identity changed',
    counter_delta_unpriced:'Missing USD mark',oc_review_missing:'Awaiting OC funding review',
    oc_review_in_progress:'OC review in progress',oc_unsupported_implementation:'Unsupported vault implementation',
    oc_wallet_scope_missing:'Funding wallet scope unavailable',oc_archive_unavailable:'OC funding archive unavailable'
};
function settlementVaultStatus(evidence, priced){
    if(!evidence)return 'Missing matching boundary';
    if(evidence.status!=='counter_delta_observed')return settlementEvidenceLabels[evidence.status]||'Conflicting observations';
    const state=evidence.oc_review_status;
    if(state==='oc_review_in_progress'){
        const done=evidence.oc_retained_blocks, total=evidence.to_block-evidence.from_block;
        return Number.isSafeInteger(done)&&Number.isSafeInteger(total)&&done>0&&done<=total
            ?'OC review in progress · '+fmt(done,0)+' / '+fmt(total,0)+' blocks'
            :settlementEvidenceLabels[state];
    }
    if(state==='oc_reviewed'||evidence.oc_funding_raw!==undefined)return priced?'OC reviewed':'OC reviewed · missing USD mark';
    return settlementEvidenceLabels[state]||settlementEvidenceLabels.oc_review_missing;
}
function settlementCalendarWindow(key){
    const d=a().trader_pnl_periods, p=d?.calendar_periods?.[key], from=p?.target_from_timestamp;
    const boundary=Math.floor(Date.parse(data.observed_at)/86400000)*86400;
    const durations={'24h':86400,'7d':604800,'30d':2592000,'365d':31536000};
    const aligned=key==='all'?p?.scope==='earliest_common_recovered_boundary'&&Number.isSafeInteger(from)&&from>0&&from<boundary&&from%86400===0:from===boundary-durations[key];
    return d?.schema===1&&p&&Number.isFinite(boundary)&&p.target_to_timestamp===boundary&&aligned?p:null;
}
// Calendar settlement view: one row per known vault.
function settlementCalendarPanel(){
    const keys=['24h','7d','30d','365d','all'],labels=['Day','Week','Month','Year','All recovered'];
    const valid=keys.map(settlementCalendarWindow);
    const rows=new Map(),identity=r=>r.chain+'/'+r.vault+'/'+String(r.asset||'').toLowerCase();
    // Published vault registry establishes the display universe even when all periods are missing.
    for(const v of arr(data.vaults)){const asset=String(v.asset||'').split('/').pop();const r={chain:v.chain,vault:v.vault,asset};rows.set(identity(r),{...r,values:Array(5).fill(null),evidence:Array(5).fill(null)});}
    valid.forEach((p,i)=>{const seen=new Set();for(const r of arr(p?.rows)){if(!r?.chain||!r.vault)continue;const k=identity(r);if(!rows.has(k))rows.set(k,{chain:r.chain,vault:r.vault,asset:r.asset,values:Array(5).fill(null),evidence:Array(5).fill(null)});const row=rows.get(k);if(seen.has(k)){row.values[i]=null;row.evidence[i]={status:'conflicting observations'};continue;}seen.add(k);row.evidence[i]=r;row.values[i]=r.status==='counter_delta_observed'?num(r.oc_adjusted_usd):null;}});
    const selected=Math.max(0,['1d','7d','30d','365d','all'].indexOf(valuationPeriod)),list=[...rows.values()].sort((a,b)=>((b.values[selected]===null?-1:Math.abs(b.values[selected]))-(a.values[selected]===null?-1:Math.abs(a.values[selected])))||a.chain.localeCompare(b.chain)||a.vault.localeCompare(b.vault)),max=Math.max(0,...list.map(r=>Math.abs(r.values[selected]??0)));
    const money=v=>v===null?'—':positionSignedCell(v,compact);
    const networks=[...new Set(list.map(r=>r.chain))].sort().map(network=>{
        const members=list.filter(r=>r.chain===network),priced=members.filter(r=>r.values[selected]!==null),subtotal=priced.length?priced.reduce((n,r)=>n+r.values[selected],0):null;
        const reviewed=members.filter(r=>r.evidence[selected]?.oc_funding_raw!==undefined);
        const funding=reviewed.map(r=>riskNumber(r.evidence[selected].oc_funding_end_mark_usd)).filter(v=>v!==null&&v>=0);
        return {network,expected:members.length,priced:priced.length,subtotal,complete:priced.length===members.length?subtotal:null,
            reviewed:reviewed.length,fundingPriced:funding.length,funding:funding.length?funding.reduce((n,v)=>n+v,0):null};
    });
    const networkSummary='<h3>Network settlement breakdown · '+esc(labels[selected])+'</h3>'+table(['Network','Vaults OC reviewed','Vaults priced','Complete network proxy','Observed subtotal','Observed OC funding excluded'],networks,r=>[esc(chain(r.network)),r.reviewed+'/'+r.expected,r.priced+'/'+r.expected,money(r.complete),money(r.subtotal),r.funding===null?'—':usd(r.funding)+(r.fundingPriced<r.expected?' · '+r.fundingPriced+'/'+r.expected+' vaults':'')])+'<p class="sub">Coverage is relative to the displayed vault registry. The funding column shows reviewed receipts at period-end marks. The daily series uses the mark at each day’s end.</p>';
    return panel('Vault settlement comparison','Vault counter changes adjusted for direct funding from known team and treasury wallets, valued at end-boundary collateral marks. All recovered uses common recovered history.',
        '<p class="sub">Completed UTC periods · All configured networks · Select a reporting period to highlight its signed P&amp;L. Missing baselines remain unavailable.</p>'+selector('valuationPeriod',periodOptions,valuationPeriod)+networkSummary+
        table(['Vault',...labels],list,r=>[esc(chain(r.chain)+' / '+r.vault),...r.values.map((v,i)=>i===selected?pnlNetBar(v,max):money(v))])+ '<p class="sub">Negative indicates trader losses on the settlement proxy. Zero is an observed value, and a dash indicates missing coverage. The periods overlap.</p>'+
        researchDetails('trading/calendar-counter-evidence','Selected period · vault evidence',()=>table(['Vault','Raw counter change (native)','OC funding (native)','Adjusted change (native)','Adjusted USD','Status'],list,r=>{const e=r.evidence[selected];return [esc(chain(r.chain)+' / '+r.vault),esc(e?.status==='counter_delta_observed'?signed(e.delta_units):'—'),esc(e?.oc_funding_units===undefined?'—':signed(e.oc_funding_units)),esc(e?.oc_adjusted_units===undefined?'—':signed(e.oc_adjusted_units)),money(r.values[selected]),esc(settlementVaultStatus(e,r.values[selected]!==null))];})));
}
function traderRealizedPnlHistorySeries(days=30){
    const history=a().trader_pnl_periods?.daily_history;
    if(history?.schema!==1)return null;
    const observed=Date.parse(a().trader_pnl_periods?.observed_at||data.observed_at), boundary=Math.floor(observed/86400000)*86400000;
    if(!Number.isFinite(boundary)||!Number.isSafeInteger(days)||days<=0)return {rows:[],fullDays:0};
    const dates=new Map(), count=n=>Number.isSafeInteger(n)&&n>=0;
    for(const r of arr(history.rows)){
        const day=activityDay(r?.day);
        if(day===null||day<boundary-days*86400000||day>=boundary)continue;
        if(dates.has(day)){dates.set(day,null);continue;}
        dates.set(day,r);
    }
    const rows=[];
    for(let i=days;i>=1;i--){
        const date=boundary-i*86400000,r=dates.get(date),day=new Date(date).toISOString().slice(0,10);
        const priced=r?.oc_adjusted_priced_vaults, reviewed=r?.oc_reviewed_vaults;
        const counters=r&&count(r.expected_vaults)&&r.expected_vaults>0&&count(r.observed_vaults)&&r.observed_vaults<=r.expected_vaults;
        const valid=counters&&count(priced)&&count(reviewed)&&priced<=reviewed&&reviewed<=r.observed_vaults;
        const legacy=counters&&r.oc_adjusted_priced_vaults===undefined&&r.oc_reviewed_vaults===undefined&&r.oc_adjusted_configured_scope_usd===undefined;
        const value=riskNumber(r?.oc_adjusted_configured_scope_usd), subtotal=riskNumber(r?.oc_adjusted_subtotal_usd);
        const zero=r?.oc_adjusted_zero_without_price_vaults, recovered=r?.oc_adjusted_recovered_priced_vaults;
        const full=valid&&priced===r.expected_vaults&&value!==null&&value===subtotal;
        rows.push({day,value:full?value:null,
            partialValue:valid&&priced>0&&priced<r.expected_vaults&&r.oc_adjusted_configured_scope_usd===null?subtotal:null,
            coverage:valid?priced/r.expected_vaults*100:null, expected:valid||legacy?r.expected_vaults:null,
            observed:valid||legacy?r.observed_vaults:null, reviewed:valid?reviewed:null, priced:valid?priced:null, statusCounts:valid?r.oc_adjusted_status_counts:null,legacy,
            zeroWithoutPrice:valid&&count(zero)&&zero<=priced?zero:0,recoveredPairs:valid&&count(recovered)&&recovered<=priced?recovered:null});
    }
    return {rows,fullDays:rows.filter(r=>r.value!==null).length,recoveredDays:rows.some(r=>r.recoveredPairs!==null)?rows.filter(r=>r.value!==null&&r.recoveredPairs===r.expected).length:null};
}
function traderDailyFundingNotice(history){
    if(history.rows.some(r=>r.value!==null||r.partialValue!==null))return '';
    const latest=history.rows.findLast(r=>r.expected!==null);
    if(!latest)return '<p class="sub">No valid daily vault counter rows in this window.</p>';
    const status=latest.legacy?'This snapshot predates OC funding adjustments. Update Monitor and publish after the OC funding review.':traderDailyStatusLabel(latest)+'.';
    const observed=latest.observed+'/'+latest.expected+' vault counter changes observed';
    const reviewed=latest.reviewed===null?'':' · '+latest.reviewed+'/'+latest.expected+' OC reviewed · '+latest.priced+'/'+latest.expected+' adjusted values priced';
    return '<p class="sub"><strong>No adjusted daily values yet.</strong> '+esc(latest.day+' UTC · '+observed+reviewed+'. '+status)+'</p>';
}
function traderRealizedPnlHistoryPreviewPanel(context='overview'){
    const history=traderRealizedPnlHistorySeries(30), scope=context==='trading'?'Global history · all configured vaults. Chain selection does not apply.':'Global history · all configured vaults.';
    if(!history)return panel('Recent trader realized P&L history','Last 30 completed UTC days · settlement proxy adjusted for known team and treasury funding.','<p class="sub">Historical trader settlement data unavailable. Update Monitor and republish.</p>');
    const latest=[...history.rows].reverse().find(r=>r.value!==null);
    const latestLabel=latest?latest.day+' · '+(latest.value>0?'+':'')+compact(latest.value):'Awaiting complete daily pricing';
    return panel('Recent trader realized P&L history','Last 30 completed UTC days · settlement proxy adjusted for known team and treasury funding.',
        (context==='overview'?'<p class="overview-basis">Fixed 30 completed UTC days · independent of reporting period</p>':'')+kpis(kpi('Days with all configured vaults priced',fmt(history.fullDays,0)+' / 30',scope),kpi('Latest fully priced day',latestLabel,latest?'Configured vault scope · end-observation marks':'No complete days; partial subtotals shown separately'))+
        traderDailyFundingNotice(history)+signedDailyFlowChart('Daily trader realized P&L proxy · configured vault scope',history.rows)+
        '<p class="sub">Each included vault has been reviewed for direct funding receipts from known protocol wallets. Outlined bars show partial coverage at end-of-day collateral marks. <a href="#trading/settlements">Full history and coverage →</a></p>');
}
function traderDailyStatusLabel(r){
    if(r.expected===null)return 'No valid daily row';
    if(r.legacy)return 'Snapshot predates OC funding adjustments';
    if(r.value!==null)return r.zeroWithoutPrice?'Complete · '+r.zeroWithoutPrice+' exact-zero delta(s), no mark required':'All configured vaults priced';
    const counts=r.statusCounts;
    if(!counts||typeof counts!=='object'||Array.isArray(counts)||Object.values(counts).some(n=>!Number.isSafeInteger(n)||n<0)||Object.values(counts).reduce((a,b)=>a+b,0)!==r.expected)return 'Detailed reasons unavailable';
    return Object.entries(counts).filter(([k,n])=>n>0&&k!=='counter_delta_priced').map(([k,n])=>(settlementEvidenceLabels[k]||'Other evidence gap')+' · '+n).join('; ')||'Detailed reasons unavailable';
}
// Compare native counter deltas only; USD marks differ by date.
function settlementReconciliationPanel(){
    const source=a().trader_pnl_periods, report=source?.daily_history?.vault_reconciliation;
    const boundary=Math.floor(Date.parse(source?.observed_at)/86400000)*86400000;
    const statusLabels={matched_recovered:'Matched recovered pins',matched_approximate:'Matched approximate pins',missing_daily_pairs:'Missing daily pairs',discontinuous_daily_pins:'Discontinuous daily pins',missing_period_pair:'Missing period pair',period_pin_mismatch:'Period pin mismatch',counter_sum_mismatch:'Counter sum mismatch'};
    const reasonLabels={missing_daily_row:'Missing daily row',missing_calendar_endpoint:'Missing end observation',missing_matching_baseline:'Missing baseline',missing_current:'Missing current',conflicting_endpoint:'Conflicting endpoint',conflicting_baseline:'Conflicting baseline',identity_changed:'Identity changed',missing_usd_mark:'Missing USD mark',approximate_boundary_pair:'Approximate boundary pair'};
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    const network=x=>['arbitrum','base','polygon','megaeth','apechain'].includes(x);
    const validAddress=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0{40}$/i.test(x);
    const native=x=>typeof x==='string'&&/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(x)&&riskNumber(x)!==null;
    const valid=(r,days)=>r&&network(r.chain)&&typeof r.vault==='string'&&r.vault.length>0&&r.vault.length<=80&&(r.vault_address===null||validAddress(r.vault_address))&&r.days===days&&count(r.observed_days)&&count(r.priced_days)&&count(r.recovered_days)&&r.observed_days<=days&&r.priced_days<=r.observed_days&&r.recovered_days<=r.observed_days&&Object.hasOwn(statusLabels,r.status)&&
        (r.status.startsWith('matched_')?r.observed_days===days&&native(r.matched_native_delta)&&validAddress(r.asset)&&validAddress(r.vault_address)&&(r.status!=='matched_recovered'||r.recovered_days===days):r.matched_native_delta===null)&&
        Array.isArray(r.gaps)&&r.gaps.length<=days*2&&r.gaps.every(g=>g&&Object.hasOwn(reasonLabels,g.reason)&&activityDay(g.day)!==null&&activityDay(g.day)>=boundary-days*86400000&&activityDay(g.day)<boundary);
    const groups=[];
    if(report?.schema===1&&Number.isFinite(boundary)&&boundary===Math.floor(Date.parse(data.observed_at)/86400000)*86400000){
        for(const days of [7,30]){
            const p=report.periods?.[days+'d'],rows=arr(p?.rows);
            if(!count(p?.expected_vaults)||p.expected_vaults===0||rows.length!==p.expected_vaults||rows.length>100||!rows.every(r=>valid(r,days))||new Set(rows.map(r=>r.chain+'/'+(r.vault_address||r.vault).toLowerCase())).size!==rows.length)continue;
            groups.push({days,rows});
        }
    }
    return panel('Native settlement reconciliation','Daily native counter changes compared with period endpoint changes; not independent event accounting or verified trader P&L.',groups.length?groups.map(({days,rows})=>{
        const matched=rows.filter(r=>r.status.startsWith('matched_')).length, recovered=rows.filter(r=>r.status==='matched_recovered').length;
        return '<h3>'+days+' days · '+matched+'/'+rows.length+' vaults matched · '+recovered+' recovered</h3>'+table(['Vault','Daily pairs','USD marks','Recovered pairs','Daily coverage','Matched native change','Status'],rows,r=>[esc(chain(r.chain)+' / '+r.vault),r.observed_days+'/'+days,r.priced_days+'/'+days,r.recovered_days+'/'+days,pct(100*r.observed_days/days),r.matched_native_delta===null?'—':esc((Number(r.matched_native_delta)>0?'+':'')+fmt(Number(r.matched_native_delta),6)),esc(statusLabels[r.status])])+
            researchDetails('trading/native-settlement-'+days,'Dates requiring evidence · '+days+'d',()=>table(['Vault','Date','Reason'],rows.flatMap(r=>r.gaps.map(g=>({...g,chain:r.chain,vault:r.vault}))).reverse(),g=>[esc(chain(g.chain)+' / '+g.vault),esc(g.day),esc(reasonLabels[g.reason])]));
    }).join('')+'<p class="sub">Matching arithmetic uses the same native collateral and shared block pins. It does not exclude unobserved counter resets or establish fee treatment. Native amounts are not summed across vaults; USD marks are not compared across dates.</p>':'<p class="sub">Native settlement reconciliation unavailable. Update Monitor and republish.</p>');
}
// Bounded independent event observations; never a global settlement subtotal.
function settlementRetainedHistoryPanel(rows){
    const valid=rows.filter(r=>{const h=r.retained_history;return h&&[h.from_block,h.to_block,h.reviewed_blocks,h.missing_blocks,h.gap_count].every(v=>Number.isSafeInteger(v)&&v>=0)&&h.to_block>h.from_block&&h.reviewed_blocks+h.missing_blocks===h.to_block-h.from_block;});
    if(!valid.length)return '';
    return '<h3>Retained historical coverage</h3>'+table(['Vault','Reviewed blocks','Missing blocks','Coverage','Gaps','Contiguous reconciled windows'],valid,r=>{const h=r.retained_history,c=r.contiguous_reconciliation,ok=c&&Number.isSafeInteger(c.windows)&&c.windows>0&&Number.isSafeInteger(c.from_block)&&Number.isSafeInteger(c.to_block)&&c.from_block>=h.from_block&&c.to_block<=h.to_block&&c.from_block<c.to_block;return [esc(chain(r.chain)+' / '+r.vault),fmt(h.reviewed_blocks,0),fmt(h.missing_blocks,0),pct(100*h.reviewed_blocks/(h.to_block-h.from_block)),fmt(h.gap_count,0),ok?fmt(c.windows,0):'—'];})+'<p class="sub">Coverage between retained endpoints only, not implementation lifetime. Reconciled windows do not establish net trader profit.</p>';
}
function liquidationReadinessPanel(chains){
    const rows=arr(a().position_risk?.chains).filter(r=>chains.some(c=>c.chain===r.chain)).filter(r=>{const q=r.liquidation_input_readiness;return q?.status==='semantics_unverified'&&Number.isSafeInteger(q.unique_positions)&&q.unique_positions===r.unique_rows&&Number.isSafeInteger(q.all_objects_present)&&q.all_objects_present>=0&&q.all_objects_present<=q.unique_positions;});
    return rows.length?panel('Liquidation input readiness','All objects present does not establish valid ABI arguments or a verified liquidation price.',table(['Network','Unique positions','All input objects present','Incomplete object set'],rows,r=>{const q=r.liquidation_input_readiness;return [esc(chain(r.chain)),fmt(q.unique_positions,0),fmt(q.all_objects_present,0),fmt(q.unique_positions-q.all_objects_present,0)];})):'';
}
function settlementEventPanel(){
    const report=a().settlement_events, labels={not_scanned:'Not scanned',unsupported_implementation:'Unsupported implementation',missing_current_identity:'Missing current identity',archive_unavailable:'Archive unavailable',observed_window:'Observed window'};
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    const address=x=>typeof x==='string'&&/^0x[0-9a-f]{40}$/i.test(x)&&!/^0x0{40}$/i.test(x);
    const hash=x=>typeof x==='string'&&/^0x[0-9a-f]{64}$/i.test(x);
    const raw=x=>typeof x==='string'&&/^-?\d{1,81}$/.test(x);
    const fields=['sent_raw','received_raw','received_less_deplete_raw','counter_delta_raw','sent_less_gross_raw','sent_less_post_deplete_raw','gross_residual_raw','post_deplete_residual_raw'];
    const units=(x,d)=>{const v=BigInt(x),abs=(v<0n?-v:v).toString().padStart(d+1,'0'),fraction=d?abs.slice(-d).replace(/0+$/,''):'';return (v<0n?'-':'')+(d?abs.slice(0,-d):abs)+(fraction?'.'+fraction:'');};
    const validateWindow=(r,w)=>{
        if(!w||w.chain!==r.chain||w.chain!=='arbitrum'||w.vault!==r.vault||w.implementation!=='0xeb754588eff264793bb80be65866d11bc8d6cbdd'||!address(w.vault_address)||!address(w.asset)||!count(w.asset_decimals)||w.asset_decimals>36||!count(w.from_block)||!count(w.to_block)||w.to_block<=w.from_block||w.to_block-w.from_block>10000||!hash(w.from_hash)||!hash(w.to_hash)||!count(w.from_timestamp)||!count(w.to_timestamp)||w.to_timestamp<w.from_timestamp||w.to_timestamp*1000>Date.parse(report.observed_at)||!count(w.sent_events)||!count(w.received_events)||!count(w.burn_flag_events)||w.sent_events+w.received_events>=200||w.burn_flag_events>w.received_events||!fields.every(k=>raw(w[k])))return false;
        const [sent,received,post,delta,gross,net,gr,nr]=fields.map(k=>BigInt(w[k]));
        return sent>=0n&&received>=0n&&post>=0n&&post<=received&&gross===sent-received&&net===sent-post&&gr===delta-gross&&nr===delta-net&&(!w.sent_events?sent===0n:true)&&(!w.received_events?received===0n:true);
    };
    const rows=arr(report?.rows);
    const valid=report?.schema===1&&Number.isFinite(Date.parse(report.observed_at))&&Date.parse(report.observed_at)===Date.parse(data.observed_at)&&rows.length>0&&rows.length<=100&&new Set(rows.map(r=>r?.chain+'/'+r?.vault)).size===rows.length&&rows.every(r=>r&&['arbitrum','base','polygon','megaeth','apechain'].includes(r.chain)&&typeof r.vault==='string'&&r.vault.length>0&&r.vault.length<=80&&Object.hasOwn(labels,r.status)&&(r.status==='observed_window'?validateWindow(r,r.window):r.window===undefined));
    if(!valid)return panel('Settlement event observations','Independent bounded event scans; not verified net trader P&L.','<p class="sub">Event observations unavailable. Update Monitor and run an opt-in settlement scan.</p>');
    const observed=rows.filter(r=>r.status==='observed_window');
    const native=(w,k)=>esc(units(w[k],w.asset_decimals));
    return panel('Settlement event observations','Latest retained compatible window per vault; not a complete settlement ledger.',
        '<p class="sub">'+observed.length+'/'+rows.length+' configured vaults with a retained event window. Historical anchors checked at scan time.</p>'+table(['Vault','Blocks (opening → closing)','Sent events','Received events','Status'],rows,r=>[esc(chain(r.chain)+' / '+r.vault),r.window?fmt(r.window.from_block,0)+' → '+fmt(r.window.to_block,0):'—',r.window?fmt(r.window.sent_events,0):'—',r.window?fmt(r.window.received_events,0):'—',esc(labels[r.status])])+
        settlementRetainedHistoryPanel(observed)+(observed.length?researchDetails('trading/settlement-event-native','Native amounts and candidate counter residuals',()=>table(['Vault','Sent','Gross received','Post-depletion received','Counter change','Gross residual','Post-depletion residual'],observed,r=>{const w=r.window;return [esc(chain(r.chain)+' / '+r.vault),...['sent_raw','received_raw','received_less_deplete_raw','counter_delta_raw','gross_residual_raw','post_deplete_residual_raw'].map(k=>native(w,k))];})):'')+
        '<p class="sub">Residual = counter change minus (sent − received), calculated separately for gross and post-depletion receipts. A zero residual is arithmetic agreement only; amounts are native collateral and not summed across vaults. No after-fee trader P&amp;L inference.</p>');
}
// Aggregate only fully priced calendar days; do not silently bridge gaps.
function realizedPnlWindowSummary(history){
    const rows=arr(history?.rows), full=rows.filter(r=>Number.isFinite(r.value));
    const gains=full.length?full.reduce((n,r)=>n+Math.max(0,r.value),0):null;
    const losses=full.length?full.reduce((n,r)=>n+Math.min(0,r.value),0):null;
    return {days:rows.length,covered:full.length,gains,losses,observedNet:full.length?gains+losses:null,net:rows.length&&full.length===rows.length?gains+losses:null};
}
function realizedPnlWindowCards(history){
    const x=realizedPnlWindowSummary(history), basis=x.covered+' / '+x.days+' fully priced days · end marks';
    return kpis(dollarKpi('Period net settlement proxy',x.net,x.net===null?'Incomplete daily coverage':basis),dollarKpi('Observed net · complete days only',x.observedNet,basis),dollarKpi('Positive daily net changes',x.gains,basis),dollarKpi('Negative daily net changes',x.losses,basis))+'<p class="sub">Positive and negative daily net changes are not gross winning and losing trades. Partial days are excluded from these sums; daily end-mark values are not execution-time settlement USD.</p>';
}
// Accumulate fully priced days only. Missing dates remain gaps; never a full-period total.
function realizedPnlCumulativeRows(history){
    let total=0;
    return arr(history?.rows).map(r=>({day:r.day,value:Number.isFinite(r.value)?(total+=r.value):null}));
}
function realizedPnlCumulativePanel(history){
    return panel('Cumulative realized P&L proxy','Running sum of fully priced, funding-adjusted daily changes at daily end marks. Incomplete dates appear as gaps.',chart('Cumulative observed daily settlement proxy',realizedPnlCumulativeRows(history),'value')+'<p class="sub">The cumulative series restarts at the selected window boundary. Gaps interrupt the line; later points include only fully priced days. This is not lifetime P&amp;L or verified after-fee trader profit.</p>');
}
function dailyTraderCounterPanel(){
    const days=realizedHistoryPeriod==='7'?7:30, history=traderRealizedPnlHistorySeries(days);
    if(!history)return panel('Daily vault PnL counter history','Completed UTC days · adjusted for known team and treasury funding.','<p class="sub">Historical counter data unavailable. Update Monitor and republish.</p>');
    return panel('Daily vault PnL counter history','Last '+days+' completed UTC days · funding-adjusted settlement proxy at end-observation USD marks.',
        selector('realizedHistoryPeriod',[['7','7 days'],['30','30 days']],String(days))+kpis(kpi('Fully priced days',fmt(history.fullDays,0)+' / '+days,'Configured vault scope'),kpi('Recovered boundary days',history.recoveredDays===null?'—':fmt(history.recoveredDays,0)+' / '+days,'Both endpoints from archive recovery'))+
        traderDailyFundingNotice(history)+realizedPnlWindowCards(history)+signedDailyFlowChart('Daily adjusted settlement · configured vault scope',history.rows)+realizedPnlCumulativePanel(history)+chartGroup(chart('Daily priced vault coverage',history.rows,'coverage',pct,null,86400000,false,100))+
        researchDetails('trading/daily-settlement-evidence','Daily settlement coverage',()=>table(['day','Vaults observed','Vaults OC reviewed','Vaults priced','Recovered pairs','Full-scope adjusted change','Partial subtotal','Missing evidence'],[...history.rows].reverse(),r=>[esc(r.day),r.expected===null?'—':fmt(r.observed,0)+' / '+fmt(r.expected,0),r.reviewed===null?'—':fmt(r.reviewed,0)+' / '+fmt(r.expected,0),r.priced===null?'—':fmt(r.priced,0)+' / '+fmt(r.expected,0),r.recoveredPairs===null?'—':fmt(r.recoveredPairs,0)+' / '+fmt(r.expected,0),r.value===null?'—':colored(usd(r.value),r.value),r.partialValue===null?'—':colored(usd(r.partialValue),r.partialValue),esc(traderDailyStatusLabel(r))]))+
        '<p class="sub">Midnight pins may be approximated within 15 minutes. Each included vault requires a funding review. A verified zero adjusted change requires no collateral price. Outlined bars show partial vault subtotals.</p>');
}
function dailyOpenPnlPanel(){
    const history=a().trader_pnl_periods?.open_history;
    if(history?.schema!==1)return panel('Historical open trader P&L','Gross unrealized price-move observations, not net realized profit.','<p class="sub">Historical open P&L unavailable. Update Monitor and republish.</p>');
    const boundary=Math.floor(Date.parse(data.observed_at)/86400000)*86400000, days=new Map();
    for(const r of arr(history.rows)){
        const day=activityDay(r?.day);
        if(day===null||!Number.isFinite(boundary)||day<boundary-30*86400000||day>=boundary)continue;
        days.set(day,days.has(day)?null:r);
    }
    const rows=[], count=n=>Number.isSafeInteger(n)&&n>=0;
    for(let i=30;i>=1&&Number.isFinite(boundary);i--){
        const date=boundary-i*86400000,r=days.get(date),day=new Date(date).toISOString().slice(0,10),t=Date.parse(r?.observed_at);
        const valid=r&&r.expected_chains===4&&count(r.observed_chains)&&r.observed_chains>0&&r.observed_chains<=4&&count(r.returned_positions)&&count(r.priced_positions)&&r.priced_positions<=r.returned_positions&&Number.isFinite(t)&&t>=date&&t<date+86400000;
        const full=valid&&r.observed_chains===4&&r.priced_positions===r.returned_positions&&riskNumber(r.gross_all_returned_usd)!==null&&riskNumber(r.gross_all_returned_usd)===riskNumber(r.gross_priced_subset_usd)&&(r.returned_positions!==0||riskNumber(r.gross_all_returned_usd)===0);
        rows.push({day,value:full?riskNumber(r.gross_all_returned_usd):null,coverage:valid&&r.observed_chains===4&&r.returned_positions>0?100*r.priced_positions/r.returned_positions:valid&&r.observed_chains===4&&r.returned_positions===0?100:null});
    }
    const n=rows.filter(r=>r.value!==null).length;
    return panel('Historical open trader P&L','Last 30 completed UTC days · gross outstanding exposure at the latest valid daily collection, not a period flow or net profit.',
        kpis(kpi('Days with all returned positions priced',fmt(n,0)+' / 30','Four monitored networks · not an on-chain census'))+
        chartGroup(chart('Gross open P&L · all returned positions',rows,'value'),chart('Daily position price coverage',rows,'coverage',pct,null,86400000,false,100))+
        '<p class="sub">Missing or partial observations remain gaps in the financial chart. Position-price coverage is shown only when all four networks are observed. Open P&L is a stock and must not be summed across dates.</p>');
}
let tradingView='overview';
const tradingViews=[['overview','Overview'],['open-pnl','Open P&L'],['settlements','Realized P&L'],['positions','Positions'],['financials','Volume & fees'],['history','History'],['coverage','Data coverage']];
function tradingExposureSummary(showLink=false,d=pnlCoverageSummary()){
    const gross=d.priced>0&&d.rows.every(r=>r.priced!==null&&(r.priced===0||Number.isFinite(r.gross)))?d.rows.reduce((n,r)=>n+(r.priced===0?0:r.gross),0):null;
    return panel('Current trader exposure','Current returned positions · gross estimates before fees and realized adjustments; not a complete on-chain census.',
        kpis(kpi('Open positions',fmt(d.returned,0),'Returned positions'),kpi('Nominal exposure',compact(d.exposure),'Validated returned-position sizes'),kpi('Gross open P&L · priced subset',gross===null?'—':(gross>0?'+':'')+compact(gross),'Before fees and realized adjustments','',gross),...(showLink?[kpi('Net open P&L','—','Not verified')]:[]),kpi('Position price coverage',pct(d.countPct),fmt(d.priced,0)+' / '+fmt(d.returned,0)+' positions'),kpi('Nominal exposure coverage',pct(d.exposurePct),compact(d.pricedExposure)+' / '+compact(d.exposure)))+
        (showLink?'<p><a href="#trading/open-pnl'+(selectedChain!=='all'?'?chain='+encodeURIComponent(selectedChain):'')+'">Open P&amp;L breakdown →</a></p>':''));
}
// Curated historical announcements; advertised prize pools are not verified spend.
// Source-backed contest announcements and retrospective observations, not live API data.
const contestListing='https://gains.trade/contests';
const contestDecemberReport='https://gov.gains.trade/t/oc-investment-december-contest/207/2';
const contestOctoberReport='https://gov.gains.trade/t/oc-investment-december-contest/207';
const contestArchive=[
    {apiId:'buertrades',name:'BuerTrades',network:'Arbitrum',prize:'3,000 (currency unverified)',type:'Community',start:'2026-11-10',end:'2026-12-31',source:'https://gains.trade/contests/view?id=buertrades',rules:'Members only; PnL 1,200 / volume 1,800'},
    {apiId:'cryptomist',name:'Cryptomist',network:'Arbitrum',prize:'3,000 (currency unverified)',type:'Community',start:'2026-10-30',end:'2026-12-31'},
    {apiId:'cajetan-academy',name:'Cajetan Academy',network:'Arbitrum',prize:'3,000 (currency unverified)',type:'Community',start:'2026-10-29',end:'2026-12-31'},
    {apiId:'atlas-capital',name:'Atlas Capital',network:'Arbitrum',prize:'3,000 (currency unverified)',type:'Community',start:'2026-10-15',end:'2026-12-31'},
    {name:'Naughty or Nice',network:'Arbitrum',prize:'300K+ USDC',reportedPool:'$320,000',type:'Hybrid',start:'2025-12-03',end:'2025-12-24',ended:true,source:contestDecemberReport,rules:'USDC; $130K PnL (50 ranks), $190K time-weighted volume (300 ranks)'},
    {name:'Trick or Trade',network:'Arbitrum',prize:'400K+ USDC',type:'Hybrid',start:'2025-10-22',end:'2025-11-19',ended:true,source:'https://chainwire.org/2025/10/17/gtrade-launches-trick-or-trade-halloween-trading-contest-on-arbitrum-with-400000-in-rewards/',rules:'$200K PnL / $200K volume announced'},
    {name:'500x Tradeathon',network:'Base',prize:'$20,000 in BtcUSD',type:'Two rounds',start:'2025-09-11',end:'2025-09-25',ended:true,source:'https://medium.com/gains-network/the-500x-tradeathon-20-000-in-prizes-two-rounds-7a30e88f1d0a',rules:'Round 1: Sep 11–18; round 2: Sep 18–25; $10K each. Possible overlap with BtcUSD listing; do not aggregate.'},
    {name:'Gold Rush',network:'Base',prize:'$200K in BtcUSD',type:'Partner incentives',start:'2025-06-20',end:'2025-09-12',source:'https://medium.com/gains-network/gold-rush-200-000-btcusd-trading-campaign-e0954fef3086',rules:'Six reward cycles; PnL 70%, fee rebates 20%, loyalty 10%; partner-funded share unverified'},
    {name:'GNS',network:'Arbitrum',prize:'10K GNS',type:'Classic',start:'2025-04-08',end:'2025-04-18',ended:true,source:'https://medium.com/gains-network/the-first-gns-trading-contest-is-here-10-000-gns-in-prizes-055cd1944957',rules:'GNS collateral via gGNS'},
    {name:'BtcUSD',network:'Base',prize:'10K BtcUSD',type:'DEGEN ROYALE',ended:true},
    {name:'SPX',network:'Base',prize:'16K SPX',type:'Classic',ended:true},
    {name:'ALPH',network:'Arbitrum',prize:'$10K in ALPH',type:'Classic',ended:true},
    {name:'HIPPO',network:'Arbitrum',prize:'2.75M HIPPO',type:'Classic',ended:true},
    {name:'APU',network:'Base',prize:'11.5M APU',type:'Classic',ended:true},
    {name:'Gains trade × Exodus',network:'Arbitrum',prize:'20K ARB',type:'Partner',start:'2024-08-26',end:'2024-09-09',source:'https://medium.com/gains-network/gtrade-and-exodus-trading-competition-84367c5f7a7b',rules:'Exodus dApp browser; fee rebates separate'},
    {name:'King of the Hill',network:'Arbitrum / Polygon',prize:'$100K in ARB and DAI',type:'Trading',start:'2023-06-12',end:'2023-06-30',source:'https://medium.com/gains-network/trade-to-win-gtrades-100k-king-of-the-hill-contest-a2743c0077aa'},
    {name:'Arbitrum launch contest',network:'Arbitrum',prize:'$100K',type:'Trading',ended:true,source:'https://medium.com/gains-network/gtrade-january-2023-recap-87846419e001',rules:'January 2023; exact dates unavailable'},
    {name:'Polygon trading contest #2',network:'Polygon',prize:'80K MATIC + $37,750 in GNS',type:'Trading',start:'2022-03-21',end:'2022-04-21',ended:true,source:'https://medium.com/gains-network/gtrade-x-polygon-trading-contest-2-recap-dcd5d1c0c6a6'},
    {name:'Polygon trading contest #1',network:'Polygon',prize:'50K MATIC + $25K in GNS (announced)',type:'Trading',start:'2022-01-07',end:'2022-02-07',source:'https://medium.com/gains-network/polygon-grants-gains-network-250k-in-matic-for-2-trading-contests-33b4524e90a1'}
];
function contestScheduleStatus(r,day){
    if(r.ended)return 'Ended (reported)';
    if(!r.start||!r.end)return 'Dates unverified';
    if(day<r.start)return 'Scheduled (listed dates)';
    if(day>r.end)return 'Past end date';
    if(day===r.end)return 'Scheduled end day';
    return 'Within listed dates';
}
// Contest totals are cumulative source observations, not independently indexed trades.
function contestHistoryRows(raw){
    const keys=['totalTraders','totalTrades','totalVolumeUsd','totalFeesUsd','totalPnl','totalVolumePoints'], byDay=new Map();
    for(const r of arr(raw).slice(-90)){
        if(!r||typeof r.day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||typeof r.server_time!=='string'||!/(Z|[+-]\d{2}:\d{2})$/.test(r.server_time))continue;
        const stamp=Date.parse(r.server_time);if(!Number.isFinite(stamp)||new Date(stamp).toISOString().slice(0,10)!==r.day)continue;
        const valid=r.conflict!==true&&keys.every(k=>typeof r.stats?.[k]==='number'&&Number.isFinite(r.stats[k])&&(k==='totalPnl'||r.stats[k]>=0)&&(!['totalTraders','totalTrades'].includes(k)||Number.isSafeInteger(r.stats[k])));
        const point={day:r.day,server_time:r.server_time,stamp,conflict:r.conflict===true,stats:valid?Object.fromEntries(keys.map(k=>[k,r.stats[k]])):null};
        const prev=byDay.get(r.day);if(!prev||stamp>prev.stamp)byDay.set(r.day,point);
        else if(stamp===prev.stamp&&JSON.stringify(prev.stats)!==JSON.stringify(point.stats))byDay.set(r.day,{...point,stats:null,conflict:true});
    }
    const rows=[...byDay.values()].sort((a,b)=>a.day.localeCompare(b.day));
    return rows.map((r,i)=>{
        const prev=rows[i-1],adjacent=prev&&Date.parse(r.day)-Date.parse(prev.day)===86400000;
        const hours=adjacent?(r.stamp-prev.stamp)/3600000:null;
        const comparable=adjacent&&hours>0&&r.stats&&prev.stats;
        const revision=comparable&&['totalTrades','totalVolumeUsd','totalFeesUsd','totalVolumePoints'].some(k=>r.stats[k]<prev.stats[k]);
        const changes=comparable&&!revision?Object.fromEntries(keys.map(k=>[k,r.stats[k]-prev.stats[k]])):null;
        return {...r,hours:comparable?hours:null,changes,revision:!!revision};
    });
}
function contestHistoryContent(raw){
    const rows=contestHistoryRows(raw),valid=rows.filter(r=>r.stats),changes=rows.filter(r=>r.changes);
    if(!rows.length)return '<p class="sub">No retained contest history yet.</p>';
    return '<p class="sub">Latest backend observation per UTC date. Changes compare consecutive observed dates, not exact midnight-to-midnight activity. Missing dates and counter revisions are not treated as zero.</p>'+kpis(kpi('Observed dates',fmt(valid.length,0)),kpi('Comparable intervals',fmt(changes.length,0)),kpi('Conflicting dates',fmt(rows.filter(r=>r.conflict).length,0)),kpi('Counter decreases',fmt(rows.filter(r=>r.revision).length,0)))+
        chartGroup(chart('Contest cumulative volume',rows,r=>r.stats?.totalVolumeUsd),chart('Contest cumulative reported fees',rows,r=>r.stats?.totalFeesUsd),chart('Contest participant count',rows,r=>r.stats?.totalTraders,fmt),chart('Contest cumulative reported P&L',rows,r=>r.stats?.totalPnl),chart('Contest volume change · adjacent dates',rows,r=>r.changes?.totalVolumeUsd),chart('Contest fee change · adjacent dates',rows,r=>r.changes?.totalFeesUsd))+
        table(['Date','Source time','Interval (h)','Participant change','Trades change','Volume change','Fee change','P&L change','Evidence'],rows.slice(-14).reverse(),r=>[esc(r.day),esc(dt(r.server_time)),fmt(r.hours,1),fmt(r.changes?.totalTraders,0),fmt(r.changes?.totalTrades,0),usd(r.changes?.totalVolumeUsd),usd(r.changes?.totalFeesUsd),usd(r.changes?.totalPnl),esc(r.conflict?'Conflicting source timestamp':r.revision?'Counter decrease / review':r.changes?'Observed interval':'No comparable baseline')])+'<p class="sub">Participant change is net count change, not new unique participants. Reported fees are not protocol revenue; actual rewards and incremental revenue remain unverified.</p>';
}
// A recipient overlap is a review lead, never evidence of a contest payout.
// Scope: retained supported-token DAO/operating wallet outflows, during the
// listed campaign or within 30 days after its end. No amount/rank inference.
function contestPaymentCandidates(c,report){
    const windows=[],index=new Map(),seen=new Set();
    for(const r of arr(c?.rows)){
        if(r?.live_schema!==true||!Object.hasOwn(explorers,r.network)||typeof r.id!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(r.id)||seen.has(r.id))continue;
        seen.add(r.id);
        const stamp=v=>typeof v==='string'&&/(Z|[+-]\d{2}:\d{2})$/.test(v)?Date.parse(v):NaN;
        const start=stamp(r.start),end=stamp(r.end),d=c.details?.[r.id],observed=stamp(d?.server_time);
        if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||!Number.isFinite(observed)||observed<start)continue;
        const lr=arr(d?.leaderboard?.rows),addresses=new Set(lr.map(x=>addressKey(x?.address)).filter(Boolean));
        if(!addresses.size)continue;
        const w={id:r.id,name:r.name||r.id,chain:r.network,start,end,limit:end+30*86400000,observed,addresses,complete:d.leaderboard.complete===true&&d.leaderboard.reconciled===true&&addresses.size===lr.length&&d.leaderboard.total===addresses.size};
        windows.push(w);
        for(const addr of addresses){const k=w.chain+'/'+addr;if(!index.has(k))index.set(k,[]);index.get(k).push(w);}
    }
    if(!report||!Array.isArray(report.events)||!windows.length)return {windows,rows:[],available:false};
    const senders=new Set();
    for(const r of arr(data?.chains)){
        const treasury=addressKey(r.configured_treasury),operating=addressKey(data?.aggregates?.operating_wallet?.address);
        for(const addr of [treasury,operating])if(addr)senders.add(r.chain+'/'+addr);
    }
    const flows=protocolFlowRows(report,'all'),s=protocolFlowSummary(report,flows);
    const rows=[];
    for(const r of s.verified){
        if(r.scope!=='Outflow'||!senders.has(r.chain+'/'+r.from))continue;
        const matches=(index.get(r.chain+'/'+r.to)||[]).filter(w=>r.timestamp*1000>=w.start&&r.timestamp*1000<=w.limit);
        if(!matches.length)continue;
        rows.push({...r,markedUsd:s.value(r),matches:matches.map(w=>({id:w.id,name:w.name,phase:r.timestamp*1000<=w.end?'During contest':'After end',observed:w.observed}))});
    }
    return {windows,rows,senders,available:senders.size>0};
}
function contestPaymentReview(c,report){
    const s=contestPaymentCandidates(c,report),scope=report?.archive_month||'Recent retained archive';
    const coverage=arr(report?.intervals).filter(r=>['treasury','operating'].includes(r.role)&&s.senders?.has(r.chain+'/'+addressKey(r.wallet))&&Number.isFinite(Date.parse(r.before_utc))&&Date.parse(r.before_utc)<=Date.parse(r.after_utc)&&s.windows.some(w=>w.chain===r.chain&&Date.parse(r.after_utc)>=w.start&&Date.parse(r.before_utc)<=w.limit));
    const good=coverage.filter(r=>r.outgoing_complete===true).length;
    const intro='<p class="sub">Recipient overlaps only: same-network supported-token external wallet transfers during the listed contest or up to 30 days after its end. Participant membership is based on the retained leaderboard observation, not verified historical eligibility. No amount, rank, funding or payment purpose is inferred.</p>';
    const stats=kpis(kpi('Contests with participant evidence',fmt(s.windows.length,0)),kpi('Complete reconciled pages',fmt(s.windows.filter(w=>w.complete).length,0)),kpi('Matching transfer logs',fmt(s.available?s.rows.length:null,0)),kpi('Verified contest expenditure','—'),kpi('Verified contest profitability','—'));
    const details=s.available?'<p class="sub">'+esc(scope)+' · '+fmt(good,0)+' / '+fmt(coverage.length,0)+' overlapping recorded wallet scan intervals marked outgoing-complete. This is not proof of continuous coverage. '+esc(dailyGovernanceMessage||'')+'</p>':callout('Transfer archive, configured wallet identities or retained participant evidence unavailable.');
    const list=s.rows.length?table(['Network','Recipient','Asset','Amount','Day-mark USD','Date','Contest candidates','Transaction'],s.rows.slice(0,100),r=>[esc(chain(r.chain)),operationalRecipientAddress({chain:r.chain,receiver:r.to}),flowAssetCell(r),vaultAmount(signedWalletRawUnits(r.raw,r.decimals)),usd(r.markedUsd),esc(dt(new Date(r.timestamp*1000).toISOString())),r.matches.map(m=>esc(m.name+' · '+m.phase)).join('<br>'),txLink(r.chain,r.transaction)]):s.available?'<p class="sub">No recipient overlaps in the retained supported-token transfer evidence; this is not evidence of zero contest payments.</p>':'';
    return intro+stats+details+list+(s.rows.length>100?'<p class="sub">Showing 100 of '+s.rows.length+' unique matching logs.</p>':'')+'<p class="sub">A transfer matching several campaigns is listed once; no candidate transfer is deducted from revenue or assigned to a contest.</p>';
}
function contestPublicCatalogue(){
    const c=a().news?.public_contests||{},rows=arr(c.rows),fresh=c.status==='refreshed'&&Array.isArray(c.latest_ids),ids=new Set(fresh?c.latest_ids:[]);
    const status=({refreshed:'Latest response refreshed',unavailable:'Unavailable — retained evidence only',disabled:'Catalogue discovery disabled'})[c.status]||'Not collected';
    const dateLabel=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:v?dt(v):'—';
    const detail=r=>typeof r.id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(r.id)?link('https://backend-global.gains.trade/api/contests/'+encodeURIComponent(r.id),'API details'):'—';
    const listing=rs=>table(['Contest','Network','Access','Source status','Start','End','Configured rewards','Observed','Evidence'],rs,r=>[esc(r.name||'—'),esc(r.network||'—'),esc(r.gated===true?'Gated':r.public_join===true?'Public':r.category||'—'),esc(r.source_status||'—'),esc(dateLabel(r.start)),esc(dateLabel(r.end)),esc(fmt(r.reward_config?.total)),esc(dt(r.observed_at)),detail(r)]);
    const active=rows.filter(r=>ids.has(r.id)&&r.is_active===true),rewardKnown=active.length>0&&active.every(r=>num(r.reward_config?.total)!==null);
    const evidence=rows.filter(r=>c.details?.[r.id]);
    const histories=rows.filter(r=>arr(c.daily_history?.[r.id]).length&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/.test(r.id||''));
    const historyPanels=histories.map(r=>researchDetails('contests/history/'+r.id,r.name+' · performance history',()=>contestHistoryContent(c.daily_history[r.id]))).join('');
    const detailPanels=evidence.map(r=>{const d=c.details[r.id],s=d.stats||{},lb=d.leaderboard||{},lr=arr(lb.rows),freshDetail=fresh&&ids.has(r.id)&&d.status==='refreshed'&&d.attempted_at===c.attempted_at;
        return '<details><summary>'+esc(r.name)+' · '+esc(freshDetail?'Refreshed':d.status==='unavailable'?'Unavailable / retained':d.status==='leaderboard_unavailable'?'Leaderboard unavailable':'Retained observation')+'</summary><p class="sub">Source time: '+esc(dt(d.server_time))+' · '+esc(lb.complete===true?(lb.reconciled===true?'Complete page reconciles':lb.reconciled===false?'Detail / leaderboard totals differ':'Reconciliation unavailable'):lb.complete===false?'Partial first page':'Leaderboard unavailable')+'</p>'+kpis(kpi('Participants',fmt(s.totalTraders,0)),kpi('Trades',fmt(s.totalTrades,0)),kpi('Volume',compact(s.totalVolumeUsd)),kpi('Reported fees',usd(s.totalFeesUsd)),kpi('Reported P&L',usd(s.totalPnl)))+(lr.length?table(['Rank','Trader','P&L','Volume','Fees','Trades'],lr,x=>[fmt(x.rank,0),r.network==='arbitrum'&&/^0x[0-9a-f]{40}$/i.test(x.address||'')?link('https://arbiscan.io/address/'+x.address,x.address.slice(0,8)+'…'+x.address.slice(-4)):esc(x.address||'—'),usd(x.pnlUsd),compact(x.volumeUsd),usd(x.feesUsd),fmt(x.tradeCount,0)]):'')+'</details>';}).join('');
    return panel('Contest catalogue discovery','Source-reported metadata and bounded leaderboards; actual payouts unverified.',
        '<p class="sub">'+esc(status)+' · Last success: '+esc(dt(c.last_success_at))+' · '+link('https://backend-global.gains.trade/api/contests','Catalogue API')+'</p>'+kpis(kpi('Latest response records',fmt(fresh?c.latest_count:null,0)),kpi('Retained API records',fmt(c.status?rows.length:null,0)),kpi('Active contests',fmt(fresh&&rows.some(r=>r.live_schema)?active.length:null,0)),kpi('Active configured rewards',fmt(rewardKnown?active.reduce((n,r)=>n+Number(r.reward_config.total),0):null)))+
        (fresh?'<h3>Latest response</h3>'+(rows.some(r=>ids.has(r.id))?listing(rows.filter(r=>ids.has(r.id))):'<p class="sub">No records in the latest supported response; not proof that no contests exist.</p>'):'')+
        (rows.some(r=>!ids.has(r.id))?'<details><summary>Earlier retained API records</summary>'+listing(rows.filter(r=>!ids.has(r.id)))+'</details>':'')+
        (detailPanels?'<h3>Contest statistics &amp; leaderboards</h3>'+detailPanels:'')+(historyPanels?'<h3>Contest performance history</h3>'+historyPanels:'')+researchDetails('contests/payment-review','Contest payment review',()=>contestPaymentReview(c,dailyGovernance))+'<p class="sub">Configured reward currency and funding are unverified. API and announcement archives may overlap; counts are not added. Source totals are not independently verified payouts or protocol-funded expense.</p>');
}
function contestPanel(){
    const apiIds=new Set(arr(a().news?.public_contests?.rows).filter(r=>r.live_schema===true).map(r=>r.id)),archive=contestArchive.filter(r=>!r.apiId||!apiIds.has(r.apiId));
    const day=new Date().toISOString().slice(0,10),current=archive.filter(r=>!r.ended&&r.start&&r.end&&r.end>=day),past=archive.filter(r=>!current.includes(r)).sort((a,b)=>(b.start||'').localeCompare(a.start||''));
    const contestTable=rows=>table(['Contest','Network (listed)','Type','Start date','End date','Advertised prize pool','Reported final pool','Schedule status','Rules / eligibility','Source'],rows,r=>[esc(r.name),esc(r.network),esc(r.type),esc(r.start||'—'),esc(r.end||'—'),esc(r.prize),esc(r.reportedPool||'—'),esc(contestScheduleStatus(r,day)),esc(r.rules||'—'),link(r.source||contestListing,'Source')]);
    const outcomes=[
        ['Funding / pool','$400K announced; protocol funds','$320K reported; $300K OC + $20K governance fund'],
        ['Volume comparison','2.2× total; 2.75× core vs preceding 30 days','~1.5× average daily total vs October contest; core declined'],
        ['Fee comparison','2× vs preceding period','Average daily fees broadly unchanged vs October contest'],
        ['Reported fee ROI','~1:1; ~1.2× excluding excess marketing','—'],
        ['Vault P&L','+$130K total; +$260K core','−$23K total; +$250K core'],
        ['GNS burned','750K+','251,201'],
        ['Returning traders','—','~50% of prior participants; 22/30 top traders returned'],
        ['Returning trader volume share','—','~60%'],
        ['Independently verified payouts','—','—']
    ];
    return contestPublicCatalogue()+panel('Trading contests','Source-backed contest schedule and historical results. Advertised rewards are not actual protocol expenses.',
        '<p>'+link(contestListing,'Official contests & leaderboards ↗')+' · '+link('https://gains.trade/contests/view?id=buertrades','BuerTrades contest details ↗')+'</p>'+callout('Announcement archive: the schedule uses published dates, not a live status feed. Participants, payouts and attributable trading volume remain unverified.')+
        '<h3>Current and upcoming · listed dates</h3>'+(current.length?contestTable(current):'<p class="sub">No known contest within its listed dates. Check the official page for new contests.</p>')+
        '<h3>Campaign proposals &amp; announcements</h3><p class="sub">Not verified as executed competitions.</p>'+table(['Campaign','Evidence'],[['v10 launch competition · August 2025',link('https://medium.com/gains-network/gtrade-v10-is-live-built-to-scale-22dbd635de20','Announcement')],['TechnoTrading AI · proposed July 2026 start',link('https://gov.gains.trade/t/algotrading-competition-on-gtrade-by-technotrading-ai/209','Forum proposal')],['Arbitrum Q1 2026 grant campaign',link(contestOctoberReport,'Proposed follow-up')]],r=>[esc(r[0]),r[1]])+contestGovernanceCandidates()+'<h3>Historical contest performance</h3><p class="sub">Team-reported results, not independently reconciled. The two volume and fee comparisons have different baselines; vault P&L uses the vault perspective.</p>'+table(['Metric','Trick or Trade · Oct–Nov 2025','Naughty or Nice · Dec 2025'],outcomes,r=>r.map(esc))+'<p>'+link(contestOctoberReport,'October retrospective summary')+' · '+link(contestDecemberReport,'December retrospective')+'</p>'+
        '<h3>Historical contest archive</h3><p class="sub">Known competitions and announcements ('+archive.length+' records shown; matched API campaigns listed above), not a complete historical index. Missing dates and results remain unavailable.</p>'+contestTable(past)+'<p class="sub">No aggregation across unlike reward tokens. No prize amounts deducted from revenue without verified payment evidence.</p>');
}
function trading(view=tradingView){
    if(!tradingViews.some(([k])=>k===view))view='overview';
    const primary=['overview','positions','settlements','financials','history'];
    const primaryTabs=primary.map(key=>tradingViews.find(([k])=>k===key));
    const specialist=tradingViews.filter(([key])=>!primary.includes(key));
    const query=selectedChain==='all'?'':'?chain='+encodeURIComponent(selectedChain);
    const links=specialist.map(([key,label])=>`<a href="#trading/${esc(key+query)}"${view===key?' aria-current="page"':''}>${esc(key==='open-pnl'?'Open P&L breakdown':label)}</a>`).join(' · ');
    const heading=head('Trading activity','Gains trade protocol activity, trader P&L, exposure and historical data.')+sectionTabs('trading-view',view,primaryTabs)+`<p class="sub">More trading analysis: ${links}</p>`;
    const scoped=()=>'<div class="trading-scope">'+chooseChain()+'<p class="sub">Network selection applies to current positions, network activity, provider pair rankings and daily fee recovery. Global financial totals and native historical activity remain global.</p></div>';
    if(view==='settlements')return heading+dailyTraderCounterPanel()+traderPnlPanel(true,valuationPeriod,false)+settlementCalendarPanel()+researchDetails('trading/settlement-audit','Settlement reconciliation, event evidence and realization methodology',()=>settlementReconciliationPanel()+settlementEventPanel()+traderRealizationEvidence())+researchDetails('trading/rolling-settlements','Rolling 24h / 7d / 30d evidence',()=>traderPnlPanel()+traderPnlBreakdown());
    if(view==='positions')return heading+scoped()+liquidationReadinessPanel(filtered(data.chains))+positionRiskPanel();
    if(view==='open-pnl'){const d=pnlCoverageSummary();return heading+scoped()+tradingExposureSummary(false,d)+pnlSidePanel()+pnlCollateralPanel()+pnlPricingGapsPanel(d)+researchDetails('trading/pnl-breakdown','Detailed open PnL by vault, market and ranked positions',()=>openPnlPanel(filtered(data.chains)));}
    if(view==='history')return heading+'<p class="sub">Global history · all monitored networks. Realized P&amp;L has a selectable 7- or 30-day window; open P&amp;L covers 30 completed days.</p>'+activityLookbackControl()+activityHistoryPanel(activityStatistics(data))+dailyTraderCounterPanel()+settlementReconciliationPanel()+dailyOpenPnlPanel()+traderStakeHistoryPanel('all');
    const stats=activityStatistics(data), p=protocolActivitySections(stats,view!=='financials');
    if(view==='financials')return heading+p.core+scoped()+p.chainPanel+p.periodPanel+dailyRevenueRecoveryPanel(a().independent_revenue?.daily_recovery)+activityLookbackControl()+'<p class="sub">History lookback applies to average activity and daily market research (market history limited to 90 days).</p>'+
        researchDetails('trading/efficiency','Average activity & fee efficiency',()=>p.efficiencyPanel)+
        researchDetails('trading/daily-markets','Daily market activity',()=>dailyPairVolumePanel())+
        researchDetails('trading/rolling-markets','Rolling market volumes & size-model evidence',()=>nativeGranularVolume())+
        researchDetails('trading/activity-records','Reconciled trading activity records',()=>reconciledActivityPanel());
    if(view==='coverage')return heading+scoped()+p.positionPanel+openPositionCoverage()+revenueReconciliationPanel(stats)+researchDetails('trading/volume-evidence','Volume sources & reconciliation',()=>volumeEvidence());
    return heading+traderRealizedPnlHistoryPreviewPanel('trading')+p.core+traderPnlPanel(true,valuationPeriod,false)+'<p><a href="#timelocks/contests">Trading contests →</a> · <a href="#trading/settlements">Vault settlement comparison →</a></p>'+scoped()+providerPairVolumePanel()+marketFeeAssociationPanel()+researchDetails('trading/native-pair-reconciliation','Native 72h pair volume & reconciliation',()=>nativePairReconciliationPanel())+tradingExposureSummary(true)+'<p class="sub"><a href="#distribution/staking">GNS staked by active traders →</a> · <a href="#trading/history">Historical trader stake →</a></p>';
}
// Overview owns the combined identified-holdings trend. Detail tabs retain balances and evidence.
function overviewHoldingsHistory(p=valuationPeriod){
    const d=a().gns_distribution||{}, held=d.identified_holdings||{}, history=arr(d.history), totals=arr(d.totals).filter(r=>r.scope==='four_chains'), observed=d.observed_at||data.observed_at;
    const metrics=[['identified_holdings','Total identified GNS holdings'],['staking','Official staked GNS'],['legacy_staking','Legacy staking'],['vault','GNS backing gGNS'],['cex','CEX wallets'],['dex','DEX pools'],['lending','Lending markets']];
    const current=k=>k==='identified_holdings'?held:totals.find(r=>r.category===k)||{};
    const selected=metrics.find(([k])=>k===distributionHistoryChoice)||metrics[0], [key,label]=selected, cur=current(key), unit=distributionHistoryUnit==='usd'?'usd':'gns';
    const end=Date.parse(String(observed).slice(0,10)), stamp=Date.parse(observed), days=overviewPeriodDays(p), cutoff=days?end-days*86400000:-Infinity;
    const pointValue=r=>{const q=num(r.totals?.[key]?.gns), price=num(r.price_usd)??num(arr(a().daily_history?.stocks).find(x=>x.observed_at===r.observed_at)?.gns_price_usd);return unit==='usd'?(q!==null&&price!==null&&price>0?q*price:null):q;};
    const complete=!!cur.coverage_key&&(key!=='identified_holdings'||held.complete_identified===true);
    const daily=new Map();
    if(complete)for(const r of history){const t=Date.parse(r.day), at=Date.parse(r.observed_at), v=pointValue(r);if(r.totals?.[key]?.coverage_key!==cur.coverage_key||!Number.isFinite(t)||!Number.isFinite(at)||t<cutoff||t>end||at>stamp||v===null||v<0)continue;const old=daily.get(r.day);if(!old||at>=Date.parse(old.observed_at))daily.set(r.day,r);}
    const comparable=[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day));
    const chartTitle=label+' history ('+(unit==='usd'?'USD':'GNS')+')';
    const trend=comparable.length>=2?chart(chartTitle,comparable,pointValue,unit==='usd'?compact:fmt):`<p class="sub">${!complete?'Comparable trend unavailable: current address coverage is incomplete or unverified.':comparable.length+' comparable daily observation'+(comparable.length===1?'':'s')+'; at least two are required for a trend.'}</p>`;
    const coverage=r=>r.expected_count!=null?esc((r.read_count??'?')+' / '+r.expected_count):'—';
    return panel('GNS holdings history','Four core chains. Identified address balances, not total exchange reserves or transfer flows. History requires matching complete address sets and valid historical price marks for USD.',
        `<p class="overview-basis">Selected period: ${esc(overviewPeriodLabel(p))} · Current balances remain unchanged</p>`+kpis(tokenKpi('Total identified GNS holdings',held.gns,held.complete_identified===true?'All identified addresses read':num(held.gns)!==null?'Partial observed balance':'Not collected'),kpi('Address coverage',coverage(held),'Four core chains'))+
        table(['Category','Current GNS','Addresses read',overviewPeriodLabel(p)+' change %'],metrics,([k,l])=>{const r=current(k),ok=!!r.coverage_key&&(k!=='identified_holdings'||held.complete_identified===true),i=[1,7,30,365].indexOf(days),v=ok&&i>=0?custodyPercentChanges(history,'totals',k,r,observed)[i]:null;return [esc(l),vaultAmount(r.gns),coverage(r),v===null?'—':esc(signed(v)+'%')];})+
        `<div class="dashboard-filter-row">${selector('distributionHistoryChoice',metrics,key)}${selector('distributionHistoryUnit',[['gns','GNS'],['usd','USD']],unit)}</div><p class="sub">Reporting period: ${esc(overviewPeriodLabel(p))}${p==='all'?' · chart shows retained history; lifetime change not established':''}.</p>`+trend+`<p class="sub">Holdings snapshot: ${esc(dt(observed))} · <a href="#distribution">Staking, exchange wallets, pools &amp; lending details →</a></p>`);
}
function overviewTradingSummary(){
    const chains=arr(data.chains), d=pnlCoverageSummary(chains), n=currentNativeVolume();
    const valid=d.rows.length>0&&d.priced>0&&d.rows.every(r=>r.priced!==null&&(r.priced===0||Number.isFinite(r.gross)));
    const gross=valid?d.rows.reduce((sum,r)=>sum+(r.priced===0?0:r.gross),0):null;
    return panel('Trading activity','Gross price-move estimates are not net trader profit. Returned positions do not establish an on-chain census.','<p class="overview-basis">Current positions &amp; rolling 24h · independent of reporting period</p>'+kpis(kpi('24h trades',fmt(n.trades,0),n.covered_chains+'/4 chains'),kpi('Open positions',fmt(d.returned,0),'Returned positions · configured networks'),kpi('Gross open PnL · priced subset',Number.isFinite(gross)?compact(gross):'—','Before fees and realized adjustments'),kpi('Net trader open PnL','—','Not verified'),kpi('PnL price coverage',pct(d.countPct),fmt(d.priced,0)+' / '+fmt(d.returned,0)+' positions'))+'<p><a href="#trading">Open P&amp;L and collateral coverage →</a></p>');
}
// The compact publisher feed is eager; the full legacy NFT archive stays deferred.
function legacySecurityBanner(){
    const s=a().legacy_security;
    if(s?.schema!==1||s.observed_at!==data.observed_at)return '';
    const signals=arr(s.signals).filter(r=>r.state==='review'),recent=arr(s.history).filter(r=>Date.parse(r.observed_at)>Date.parse(s.observed_at)-7*86400000&&Date.parse(r.observed_at)<=Date.parse(s.observed_at));
    if(!signals.length&&!recent.length)return '';
    return `<section class="callout legacy-conversion-alert" aria-label="Legacy migration security review"><strong>Legacy migration security review</strong><p>${fmt(signals.length,0)} current review signals · ${fmt(recent.length,0)} observed transitions in 7d. Not confirmed exploitation. <a href="#supply/security">Review evidence →</a></p></section>`;
}
function legacyIssuanceEvidence(){
    const e=a().legacy_issuance;
    if(e?.schema!==1||e.observed_at!==data.observed_at)return `<p class="sub">Independent mint-index comparison unavailable in this publication.</p>`;
    const rows=arr(e.rows),examples=arr(e.examples);
    const kind=r=>r.kind==='gfarm2'?'GFARM2 migration':'NFT retirement';
    const amount=v=>num(v)===null?'—':esc(String(v));
    const checked=rows.reduce((n,r)=>n+(num(r.matched)??0)+(num(r.mismatch)??0),0),retained=rows.reduce((n,r)=>n+(num(r.receipts)??0),0);
    return `<details class="holdings-detail" data-pref="supply/security-issuance"><summary>Independent mint comparison · ${fmt(checked,0)} / ${fmt(retained,0)} retained transactions</summary>${table(['Network / conversion','Retained','Matched','Mismatch','Conflict','Uncovered','Matched GNS','Indexed blocks'],rows,r=>[esc(chain(r.chain))+' · '+esc(kind(r)),fmt(r.receipts,0),fmt(r.matched,0),fmt(r.mismatch,0),fmt(r.conflict,0),fmt(r.uncovered,0),num(r.matched_gns)===null?'—':`<span title="${esc(r.matched_gns)}">${esc(compactAmountLabel(r.matched_gns))}</span>`,num(r.indexed_from_block)===null||num(r.indexed_to_block)===null?'—':fmt(r.indexed_from_block,0)+' – '+fmt(r.indexed_to_block,0)])}${examples.length?table(['Network / conversion','Transaction','Block','Receipt GNS','Indexed GNS','Evidence'],examples,r=>[esc(chain(r.chain))+' · '+esc(kind(r)),txLink(r.chain,r.tx),fmt(r.block,0),amount(r.receipt_gns),amount(r.indexed_gns),esc(r.status==='mismatch'?'Amount mismatch':'Conflicting evidence')]):''}<p class="sub">Total transaction mint amounts only; uncovered receipts are not discrepancies. Up to 50 review examples. No caller attribution or exploit confirmation.</p></details>`;
}
function legacyRecipientMintEvidence(){
    const e=a().legacy_issuance;
    if(e?.schema!==1||e.observed_at!==data.observed_at||!Array.isArray(e.reverse_rows))return '<p class="sub">Legacy recipient mint screening unavailable in this publication.</p>';
    const rows=e.reverse_rows, examples=arr(e.reverse_examples);
    const amount=v=>num(v)===null?'—':`<span title="${esc(String(v))}">${esc(compactAmountLabel(v))}</span>`;
    const status=r=>r.status==='observed_index_range'?'Indexed range':r.status==='index_error'?'Index error':'Unavailable';
    return `<details class="holdings-detail" data-pref="supply/security-recipient-mints"><summary>Legacy recipient mint screening</summary>${table(['Network','Watched recipients','Indexed blocks','Transactions','No retained receipt candidate','Unmatched recipient GNS','Coverage'],rows,r=>[esc(chain(r.chain)),arr(r.recipients).map(v=>assetContractCell(r.chain,v,'Handler')).join(' · ')||'—',num(r.indexed_from_block)===null||num(r.indexed_to_block)===null?'—':fmt(r.indexed_from_block,0)+' – '+fmt(r.indexed_to_block,0),fmt(r.transactions,0),fmt(r.unmatched_transactions,0),amount(r.unmatched_recipient_gns),esc(status(r))])}${examples.length?table(['Network','Transaction','Block','Recipients','GNS to recipients'],examples,r=>[esc(chain(r.chain)),txLink(r.chain,r.tx),fmt(r.block,0),arr(r.recipients).map(v=>assetContractCell(r.chain,v,'Handler')).join(' · '),esc(String(r.recipient_gns??'—'))]):''}<p class="sub">Direct mint recipients only, not mint callers. No retained receipt candidate can reflect incomplete history; not evidence of exploitation. Up to 25 examples per network.</p></details>`;
}
function legacyDuplicateIdentityEvidence(){
    const c=a().legacy_nfts?.multichain_claims;
    if(!Number.isSafeInteger(c?.duplicate_identity_count)||!Number.isSafeInteger(c?.cross_chain_duplicate_identity_count)||!Array.isArray(c.duplicate_identity_groups))return '<p class="sub">Detailed duplicate NFT identity screening unavailable in this publication.</p>';
    const groups=c.duplicate_identity_groups;
    return `<details class="holdings-detail" data-pref="supply/security-duplicate-nfts"><summary>Duplicate NFT identity candidates (${fmt(c.cross_chain_duplicate_identity_count,0)} cross-chain)</summary><p class="sub">${fmt(c.duplicate_identity_count,0)} retained tier/token ID groups across different transactions. Conflicting receipts excluded from totals; original/wrapper equivalence is unverified.</p>${table(['Tier','Token ID','Scope','Receipts','Transactions'],groups,r=>[esc(r.tier||'—'),esc(String(r.token_id??'—')),r.cross_chain===true?'Cross-chain':'Same chain',fmt(r.transaction_count,0),arr(r.transactions).map(t=>esc(chain(t.chain))+' '+txLink(t.chain,t.tx)).join(' · ')||'—'])}<p class="sub">Up to 100 groups and 20 transactions per group. Zero candidates does not prove complete historical coverage.</p></details>`;
}
function gfarm2PaymentEvidence(pref='supply/gfarm2-payments'){
    const g=audit().gfarm2_reconciliation||{},p=g.manual_payment_candidates;
    if(g.observed_at!==data.observed_at||p?.status!=='observed_ranges')return '<p class="sub">GFARM2 manual payment screening unavailable; missing payout evidence is not zero.</p>';
    const amount=v=>num(v)===null?'—':`<span title="${esc(String(v))}">${esc(compactAmountLabel(v))}</span>`;
    return `<details class="holdings-detail" data-pref="${esc(pref)}"><summary>GFARM2 manual payment candidates · ${fmt(p.candidate_count,0)}</summary>${kpis(kpi('Observed payouts',fmt(p.payout_events,0)),kpi('Candidate GNS',amount(p.candidate_gns)),kpi('Unmatched payout GNS',amount(p.unmatched_payout_gns)),kpi('Ambiguous recipients',fmt(p.ambiguous_recipients,0)))}${table(['Recipient','Deposit GFARM2','Payout GNS','Deposit transaction','Payout transaction'],arr(p.examples),r=>[assetContractCell('polygon',r.recipient,'Recipient'),amount(r.gfarm2),amount(r.gns),txLink('polygon',r.deposit_tx),txLink('polygon',r.payout_tx)])}<p class="sub">Indexed blocks: ${fmt(p.deposit_coverage_blocks,0)} deposits · ${fmt(p.payout_coverage_blocks,0)} payouts. Exact 1:1,000 candidate pairs within continuous retained ranges. Not confirmed conversions or new issuance. Other payment wallets and eligibility unverified. Up to 50 examples.</p></details>`;
}
function legacySecurityPanel(){
    const s=a().legacy_security;
    if(s?.schema!==1||s.observed_at!==data.observed_at)return panel('Legacy migration security','No current security evidence in this publication.',callout('Update the Monitor and republish. Missing evidence is not proof of safety.'));
    const signals=arr(s.signals),contracts=arr(s.contracts),history=arr(s.history),review=signals.filter(r=>r.state==='review');
    const state=v=>v===true?'Yes':v===false?'No':'—';
    const identity=r=>r.address?assetContractCell(r.chain,r.address,r.name||'Contract'):esc(r.tier||'—');
    const fingerprint=v=>typeof v==='string'&&/^[a-fA-F0-9]{64}$/.test(v)?`<span title="${esc(v)}">${esc(v.slice(0,10)+'…'+v.slice(-6))}</span>`:'—';
    const implementation=r=>!/^0x[0-9a-fA-F]{40}$/.test(r.implementation_slot_address||'')?'—':/^0x0{40}$/.test(r.implementation_slot_address)?'Empty slot':assetContractCell(r.chain,r.implementation_slot_address,'Target');
    const change=v=>typeof v==='boolean'?state(v):v===null||v===undefined?'—':/^[a-fA-F0-9]{64}$/.test(String(v))?fingerprint(v):esc(String(v));
    return panel('Legacy migration security','Review signals only; neither confirmed exploitation nor proof of safety.',kpis(kpi('Current review signals',fmt(review.length,0)),kpi('Pinned contracts',fmt(contracts.length,0)),kpi('Compared fields',fmt(s.compared_fields,0)),kpi('Evidence gaps',fmt(signals.filter(r=>r.state==='incomplete').length,0)))+table(['Status','Network / contract','Evidence'],signals,r=>[esc(r.state==='review'?'Review':'Incomplete'),(r.chain?esc(chain(r.chain))+' · ':'')+identity(r),esc(r.detail||'')])+`<details class="holdings-detail" data-pref="supply/security-contracts"><summary>Contract permissions &amp; state</summary>${table(['Contract','Network','Block','Code present','Paused','Mint role','Burn role','Owner','Runtime SHA-256'],contracts,r=>[identity(r),esc(chain(r.chain)),fmt(r.block,0),state(r.has_code),state(r.paused_probe),state(r.gns_minter_role),state(r.gns_burner_role),r.owner_probe?assetContractCell(r.chain,r.owner_probe,'Owner'):'—',fingerprint(r.runtime_sha256)])}</details><details class="holdings-detail" data-pref="supply/security-implementation"><summary>Implementation slot evidence</summary>${table(['Contract','Network','EIP-1967 slot','Target code','Target SHA-256'],contracts,r=>[identity(r),esc(chain(r.chain)),implementation(r),state(r.implementation_has_code),fingerprint(r.implementation_sha256)])}<p class="sub">Empty slot does not rule out beacon, diamond, clone or other proxy patterns.</p></details><details class="holdings-detail" data-pref="supply/security-history"><summary>Observed transitions (30d)</summary>${table(['Observed','Network / contract','Evidence','Before','After','Block'],history,r=>[esc(dt(r.observed_at)),esc(chain(r.chain))+' · '+identity(r),esc(r.detail||''),change(r.previous),change(r.current),fmt(r.block,0)])}</details>`+legacyIssuanceEvidence()+legacyRecipientMintEvidence()+legacyDuplicateIdentityEvidence()+gfarm2PaymentEvidence('supply/security-gfarm2-payments')+'<p class="sub">Runtime fingerprints alone cover observed address code, not proxy implementation identity. Direct implementation slot evidence is limited to EIP-1967. Historical receipt gaps do not establish unauthorized issuance.</p>');
}
function legacyConversionBanner(){
    const f=a().legacy_conversion_alerts;
    if(f?.schema!==1||f.status!=='observed_receipts'||Date.parse(f.observed_at)!==Date.parse(data.observed_at))return '';
    const recent=f.periods?.['1d']||{},week=f.periods?.['7d']||{};
    const kinds=[['gfarm2','GFARM2 → GNS'],['nft','NFT redemption']];
    const active=kinds.filter(([k])=>num(week[k]?.transactions)>0);
    if(!active.length)return '';
    const qty=v=>num(v)===null?'—':`<span title="${esc(v)}" data-sort-number="${esc(v)}">${esc(compactAmountLabel(v))}</span>`;
    const rows=arr(f.events).filter(r=>kinds.some(([k])=>k===r.kind)&&['polygon','arbitrum'].includes(r.chain)&&num(r.minted_gns)>0&&Date.parse(r.observed_at)>Date.parse(f.from_utc)&&Date.parse(r.observed_at)<=Date.parse(f.observed_at));
    const counts=active.map(([k,label])=>{const w=week[k],d=recent[k];return `<p><strong>${esc(label)}</strong> · ${k==='nft'?qty(w.nft_count)+' NFTs':qty(w.gfarm2)+' GFARM2'} · ${qty(w.minted_gns)} GNS minted · ${fmt(w.transactions,0)} verified transactions (7d)${num(d?.transactions)>0?' · <strong>'+qty(d.minted_gns)+' GNS in the last 24h</strong>':''}</p>`;}).join('');
    return `<section class="callout legacy-conversion-alert" aria-label="Legacy conversions"><strong>Legacy conversion activity · last 7 days</strong>${counts}${num(week.total_minted_gns)>0?`<p><strong>Total verified issuance (7d): ${qty(week.total_minted_gns)} GNS</strong></p>`:''}<p class="sub">Relative to ${esc(dt(f.observed_at))}. Verified receipts only; coverage incomplete and manual conversions not established. Historical backfill dates do not trigger this alert. Already included in token supply.</p>${rows.length?`<details class="holdings-detail" data-pref="overview/legacy-conversions"><summary>Conversion transactions</summary>${table(['Time','Network','Conversion','NFTs','GFARM2','GNS minted','Transaction'],rows,r=>[esc(dt(r.observed_at)),esc(chain(r.chain)),esc(r.kind==='nft'?'NFT redemption':'GFARM2 → GNS'),qty(r.nft_count),qty(r.gfarm2),qty(r.minted_gns),txLink(r.chain,r.tx)])}${num(f.omitted)>0?`<p class="sub">${fmt(f.omitted,0)} older recent transactions omitted from this compact feed.</p>`:''}</details>`:''}<p><a href="#supply" data-legacy-conversions-open="1">Open legacy supply details →</a></p></section>`;
}
// Overview period selection is shared by all comparable period-dependent widgets.
function overviewPeriodDays(p){return ({'1d':1,'7d':7,'30d':30,'365d':365})[p]??null;}
function overviewPeriodLabel(p){return periodOptions.find(([k])=>k===p)?.[1]||p;}
function overviewFinancialPeriod(g,p){
    const days=overviewPeriodDays(p), valid=v=>num(v)!==null&&num(v)>=0?num(v):null;
    const flow=k=>p==='all'?valid(g[k+'_all']):days&&num(g[k+'_coverage_'+p])===days?valid(g[k+'_'+p]):null;
    const official=arr(a().volume_sources?.pages).find(r=>r.provider==='gains'&&r.status==='available');
    const cutoff=String(data.window_utc?.[1]||data.observed_at||'').slice(0,10),ocb=days&&a().free_volume_history?.end_exclusive_utc===cutoff?completedVolume(p):null, primary=flow('volume'), lifetime=valid(official?.values?.all?.value_usd);
    const volume=p==='all'?lifetime??primary:ocb??primary;
    return {days,volume,volumeSource:volume===null?'Unavailable':p==='all'&&lifetime!==null?'Official Gains website · rounded lifetime':ocb!==null?'OpenChainBench · completed UTC days':'DeFiLlama · '+(p==='all'?'reported lifetime':'completed UTC days'),fees:flow('fees'),revenue:flow('revenue'),holder:g.holder_revenue_policy?.verified_holder_revenue===null||g.market_data_coverage?.holder_revenue?.status==='policy_excluded'?null:flow('holder_revenue'),growth:days&&num(g['revenue_coverage_'+p])===days&&num(g['revenue_previous_coverage_'+p])===days?num(g['revenue_growth_'+p]):null};
}
function overviewRewardKpi(p){
    const w=a().vault_reward_periods?.[p]||{},valid=Number.isFinite(Date.parse(w.from_utc))&&Date.parse(w.to_utc)>Date.parse(w.from_utc)&&w.vault_count>0&&w.vault_count===arr(data.vaults).length&&w.reward_covered===w.vault_count;
    return kpi('Vault reward increase · '+overviewPeriodLabel(p),usd(valid?w.reward_usd:null),valid?(p==='all'?'Retained history only · ':'Observed interval · ')+fmt((Date.parse(w.to_utc)-Date.parse(w.from_utc))/86400000,2)+'d':'Selected interval unavailable',valid?'Actual interval: '+dt(w.from_utc)+' to '+dt(w.to_utc)+'. Current price marks; not claimable cash or a completed UTC-day flow.':'Comparable counter observations are missing.');
}
// Calendar coverage is not proof of provider completeness. Keep raw figures visible.
function revenueReliability(g,observed){
    const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
    const t=Date.parse(observed),day=Number.isFinite(t)?new Date(t-86400000).toISOString().slice(0,10):null;
    const flags=[],ratios={};
    for(const k of ['fees','revenue']){
        const one=g[k+'_1d'],week=g[k+'_7d'];
        if(day&&g.market_data_coverage?.[k]?.last_day===day&&g[k+'_coverage_1d']===1&&g[k+'_coverage_7d']===7&&valid(one)&&valid(week)&&week>one){
            ratios[k]=one/((week-one)/6);if(ratios[k]<0.25)flags.push(k+' sharp decline');
        }
        for(const [p,n] of [['30d',30],['365d',365]])if(Number.isInteger(g[k+'_coverage_'+p])&&g[k+'_coverage_'+p]>=0&&g[k+'_coverage_'+p]<n)flags.push(k+' '+p+' incomplete');
    }
    return {day,flags,ratios,review:flags.length>0,sharp:Object.values(ratios).some(v=>v<0.25)};
}
function observedFeeAmount(v){
    if(typeof v!=='string'||!/^\d+(?:\.\d+)?$/.test(v))return null;
    const n=Number(v);return Number.isFinite(n)&&n>=0?n:null;
}
function observedFeeDisplay(v){return v===null?'—':v>0&&v<0.01?'<$0.01':usd(v);}
function observedGovernanceSummary(rows){
    const values=rows.map(x=>observedFeeAmount(x.observed_components_usd?.governance)).filter(v=>v!==null);
    return {subtotal:values.length?values.reduce((a,b)=>a+b,0):null,chains:values.length};
}
function observedGovernanceCoverage(x){
    const c=x.component_coverage?.governance;
    if(!Number.isSafeInteger(c?.observed_events)||!Number.isSafeInteger(c?.valued_events)||c.valued_events<0||c.observed_events<c.valued_events)return 'Unknown';
    return `${c.valued_events.toLocaleString('en-US')} / ${c.observed_events.toLocaleString('en-US')}`;
}
// Keep comparisons readable at a glance. Each pair uses a common USD scale; missing remains unavailable.
function referenceFinancialBlocks(rows){
    return table(['Metric','DeFiLlama · reported','Our partial estimate','Independent coverage'],rows,([label,reported,observed,coverage])=>[esc(label),esc(observedFeeDisplay(reported)),esc(observedFeeDisplay(observed)),esc(coverage||'Incomplete historical coverage')]);
}
function referenceRevenueComparison(r,g,day){
    const q=r?.reference_accounting;
    if(q?.status!=='observed_proxy_only'||q.day_utc!==day)return '';
    const provider=k=>g.market_data_coverage?.[k]?.last_day===day&&g[k+'_coverage_1d']===1&&typeof g[k+'_1d']==='number'&&Number.isFinite(g[k+'_1d'])&&g[k+'_1d']>=0?g[k+'_1d']:null;
    const revenue=observedFeeAmount(q.reference_revenue_proxy_usd),fees=observedFeeAmount(q.reference_fee_proxy_usd);
    const missing=['arbitrum','base','polygon','megaeth','apechain'].filter(c=>arr(q.missing_reference_chains).includes(c));
    const rows=[['Trading fees',provider('fees'),fees],['Protocol revenue',provider('revenue'),revenue]];
    return '<h3>Independent vs DeFiLlama · '+esc(day)+'</h3>'+referenceFinancialBlocks(rows)+ '<p class="sub">Partial reference estimates using the ApeChain event-adapter convention: governance + GNS OTC for revenue; six observed fee categories for gross fees. Historical allocation and ABI coverage unverified. Missing reference chains: '+esc(missing.length?missing.map(chain).join(', '):'None reported')+'. No verified discrepancy or valuation multiple.</p>';
}
function referencePeriodComparison(r,g,day,p){
    const spec={ '1d':['day',1], '7d':['week',7], '30d':['month',30], '365d':['year',365], all:['all',null]}[p];
    if(!spec)return '';
    const [key,n]=spec,q=r?.reference_periods?.periods?.[key],end=Date.parse(day)+86400000;
    const start=Date.parse(q?.from_utc),days=q?.calendar_days;
    const valid=q?.status==='observed_proxy_only'&&Number.isFinite(end)&&q.to_exclusive_utc===new Date(end).toISOString().slice(0,10)&&Number.isSafeInteger(days)&&days>0&&start===end-days*86400000&&(n===null||days===n);
    if(!valid)return '<p class="sub">Independent '+esc(overviewPeriodLabel(p))+' estimates unavailable for the selected window.</p>';
    const count=k=>q[k==='revenue'?'revenue_days_observed':'fee_days_observed'];
    const amount=k=>Number.isSafeInteger(count(k))&&count(k)>0&&count(k)<=days?observedFeeAmount(q[k]):null;
    const provider=k=>n!==null&&g.market_data_coverage?.[k]?.last_day===day&&g[k+'_coverage_'+p]===n&&typeof g[k+'_'+p]==='number'&&Number.isFinite(g[k+'_'+p])&&g[k+'_'+p]>=0?g[k+'_'+p]:null;
    const rows=[['Trading fees','fees'],['Protocol revenue','revenue']];
    return '<h3>Independent vs DeFiLlama · '+esc(overviewPeriodLabel(p))+'</h3><p class="sub">'+esc(q.from_utc)+' to '+esc(day)+' (inclusive). '+(n===null?'Retained dated observations only; provider lifetime is not comparable. ':'')+'Observed days are not verified complete days.</p>'+referenceFinancialBlocks(rows.map(([label,k])=>[label,provider(k),amount(k),amount(k)===null?'Observed days unknown':count(k)+' / '+days+' observed days · not verified complete']))+feePeriodCoverage(q,days)+feePeriodRecovery(r,q,key,days)+'<p class="sub">Reference accounting only; ApeChain excluded. No verified protocol revenue, discrepancy or valuation multiple.</p>';
}
function independentRevenueHistory(r,day){
    const h=r?.reference_history;
    if(h?.status!=='observed_proxy_only')return '';
    const end=Date.parse(day),start=end-89*86400000;
    const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Date.parse(d)>=start&&Date.parse(d)<=end;
    const rows=arr(h.days).filter(x=>validDay(x?.day));
    const series=k=>rows.map(x=>[x.day,observedFeeAmount(x[k])]).filter(x=>x[1]!==null);
    const provider=k=>arr(a().market_history?.protocols?.['gains-network']?.[k]?.days).filter(x=>Array.isArray(x)&&validDay(x[0])&&typeof x[1]==='number'&&Number.isFinite(x[1])&&x[1]>=0);
    const coverage=rows.filter(x=>Number.isInteger(x.chains_with_revenue)&&x.chains_with_revenue>=0&&x.chains_with_revenue<=4);
    return '<h3>Independent financial history · 90 completed UTC days</h3><p class="sub">Partial reference estimates, not verified totals. ApeChain excluded. Coverage counts chains with an observed revenue amount, not complete chains; missing dates are not zero.</p>'+chartGroup(comparisonChart('Daily revenue · observed proxy vs reported',series('revenue'),provider('revenue'),'Our partial estimate','DeFiLlama','independent events and DeFiLlama',usd,compact,'linear'),comparisonChart('Daily fees · observed proxy vs reported',series('fees'),provider('fees'),'Our partial estimate','DeFiLlama','independent events and DeFiLlama',usd,compact,'linear'),chart('Chains with observed revenue (out of 4)',coverage,'chains_with_revenue',v=>fmt(v,0),'linear',86400000,false,4));
}
// Matched-date diagnostic only. Never promote these estimates into verified revenue or multiples.
function reconciliationGapDates(raw,from,to){
    if(!Array.isArray(raw))return '—';
    const dates=[...new Set(raw.filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=from&&d<to&&Number.isFinite(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d))].sort();
    return dates.length===0?(raw.length?'—':'None'):esc(dates.join(', '));
}
// A daily breakdown is optional on older snapshots. Reject the entire metric
// detail if its dates, amount types, counts or totals disagree with the summary.
function matchedFeeDailyRows(v,from,to,days){
    const n=v?.matched_days,raw=v?.matched_daily;
    if(!Number.isSafeInteger(n)||n<1||n>days||![v.provider_days,v.proxy_days].every(k=>Number.isSafeInteger(k)&&k>=n&&k<=days)||!Array.isArray(raw)||raw.length!==n)return null;
    const seen=new Set(),rows=[];
    for(const x of raw){
        const d=x?.day,a=observedFeeAmount(x?.provider_usd),b=observedFeeAmount(x?.proxy_usd);
        if(typeof d!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(d)||d<from||d>=to||!Number.isFinite(Date.parse(d))||new Date(Date.parse(d)).toISOString().slice(0,10)!==d||seen.has(d)||a===null||b===null)return null;
        seen.add(d);rows.push({day:d,provider:a,proxy:b});
    }
    const close=(a,b)=>a!==null&&Number.isFinite(b)&&Math.abs(a-b)<=Math.max(1e-8,Math.abs(a)*1e-12);
    if(!close(observedFeeAmount(v.provider_matched_usd),rows.reduce((n,x)=>n+x.provider,0))||!close(observedFeeAmount(v.proxy_matched_usd),rows.reduce((n,x)=>n+x.proxy,0)))return null;
    return rows.sort((a,b)=>b.day.localeCompare(a.day));
}
function matchedFeeDailyPanel(w,days){
    const groups=['fees','revenue'].map(k=>({name:k==='fees'?'Trading fees':'Protocol revenue',rows:matchedFeeDailyRows(w[k],w.from_utc,w.to_exclusive_utc,days)}));
    if(!groups.some(g=>g.rows))return '';
    return '<p class="sub">Individual matched dates only. A higher provider amount can reflect unindexed events or a different scope; a higher independent proxy can reflect allocation or scope differences. Neither is a verified missing payment.</p>'+groups.map(g=>'<h4>'+esc(g.name)+'</h4>'+(g.rows?table(['Date','Provider USD','Independent proxy USD','Comparison'],g.rows,x=>[esc(x.day),esc(observedFeeDisplay(x.provider)),esc(observedFeeDisplay(x.proxy)),x.provider>x.proxy?'Provider higher':x.provider<x.proxy?'Independent proxy higher':'Equal observed amounts']):'<p class="sub">Daily matched amounts unavailable.</p>')).join('');
}
function matchedFeeComparison(r,day,p){
    const spec={'1d':['day',1],'7d':['week',7],'30d':['month',30],'365d':['year',365],all:['all',null]}[p];
    const q=r?.date_matched_comparison;
    if(!spec||q?.status!=='date_matched_proxy_only'||q.protocol_revenue_complete!==false||q.verified_discrepancy_usd!==null||q.history_limit_days!==90)return '';
    const [key,requested]=spec,w=q.periods?.[key],end=Date.parse(day)+86400000,days=Math.min(requested??90,90);
    if(!Number.isFinite(end)||w?.requested_days!==requested||w.comparison_days!==days||q.to_exclusive_utc!==new Date(end).toISOString().slice(0,10)||w.to_exclusive_utc!==q.to_exclusive_utc||w.from_utc!==new Date(end-days*86400000).toISOString().slice(0,10))return '';
    const rows=['fees','revenue'].map(k=>{
        const v=w[k]||{},counts=[v.provider_days,v.proxy_days,v.matched_days];
        const valid=counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=days)&&counts[2]<=Math.min(counts[0],counts[1]);
        const dates=arr(v.proxy_above_provider_dates).filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>=w.from_utc&&d<w.to_exclusive_utc&&Number.isFinite(Date.parse(d)));
        const provider=valid&&counts[2]>0?observedFeeAmount(v.provider_matched_usd):null,proxy=valid&&counts[2]>0?observedFeeAmount(v.proxy_matched_usd):null;
        return {name:k==='fees'?'Trading fees':'Protocol revenue',provider,proxy,counts:valid?counts:null,dates:[...new Set(dates)],review:valid&&provider!==null&&proxy!==null&&v.status==='scope_review'&&dates.length>0&&dates.length<=counts[2]};
    });
    const review=rows.some(x=>x.review);
    return '<h3>Same-date reconciliation · '+esc(overviewPeriodLabel(p))+'</h3><p class="sub">'+esc(w.from_utc)+' to '+esc(day)+' · '+days+' calendar days searched. '+(requested===null||requested>90?'Limited to the last 90 completed days of public independent history; not the full selected period. ':'')+'Only dates with amounts from both sources enter these subtotals. Matched dates do not imply complete event coverage.</p>'+(review?'<p class="sub"><strong>Scope review required:</strong> independent partial proxy exceeds provider amount on at least one matched day. Not a verified discrepancy.</p>':'')+table(['Metric','Provider days','Independent days','Matched days','Provider · matched USD','Independent · matched USD','Matched date coverage','Review dates'],rows,x=>[esc(x.name),...(x.counts||[null,null,null]).map(n=>n===null?'—':esc(n+' / '+days)),esc(observedFeeDisplay(x.provider)),esc(observedFeeDisplay(x.proxy)),x.counts?pct(100*x.counts[2]/days):'—',x.review?esc(x.dates.join(', ')):'—'])+(rows.some((x,i)=>x.counts&&Array.isArray(w[['fees','revenue'][i]]?.matched_daily)&&x.counts[2]>0)?researchDetails('revenue/matched-daily','Matched daily amounts',()=>matchedFeeDailyPanel(w,days)):'')+researchDetails('revenue/reconciliation-gaps','Missing comparison dates',()=>table(['Metric','Provider only','Independent only','Missing from both'],['fees','revenue'],k=>[esc(k),...['provider_only_dates','proxy_only_dates','missing_both_dates'].map(f=>reconciliationGapDates(w[k]?.[f],w.from_utc,w.to_exclusive_utc))]))+'<p class="sub">Historical ABI, economic allocation and full chain coverage are unverified. These subtotals are not used in rankings or valuation multiples.</p>';
}
const FEE_COMPONENT_LABELS={governance:'Governance',vault:'Vault rewards',gns_otc:'GNS OTC',referral:'Referral',trigger:'Trigger',borrowing:'Borrowing'};
function feeComponentCounts(x,k){
    const c=x.component_coverage?.[k];
    return Number.isSafeInteger(c?.observed_events)&&Number.isSafeInteger(c?.valued_events)&&c.valued_events>=0&&c.observed_events>=c.valued_events?c:null;
}
function identityRecentCounts(q){
    const p=q?.queue_latest_day_processed,r=q?.queue_latest_day_resolved;
    return Number.isSafeInteger(p)&&Number.isSafeInteger(r)&&r>=0&&r<=p&&p<=q.queue_processed&&r<=q.queue_resolved?fmt(r,0)+' / '+fmt(p,0):'—';
}
function feeMappingThroughput(parsed){
    const results=[];
    for(const {name,q} of parsed){
        if(!q)continue;
        const {revenue_rows_selected:s,revenue_rows_processed:p,revenue_rows_resolved:r,queue_elapsed_ms:ms}=q;
        if(![s,p,r,ms].every(x=>Number.isSafeInteger(x)&&x>=0)||r>p||p>s||
            (s&&!q.queue_selected)||(p&&!q.queue_processed)||(r&&!q.queue_resolved))continue;
        results.push({name,s,p,r,ms});
    }
    if(!results.length)return '';
    return '<h4>Governance and OTC mapping throughput · latest pass</h4>'+
        table(['Network','Selected events','Processed','Mapping resolved','Unprocessed','Elapsed','Resolved / min'],results,
            x=>[esc(chain(x.name)),fmt(x.s,0),fmt(x.p,0),fmt(x.r,0),fmt(x.s-x.p,0),fmt(x.ms/1000,3)+' s',x.ms?fmt(x.r*60000/x.ms,1):'—'])+
        '<p class="sub">One collateral lookup can resolve multiple event rows. Counts cover only the selected batch. USD prices may still be missing. Rates reflect the duration of this pass.</p>';
}
function feeIdentityRecovery(rows){
    const keys=['queue_budget','queue_selected','queue_processed','queue_resolved','queue_unresolved_attempted','rpc_attempts'];
    const parsed=rows.map(x=>{
        const q=x.identity_recovery,v=keys.map(k=>q?.[k]);
        const [budget,selected,processed,resolved,unresolved,attempts]=v;
        return {...x,q:v.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=2000)&&budget>=1&&budget<=1000&&attempts<=budget&&resolved+unresolved<=processed&&processed<=selected&&selected<=2*budget?q:null};
    });
    if(!parsed.some(x=>x.q))return '';
    return '<h4>Identity recovery · latest run</h4>'+table(['Network','Processed / selected','Resolved','Still unresolved¹','RPC calls / budget','Latest day resolved / processed','Queue priority'],parsed,x=>[esc(chain(x.name)),...(x.q?[fmt(x.q.queue_processed,0)+' / '+fmt(x.q.queue_selected,0),fmt(x.q.queue_resolved,0),fmt(x.q.queue_unresolved_attempted,0),fmt(x.q.rpc_attempts,0)+' / '+fmt(x.q.queue_budget,0),identityRecentCounts(x.q),[0,1].includes(x.q.queue_recent_priority)?(x.q.queue_recent_priority?'Latest completed day':'Normal fairness'):'—']:['—','—','—','—','—','—'])])+'<p class="sub">Distinct block/index keys across both retained indexes, not fee events. ¹ Attempted but unresolved in this run. Hourly recovery prioritizes dated events from the latest completed UTC day in three of four scheduled UTC hour slots; the fourth keeps normal fair ordering. Day completeness is not implied.</p>'+feeMappingThroughput(parsed);
}
function feeIdentityReadDetails(rows){
    const keys=['multicall_enabled','configured_archive_preferred','multicall_requests','multicall_failures','multicall_resolved','multicall_valid_words','multicall_direct_candidates','direct_read_failed','direct_reverse_unresolved','direct_reverse_conflict','index_read_failed','decimals_read_failed','incomplete_candidate_set','archive_deferred'];
    const parsed=rows.map(x=>{
        const q=x.identity_read_details;
        return {...x,details:q&&keys.every(k=>Number.isSafeInteger(q[k])&&q[k]>=0&&q[k]<=20000)&&[0,1].includes(q.multicall_enabled)&&[0,1].includes(q.configured_archive_preferred)&&q.multicall_failures+q.multicall_resolved<=q.multicall_requests&&Number.isSafeInteger(x.identity_recovery?.rpc_attempts)&&q.multicall_requests<=x.identity_recovery.rpc_attempts?q:null};
    });
    if(!parsed.some(x=>x.details))return '';
    const cnt=(x,k)=>x.details?fmt(x.details[k],0):'—';
    return researchDetails('revenue/identity-reads','Collateral identity read diagnostics',
        table(['Network','Aggregate calls','Resolved without further reads','Failed aggregates','Archive preferred'],parsed,x=>[esc(chain(x.name)),cnt(x,'multicall_requests'),cnt(x,'multicall_resolved'),cnt(x,'multicall_failures'),x.details?(x.details.configured_archive_preferred?'Yes':'No'):'—'])+
        table(['Network','Direct read failures','Reverse unresolved / conflict','Index failures','Decimals failures','Incomplete candidate sets','Archive deferred'],parsed,x=>[esc(chain(x.name)),cnt(x,'direct_read_failed'),cnt(x,'direct_reverse_unresolved')+' / '+cnt(x,'direct_reverse_conflict'),cnt(x,'index_read_failed'),cnt(x,'decimals_read_failed'),cnt(x,'incomplete_candidate_set'),cnt(x,'archive_deferred')])+
        '<p class="sub">Latest retained worker pass only. A single aggregate call can read the direct accessor, reverse index and token decimals at the same historical block; unresolved subcalls fall back to ordinary reads within the same budget. Archive preferred means a configured endpoint was tried first, not that it succeeded. Counts are read attempts or distinct block/index keys, not individual fee events.</p>');
}
const historicalQuoteReasons={no_quote:'No quote returned',invalid_quote:'Invalid response',invalid_price:'Invalid price',invalid_timestamp:'Invalid timestamp',outside_target_window:'Outside request window',outside_event_window:'Outside receipt window',would_lose_coverage:'Would lose existing coverage',rate_limited:'Rate limited',access_denied:'Access denied',http_error:'HTTP error',transport_error:'Transport error',other_error:'Other error'};
function quoteRejectionSummary(q,expected){
    if(!q||typeof q!=='object'||Array.isArray(q)||!Number.isSafeInteger(expected)||expected<0)return '—';
    const entries=Object.entries(q);if(!entries.every(([k,v])=>Object.hasOwn(historicalQuoteReasons,k)&&Number.isSafeInteger(v)&&v>=0)||entries.reduce((n,[,v])=>n+v,0)!==expected)return '—';
    return expected===0?'None':esc(entries.filter(([,v])=>v>0).map(([k,v])=>historicalQuoteReasons[k]+': '+fmt(v,0)).join(' · '));
}
function historicalProviderSummary(q,expected=null,allowLegacy=false,allowOracle=false){
    const labels={defillama:'DefiLlama',coingecko:'CoinGecko',...(allowLegacy?{legacy_cache:'Legacy cache'}:{}),...(allowOracle?{chainlink_oracle:'Chainlink DAI/USD'}:{})};
    if(!q||typeof q!=='object'||Array.isArray(q))return '—';
    const pairs=Object.entries(q);if(!pairs.every(([k,v])=>Object.hasOwn(labels,k)&&Number.isSafeInteger(v)&&v>=0))return '—';
    const sum=pairs.reduce((n,[,v])=>n+v,0);if(!Number.isSafeInteger(sum)||(expected!==null&&(!Number.isSafeInteger(expected)||expected<0||sum!==expected)))return '—';
    return sum===0?'None':esc(pairs.filter(([,v])=>v>0).map(([k,v])=>labels[k]+': '+fmt(v,0)).join(' · '));
}
function feePriceRecovery(rows){
    const parsed=rows.filter(x=>x.price_recovery&&Number.isSafeInteger(x.price_recovery.requests)&&x.price_recovery.requests>=0&&x.price_recovery.requests<=100);
    if(!parsed.length)return '';
    const cnt=(q,k)=>Number.isSafeInteger(q[k])&&q[k]>=0?fmt(q[k],0):'—';
    return researchDetails('revenue/price-recovery','Historical quote recovery · latest worker pass',table(['Network','Requests','Providers','Chart-seeded keys','Retry deferred','Budget deferred','Rejections','Valued events by source'],parsed,x=>{const q=x.price_recovery, reasons=Object.fromEntries(Object.entries(q).filter(([k])=>Object.hasOwn(historicalQuoteReasons,k)));const providers=['defillama','coingecko'].some(k=>Object.hasOwn(q,k+'_requests'))?Object.fromEntries(['defillama','coingecko'].map(k=>[k,q[k+'_requests']??0])):null;return [esc(chain(x.name)),cnt(q,'requests'),historicalProviderSummary(providers,q.requests),cnt(q,'chart_seeded_keys'),cnt(q,'retry_deferred'),cnt(q,'budget_deferred'),quoteRejectionSummary(reasons,q.unavailable_or_invalid??0),historicalProviderSummary(x.price_provider_event_counts,null,true)];})+'<p class="sub">Distinct requested/deferred price keys across the retained fee component index, not events or just the latest day. Previously attempted missing keys may be retried after six hours. A CoinGecko contract chart can seed additional empty keys with actual timestamped reference prices. The source counts cover valued events across the retained index; they are not verified revenue.</p>');
}
function feeValuationDiagnostics(rows){
    if(!rows.some(x=>x.valuation_gaps||x.identity_recovery))return '';
    const count=v=>Number.isSafeInteger(v)&&v>=0?fmt(v,0):'—';
    const detail=rows.flatMap(x=>Object.keys(FEE_COMPONENT_LABELS).map(k=>({x,k,c:feeComponentCounts(x,k),g:x.valuation_gaps?.components?.[k]})));
    const gapValid=({c,g})=>c&&Number.isSafeInteger(g?.missing_mapping)&&Number.isSafeInteger(g?.missing_price)&&g.missing_mapping>=0&&g.missing_price>=0&&g.missing_mapping+g.missing_price===c.observed_events-c.valued_events;
    const governance=detail.filter(r=>r.k==='governance'), known=governance.filter(r=>r.c), gaps=governance.filter(gapValid);
    const sum=(xs,f)=>xs.length?xs.reduce((n,x)=>n+f(x),0):null;
    return '<h4>Fee recovery</h4>'+kpis(kpi('Governance events valued',count(sum(known,r=>r.c.valued_events))+' / '+count(sum(known,r=>r.c.observed_events)),known.length+'/4 chains with counts','Dated events only; undated events are excluded.'),kpi('Missing mapping',count(sum(gaps,r=>r.g.missing_mapping)),gaps.length+'/4 chains with diagnostics'),kpi('Missing price',count(sum(gaps,r=>r.g.missing_price)),gaps.length+'/4 chains with diagnostics'))+researchDetails('revenue/valuation-gaps','Recovery by chain and fee type',table(['Network','Fee type','Valued / dated','Missing mapping','Missing price'],detail,r=>[esc(chain(r.x.name)),esc(FEE_COMPONENT_LABELS[r.k]),r.c?esc(count(r.c.valued_events)+' / '+count(r.c.observed_events)):'—',gapValid(r)?count(r.g.missing_mapping):'—',gapValid(r)?count(r.g.missing_price):'—'])+table(['Network','Undated events · upper bound'],rows,x=>[esc(chain(x.name)),count(x.valuation_gaps?.undated_events_upper_bound)])+'<p class="sub">Undated counts cover all indexed fee signatures; do not add them to governance counts. Missing reasons are unknown.</p>'+feeIdentityRecovery(rows)+feeIdentityReadDetails(rows));
}
function feePeriodCoverage(q,days){
    const cov=q?.component_coverage,expected=days*4;
    if(!Number.isSafeInteger(expected)||expected<=0||cov?.expected_chain_days!==expected)return '';
    const rows=Object.entries(FEE_COMPONENT_LABELS).map(([k,label])=>({label,c:cov.components?.[k]}));
    const valid=c=>Number.isSafeInteger(c?.chain_days_with_amount)&&Number.isSafeInteger(c?.chain_days_complete_signatures)&&c.chain_days_complete_signatures>=0&&c.chain_days_with_amount>=c.chain_days_complete_signatures&&c.chain_days_with_amount<=expected;
    return researchDetails('revenue/period-coverage','Coverage by fee type',table(['Fee type','Chain-days with amount','Fully valued signature days'],rows,({label,c})=>[esc(label),valid(c)?esc(c.chain_days_with_amount+' / '+expected):'—',valid(c)?esc(c.chain_days_complete_signatures+' / '+expected):'—'])+'<p class="sub">Four core chains × calendar days. Complete supported signatures do not establish complete historical ABI or economic allocation.</p>');
}
// A chain-day has one first blocking stage; dated event counts are a separate basis.
const FEE_RECOVERY_BARRIERS=['no_daily_evidence','block_incomplete','timestamp_incomplete','valuation_incomplete','unknown_component','complete'];
function dailyRevenueRecoveryRows(source,observedAt,scope){
    const stamp=Date.parse(observedAt), end=Math.floor(stamp/86400000)*86400000;
    const start=activityDay(source?.from_utc), chains=['arbitrum','base','polygon','megaeth'];
    const fields=['dated_events','valued_events','missing_mapping','missing_price','unknown_reason'];
    if(!Number.isFinite(end)||start===null||activityDay(source?.to_exclusive_utc)!==end||start!==end-30*86400000||!Array.isArray(source?.rows)||source.rows.length>120)return null;
    const observed=new Map(), conflicts=new Set();
    const component=x=>{
        if(!FEE_RECOVERY_BARRIERS.slice(1).includes(x?.barrier))return false;
        const [dated,valued,mapping,price,unknown]=fields.map(k=>x[k]);
        if([dated,valued,mapping,price,unknown].every(n=>n===null))return !['complete','valuation_incomplete'].includes(x.barrier);
        return [dated,valued,mapping,price,unknown].every(activityCount)&&valued<=dated&&
            mapping+price+unknown===dated-valued&&(x.barrier!=='complete'||dated===valued)&&(x.barrier!=='valuation_incomplete'||dated>valued);
    };
    for(const row of source.rows){
        const day=activityDay(row?.day);
        if(day===null||day<start||day>=end||!chains.includes(row?.chain))continue;
        const id=row.chain+'/'+row.day, values=[row.components?.governance,row.components?.gns_otc];
        if(observed.has(id)||!values.every(component)){conflicts.add(id);continue;}
        observed.set(id,{values,backlog:row.mapping_backlog});
    }
    const rows=[];
    for(const name of chains.filter(n=>scope==='all'||scope===n)){
        for(let stamp=end-86400000;stamp>=start;stamp-=86400000){
            const day=new Date(stamp).toISOString().slice(0,10),id=name+'/'+day;
            const evidence=conflicts.has(id)?null:observed.get(id);
            const values=evidence?.values||[];
            const withCounts=values.filter(x=>x.dated_events!==null);
            const sums=withCounts.map(x=>fields.map(k=>x[k])).reduce((a,b)=>a.map((v,i)=>v+b[i]),fields.map(()=>0));
            const available=withCounts.length>0&&sums.every(activityCount);
            const blockers=[...new Set(values.map(x=>x.barrier).filter(x=>x!=='complete'))];
            rows.push({day,name,blockers,problem:conflicts.has(id),covered:values.length>0,counted:available?withCounts.length:0,
                totals:available?Object.fromEntries(fields.map((f,i)=>[f,sums[i]])):null,backlog:evidence?.backlog});
        }
    }
    return rows;
}
function collateralBacklogPanel(rows){
    const accepted=[];
    let omitted=0;
    for(const r of rows){
        const q=r.backlog;
        if(!Array.isArray(q?.indexes)||q.indexes.length<1||q.indexes.length>8||!activityCount(q.omitted_events)||!activityCount(r.totals?.missing_mapping))continue;
        const indexes=new Set();
        const valid=q.indexes.every(x=>{
            if(!x||!(x.collateral_index===null||activityCount(x.collateral_index)&&x.collateral_index<=255)||indexes.has(x.collateral_index))return false;
            indexes.add(x.collateral_index);
            const n=x.missing_events, b=x.blocked_events, k=x.lookup_keys;
            return [n,b,k].every(activityCount)&&n>0&&b<=n&&k<=n-b&&Boolean(k)===(n>b)&&(x.collateral_index||b===n);
        });
        if(!valid||q.indexes.reduce((n,x)=>n+x.missing_events,q.omitted_events)!==r.totals.missing_mapping)continue;
        omitted+=q.omitted_events;
        accepted.push(...q.indexes.map(x=>({...x,day:r.day,name:r.name})));
    }
    if(!accepted.length)return '';
    const recoverable=x=>x.missing_events-x.blocked_events;
    accepted.sort((a,b)=>recoverable(b)-recoverable(a)||b.lookup_keys-a.lookup_keys||b.day.localeCompare(a.day)||a.name.localeCompare(b.name));
    return researchDetails('revenue/collateral-backlog','Collateral mapping backlog by index',()=>
        '<p class="sub">A lookup is one historical block and collateral index. The same lookup can resolve several dated fee events. Blocked events require reviewing the configured mapping or index. Ranked by events eligible for lookup.</p>'+
        table(['UTC date','Network','Collateral index','Missing events','Distinct lookup keys','Blocked events'],accepted.slice(0,40),x=>[
            esc(x.day),esc(chain(x.name)),x.collateral_index===null?'Unknown':fmt(x.collateral_index,0),fmt(x.missing_events,0),fmt(x.lookup_keys,0),fmt(x.blocked_events,0)])+
        (accepted.length>40||omitted?'<p class="sub">'+fmt(Math.min(accepted.length,40),0)+' / '+fmt(accepted.length,0)+' published index groups shown. Eight groups can be published per chain-day.'+(omitted?' '+fmt(omitted,0)+' events belong to smaller unpublished groups.':'')+'</p>':''));
}
function dailyRevenueRecoveryPanel(source){
    const rows=dailyRevenueRecoveryRows(source,data.observed_at,selectedChain);
    if(!rows?.length)return '';
    const labels={block_incomplete:'Block coverage',timestamp_incomplete:'Timestamp coverage',
        valuation_incomplete:'Valuation',unknown_component:'Component evidence'};
    const complete=rows.filter(r=>r.covered&&!r.blockers.length).length;
    const gaps=rows.filter(r=>!r.covered||r.blockers.length).sort((a,b)=>
        (b.totals?.missing_mapping??-1)-(a.totals?.missing_mapping??-1)||
        (b.totals?.missing_price??-1)-(a.totals?.missing_price??-1)||b.day.localeCompare(a.day)||a.name.localeCompare(b.name));
    const count=x=>x==null?'—':fmt(x,0);
    const renderRows=items=>table(['UTC date','Network','Valued / dated','Missing mapping','Missing price','Unknown reason','First blocker by fee type'],items,r=>[
        esc(r.day),esc(chain(r.name)),r.totals?count(r.totals.valued_events)+' / '+count(r.totals.dated_events)+' · '+r.counted+'/2 fee types':'—',
        count(r.totals?.missing_mapping),count(r.totals?.missing_price),count(r.totals?.unknown_reason),
        esc(r.problem?'Conflicting or invalid evidence':r.covered?r.blockers.map(k=>labels[k]).join(' · '):'No daily evidence')]);
    return panel('Daily revenue recovery gaps','Latest 30 completed UTC days · governance and GNS OTC events. Ranked by observed missing mappings, then missing prices.',
        '<p class="sub">'+complete+' / '+rows.length+' chain-days have complete dated and valued evidence for both supported fee types. The table shows dated event counts.</p>'+
        (gaps.length?renderRows(gaps.slice(0,20)):'<p class="sub">All selected chain-days have complete evidence for the supported fee types.</p>')+
        (gaps.length>20?researchDetails('revenue/daily-gap-rest','More daily gaps · '+(gaps.length-20)+' chain-days',()=>renderRows(gaps.slice(20))):'')+
        collateralBacklogPanel(rows));
}
function feeRecoveryPeriodRows(r,q,key,days){
    const source=r?.recovery_periods,p=source?.periods?.[key],names=['arbitrum','base','polygon','megaeth'];
    if(source?.status!=='observed_recovery_only'||!Number.isSafeInteger(days)||days<=0||p?.calendar_days!==days||p.from_utc!==q?.from_utc||p.to_exclusive_utc!==q?.to_exclusive_utc)return null;
    const safe=n=>Number.isSafeInteger(n)&&n>=0;
    const rows=[];
    for(const name of names)for(const [kind,label] of Object.entries(FEE_COMPONENT_LABELS)){
        const x=p.chains?.[name]?.[kind],b=x?.barriers;
        if(!b||!FEE_RECOVERY_BARRIERS.every(k=>safe(b[k])&&b[k]<=days)||FEE_RECOVERY_BARRIERS.reduce((sum,k)=>sum+b[k],0)!==days||!safe(x.count_days)||x.count_days>days-b.no_daily_evidence||x.count_days<b.complete+b.valuation_incomplete)return null;
        const counts=['dated_events','valued_events','missing_mapping','missing_price','unknown_reason'].map(k=>x[k]);
        const available=x.count_days>0&&counts.every(safe)&&counts[1]<=counts[0]&&counts[2]<=counts[0]&&counts[3]<=counts[0]&&counts[4]<=counts[0]&&counts[2]+counts[3]+counts[4]===counts[0]-counts[1];
        if(!available&&!counts.every(v=>v===null))return null;
        rows.push({name,kind,label,b,x,available});
    }
    return rows;
}
function feePeriodRecovery(r,q,key,days){
    const rows=feeRecoveryPeriodRows(r,q,key,days);if(!rows)return '';
    const count=v=>v===null?'—':fmt(v,0);
    const subset=rows.filter(x=>x.kind==='governance'||x.kind==='gns_otc');
    const total=(xs,f)=>{const n=xs.reduce((a,x)=>a+f(x),0);return Number.isSafeInteger(n)?n:null;};
    const summary=['governance','gns_otc'].map(k=>{const xs=subset.filter(x=>x.kind===k),valid=xs.filter(x=>x.available);return {label:FEE_COMPONENT_LABELS[k],complete:total(xs,x=>x.b.complete),counts:valid.length?['valued_events','dated_events','missing_mapping','missing_price','unknown_reason'].map(f=>total(valid,x=>x.x[f])):null,days:total(valid,x=>x.x.count_days)};});
    const eventPair=(v,d)=>v===null||d===null?'—':count(v)+' / '+count(d);
    return researchDetails('revenue/period-recovery','Recovery blockers for selected period',()=>'<h4>Revenue-proxy components</h4>'+table(['Fee type','Complete signature chain-days','Valued / dated events','Missing mapping','Missing price','Unknown reason','Chain-days with usable counts'],summary,x=>[esc(x.label),count(x.complete)+' / '+fmt(days*4,0),x.counts?eventPair(x.counts[0],x.counts[1]):'—',...([2,3,4].map(i=>count(x.counts?.[i]??null))),count(x.days)+' / '+fmt(days*4,0)])+'<p class="sub">Dated retained events only. Counts exclude undated and unobserved events; missing price/mapping counts are not dollar values. An unknown reason is not assumed to be a missing mapping or price.</p><h4>First blocking stage by network and fee type</h4>'+table(['Network','Fee type','No daily evidence','Block coverage','Timestamp coverage','Valuation','Unknown component','Complete'],rows,x=>[esc(chain(x.name)),esc(x.label),...FEE_RECOVERY_BARRIERS.map(k=>count(x.b[k]))])+'<p class="sub">Exactly one stage per chain-day, in upstream dependency order. Each row partitions '+fmt(days,0)+' completed calendar days. Complete means supported-signature evidence only, not verified historical ABI or economic allocation.</p><h4>Dated-event valuation gaps by network and fee type</h4>'+table(['Network','Fee type','Days with counts','Valued / dated','Missing mapping','Missing price','Unknown reason'],rows,({name,label,x,available})=>[esc(chain(name)),esc(label),count(x.count_days)+' / '+fmt(days,0),available?eventPair(x.valued_events,x.dated_events):'—',...['missing_mapping','missing_price','unknown_reason'].map(k=>available?count(x[k]):'—')])+'<p class="sub">No independent proxy is promoted to a valuation multiple. Historical provider coverage and verified allocation remain separate requirements.</p>');
}
function hourlyRevenueCheckpointNote(r){
    const q=r?.hourly_checkpoint, allowed=['arbitrum','base','polygon','megaeth'];
    if(!q||!Array.isArray(q.requested_chains)||!Array.isArray(q.completed_chains)||!q.completed_chains.length||new Set(q.requested_chains).size!==q.requested_chains.length||q.requested_chains.some(n=>!allowed.includes(n))||q.completed_chains.some((n,i)=>n!==q.requested_chains[i])||!Number.isFinite(Date.parse(q.snapshot_at))||!Number.isFinite(Date.parse(q.generated_at))||Date.parse(q.generated_at)<Date.parse(q.snapshot_at))return '';
    const partial=r.report_basis==='single_cycle_checkpoint';
    return '<p class="sub"><strong>'+ (partial?'Single-cycle checkpoint used':'Full worker report used')+'</strong> · '+esc(q.completed_chains.length+' / '+q.requested_chains.length+' chain passes finished in the checkpoint')+' · '+esc(dt(q.snapshot_at))+'. '+esc(q.completed_chains.map(chain).join(', '))+'. Finished passes do not establish complete event coverage; unprocessed chains are unknown.</p>';
}
function independentRevenuePanel(p=valuationPeriod){
    const r=a().independent_revenue, day=revenueReliability(gains(),data.observed_at).day;
    if(r?.status!=='observed_only'||r.day_utc!==day)return '<p class="sub">Independent fee observations unavailable for this completed UTC day. No verified protocol revenue or discrepancy.</p>';
    const kinds=['governance','vault','gns_otc','referral','trigger','borrowing'];
    const rows=['arbitrum','base','polygon','megaeth'].map(c=>({name:c,...r.chains?.[c]}));
    const summary=observedGovernanceSummary(rows);
    return hourlyRevenueCheckpointNote(r)+(p==='1d'&&!r.reference_periods?referenceRevenueComparison(r,gains(),day):referencePeriodComparison(r,gains(),day,p))+researchDetails('revenue/matched','Same-date reconciliation and scope checks',()=>matchedFeeComparison(r,day,p))+researchDetails('revenue/recovery','Fee recovery diagnostics',()=>feeValuationDiagnostics(rows)+feePriceRecovery(rows))+researchDetails('revenue/history','Historical comparison charts (90 completed UTC days)',()=>independentRevenueHistory(r,day))+researchDetails('revenue/latest-day','Latest completed day · '+esc(day),()=>'<h3>Latest completed day · '+esc(day)+'</h3>'+kpis(kpi('Our observed governance fees',observedFeeDisplay(summary.subtotal),summary.chains+'/4 chains with USD observations · partial estimate','Sum of historically USD-valued governance charge events across chains. Not total protocol revenue.'),kpi('Our verified protocol revenue','—','Historical allocation unverified'))+'<p class="sub">Independent observed fee components · '+esc(day)+' UTC · historical USD estimates · not additive. Missing values are unknown. Historical ABI and allocation completeness unverified. ApeChain excluded.</p>'+'<h4>Observed governance fees by chain</h4>'+bars(rows.map(x=>[chain(x.name)+' · '+observedGovernanceCoverage(x)+' valued / dated',observedFeeAmount(x.observed_components_usd?.governance)]),observedFeeDisplay)+researchDetails('revenue/fee-evidence','Fee components and coverage by chain',table(['Chain','Governance','Vault rewards','GNS OTC','Referral','Trigger','Borrowing','Governance events valued / dated','Block coverage','Signature coverage','Index match'],rows,x=>[esc(chain(x.name)),...kinds.map(k=>esc(observedFeeDisplay(observedFeeAmount(x.observed_components_usd?.[k])))),esc(observedGovernanceCoverage(x)),esc(x.block_coverage||'unknown'),esc(x.signature_coverage||'unknown'),esc(x.allocation_status||'unknown')]))+'<p class="sub">No verified protocol revenue or discrepancy. Worker observation: '+esc(dt(r.generated_at))+'</p>');
}
function revenueReliabilityPanel(g,p=valuationPeriod){
    const r=revenueReliability(g,data.observed_at);
    return '<section class="panel revenue-reliability"><h2>Revenue review</h2><p class="sub"><strong>'+ (r.review?'Revenue · review required':'Revenue · provider reported')+'</strong></p><p>DeFiLlama figures are not independently verified. '+(r.day?'Latest completed UTC day: '+esc(r.day)+'. ':'')+(r.flags.length?esc(r.flags.join(' · '))+'. ':'')+'</p>'+(r.sharp?'<p>Daily valuation multiples and peer ranking are withheld for review; raw provider figures remain visible.</p>':'')+independentRevenuePanel(p)+focusedRevenueRecoveryPanel(a().independent_revenue?.focused_recovery)+'</section>';
}
function focusedRevenueRecoveryPanel(evidence){
    const count=x=>Number.isSafeInteger(x)&&x>=0;
    const chains=['arbitrum','base','polygon','megaeth'];
    const rows=arr(evidence).filter(x=>{
        const q=x?.queue, from=activityDay(x?.from_utc), end=activityDay(x?.to_exclusive_utc);
        return chains.includes(x?.chain)&&from!==null&&end!==null&&end>from&&end-from<=30*86400000&&Number.isFinite(Date.parse(x.generated_at))&&q&&
            ['queue_processed','queue_resolved','queue_unresolved_attempted','rpc_attempts','queue_budget'].every(k=>count(q[k]))&&
            q.queue_budget>0&&q.queue_budget<=2000&&q.rpc_attempts<=q.queue_budget&&q.queue_resolved+q.queue_unresolved_attempted<=q.queue_processed&&q.queue_processed<=2*q.queue_budget;
    });
    if(!rows.length)return '';
    const days=(q,max)=>count(q.queue_utc_days_processed)&&count(q.queue_utc_days_selected)&&q.queue_utc_days_processed<=Math.min(q.queue_utc_days_selected,q.queue_processed)&&q.queue_utc_days_selected<=max
        ?fmt(q.queue_utc_days_processed,0)+' / '+fmt(q.queue_utc_days_selected,0):'—';
    return researchDetails('revenue/focused-recovery','Focused collateral recovery',()=>table(['Network','UTC dates · end exclusive','Collateral index','Resolved / processed keys','Fee events mapped','Attempted, unresolved','RPC calls / budget','UTC days processed / selected','Completed'],rows,x=>{
        const q=x.queue;
        return [esc(chain(x.chain)),esc(x.from_utc+' – '+x.to_exclusive_utc),count(x.collateral_index)&&x.collateral_index>=1&&x.collateral_index<=255?fmt(x.collateral_index,0):'All',
            fmt(q.queue_resolved,0)+' / '+fmt(q.queue_processed,0),count(q.revenue_rows_resolved)?fmt(q.revenue_rows_resolved,0):'—',fmt(q.queue_unresolved_attempted,0),
            fmt(q.rpc_attempts,0)+' / '+fmt(q.queue_budget,0),days(q,(Date.parse(x.to_exclusive_utc)-Date.parse(x.from_utc))/86400000),
            esc(dt(x.generated_at))];
    })+'<p class="sub">Latest retained focused passes. The accounting totals use the all-chain publication. Resolved collateral keys may still need historical prices.</p>');
}
function revenueMultipleUnderReview(r,p){return r.protocol==='gains-network'&&p==='1d'&&revenueReliability(r,data.observed_at).sharp;}
// A closed calendar window can be incomplete shortly after midnight UTC.
// Keep older, date-labelled references separate from the selected-period totals.
function overviewFinancialAvailability(g,p,f){
    const days=overviewPeriodDays(p),end=Date.parse(String(data.observed_at||'').slice(0,10)+'T00:00:00Z'),day=86400000;
    if(!days||!Number.isFinite(end))return [];
    const date=t=>new Date(t).toISOString().slice(0,10),history=a().market_history||{},own=history.protocols?.['gains-network']||{},ocb=a().free_volume_history||{};
    const series=(rows,cutoff)=>{
        const map=new Map(),bad=new Set(),limit=Date.parse(String(cutoff||'').slice(0,10)+'T00:00:00Z');
        if(!Number.isFinite(limit))return map;
        for(const row of arr(rows)){
            if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row[0]))continue;
            const t=Date.parse(row[0]+'T00:00:00Z'),v=row[1];
            if(!Number.isFinite(t)||date(t)!==row[0]||t>=Math.min(limit,end))continue;
            if(typeof v!=='number'||!Number.isFinite(v)||v<0||(map.has(t)&&map.get(t)!==v))bad.add(t);
            else map.set(t,v);
        }
        for(const t of bad)map.delete(t);
        return map;
    };
    const window=(map,stop)=>{let count=0,total=0,missingDates=[];for(let t=stop-days*day;t<stop;t+=day)if(map.has(t)){count++;total+=map.get(t);}else missingDates.push(date(t));return {count,total,missingDates};};
    const fields=[['volume','Trading volume','OpenChainBench',ocb.venues?.gains?.days,ocb.end_exclusive_utc],['fees','Trading fees','DeFiLlama',own.fees?.days,history.end_exclusive_utc],['revenue','Protocol revenue','DeFiLlama',own.revenue?.days,history.end_exclusive_utc]];
    return fields.filter(([key])=>f[key]===null).map(([key,label,source,rows,cutoff])=>{
        const map=series(rows,cutoff),current=window(map,end),reported=num(g[key+'_coverage_'+p]);
        // For volume the alternative series is distinct from the adapter coverage.
        const aligned=String(data.window_utc?.[1]||data.observed_at||'').slice(0,10)===date(end);
        const count=key!=='volume'&&aligned&&Number.isInteger(reported)&&reported>=0&&reported<=days?reported:map.size?current.count:null;
        let reference=null;
        for(let shift=1;shift<=30;shift++){
            const stop=end-shift*day,w=window(map,stop);
            if(w.count===days&&Number.isFinite(w.total)){reference={from:date(stop-days*day),to:date(stop-day),value:w.total};break;}
        }
        const last=g.market_data_coverage?.[key]?.last_day;
        const latest=map.size?date(Math.max(...map.keys())):key!=='volume'&&typeof last==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(last)&&Date.parse(last)<end&&date(Date.parse(last))===last?last:null;
        // A partial subtotal is presentation-only: never promote it to a period total.
        const partial=current.count>0&&current.count<days&&Number.isFinite(current.total)&&(count===null||count===current.count)?{value:current.total,count:current.count}:null;
        return {key,label,source,count,days,latest,reference,partial,missingDates:map.size&&(count===null||count===current.count)?current.missingDates:[]};
    });
}
function overviewFinancialAvailabilityPanel(rows){
    if(!rows.length)return '';
    const refs=rows.filter(r=>r.reference);
    return '<div class="overview-financial-availability"><p class="sub"><strong>Selected period unavailable or incomplete.</strong> '+rows.map(r=>esc(r.label+': '+(r.count===null?'coverage unavailable':r.count+'/'+r.days+' days')+(r.latest?' · last retained '+r.latest:'')+(r.missingDates.length?' · missing '+r.missingDates.slice(0,3).join(', ')+(r.missingDates.length>3?' +'+(r.missingDates.length-3)+' more':''):''))).join(' · ')+'</p>'+(refs.length?'<p class="sub"><strong>Previous complete periods · reference only</strong> (not the selected reporting period)</p>'+table(['Metric','Completed dates','Reported value','Source'],refs,r=>[esc(r.label),esc(r.reference.from+' – '+r.reference.to),compact(r.reference.value),esc(r.source)]):'')+'</div>';
}
function revenueWindowReference(g,p){
    const days=overviewPeriodDays(p),cap=num(g.market_cap);
    if(!days||!(cap>0)||g.valuation_scope_eligible===false||revenueMultipleUnderReview(g,p))return '';
    const r=overviewFinancialAvailability(g,p,{volume:0,fees:0,revenue:overviewFinancialPeriod(g,p).revenue}).find(x=>x.key==='revenue');
    if(!r)return '';
    const ref=r.reference, ratio=ref?.value>0?cap/(ref.value*365/days):null;
    return '<p class="sub"><strong>P / revenue unavailable for selected period.</strong> '+esc(r.count===null?'Revenue coverage unknown':r.count+'/'+days+' revenue days')+(r.latest?' · last retained '+esc(r.latest):'')+(r.missingDates.length?' · missing '+esc(r.missingDates.slice(0,7).join(', ')+(r.missingDates.length>7?' +'+(r.missingDates.length-7)+' more':'')):'')+'.'+(ratio!==null&&Number.isFinite(ratio)?' <strong>Previous complete '+days+'-day reference: '+esc(mul(ratio))+'</strong> ('+esc(ref.from+' – '+ref.to)+', current market cap / annualized historical revenue; not the selected period).':'')+'</p>';
}
function proxyBreakdown(q,days){
    const networks=['arbitrum','base','polygon','megaeth'],source=q?.proxy_by_chain;
    if(!source||Object.keys(source).length!==4)return null;
    const rows=networks.map(name=>({name,...source[name]}));
    for(const [kind,total,count] of [['revenue',q.revenue,q.revenue_days_observed],['fee',q.fees,q.fee_days_observed]]){
        const values=rows.map(r=>r[kind]);
        if(values.some(v=>!v||!Number.isSafeInteger(v.observed_days)||!Number.isSafeInteger(v.fully_valued_days)||
            v.fully_valued_days<0||v.fully_valued_days>v.observed_days||v.observed_days>Math.min(days,count)||
            (v.observed_days===0?v.usd!==null:observedFeeAmount(v.usd)===null)))return null;
        const present=values.filter(v=>v.observed_days>0);
        const sum=dexEventAmount(present,'usd');
        if(!present.length?(total!==null||count!==0):(!sum||observedFeeAmount(total)===null||
            dexEventAmountCompare(sum,total)!==0||present.reduce((n,v)=>n+v.observed_days,0)<count))return null;
    }
    return rows;
}
function proxyNetworkTable(w){
    if(!w.networks)return '';
    const cell=x=>observedFeeDisplay(observedFeeAmount(x.usd));
    const coverage=x=>x.observed_days+' / '+x.fully_valued_days+' / '+w.days;
    return table(['Network','Revenue proxy','Days with amounts / fully valued / expected','Fee proxy','Days with amounts / fully valued / expected'],
        w.networks,r=>[esc(chain(r.name)),cell(r.revenue),coverage(r.revenue),cell(r.fee),coverage(r.fee)])+
        '<p class="sub">A fully valued day requires complete blocks, timestamps and valuation for every supported component of that proxy on the same network and date. Allocation remains unverified.</p>';
}
function overviewOwnRevenue(p){
    const days=overviewPeriodDays(p),key=({'1d':'day','7d':'week','30d':'month','365d':'year'})[p],r=a().independent_revenue;
    const end=Date.parse(String(data.observed_at||'').slice(0,10)+'T00:00:00Z');
    if(!days||!Number.isFinite(end)||r?.status!=='observed_only'||r.day_utc!==new Date(end-86400000).toISOString().slice(0,10))return null;
    const q=r.reference_periods?.periods?.[key],c=q?.component_coverage;
    if(q?.status!=='observed_proxy_only'||q.protocol_revenue_complete!==false||q.protocol_revenue_usd!==null||q.calendar_days!==days||q.from_utc!==new Date(end-days*86400000).toISOString().slice(0,10)||q.to_exclusive_utc!==new Date(end).toISOString().slice(0,10)||c?.expected_chain_days!==days*4)return null;
    const count=q.revenue_days_observed,feeCount=q.fee_days_observed;
    const validCount=n=>Number.isSafeInteger(n)&&n>=0&&n<=days;
    if(!validCount(count)||!validCount(feeCount))return null;
    const coverage=k=>{const x=c.components?.[k],v=x?.chain_days_with_amount,n=x?.chain_days_complete_signatures;return Number.isSafeInteger(v)&&Number.isSafeInteger(n)&&0<=n&&n<=v&&v<=days*4?{v,n}:null;};
    return {days,count,feeCount,networks:proxyBreakdown(q,days),revenue:count?observedFeeAmount(q.revenue):null,fees:feeCount?observedFeeAmount(q.fees):null,governance:coverage('governance'),otc:coverage('gns_otc'),components:['governance','vault','gns_otc','referral','trigger','borrowing'].map(k=>({key:k,...(coverage(k)||{v:null,n:null})})),expected:days*4};
}
function revenueEventProgress(p){
    const key=({'1d':'day','7d':'week','30d':'month','365d':'year'})[p],days=overviewPeriodDays(p);
    const r=a().independent_revenue,q=r?.valuation_queue?.[key],ref=r?.reference_periods?.periods?.[key];
    if(!key||!q||!ref||!overviewOwnRevenue(p)||q.from_utc!==ref.from_utc||q.to_exclusive_utc!==ref.to_exclusive_utc)return null;
    const rows=arr(q.rows),seen=new Set(),counts=['dated_events','valued_events','missing_mapping','missing_price','unknown_reason'];
    if(rows.length!==8)return null;
    let valued=0,dated=0,covered=0;
    for(const x of rows){
        if(!['arbitrum','base','polygon','megaeth'].includes(x?.chain)||!['governance','gns_otc'].includes(x.kind))return null;
        const id=x.chain+'/'+x.kind;
        if(seen.has(id)||!Number.isSafeInteger(x.count_days)||x.count_days<0||x.count_days>days)return null;
        seen.add(id);
        if(counts.every(k=>x[k]===null))continue;
        if(!x.count_days||!counts.every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)||
            x.valued_events+x.missing_mapping+x.missing_price+x.unknown_reason!==x.dated_events)return null;
        covered+=x.count_days;
        dated+=x.dated_events;
        valued+=x.valued_events;
    }
    if(!covered||!Number.isSafeInteger(dated))return null;
    return {rows,valued,dated,covered,expected:days*8};
}
function revenueEventPanel(p){
    const v=revenueEventProgress(p);if(!v)return '';
    const n=x=>x===null?'—':fmt(x,0);
    const label='Revenue events · '+n(v.valued)+' of '+n(v.dated)+' dated events valued · '+n(v.dated-v.valued)+' unvalued';
    return researchDetails('overview/revenue-events',label,()=>'<p class="sub">Counts available for '+v.covered+' of '+v.expected+' daily chain and fee combinations. Undated events are excluded. Event counts do not measure the share of dollars recovered.</p>'+
        table(['Chain','Fee','Days counted','Dated','Valued','Missing collateral mapping','Missing price','Other gaps'],v.rows,x=>[esc(chain(x.chain)),x.kind==='governance'?'Governance':'GNS OTC',n(x.count_days),n(x.dated_events),n(x.valued_events),n(x.missing_mapping),n(x.missing_price),n(x.unknown_reason)]));
}
function governanceAccrual(p){
    const w=a().vault_reward_periods?.[p],rows=arr(w?.rows);
    if(!rows.length||w.to_utc!==data.observed_at||!(Date.parse(w.from_utc)<Date.parse(w.to_utc)))return null;
    const valid=rows.filter(x=>x?.from_utc===w.from_utc&&x.to_utc===w.to_utc&&
        [x.implied_gov_accrual_units,x.indexed_claim_event_units].every(v=>typeof v==='string'&&/^\d+(?:\.\d+)?(?:E[+-]?\d+)?$/i.test(v)&&Number.isFinite(Number(v)))&&
        Number.isFinite(x.implied_gov_accrual_current_mark_usd)&&x.implied_gov_accrual_current_mark_usd>=0);
    const total=valid.reduce((sum,x)=>sum+x.implied_gov_accrual_current_mark_usd,0);
    const full=valid.length===w.vault_count&&rows.length===w.vault_count&&w.fee_covered===w.vault_count&&
        w.vault_count===arr(data.vaults).length&&new Set(valid.map(x=>x.chain+'/'+x.vault)).size===rows.length&&
        Number.isFinite(w.fee_accrual_usd)&&Math.abs(total-w.fee_accrual_usd)<0.005;
    return {w,valid,total:full?total:null};
}
function bridgeUnits(x){return typeof x==='string'&&/^-?\d+(?:\.\d+)?(?:E[+-]?\d+)?$/i.test(x)?esc(x):'—';}
function governancePeriodReconciliation(period,accrual){
    const window=a().independent_revenue?.governance_reconciliation_periods?.[period];
    if(!window||window.to_utc!==data.observed_at||
        !(Date.parse(window.from_utc)<Date.parse(window.to_utc))||
        (accrual&&window.from_utc!==accrual.w.from_utc))return null;
    const rows=arr(window.rows);
    const identities=new Set();
    const statuses=['matched','difference','uncovered','event_limit','missing_snapshot_evidence'];
    const signed=v=>typeof v==='string'&&v.length<=120&&/^-?\d+(?:\.\d+)?$/.test(v);
    if(!rows.length)return null;
    for(const row of rows){
        if(!row||typeof row.chain!=='string'||typeof row.vault!=='string'||!statuses.includes(row.status))return null;
        const id=JSON.stringify([row.chain,row.vault]);
        if(identities.has(id))return null;
        identities.add(id);
        if(['matched','difference'].includes(row.status)){
            if(![row.pending_change,row.claimed,row.charged,row.residual].every(signed)||
                row.claimed.startsWith('-')||row.charged.startsWith('-')||
                (row.status==='matched')!==/^-?0+(?:\.0+)?$/.test(row.residual))return null;
        }
    }
    return window;
}
function matchedGovernanceMarks(window,accrual){
    if(!accrual||accrual.w.from_utc!==window.from_utc||accrual.w.to_utc!==window.to_utc)return null;
    const marks=new Map();
    for(const row of window.rows){
        if(row.status!=='matched')continue;
        const found=accrual.valid.filter(item=>item.chain===row.chain&&item.vault===row.vault&&
            item.from_block===row.from_block&&item.to_block===row.to_block);
        if(found.length!==1)continue;
        const [item]=found;
        if(exactVaultDelta(item.implied_gov_accrual_units,row.charged)==='0'&&
            exactVaultDelta(item.indexed_claim_event_units,row.claimed)==='0'){
            marks.set(JSON.stringify([row.chain,row.vault]),item.implied_gov_accrual_current_mark_usd);
        }
    }
    const total=[...marks.values()].reduce((sum,value)=>sum+value,0);
    return marks.size&&Number.isFinite(total)?{marks,total,overall:accrual.total}:null;
}
function governanceMissingBlocks(row){
    const from=row.required_from,to=row.required_to;
    const valid=(a,b)=>[a,b].every(Number.isSafeInteger)&&a>=0&&a<=b;
    if(!valid(from,to))return null;
    if(row.status==='index_missing')return [[from,to]];
    if(!['block_gap','covered'].includes(row.status)||!valid(row.indexed_from,row.indexed_to))return null;
    const first=Math.max(from,row.indexed_from),last=Math.min(to,row.indexed_to);
    if(first>last)return [[from,to]];
    const missing=[];
    if(first>from)missing.push([from,first-1]);
    if(last<to)missing.push([last+1,to]);
    return missing;
}
function governanceIndexCoverage(window){
    const display={covered:'Indexed interval covers request',block_gap:'Missing indexed blocks',
        index_missing:'Index unavailable',scope_mismatch:'Index scope differs',anchor_mismatch:'Closing block hash differs',
        missing_snapshot_evidence:'Comparable snapshot unavailable'};
    const range=(from,to)=>[from,to].every(n=>Number.isSafeInteger(n)&&n>=0)&&from<=to?
        fmt(from,0)+'–'+fmt(to,0):'—';
    const rows=[...new Set(window.rows.map(r=>r.chain))].flatMap(chain=>{
        const item=window.index_coverage?.[chain];
        return item&&Object.hasOwn(display,item.status)?[{chain,...item}]:[];
    });
    if(!rows.length)return '';
    return table(['Network','Required blocks','Indexed blocks','Missing blocks','Missing ranges','Availability'],rows,row=>{
        const missing=governanceMissingBlocks(row);
        const count=missing?.reduce((sum,[from,to])=>sum+to-from+1,0);
        return [esc(chain(row.chain)),range(row.required_from,row.required_to),range(row.indexed_from,row.indexed_to),
            Number.isSafeInteger(count)?fmt(count,0):'—',missing?.length?missing.map(([from,to])=>range(from,to)).join(', '):count===0?'None':'—',
            display[row.status]];
    });
}
function governancePeriodReconciliationPanel(window,accrual){
    if(!window)return '';
    const marks=matchedGovernanceMarks(window,accrual);
    const matched=window.rows.filter(row=>row.status==='matched').length;
    const differences=window.rows.filter(row=>row.status==='difference').length;
    const status={matched:'Matched',difference:'Difference',uncovered:'Index coverage unavailable',event_limit:'Event limit reached',missing_snapshot_evidence:'Comparable balance unavailable'};
    const label='Period reconciliation · '+matched+'/'+window.rows.length+' matched · '+differences+' with differences';
    const date=stamp=>new Date(stamp).toISOString().slice(0,16).replace('T',' ');
    return researchDetails('overview/governance-period',label,()=>
        '<p class="sub">'+date(window.from_utc)+' → '+date(window.to_utc)+' UTC. All amounts use native collateral units. Residual equals change in pending governance fees plus claims minus indexed charges. A match covers governance fees over these snapshot blocks.</p>'+
        (marks?'<p><strong>'+esc(usd(marks.total))+'</strong> matched at closing prices · '+marks.marks.size+'/'+window.rows.length+' vaults with matching amounts and marks'+
            (marks.overall===null?'':' · '+esc(usd(marks.overall))+' total accrual estimate')+'</p>':'')+
        table(['Chain','Vault','Pending change','Claims','Indexed charges','Residual','Status'],window.rows,row=>{
            const covered=['matched','difference'].includes(row.status);
            return [esc(row.chain),esc(row.vault),row.status==='missing_snapshot_evidence'?'—':bridgeUnits(row.pending_change),
                ...['claimed','charged','residual'].map(key=>covered?bridgeUnits(row[key]):'—'),status[row.status]];
        })+governanceIndexCoverage(window));
}
function governanceAuditPanel(p){
    const q=governanceAccrual(p);
    const windows=arr(a().independent_revenue?.governance_bridge).filter(x=>Date.parse(x?.from_utc)<Date.parse(x?.to_utc)&&Date.parse(x.to_utc)<=Date.parse(data.observed_at)&&Array.isArray(x.rows)).slice(0,overviewPeriodDays(p)||8);
    const reconciliation=governancePeriodReconciliation(p,q);
    if(!q&&!windows.length&&!reconciliation)return '';
    const evidence=windows.flatMap(x=>x.rows.filter(r=>r?.chain&&r.vault).map(r=>({...r,start:x.from_utc,end:x.to_utc})));
    const differences=evidence.filter(x=>x.status==='difference').length;
    const reviewed=evidence.filter(x=>['difference','matched'].includes(x.status)).length;
    const dateUTC=s=>new Date(s).toISOString().slice(0,16).replace('T',' ');
    const windowLabel=x=>dateUTC(x.start)+' → '+dateUTC(x.end);
    const extra=evidence.filter(x=>x.supplemental);
    return '<div class="overview-financial-availability"><strong>Governance fee accrual</strong>'+
        (q?'<p><strong>'+esc(q.total===null?'Incomplete':usd(q.total))+'</strong> · '+q.valid.length+'/'+q.w.vault_count+' vaults with USD marks · '+dateUTC(q.w.from_utc)+' → '+dateUTC(q.w.to_utc)+' UTC</p>'+
        '<p class="sub">Change in pending fees plus indexed claims, valued at closing prices. Snapshot times differ from completed UTC days. This overlaps the revenue proxy and excludes other revenue sources.</p>'+
        researchDetails('overview/governance-accrual','Accrual by collateral',()=>table(['Chain','Vault','Pending change','Claimed','Accrued units','Closing mark'],q.valid,x=>[esc(x.chain),esc(x.vault),bridgeUnits(x.pending_gov_net_change_units),bridgeUnits(x.indexed_claim_event_units),bridgeUnits(x.implied_gov_accrual_units),usd(x.implied_gov_accrual_current_mark_usd)])):'')+
        governancePeriodReconciliationPanel(reconciliation,q)+
        (differences?'<p class="negative" role="status">Review '+differences+' '+(differences===1?'difference':'differences')+' between governance charges and balance movements.</p>':'')+
        (evidence.length?researchDetails('overview/governance-events','Recent snapshot intervals · '+reviewed+'/'+evidence.length+' collateral rows compared',()=>
        '<p class="sub">Residual in collateral units = pending change + claims − governance charges. Uncovered ranges remain blank. A difference may reflect adjustments or missing events. Checks use matching endpoint identities.</p>'+
        table(['UTC interval','Chain','Vault','Pending change','Claims','Charges','Residual','Status'],evidence,x=>[windowLabel(x),esc(x.chain),esc(x.vault),bridgeUnits(x.pending_change),bridgeUnits(x.claimed),bridgeUnits(x.charged),bridgeUnits(x.residual),esc(x.status)])):'<p class="sub">Daily charge comparisons await indexed snapshot intervals.</p>')+
        (extra.length?researchDetails('overview/supplemental-fees','Supplemental events · collateral units only',()=>'<p class="sub">Allocation and overlap remain unverified. Excluded from totals. Holding fees include only the current borrowing component.</p>'+table(['UTC interval','Chain','Vault','Vault OC','Legacy staking','Legacy borrowing','Holding borrowing'],extra,x=>[windowLabel(x),esc(x.chain),esc(x.vault),...['vault_oc','legacy_staking','legacy_borrowing','holding_borrowing'].map(k=>bridgeUnits(x.supplemental[k]))])):'')+'</div>';
}
function dailyFinancialRows(days){
    const r=a().independent_revenue,end=Date.parse(String(data.observed_at||'').slice(0,10)+'T00:00:00Z');
    if(!Number.isFinite(end)||r?.status!=='observed_only'||r.day_utc!==new Date(end-86400000).toISOString().slice(0,10))return [];
    // Full and overview routes must use the same published daily evidence.
    if(!Array.isArray(r.daily_comparison)||!r.daily_comparison.length)return [];
    const unique=values=>values.length&&values.every(v=>v===values[0])?values[0]:null;
    return Array.from({length:Math.min(30,days)},(_,i)=>{
        const day=new Date(end-(i+1)*86400000).toISOString().slice(0,10);
        const rows=r.daily_comparison.filter(x=>x?.day===day);
        const amount=(source,key)=>unique(rows.map(x=>observedFeeAmount(x[source+'_'+key])));
        return [day,amount('provider','fees'),amount('proxy','fees'),amount('provider','revenue'),amount('proxy','revenue')];
    });
}
function dailyFinancialPanel(days){
    const rows=dailyFinancialRows(days);
    if(!rows.length)return '';
    const gaps=rows.filter(x=>x[1]===null||x[3]===null).length;
    return researchDetails('overview/daily-financials','Daily fees and revenue · '+gaps+'/'+rows.length+' days missing provider fees or revenue',()=>
        '<p class="sub">Latest '+rows.length+' completed UTC days. A dash means unavailable. Observed amounts are partial and never fill provider gaps. The two sources may cover different fees.</p>'+
        table(['UTC date','DeFiLlama fees','Observed fees','DeFiLlama revenue','Observed revenue'],rows,([day,...values])=>[day,...values.map(observedFeeDisplay)]));
}
function overviewOwnRevenuePanel(p){
    const w=overviewOwnRevenue(p);if(!w)return '';
    const describe=x=>x?x.v+'/'+w.expected+' chain-days with amounts; '+x.n+'/'+w.expected+' fully valued supported signatures':'Coverage unavailable';
    const labels={governance:'Governance',vault:'Vault',gns_otc:'GNS OTC',referral:'Referral',trigger:'Trigger',borrowing:'Borrowing'};
    const scope=(k,n,label)=>n+'/'+w.days+' calendar days · '+(w.networks?
        w.networks.reduce((sum,r)=>sum+r[k].fully_valued_days,0)+'/'+w.expected+' fully valued chain-days':label);
    return '<div class="overview-financial-availability"><p><strong>Independent on-chain accounting · '+esc(overviewPeriodLabel(p))+'</strong></p>'+kpis(kpi('Observed revenue proxy',compact(w.revenue),scope('revenue',w.count,'allocation unverified')),kpi('Observed fee proxy',compact(w.fees),scope('fee',w.feeCount,'completeness unverified')),kpi('Verified protocol revenue','—','Allocation and completeness unverified'))+'<p class="sub">Revenue proxy includes observed governance and GNS OTC amounts. The fee proxy also includes vault, referral, trigger and borrowing amounts. The proxies overlap. Calendar days count dates with any observation. Governance: '+esc(describe(w.governance))+' · GNS OTC: '+esc(describe(w.otc))+'. Excluded from P / revenue and peer rankings.</p>'+revenueEventPanel(p)+dailyFinancialPanel(w.days)+researchDetails('overview/independent-revenue-coverage','Why is accounting partial?',()=>proxyNetworkTable(w)+table(['Component','Chain-days with amounts','Complete supported signatures','No amount available'],w.components,r=>[esc(labels[r.key]),r.v===null?'—':r.v+'/'+w.expected,r.n===null?'—':r.n+'/'+w.expected,r.v===null?'—':fmt(w.expected-r.v,0)])+'<p class="sub">Four core chains × completed calendar days. Complete supported signatures require complete block and timestamp coverage and valuation of all observed events. A missing amount is not zero; full supported-signature coverage does not establish complete economic fee allocation.</p>')+'<p class="sub"><a href="#markets/financials">Independent accounting evidence →</a></p></div>';
}
function providerRevenueReference(headline){
    return headline.reference?'<p class="sub">Separate DeFiLlama 30-day reference · P / annualized revenue <strong>'+
        esc(mul(headline.referenceValue))+'</strong> · provider rolling total, excluded from selected-period comparisons.</p>':'';
}
function revenueHeadline(g,p){
    const value=overviewRevenueMultiple(g,p);
    if(value!==null)return {value,label:p==='all'?'Lifetime · not annualized':'Annualized · provider reported',reference:false};
    if(revenueMultipleUnderReview(g,p))return {value:null,label:'Withheld · provider anomaly',reference:false};
    const days=overviewPeriodDays(p),coverage=num(g['revenue_coverage_'+p]);
    const ref=days&&coverage!==null&&coverage>=0&&coverage<days&&overviewFinancialPeriod(g,p).revenue===null?reported30dMultiple(g,'revenue'):null;
    return {value:null,label:'Unavailable · revenue window incomplete',reference:ref!==null,referenceValue:ref};
}
function overviewPeriodFinancialPanel(g,p,f){
    const label=overviewPeriodLabel(p),r=revenueReliability(g,data.observed_at),basis=p==='all'?'Reported lifetime':'Completed UTC days', headline=revenueHeadline(g,p),availability=overviewFinancialAvailability(g,p,f);
    const missing=(key,normal)=>{const r=availability.find(x=>x.key===key);return r?((r.partial?'Partial subtotal · ':'')+(r.count===null?'Coverage unavailable':r.count+'/'+r.days+' days')+' · '+r.source+(r.latest?' · last '+r.latest:'')):normal;};
    const display=(key)=>{const r=availability.find(x=>x.key===key);return compact(f[key]??r?.partial?.value??null);};
    return panel('Protocol financials · '+label,'Reported trading metrics; DeFiLlama fees and revenue are not independently verified.',kpis(
        kpi('Trading volume · '+label,display('volume'),missing('volume',f.volumeSource)),
        kpi('Trading fees · '+label,display('fees'),missing('fees',basis+' · DeFiLlama')),
        kpi('Protocol revenue · '+label,display('revenue'),missing('revenue',basis+' · DeFiLlama')),
        kpi('P / revenue · '+label,mul(headline.value),headline.label,'Uses the selected revenue period only. Partial on-chain amounts are excluded.'))+
        providerRevenueReference(headline)+
        `<div class="overview-financial-context"><span>Revenue / fees <strong>${esc(pct(revenueCapture(g,p)))}</strong>${info(captureHelp)}</span><span>Revenue vs prior equal period <strong class="${tone(f.growth).trim()}">${esc(f.growth===null?'—':signed(f.growth)+'%')}</strong></span><a href="#markets/financials">Accounting &amp; coverage →</a></div>`+
        (availability.length?researchDetails('overview/revenue-coverage','Financial coverage & previous complete periods',()=>overviewFinancialAvailabilityPanel(availability)+revenueWindowReference(g,p)):'')+overviewOwnRevenuePanel(p)+governanceAuditPanel(p)+'<p class="sub">DeFiLlama figures are not independently verified. '+(r.sharp?'Recent daily figures show an unusually sharp decline. Daily valuation multiples and peer ranking remain withheld for review. ':'')+'</p>');
}
function overviewChainFees(p){
    const rows=arr(a().fee_flows_by_chain),available=p==='7d';
    return panel('Trading fees by chain · '+overviewPeriodLabel(p),'Provider-reported chain breakdown. '+(available?'Seven completed UTC days.':'Only 7D chain data is published; selected period unavailable.'),table(['Chain','Fees','Share','Revenue'],rows,r=>[esc(chain(r.chain)),usd(available?r.fees_7d:null),pct(available?r.fees_share_pct:null),usd(available?r.revenue_7d:null)]));
}
function overviewReportingControl(p){
    const days=overviewPeriodDays(p), end=Date.parse(String(data.observed_at).slice(0,10)+'T00:00:00Z');
    const date=t=>new Date(t).toISOString().slice(0,10);
    const window=days&&Number.isFinite(end)?date(end-days*86400000)+' – '+date(end-86400000)+' (completed days)':p==='all'?'Provider lifetime or available recovered history, depending on metric':'dates unavailable';
    return `<section class="overview-period-control" aria-label="Overview reporting period"><div class="overview-period-main">${selector('valuationPeriod',periodOptions,p)}<div class="overview-period-window" role="status"><strong>${esc(overviewPeriodLabel(p))}</strong><span>${esc(window)}</span></div></div><div class="overview-period-guide"><div class="period-scope-full"><span><strong>Updates:</strong> volume, fees, revenue, valuation multiples, settlement P&amp;L, vault APY, rewards and holdings history.</span><span><strong>Unchanged:</strong> current balances, prices, vault coverage, open positions, rolling 24h trades and the recent 30-day P&amp;L chart.</span></div><div class="period-scope-mobile"><p>Updates financials, settlement P&amp;L and historical metrics. Current balances and risk stay unchanged.</p><details><summary>Reporting period details</summary><p>Volume, fees, revenue, valuation multiples, settlement P&amp;L, vault APY, rewards and holdings history follow this control. Current balances, prices, vault coverage, open positions, rolling 24h trades and recent 30-day P&amp;L do not.</p></details></div></div></section>`;
}
// Current snapshot only; aggregate over comparable, fully priced principal, not custody.
function overviewDexOwnership(includeBase=false){
    const dist=a().gns_distribution||{},compactInventory=dist.dex_principal_inventory,pins=new Map(arr(data.chains).map(p=>[p.chain,p]));
    let models=[],candidates=0;
    if(compactInventory!==undefined){
        if(compactInventory?.schema===1&&compactInventory.observed_at===data.observed_at){
            candidates=num(compactInventory.candidate_pools);models=arr(compactInventory.pools).filter(p=>['concentrated_ticks','constant_product','liquidity_book'].includes(p.kind)).map(p=>({...p,g:num(p.gns),q:num(p.quote),quoteUsd:num(p.quote_usd),full:true}));
        }
    }else{
        // Legacy full JSON fallback. Skip histogram generation: only totals are needed.
        const profiles=dexPoolProfiles(rows=>rows);candidates=profiles.length;
        const counts=new Map();for(const p of arr(dist.dex_liquidity_ranges?.rows)){const k=p.chain+'/'+addressKey(p.address);counts.set(k,(counts.get(k)||0)+1);}
        models=dexInventoryAggregate(profiles.filter(p=>counts.get(p.chain+'/'+addressKey(p.address))===1),'full',false).pools.filter(p=>p.full||p.reserve).map(p=>({...p,quoteUsd:p.q===0?0:p.mark===null?null:p.q*p.mark}));
    }
    const key=p=>p.chain+'/'+addressKey(p.address),counts=new Map();for(const p of models)counts.set(key(p),(counts.get(key(p))||0)+1);
    models=models.filter(p=>{const pin=pins.get(p.chain),g=addressKey(p.gns_token),q=addressKey(p.quote_token),timestamp=Date.parse(pin?.utc)/1000;
        return counts.get(key(p))===1&&addressKey(p.address)&&g&&q&&g!==q&&g===addressKey(pin?.token)&&Number.isSafeInteger(p.block)&&p.block===pin?.block&&!!p.block_hash&&p.block_hash===pin?.block_hash&&Number.isFinite(timestamp)&&num(p.timestamp)===timestamp&&Number.isFinite(p.g)&&p.g>=0&&Number.isFinite(p.q)&&p.q>=0;
    });
    const ref=priceMark(),stamp=num(audit().valuation?.price_timestamp),now=Date.parse(data.observed_at)/1000,priceOk=ref>0&&stamp!==null&&Number.isFinite(now)&&Math.abs(now-stamp)<=3600,rows=dexOwnershipRows([],models,includeBase),priced=rows.filter(x=>priceOk&&Number.isFinite(x.r.quoteUsd)&&x.r.quoteUsd>=0&&(x.r.q===0?x.r.quoteUsd===0:x.r.quoteUsd>0)&&Number.isFinite(x.r.g*ref+x.r.quoteUsd)),matched=priced.filter(x=>x.gns!==null);
    const value=x=>x.r.g*ref+x.r.quoteUsd,own=x=>Math.min(x.gns,x.r.g)*ref+(x.r.q>0?Math.min(x.quote,x.r.q)/x.r.q*x.r.quoteUsd:0),total=priced.length?priced.reduce((n,x)=>n+value(x),0):null,identified=matched.length?matched.reduce((n,x)=>n+own(x),0):null,matchedTotal=matched.length?matched.reduce((n,x)=>n+value(x),0):null;
    return {total,identified,share:safeRatio(identified,total,100),matchedShare:safeRatio(identified,matchedTotal,100),matched:matched.length,priced:priced.length,modeled:models.length,candidates,baseMatched:rows.some(r=>r.baseMatched),gnsOwnership:dexOwnershipSummary(rows)};
}
// Holdings are redemption claims on ordinary vault shares, not surplus or original deposits.
function overviewVaultOwnership(){
    const pins=new Map(arr(data.chains).map(p=>[p.chain,p])),vaults=arr(data.vaults),evidence=a().vault_share_observations,modern=evidence!==undefined,holdings=modern?(evidence?.schema===1&&evidence.observed_at===data.observed_at?arr(evidence.rows):[]):arr(data.vault_holdings),key=r=>r.chain+'/'+addressKey(r.contract),counts=new Map();
    for(const v of vaults)counts.set(key(v),(counts.get(key(v))||0)+1);
    let total=0,identified=0,priced=0,matched=0,positive=0,usdmClaim=null;
    for(const v of vaults){const pin=pins.get(v.chain),claim=num(v.lp_claims),supply=num(v.share_supply),price=num(v.price_usd),mark=num(v.price_timestamp),ts=Date.parse(pin?.utc)/1000;
        if(counts.get(key(v))!==1||!addressKey(v.contract)||!addressKey(v.asset)||!Number.isSafeInteger(v.block)||v.block!==pin?.block||!v.block_hash||v.block_hash!==pin?.block_hash||v.block_utc!==pin.utc||claim===null||claim<0||supply===null||supply<0||(supply===0&&claim!==0)||!(price>0)||mark===null||!Number.isFinite(ts)||Math.abs(mark-ts)>3600||!Number.isFinite(claim*price))continue;
        total+=claim*price;priced++;
        const wallet=addressKey(pin.configured_treasury),rows=holdings.filter(h=>key(h)===key(v)&&wallet&&addressKey(h.wallet)===wallet);
        if(rows.length!==1)continue;
        const h=rows[0],shares=num(h.shares),underlying=num(h.underlying),dec=v.asset_decimals;
        if(modern&&(h.block!==pin.block||h.block_hash!==pin.block_hash)||shares===null||shares<0||shares>supply||underlying===null||underlying<0||underlying>claim||!Number.isInteger(dec)||dec<0||dec>36)continue;
        const expected=supply>0?shares/supply*claim:0;
        if(Math.abs(underlying-expected)>Math.max(2*10**(-dec),Math.abs(expected)*1e-8)||!Number.isFinite(underlying*price))continue;
        identified+=underlying*price;matched++;if(shares>0)positive++;if(maintainerOwnedUsdmShares(h)&&addressKey(v.asset)===USDM_CONTRACT)usdmClaim=underlying*price;
    }
    const complete=modern&&priced>0&&matched===priced&&priced===vaults.length;
    // Legacy publication omitted zero and failed reads. A zero subtotal without complete coverage is not a known zero.
    const known=positive>0||complete?identified:null;
    return {total:priced?total:null,identified:known,share:safeRatio(known,priced?total:null,100),matched,priced,count:vaults.length,positive,complete,usdmClaim};
}
// Publisher-derived same-pin tick attribution. Unknown ownership is never a zero.
function polDepthPoolMap(row,band,side,scope='all',pins=null){
    const out=new Map(),seen=new Set(),duplicates=new Set(),at=Date.parse(row?.observed_at);
    if(row?.methodology!==1||!Number.isFinite(at)||!VENUE_DEPTH_BANDS.includes(band)||!['sell','buy'].includes(side))return out;
    for(const p of dexScope(row.pools,scope)){
        const addr=addressKey(p.address),g=addressKey(p.gns_token),q=addressKey(p.quote_token),key=p.chain+'/'+addr;
        if(!addr)continue;if(seen.has(key)){duplicates.add(key);continue;}seen.add(key);
        if(!g||!q||g===q||!Number.isSafeInteger(p.block)||p.block<0||!/^0x[0-9a-f]{64}$/i.test(p.block_hash||'')||!Number.isSafeInteger(p.timestamp)||p.timestamp*1000>at+3600000||p.timestamp*1000<at-7200000)continue;
        if(pins){const c=pins.get(p.chain);if(!c||p.block!==c.block||p.block_hash!==c.block_hash||p.timestamp*1000!==Date.parse(c.utc)||g!==addressKey(c.token))continue;}
        const b=p.bands?.[String(band)]?.[side],total=num(b?.total_gns),totalQ=num(b?.total_quote),own=num(b?.identified_gns),ownQ=num(b?.identified_quote),owner=addressKey(p.owner),usd=num(b?.total_quote_usd),ownUsd=num(b?.identified_quote_usd);
        if(!(total>0&&totalQ>0))continue;
        const valid=p.status==='identified'&&owner&&(!pins||owner===addressKey(pins.get(p.chain)?.configured_treasury))&&Number.isSafeInteger(p.position_count)&&p.position_count>0&&own!==null&&own>=0&&own<=total*(1+1e-10)&&ownQ!==null&&ownQ>=0&&ownQ<=totalQ*(1+1e-10)&&(own===0)===(ownQ===0);
        const marked=valid&&usd>0&&ownUsd!==null&&ownUsd>=0&&Math.abs(ownUsd/usd-ownQ/totalQ)<=1e-8;
        out.set(key,{p,total,totalQ,own:valid?own:null,ownQ:valid?ownQ:null,usd:marked?usd:null,ownUsd:marked?ownUsd:null,historyEligible:valid&&p.ownership_complete===true&&/^[a-f0-9]{64}$/.test(p.ownership_scope||''),identity:[key,g,q,owner,p.ownership_scope].join('/')});
    }
    for(const k of duplicates)out.delete(k);
    return out;
}
function polDepthTotals(map){
    const rows=[...map.values()],matched=rows.filter(r=>r.own!==null),sumField=(xs,k)=>xs.length?xs.reduce((s,r)=>s+r[k],0):null;
    const own=sumField(matched,'own'),total=sumField(matched,'total'),measured=sumField(rows,'total');
    return {rows,matched:matched.length,modeled:rows.length,own,total,measured,share:total>0?100*own/total:null,minimum:measured>0&&own!==null?100*own/measured:null,ownUsd:matched.every(r=>r.ownUsd!==null)?sumField(matched,'ownUsd'):null};
}
// Expanded ownership uses the same legacy modeled pool denominators, once per pool.
function expandedPolDepthMap(d,band,side,scope='all'){
    const h=d?.aggregates?.pol_depth,e=h?.expanded,c=e?.current;
    if(!liquidityWalletConfirmed(d)||e?.schema!==1||e.policy!=='expanded_configured_cl_depth_v1'||e.observed_at!==d.observed_at||Date.parse(c?.observed_at)!==Date.parse(d.observed_at)||Date.parse(h?.current?.observed_at)!==Date.parse(d.observed_at))return null;
    const pins=new Map(),duplicates=new Set();for(const p of arr(d.chains)){if(pins.has(p.chain))duplicates.add(p.chain);pins.set(p.chain,p);}for(const p of duplicates)pins.delete(p);
    const legacy=polDepthPoolMap(h.current,band,side,scope,pins),expanded=polDepthPoolMap(c,band,side,scope,pins),out=new Map();
    const close=(a,b)=>a!==null&&b!==null&&Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b),1e-12);
    for(const [key,old] of legacy){
        const x=expanded.get(key),p=x?.p,safe=addressKey(pins.get(old.p.chain)?.configured_treasury),owners=arr(p?.owners),unique=new Set(owners),base=old.p.chain==='base';
        const identity=x&&p.gns_token===old.p.gns_token&&p.quote_token===old.p.quote_token&&p.block_hash===old.p.block_hash&&close(x.total,old.total)&&close(x.totalQ,old.totalQ);
        const valid=identity&&x.own!==null&&owners.length>0&&unique.size===owners.length&&owners.every(o=>o===safe||(base&&o===provisionalTreasuryAddress))&&(!base?(owners.length===1&&owners[0]===safe&&close(x.own,old.own)&&close(x.ownQ,old.ownQ)):e.base_inventory_complete===true&&p.ownership_complete===true&&(!owners.includes(provisionalTreasuryAddress)?close(x.own,old.own)&&close(x.ownQ,old.ownQ):((old.own===null||x.own>=old.own||close(x.own,old.own))&&(old.ownQ===null||x.ownQ>=old.ownQ||close(x.ownQ,old.ownQ))&&(!(old.own>0)||owners.includes(safe)))));
        // Missing or malformed expanded attribution cannot remove a modeled denominator.
        out.set(key,{...old,p:valid?p:old.p,own:valid?x.own:null,ownQ:valid?x.ownQ:null,ownUsd:valid?x.ownUsd:null,historyEligible:false,owners:valid?owners:[]});
    }
    return out;
}
function expandedPolDepthPanel(d=data,scope=selectedChain){
    const initial=expandedPolDepthMap(d,2,'sell',scope);if(initial===null)return '';
    const e=d.aggregates.pol_depth.expanded,rows=VENUE_DEPTH_BANDS.map(b=>({b,sell:polDepthTotals(expandedPolDepthMap(d,b,'sell',scope)),buy:polDepthTotals(expandedPolDepthMap(d,b,'buy',scope))})),s=rows.find(r=>r.b===2).sell;
    const count=x=>Number.isSafeInteger(x)&&x>=0,baseCoverage=e.base_inventory_complete===true&&count(e.base_funded_pools)&&count(e.base_matched_pools)&&e.base_matched_pools<=e.base_funded_pools?`${e.base_matched_pools}/${e.base_funded_pools} funded Base wallet pools matched at ±2%`:'Base wallet combined inventory unavailable';
    const tableRows=side=>table(['Price move','Identified POL GNS','Total GNS · matched pools','Share · matched pools','All modeled CL GNS','Minimum identified share','Matched / modeled'],rows,r=>{const x=r[side];return [esc((side==='sell'?'−':'+')+r.b+'%'),vaultAmount(x.own),vaultAmount(x.total),pct(x.share),vaultAmount(x.measured),pct(x.minimum),esc(x.matched+'/'+x.modeled)];});
    return panel('POL contribution to market depth','Configured Safe positions plus team-confirmed Base GNS/USDC liquidity wallet. Each pool-relative modeled denominator is counted once.',kpis(tokenKpi('Identified sell depth · −2%',s.own),kpi('POL share · matched pools',pct(s.share)),kpi('Minimum identified share · modeled CL',pct(s.minimum)),kpi('Matched / modeled pools',s.matched+'/'+s.modeled))+ '<p class="sub">'+esc(scope==='all'?'Four core networks':chain(scope))+' · '+esc(dt(d.observed_at))+' · '+esc(baseCoverage)+'. This is native frictionless pool-relative depth, not executable routed liquidity or total DEX market share. Unmatched and unsupported positions remain unknown; quote currencies are not summed.</p>'+tableRows('sell')+researchDetails('treasury/expanded-pol-buy','Buy-side depth contribution',()=>tableRows('buy'))+researchDetails('treasury/expanded-pol-pools','Pool attribution · −2%',()=>table(['Network / DEX','Pool','Identified wallet roles','Identified GNS','Total modeled GNS','Share'],s.rows,r=>[esc(chain(r.p.chain)+' / '+r.p.venue),assetContractCell(r.p.chain,r.p.address,r.p.address.slice(0,10)+'…'),r.owners.length?esc(r.owners.map(o=>o===provisionalTreasuryAddress?'Base liquidity wallet':'DAO Safe').join(' + ')):'Unavailable',vaultAmount(r.own),vaultAmount(r.total),pct(safeRatio(r.own,r.total,100))])));
}
function polDepthHistory(h,band,side,scope='all',period='30d',pins=null){
    const now=Date.parse(h?.current?.observed_at),day=Date.parse(h?.current?.day),days=overviewPeriodDays(period),start=days?day-(days-1)*86400000:-Infinity;
    const keys=[...polDepthPoolMap(h?.current,band,side,scope,pins).entries()].filter(([,r])=>r.historyEligible).map(([k,r])=>[k,r.identity]);
    const seen=new Set(),duplicates=new Set(),rows=[];
    for(const d of arr(h?.days)){
        const at=Date.parse(d?.observed_at),t=Date.parse(d?.day);
        if(!Number.isFinite(at)||at>now||!Number.isFinite(t)||new Date(at).toISOString().slice(0,10)!==d.day||t<start)continue;
        if(seen.has(d.day))duplicates.add(d.day);seen.add(d.day);
        const m=polDepthPoolMap(d,band,side,scope),matched=keys.map(([k,id])=>{const r=m.get(k);return r?.identity===id&&r.historyEligible?r:null;});
        const complete=keys.length>0&&matched.every(Boolean),total=complete?matched.reduce((s,r)=>s+r.total,0):null,own=complete?matched.reduce((s,r)=>s+r.own,0):null;
        rows.push({day:d.day,total,own,share:total>0?100*own/total:null,matched:matched.filter(Boolean).length});
    }
    return {count:keys.length,rows:rows.filter(r=>!duplicates.has(r.day)).sort((a,b)=>a.day.localeCompare(b.day))};
}
function polDepthPanel(scope=selectedChain,period=assetsPeriod,reference=false){
    const h=a().pol_depth,current=h?.current,title=reference?'Safe-only POL contribution to market depth':'POL contribution to market depth',help='Identified DAO-owned concentrated NFT liquidity, attributed by raw liquidity in each initialized tick interval. Gross pool-relative depth before fees; not an executable route.';
    if(h?.schema!==1||h.methodology!==1||!current||Date.parse(current.observed_at)!==Date.parse(data.observed_at))return panel(title,help,'<p class="sub">No current same-pin POL depth attribution published. Update the Monitor and republish retained evidence.</p>');
    const pins=new Map(),duplicates=new Set();for(const c of arr(data.chains)){if(pins.has(c.chain))duplicates.add(c.chain);pins.set(c.chain,c);}for(const c of duplicates)pins.delete(c);
    const bands=VENUE_DEPTH_BANDS.map(b=>({b,sell:polDepthTotals(polDepthPoolMap(current,b,'sell',scope,pins)),buy:polDepthTotals(polDepthPoolMap(current,b,'buy',scope,pins))})),s=bands.find(r=>r.b===2).sell;
    const inventory=polHealthEvidence(), scoped=inventory.pos.filter(r=>scope==='all'||r.position.chain===scope), empty=scoped.filter(r=>r.range==='empty').length;
    const coverage=s.measured>0&&s.total!==null?100*s.total/s.measured:null;
    const evidenceNote=s.own===0?'<p class="sub"><strong>No identified POL sell depth in matched pools.</strong> This is not proof of zero protocol liquidity across all pools. '+(scoped.length&&empty===scoped.length?'All '+empty+' observed GNS treasury LP NFTs in this selection have zero recorded liquidity; ownership outside observed positions remains unknown. ':'')+'</p>':'';
    const rows=side=>table(['Price move','Identified POL GNS','Total GNS · matched pools','POL share · matched','All modeled CL GNS','Minimum identified share','Matched / modeled pools'],bands,r=>{const x=r[side];return [esc((side==='sell'?'−':'+')+r.b+'%'),vaultAmount(x.own),vaultAmount(x.total),pct(x.share),vaultAmount(x.measured),pct(x.minimum),esc(x.matched+'/'+x.modeled)];});
    const historical=()=>{
        const views=[1,2,5,10,25].map(b=>({b,...polDepthHistory(h,b,'sell',scope,period,pins)}));
        return '<p class="sub">Daily evidence for the current matched pool cohort with complete manager enumeration at each band. Missing members or incomplete ownership coverage create gaps; new or removed positions within the same configured owner/pool can change contribution. '+esc(h.pending_days??'—')+' archive days pending. Day/week inventory controls do not turn these daily observations into hourly measurements.</p>'+views.map(v=>'<h3>−'+v.b+'% · '+v.count+' fixed pools</h3>'+chart('Identified POL sell capacity · −'+v.b+'%',v.rows,'own',x=>compactAmountLabel(x)+' GNS')+chart('POL share of matched sell capacity · −'+v.b+'%',v.rows,'share',pct)).join('');
    };
    return panel(title,help,kpis(tokenKpi('Identified POL sell depth · −2%',s.own,'GNS attributable to observed treasury positions'),tokenKpi('Total sell depth · matched pools',s.total,'All owners · native GNS · −2%'),tokenKpi('Total sell depth · modeled CL pools',s.measured,'All owners · native GNS · −2%'),kpi('Depth covered by attribution',pct(coverage),s.matched+'/'+s.modeled+' matched / modeled CL pools'))+evidenceNote+'<p class="sub">POL share · matched pools: '+esc(pct(s.share))+' · Minimum identified share of modeled CL depth: '+esc(pct(s.minimum))+'. Neither is total DEX market share.</p>'+'<p class="sub">'+esc(scope==='all'?'Four core networks':chain(scope))+' · '+esc(dt(current.observed_at))+' · concentrated-liquidity pools only. Uniswap V3 and Camelot V3 NFT ownership supported; other AMM ownership excluded. Native GNS is comparable across the measured pools; quote amounts are not summed across currencies.</p>'+rows('sell')+researchDetails('treasury/pol-depth-buy','Buy-side depth contribution',()=>rows('buy'))+researchDetails('treasury/pol-depth-pools','Pool attribution and active liquidity shares · −2%',()=>table(['Pool','Identified positions','Active L share','Identified sell GNS','Total sell GNS','Quote proceeds · POL','Quote token','Ownership coverage','Status'],s.rows,r=>[esc(chain(r.p.chain)+' · '+r.p.venue)+' · '+assetContractCell(r.p.chain,r.p.address,r.p.address.slice(0,10)+'…'),fmt(r.p.position_count,0),r.own!==null?pct(r.p.identified_active_share_pct):'—',vaultAmount(r.own),vaultAmount(r.total),vaultAmount(r.ownQ),assetContractCell(r.p.chain,r.p.quote_token,r.p.quote_token.slice(0,10)+'…'),r.own===null?'—':r.p.ownership_complete===true?'Complete configured managers':'Partial configured managers',esc(r.p.status.replaceAll('_',' '))]))+researchDetails('treasury/pol-depth-history','Historical fixed-cohort POL sell capacity and share',historical));
}
function polHealthEvidence(d=data){
    const g=treasuryGnsLiquidity(d),u=polUsdcInventory(d),n=u.native;
    const pos=g.rows.filter(r=>arr(r.position.tokens).some(t=>addressKey(t.token)===addressKey(arr(d.chains).find(c=>c.chain===r.position.chain)?.token)));
    const empty=pos.filter(r=>r.range==='empty'),known=pos.filter(r=>['in_range','below_range','above_range','out_of_range'].includes(r.range)),active=known.filter(r=>r.range==='in_range'),unknown=pos.length-empty.length-known.length;
    const total=(field,units)=>{const marks=pos.flatMap(r=>arr(r.position.tokens).map(t=>{const amount=num(t[units]),mark=num(t[field]);return amount===0?0:amount>0&&mark>=0&&mark!==null?mark:null;}));return marks.length&&marks.every(v=>v!==null)?marks.reduce((a,b)=>a+b,0):null;};
    return {g,n,pos,empty:empty.length,known:known.length,active:active.length,unknown,principal:total('principal_usd','principal'),collectible:total('collectible_usd','collectible')};
}
function polVerificationPanel(d=data){
    const h=d?.aggregates?.pol_depth?.verification;
    if(h?.schema!==1)return '<p class="sub">Independent POL verification not published yet.</p>';
    const count=v=>Number.isSafeInteger(v)&&v>=0, fields=['checked','empty','funded','unavailable','omitted','liquidity_mismatches','owner_mismatches'];
    const rows=['arbitrum','polygon','base','megaeth'].map(c=>{
        const matches=arr(h.rows).filter(r=>r?.chain===c),r=matches[0],pins=arr(d.chains).filter(x=>x.chain===c),p=pins[0];
        const valid=matches.length===1&&pins.length===1&&['current','historical'].includes(r.status)&&fields.every(k=>count(r[k]))&&r.empty+r.funded+r.unavailable===r.checked&&r.liquidity_mismatches<=r.empty+r.funded&&r.owner_mismatches<=r.unavailable&&count(r.block)&&count(p.block)&&r.block<=p.block&&/^0x[0-9a-f]{64}$/i.test(r.block_hash)&&/^\d{8}T\d{6}Z\.json$/.test(r.snapshot)&& (r.block!==p.block||String(p.block_hash).toLowerCase()===r.block_hash.toLowerCase())&&(r.status!=='current'||r.block===p.block);
        const inventory=valid&&r.inventory_status==='observed'&&count(r.inventory_groups)&&count(r.complete_groups)&&r.complete_groups<=r.inventory_groups&&(r.newly_observed===null||count(r.newly_observed))&&(r.absent_retained===null||(count(r.absent_retained)&&r.inventory_groups>0&&r.complete_groups===r.inventory_groups));
        return {c,r:valid?r:null,inventory};
    });
    const available=rows.filter(x=>x.r).length, historical=rows.filter(x=>x.r?.status==='historical').length;
    return '<p class="sub">Independent POL verification: '+available+'/4 networks reporting · '+historical+' historical.</p>'+researchDetails('treasury/pol-verification','Independent POL verification details',()=>table(['Network','Evidence block','Status','Checked / omitted','Empty / funded / unavailable','Liquidity / owner mismatches','Inventory complete / observed','New / absent IDs'],rows,({c,r,inventory})=>[esc(chain(c)),r?fmt(r.block,0):'—',r?esc(r.status):'Unavailable',r?fmt(r.checked,0)+' / '+fmt(r.omitted,0):'—',r?[r.empty,r.funded,r.unavailable].map(v=>fmt(v,0)).join(' / '):'—',r?[r.liquidity_mismatches,r.owner_mismatches].map(v=>fmt(v,0)).join(' / '):'—',inventory?fmt(r.complete_groups,0)+' / '+fmt(r.inventory_groups,0):'—',inventory?[r.newly_observed,r.absent_retained].map(v=>v===null?'—':fmt(v,0)).join(' / '):'—'])+'<p class="sub">Retained NFT IDs and owner/manager pairs only. Historical verification does not establish current liquidity. Missing observations are not zero; new or absent NFTs do not prove migration.</p>');
}
function polRecoveryPanel(d=data){
    const h=d?.aggregates?.pol_depth?.recovery;
    if(h?.schema!==1)return '<p class="sub">Historical POL recovery progress not published yet.</p>';
    const fields=['start','end','anchor_block','selected_windows','successful_windows','failed_windows','unscanned_windows','event_count','omitted_ids','unsupported_ids','invalid_positions'];
    const rows=[];
    for(const c of ['arbitrum','polygon','base','megaeth'])for(const mode of ['transfer','liquidity']){
        const matches=arr(h.rows).filter(r=>r?.chain===c&&r.mode===mode),r=matches[0];
        const valid=matches.length===1&&['partial','complete'].includes(r.status)&&fields.every(k=>Number.isSafeInteger(r[k])&&r[k]>=0)&&r.start<=r.end&&r.end<=r.anchor_block&&r.successful_windows+r.failed_windows+r.unscanned_windows===r.selected_windows&& (r.status!=='complete'||(r.selected_windows>0&&!r.failed_windows&&!r.unscanned_windows&&!r.omitted_ids&&!r.unsupported_ids&&!r.invalid_positions));
        rows.push({c,mode,r:valid?r:null});
    }
    const available=rows.filter(x=>x.r).length;
    return '<p class="sub">Historical POL recovery: '+available+'/8 active plans reporting. Not full protocol history.</p>'+researchDetails('treasury/pol-recovery','Historical POL recovery progress',()=>table(['Network','Events','Block range','Windows recovered','Failed','Pending','Observed events','Excluded IDs / rows','Status'],rows,({c,mode,r})=>[esc(chain(c)),mode==='transfer'?'Transfers':'Liquidity',r?fmt(r.start,0)+' – '+fmt(r.end,0):'—',r?fmt(r.successful_windows,0)+' / '+fmt(r.selected_windows,0):'—',r?fmt(r.failed_windows,0):'—',r?fmt(r.unscanned_windows,0):'—',r?fmt(r.event_count,0):'—',r?[r.omitted_ids,r.unsupported_ids,r.invalid_positions].map(v=>fmt(v,0)).join(' / '):'—',r?esc(r.status):'Unavailable'])+'<p class="sub">Active plans only; prior completed plans are not counted here. Windows are per NFT, not distinct block ranges. Events are observed counts, not withdrawal amounts. Evidence may lag the current snapshot.</p>');
}
function polHealthPanel(reference=false){
    const d=overviewDexOwnership(),e=polHealthEvidence(),{g,n}=e,complete=g.lpComplete&&g.managerScope.length>0&&g.managerScope.every(r=>r.status==='read'),allEmpty=complete&&e.pos.length>0&&e.empty===e.pos.length;
    const coverage=g.positionReads+'/'+(g.positionExpected??'—')+' positions read'+(complete?'':' · partial'),rangeCoverage=e.empty+' empty · '+e.unknown+' unknown range'+(complete?'':' · incomplete position reads'),zeroGuard=v=>v===0&&!complete?null:v;
    const usdc=n.principal===0n&&(!complete||n.reads!==n.positions)?null:n.principal,outside=e.unknown===0&&complete?g.outRange:g.outRange>0?g.outRange:null;
    return panel(reference?'Safe-only POL health':'POL health',liquidityWalletConfirmed()?'Existing Safe inventory only; the confirmed Base liquidity wallet is not included in these reference figures. Principal ownership is not ownership of active market depth.':'Identified DAO GNS liquidity positions; ownership of modeled principal is not ownership of active market depth.',kpis(kpi('Identified POL / DEX',pct(zeroGuard(d.share)),`${d.matched} matched · ${d.priced}/${d.candidates??'—'} pools priced`),dollarKpi('Treasury LP principal',zeroGuard(e.principal),coverage+(liquidityWalletConfirmed()?' · existing Safe inventory only':' · all identified GNS pools')),kpi('GNS principal',zeroGuard(g.principal)===null?'—':compactAmountLabel(g.principal)+' GNS',coverage),kpi('Native USDC principal',usdc===null?'—':compactAmountLabel(polUsdcText(usdc))+' USDC',`${n.reads}/${n.positions} matched position assets${complete&&n.reads===n.positions?'':' · partial'}`),kpi('Positions in range',e.known?`${e.active}/${e.known}`:allEmpty?'0 funded':'—',rangeCoverage),kpi('GNS outside active range',outside===null?'—':compactAmountLabel(outside)+' GNS','Principal only; not executable depth'),dollarKpi('LP collectibles',zeroGuard(e.collectible),'Separate from principal; may include removed liquidity'))+(allEmpty?'<p class="sub"><strong>'+ (liquidityWalletConfirmed()?'All NFTs in the configured DAO Safe inventory have zero contract liquidity. This excludes the confirmed Base liquidity wallet.':'All identified GNS LP NFTs have verified zero contract liquidity.')+'</strong> NFT ownership remains; this does not establish where withdrawn assets went.</p>':e.unknown||!complete?'<p class="sub">Some position or range observations are unavailable. Partial subtotals are not complete balances; missing reads are not zero.</p>':'')+polManagerScopeNote(g)+polManagerDiagnosticsPanel()+polVerificationPanel()+polRecoveryPanel()+'<p class="sub">Range status is a count of funded positions, not a liquidity-weighted active depth share. The share uses only matched modeled principal ('+compact(d.identified)+'). <a href="#distribution/dex">Market depth</a> · <a href="#distribution/delisting">Delisting Watch</a></p>');
}

function overviewOwnershipPanel(){
    const d=overviewDexOwnership(true),v=overviewVaultOwnership(),combined=combinedPolPrincipal(),confirmed=liquidityWalletConfirmed(),dCoverage=d.matched+' matched · '+d.priced+'/'+(d.candidates??'—')+' pools priced',vCoverage=v.matched+'/'+v.priced+' priced vaults read';
    return panel('Protocol liquidity ownership',confirmed?(d.baseMatched?'Configured Safe and confirmed Base LP principal; matched, modeled DEX subset only. OC excluded from vault claims.':'Configured Safe and confirmed Base LP principal; Base pool match unavailable, so the DEX share remains Safe-only. OC excluded from vault claims.'):'Identified treasury positions only; OC excluded from vault claims.',kpis(
        kpi(confirmed&&!d.baseMatched?'Safe-only POL / DEX':'Identified POL / DEX',pct(d.share),dCoverage,'USD-weighted identified LP principal divided by all fully priced, same-pin full-range modeled DEX principal. Missing ownership is not zero; this is a minimum identified share of the modeled subset, not total DEX market TVL. Collectibles excluded. '+d.modeled+'/'+(d.candidates??'unknown')+' candidate pools modeled. Matched-pool-only share: '+pct(d.matchedShare)+'.'),
        ...(d.baseMatched?[kpi('POL share of modeled DEX GNS',pct(d.gnsOwnership.minimum),d.modeled+'/'+(d.candidates??'—')+' candidate pools modeled','Minimum identified GNS principal share of modeled pools; unassigned principal is not verified third-party ownership.')]:[]),
        combined?dollarKpi(combined.e.lpComplete?'Identified POL':'Priced POL principal subtotal',combined.e.principal,'Configured Safe + Base liquidity wallet'):dollarKpi(confirmed?'Safe-only identified POL':'Identified POL',d.identified,'Of '+compact(d.total)+' modeled DEX'+(confirmed?' · combined principal unavailable':''),'GNS and quote-token principal at common GNS and pinned quote price marks. Address custody is not proof of beneficial ownership.'),
        kpi('Treasury / vault claims',pct(v.share),vCoverage+(v.complete?'':' · partial'),'Identified configured-treasury vault redemption claims divided by priced aggregate LP redemption claims, not physical vault balances or OC. Missing holdings are not assumed zero. Legacy positive-only inventories have incomplete coverage. Current claims include share-price gains or losses, not original deposit cost. '+v.priced+'/'+v.count+' vaults priced.'),
        dollarKpi('Treasury vault claims',v.identified,'Of '+compact(v.total)+' LP claims','Separate from OC and the historical gross asset series. Treasury-held gUSDm included in current gross assets; other holdings and withdrawal restrictions unverified. '+v.positive+' positive vault positions.')
    )+(v.usdmClaim===null?'':`<p class="sub">${assetContractCell('megaeth',GUSDM_VAULT,'gUSDm')} · ${usd(v.usdmClaim)} protocol claim ${info(usdmAttribution+'; redemption restrictions unverified. Excluded from the historical gross asset series.')}</p>` )+'<p class="sub"><a href="#distribution/dex">DEX ownership</a> · <a href="#treasury">Vault share positions</a></p>');
}
// A change in the priced or matched asset set is not a change in ownership.
function overviewOwnershipHistory(p=valuationPeriod,detailKey='overview/ownership-history',dexOnly=false){
    const h=a().ownership_history, end=Date.parse(data.observed_at), days=overviewPeriodDays(p), cutoff=days?Date.parse(String(data.observed_at).slice(0,10))-days*86400000:-Infinity;
    if(h?.schema!==1)return panel('Ownership history','Daily treasury-attributed principal and claims; OC excluded.','<p class="sub">No retained ownership observations yet.</p>');
    const daily=new Map();
    for(const r of arr(h.days)){const t=Date.parse(r.observed_at),d=Date.parse(r.day);if(!Number.isFinite(t)||t>end||!Number.isFinite(d)||new Date(t).toISOString().slice(0,10)!==r.day||d<cutoff)continue;const old=daily.get(r.day);if(!old||t>Date.parse(old.observed_at))daily.set(r.day,r);}
    const rows=[...daily.values()].sort((a,b)=>a.day.localeCompare(b.day));
    const valid=(r,k)=>{const x=r[k], total=num(x?.total_usd), own=num(x?.identified_usd);return x&&/^[a-f0-9]{64}$/.test(x.coverage_key)&&[x.matched,x.priced,x.candidates].every(n=>Number.isSafeInteger(n)&&n>=0)&&x.matched>0&&x.matched<=x.priced&&x.priced<=x.candidates&&total>0&&own!==null&&own>=0&&own<=total?x:null;};
    const share=x=>x?safeRatio(num(x.identified_usd),num(x.total_usd),100):null;
    const trend=(k,title)=>{const last=rows.at(-1),basis=last&&valid(last,k);const comparable=basis?rows.filter(r=>valid(r,k)?.coverage_key===basis.coverage_key):[];return [chart(title+' (%)',comparable,r=>share(valid(r,k)),pct),chart(title+' (USD)',comparable,r=>num(valid(r,k)?.identified_usd),compact)];};
    const coverage=x=>x?`${x.matched}/${x.priced}/${x.candidates}`:'—';
    return panel(dexOnly?'Safe-only POL ownership history':'Ownership history','Legacy configured Safe scope for POL. Latest daily observation; charts use the latest day’s matched and priced asset set only. Changes in value are not deposits or withdrawals.', chartGroup(...trend('dex','Identified POL'),...(dexOnly?[]:trend('vault','Treasury vault claims')))+researchDetails(detailKey,'Daily ownership &amp; coverage',()=>table(['Date','POL share','POL USD','DEX coverage',...(dexOnly?[]:['Vault share','Vault USD','Vault coverage'])],rows.slice().reverse(),r=>{const d=valid(r,'dex'),v=valid(r,'vault');return [esc(r.day),pct(share(d)),compact(num(d?.identified_usd)),coverage(r.dex),...(dexOnly?[]:[pct(share(v)),compact(num(v?.identified_usd)),coverage(r.vault)])];})+'<p class="sub">Coverage: matched / priced / candidates. Missing observations are not zero.</p>'));
}
// A compact directory of the configured financial accounts, not every protocol contract.
function protocolWalletDirectoryRows(){
    const rows=new Map(),add=(c,v,role,evidence)=>{
        const address=addressKey(v);if(!address||!explorers[c])return;
        const key=c+'/'+address,old=rows.get(key);
        if(old){if(!old.roles.includes(role)){old.roles.push(role);old.evidence.push(evidence);}return;}
        rows.set(key,{chain:c,address,roles:[role],evidence:[evidence]});
    };
    for(const c of arr(data?.chains))add(c.chain,c.configured_treasury,'DAO treasury','Configured treasury');
    const w=a().operating_wallet||{};
    for(const r of arr(w.chains)){
        if(addressKey(r.address)!==addressKey(w.address)||!addressKey(r.address))continue;
        add(r.chain,r.address,'Operating wallet',r.chain==='arbitrum'&&addressKey(r.address)===OPERATING_ADDRESS?'Confirmed role':(r.collected===true?'Balance observed; role unverified':'Network role unverified'));
    }
    if(arr(data?.chains).some(c=>c.chain==='base'))add('base',provisionalTreasuryAddress,liquidityWalletConfirmed()?'Protocol-owned liquidity wallet':'Protocol Treasury',liquidityWalletLabel());
    for(const role of walletRoleEvidence().filter(r=>r.category==='governance'))for(const c of ['arbitrum','ethereum','polygon'])add(c,role.address,role.role,'Team-confirmed address role; network permissions unverified');
    add('apechain','0x34f4911911a0883856e8d15e99fda2d8e0fdbf60','Gains multisig candidate','Provisional attribution');
    return [...rows.values()];
}
function protocolWalletGroups(){
    const groups=new Map();
    for(const r of protocolWalletDirectoryRows()){
        if(!groups.has(r.address))groups.set(r.address,{address:r.address,roles:new Set(),networks:[]});
        const g=groups.get(r.address);r.roles.forEach(role=>g.roles.add(role));g.networks.push(r);
    }
    const order=['arbitrum','base','polygon','megaeth','apechain','ethereum'];
    return [...groups.values()].map(g=>({...g,networks:g.networks.sort((a,b)=>order.indexOf(a.chain)-order.indexOf(b.chain))}));
}
function protocolWalletDirectory(){
    const groups=protocolWalletGroups();
    return panel('Protocol wallets',`${groups.length} unique addresses · ${groups.reduce((n,g)=>n+g.networks.length,0)} network entries`, '<div class="protocol-wallet-groups">'+groups.map(g=>`<div class="protocol-wallet-group"><div class="protocol-wallet-heading"><strong>${esc([...g.roles].join(' / '))}</strong><span class="protocol-wallet-address" title="${esc(g.address)}">${esc(g.address.slice(0,10)+'…'+g.address.slice(-6))}<button type="button" class="copy-wallet-address" data-address="${esc(g.address)}" aria-label="Copy wallet address" title="Copy address">⧉</button></span></div><div class="protocol-wallet-networks">${g.networks.map(r=>`<a class="protocol-wallet-network-link" href="${esc(explorers[r.chain]+'/address/'+g.address)}" target="_blank" rel="noopener noreferrer">${esc(chain(r.chain))}</a>`).join('')}${g.networks.some(r=>r.evidence.includes('Provisional attribution'))?'<span class="protocol-wallet-provisional">Provisional attribution</span>':''}${g.networks.some(r=>r.evidence.includes('Pending confirmation'))?'<span class="protocol-wallet-provisional">Pending confirmation</span>':''}</div></div>`).join('')+'</div><p class="sub"><a href="#sources/wallets">Full wallet &amp; contract registry</a> · <a href="#treasury/balances">Treasury balances</a></p>');
}
function overview(){
    const g=gains(),z=s(),ag=a(),sp=supply(),m=audit().valuation||{},oc=assetsOC(),n=currentNativeVolume(),vp=valuationPeriod,f=overviewFinancialPeriod(g,vp);
    const expanded=expandedAssetEvidence(),priced=expanded?{combined:expanded.subtotal,partial:!expanded.complete}:currentPricedAssets(), collateral=vaultCashDisplay();
    const summary=panel('Protocol balance sheet & market','Current snapshot · independent of reporting period',kpis(
        kpi(priced.partial?'Priced asset subtotal':'Est. gross assets',compact(priced.combined),priced.partial?'Priced subtotal · incomplete valuation':'Gross identified assets',expanded?'Expanded configured wallet and LP custody plus separate collectible, governance and vault components; excludes unknown OC.':'Includes confirmed gUSDm claims if verified, standard vault OC and operating wallet; excludes ownership-unknown OC.'),
        dollarKpi('Protocol vault assets',currentProtocolAssets().vault,'Excludes OC','Confirmed treasury gUSDm redemption claim; withdrawal restrictions unverified.'),
        kpi('Total vault collateral',compact(collateral.usd),collateral.partial?'Priced subtotal · '+collateral.covered+'/'+collateral.total+' vaults':'Physical token balances · LP capital included','Not protocol-owned assets or LP claims. Unpriced balances excluded from subtotal.'),
        kpi('GNS market cap',compact(m.market_cap_usd),m.apechain_included?'Escrow-adjusted 5-chain estimate':'4-chain effective supply estimate'),
        kpi('GNS price',num(priceMark())===null?'—':'$'+fmt(priceMark(),6),'Arbitrum price mark'),
        kpi('Trading volume · 24h',compact(n.volume_usd),'Rolling Gains API · '+n.covered_chains+'/4 chains')
    )+`<p class="sub overview-qualification">Gross assets include conditional vault OC ownership. Standard vault shortfalls are not netted: ${usd(oc.shortfall)} · Ownership-unknown OC excluded: ${usd(oc.unknown)} · OC coverage ${oc.covered}/${oc.count} standard vaults. <a href="#sources/history">Historical retrieval statistics →</a></p>`);
    const financialEvidence=()=>protocolAssetsPanel()+researchDetails('overview/all-period-evidence','All-period provider comparison (reference only)',()=>protocolTotals(false))+marketCapPanel(vp)+kpis(overviewRewardKpi(vp))+panel('Pending governance fees by chain','Current priced pending balances; not period revenue.',table(['Chain','USD','Share'],arr(ag.balances_by_chain).filter(x=>!String(x.chain).includes('subtotal')),r=>[esc(chain(r.chain)),usd(r.pending_gov_usd),num(r.pending_gov_share_pct)===null?shares(r.pending_gov_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct)]))+kpis(tokenKpi('Effective GNS supply',audit().valuation?.effective_supply_gns??sp.sum_effective_chain_supply,'Calculated supply'),tokenKpi('Identified dead GNS',sp.sum_dead_balances),kpi('Vault positions',usd(z.address_held_vault_usd),'Address-held','Treasury gUSDm attributed to protocol by maintainer; other holdings and withdrawal restrictions unverified.'))+overviewChainFees(vp);
    const detailGroups=()=>panel('Detailed evidence & history','Expand a group to view its existing metrics and charts. The reporting period still applies where indicated.',
        researchDetails('overview/financial-history','Treasury, price & market-cap history',()=>financialHistoryPanel(vp,'overview'))+
        researchDetails('overview/ownership-evidence','Liquidity ownership & ownership history',()=>overviewOwnershipPanel()+apeCustodyPanel()+overviewOwnershipHistory(vp))+
        researchDetails('overview/vault-detail','Vault collateralization & historical yields',()=>overviewVaultCoverage(vp))+
        researchDetails('overview/trading-detail','Trader settlement P&L & history',()=>traderPnlPanel(true,vp))+
        researchDetails('overview/holdings-detail','GNS holdings history',()=>overviewHoldingsHistory(vp)+'<p class="sub"><a href="#distribution/hourly">Detailed hourly history &amp; registry evidence</a></p>')+
        researchDetails('overview/wallet-directory','Protocol wallets & registry',()=>protocolWalletDirectory())+
        researchDetails('overview/financial-detail','Full financial calculations and chain breakdowns',financialEvidence));
    return head('Protocol overview','Current health and selected-period financials')+
        `<div class="overview-notices">${delistingBanner()}${legacySecurityBanner()}${legacyConversionBanner()}</div>`+
        `<div class="overview-dashboard">${summary}${overviewVaultRisk()}${overviewReportingControl(vp)}${overviewPeriodFinancialPanel(g,vp,f)}${traderRealizedPnlHistoryPreviewPanel('overview')}${researchDetails('overview/trading-summary','Open positions & trading diagnostics',overviewTradingSummary)}${detailGroups()}</div>`;
}

// Independent, read-only audit report produced by audit_governance_fees.py.
