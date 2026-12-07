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
    const d=a().gns_distribution||{}, categories=[['staking','Official staked GNS'],['cex','Known CEX balances'],['dex','Known DEX pool balances'],['staking_exchanges','Total staking & exchanges']], today=String(data.observed_at).slice(0,10), end=Date.parse(today), days=({'1d':1,'7d':7,'30d':30,'90d':90,'365d':365})[supplyPeriod], cutoff=days?end-days*86400000:-Infinity;
    const current=k=>k==='staking_exchanges'?d.staking_exchanges:arr(d.totals).find(t=>t.scope==='four_chains'&&t.category===k);
    const cohorts=arr(d.custody_cohorts).filter(r=>r&&typeof r.id==='string'&&['chain','venue'].includes(r.scope)&&['staking','cex','dex'].includes(r.category));
    const label=r=>(r.scope==='chain'?chain(r.chain):r.venue||'Unidentified venue')+' · '+({staking:'Official staking',cex:'CEX',dex:'DEX'}[r.category]);
    const options=[...categories,...cohorts.map(r=>['cohort:'+r.id,label(r)])], selected=options.find(r=>r[0]===custodyMetric)||options[0], k=selected[0], cohort=cohorts.find(r=>'cohort:'+r.id===k), scope=cohort?'cohorts':'totals', id=cohort?cohort.id:k;
    const key=current(k)?.coverage_key;
    const hourly=['1d','7d'].includes(supplyPeriod)&&Array.isArray(d.hourly_history);
    const history=hourly?custodyHourlySeries(d.hourly_history,scope,id,cohort?.coverage_key??key,data.observed_at,supplyPeriod):cohort?custodyCohortSeries(d.history,cohort,data.observed_at,supplyPeriod):key?arr(d.history).filter(r=>r.totals?.[k]?.coverage_key===key&&Date.parse(r.day)>=cutoff&&Date.parse(r.day)<=end&&Date.parse(r.observed_at)<=Date.parse(data.observed_at)&&num(r.totals[k].gns)!==null&&num(r.totals[k].gns)>=0):[];
    const percent=custodyUnit==='pct';
    const comparison=table(['Category','GNS','Supply share','1D %','7D %','30D %','365D %'],categories,([k,label])=>[esc(label),fmt(current(k)?.gns,2),custodyShareCell(d.supply_shares_pct?.totals?.[k]),...custodyPctCells(d.history,'totals',k,current(k))]);
    const detail=cohort?table(['GNS observed','Addresses read','Supply share','1D %','7D %','30D %','365D %'],[cohort],r=>[fmt(r.gns,2),fmt(r.read_count,0)+' / '+fmt(r.expected_count,0),custodyShareCell(d.supply_shares_pct?.cohorts?.[id]),...custodyPctCells(d.history,'cohorts',id,r)]):'';
    const breakdown=cohorts.length?'<details class="holdings-detail" data-pref="supply/custody-coverage"><summary>Chain and venue coverage</summary>'+table(['Series','GNS observed','Addresses read','Coverage'],cohorts,r=>[esc(label(r)),fmt(r.gns,2),fmt(r.read_count,0)+' / '+fmt(r.expected_count,0),r.coverage_key?'All identified addresses read':num(r.gns)!==null?'Partial subtotal':'Unavailable'])+'<p class="sub">Chain and venue groups overlap; do not add them together.</p></details>':'';
    return panel('GNS in staking & exchanges','Identified addresses on four core chains only. Historical comparisons require matching address sets; balance changes are not transfer flows. Combined total requires all three categories. Supply shares use effective four-chain arithmetic supply.',comparison+`<p class="sub">History uses the supply period selected above · ${hourly?'Hourly':'Daily'} observations.</p><div class="dashboard-filter-row">${selector('custodyMetric',options,k)}${selector('custodyUnit',[['gns','GNS'],['pct','% of supply']],custodyUnit)}</div>`+detail+chart(selected[1]+' history ('+(percent?'% of supply':'GNS')+')',history,r=>percent?r.supply_shares_pct?.[scope]?.[id]:r[scope]?.[id]?.gns,percent?pct:fmt,null,hourly?3600000:86400000)+`<p class="sub">${history.length} comparable observations · <a href="#distribution">Wallets, pools &amp; staking details →</a></p>`+breakdown);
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
function supplyCharts(section="main"){
    let au=audit(),basis=au.valuation?.basis,day=String(data.observed_at).slice(0,10),days=({ '1d':1,'7d':7,'30d':30,'90d':90,'365d':365 })[supplyPeriod],cutoff=days?Date.parse(day)-days*86400000:-Infinity;
    let stocks=stockRows().filter(r=>Date.parse(r.day)>=cutoff).map(r=>r.day===day?{...r,effective_supply:au.four_chain_effective_supply??supply().sum_effective_chain_supply,contract_supply_four_chain:au.four_chain_contract_supply??supply().sum_contract_supply,burn_sink_gns:au.four_chain_burn_sink_balance??supply().sum_dead_balances,legacy_gns_equivalent:au.legacy_theoretical_gns_equivalent,gross_reconstructed_gns:identifiedLegacyAdjusted(au,'four_chain_contract_supply','four_chain_gross_plus_identified_legacy')}:r);
    let extra={market_cap:'Calculated GNS market cap',gns_price_usd:'GNS price',contract_supply_four_chain:'Contract supply (4 chains)',burn_sink_gns:'GNS at burn addresses',legacy_gns_equivalent:'Legacy GNS equivalent',gross_reconstructed_gns:'Reconstructed gross supply'};
    let effective=r=>basis==='effective_four_chain_v1'||!basis?r.effective_supply:r.market_cap_basis===basis?r.valuation_effective_supply:null;
    const draw=k=>chart(extra[k]||'Effective GNS supply history',stocks,k==='effective'?effective:k,k==='market_cap'?compact:k==='gns_price_usd'?v=>'$'+fmt(v,6):fmt);
    if(section==='scenario')return chartGroup(chart('Effective GNS + theoretical GFARM2 equivalent',stocks,historicalLegacyScenario,fmt));
    if(section==='gross')return chartGroup(draw('gross_reconstructed_gns'));
    if(section==='legacy')return chartGroup(draw('legacy_gns_equivalent'));
    if(section==='contract')return chartGroup(draw('contract_supply_four_chain'),draw('burn_sink_gns'));
    return panel('Token supply history','Latest daily snapshots. Effective supply uses a consistent scope.',selector('supplyPeriod',supplyPeriods,supplyPeriod)+chartGroup(draw('effective'),draw('market_cap'),draw('gns_price_usd')));
}
function vaultCharts(){const v=selectedHistoryVault(filtered(data.vaults));return v?chart(chain(v.chain)+' / '+v.vault+' epoch coverage history',stockRows(),r=>r.vault_oc?.[v.chain+'/'+v.vault],pct,collateralScale):'';}

function ocbVolumes(){let b=arr(data.benchmarks).find(b=>b.id==='perp-daily-volume'),h=arr(a().daily_history?.flows);let rows=arr(b?.rows);if(!rows.length&&!h.length)return '';let names=[...new Set([...rows.map(r=>r.venue),...h.flatMap(r=>Object.keys(r.ocb_volume||{}))])];let days=Number(valuationPeriod.replace('d','')),latest=new Date(Date.parse(data.observed_at)-86400000).toISOString().slice(0,10),first=Date.parse(latest)-(days-1)*86400000;return panel('Volume — OpenChainBench','Separate completed-day source; do not combine with DefiLlama. Longer totals require every day; all-time coverage is not established.',table(['Venue','Volume','Coverage'],names.map(name=>{let obs=h.filter(r=>Date.parse(r.day)>=first&&r.day<=latest&&num(r.ocb_volume?.[name])!==null);let direct=rows.find(r=>r.venue===name);let directOK=freshBenchmark(b)&&b?.unit==='usd'&&benchmarkValue(b,direct)!==null&&String(b?.as_of).slice(0,10)===String(data.observed_at).slice(0,10);return {name,volume:valuationPeriod==='1d'?(obs.find(r=>r.day===latest)?.ocb_volume[name]??(directOK?direct?.value:null)):valuationPeriod!=='all'&&obs.length===days?obs.reduce((s,r)=>s+Number(r.ocb_volume[name]),0):null,coverage:valuationPeriod==='all'?'Lifetime unavailable':valuationPeriod==='1d'&&directOK&&num(direct?.value)!==null?'1 / 1':obs.length+' / '+days}}),r=>[esc(r.name),compact(r.volume),esc(r.coverage)]));}
// Standard-vault ownership follows the research classification supplied by the user.
const unknownOC=v=>['gbtcusd','gusdm'].includes(String(v.vault).toLowerCase());
function netOCUnits(v){let ratio=num(v.collateralization_pct),claims=num(v.lp_claims);return num(v.oc_net_units)??([ratio,claims].some(x=>x===null||x<0)?null:(ratio/100-1)*claims);}
function netOC(v){let units=netOCUnits(v),price=num(v.price_usd);return num(v.oc_net_usd)??(units===null||price===null||price<0?null:units*price);}
function vaultUC(v){let n=netOC(v);return num(v.oc_shortfall_usd)??(n===null?null:Math.max(0,-n));}
function vaultCollateralValuePanel(){
    const rows=filtered(data.vaults), side=(v,k)=>{let n=netOCUnits(v);return num(v[k])??(n===null?null:Math.max(0,k==='uc_units'?-n:n));};
    return panel('Overcollateralization & undercollateralization','OC/UC = (contract collateralization ratio − 100%) × LP claims. Positive OC and UC shortfall are shown separately; not vault cash minus claims.',
      table(['Chain / vault','Collateralization','OC · collateral units','UC · collateral units','OC · USD','UC · USD','Net OC / UC · USD','OC ownership'],rows,v=>[vaultLink(v),colored(pct(v.collateralization_pct),num(v.collateralization_pct)===null?null:Number(v.collateralization_pct)-100),fmt(side(v,'oc_units'),6),fmt(side(v,'uc_units'),6),usd(vaultOC(v)),usd(vaultUC(v)),colored(usd(netOC(v)),netOC(v)),esc(v.oc_ownership||(unknownOC(v)?'Unknown':'Protocol-owned (assumption)'))])+
      '<p class="sub">Collateral units remain separate. USD uses the recorded collateral price; missing prices do not suppress available unit values. Positive OC ownership is not established for every vault.</p>');
}
function vaultOCMonitoringPanel(){
    const rows=filtered(data.vaults), key=v=>v.chain+'/'+v.vault;
    const history=stockRows();
    const holdings=table(['Vault','OC · USD','UC · USD','Depletion reserve (units)','Lifetime depleted collateral (units)'],rows,v=>[vaultLink(v),usd(vaultOC(v)),usd(vaultUC(v)),fmt(v.assets_to_deplete_units,6),fmt(v.depleted_lifetime_collateral_units,6)]);
    const graphs=rows.map(v=>chartGroup(chart(key(v)+' · OC in USD',history,r=>r.vault_oc_usd?.[key(v)]),chart(key(v)+' · UC in USD',history,r=>r.vault_uc_usd?.[key(v)]),chart(key(v)+' · Depletion reserve',history,r=>r.vault_depletion_reserve?.[key(v)],x=>fmt(x,4)),chart(key(v)+' · Lifetime depleted collateral',history,r=>r.vault_depleted_collateral?.[key(v)],x=>fmt(x,4)))).join('');
    return panel('Epoch OC & depletion history','Published contract-accounting observations. Track the collateral buffer and depletion balances. A depletion reserve or counter is not a treasury withdrawal.',holdings+'<details class="holdings-detail" data-pref="vaults/oc-history"><summary>OC, UC and depletion history</summary>'+graphs+'</details><p class="sub">The GToken ABI exposes <code>assetsToDeplete</code> and <code>getTotalDepleted</code>. Ordinary depletion may be linked to GNS burning. '+link('https://www.codeslaw.app/contracts/arbitrum/0xeb754588eff264793bb80be65866d11bc8d6cbdd','Vault ABI')+' · '+link('https://gov.gains.trade/t/make-gains-great-again/226','Earlier OC governance context')+' · <a href="#treasury">Direct wallet transfer evidence</a></p>');
}
function ocReconciliationPanel(){
    const report=dailyGovernance, rows=arr(report?.oc_reconciliation).filter(r=>selectedChain==='all'||r.chain===selectedChain);
    const val=x=>num(x)===null?'—':fmt(x,8);
    const explanation='Collateral units per vault and audit interval. A buffer change can reflect P&L, deposits, withdrawals or accounting changes; a direct receipt is not proof of OC recovery. Overlapping intervals are not additive.';
    return panel('OC to wallet reconciliation',explanation,`<p class="sub">${esc(report?.archive_month||'Recent archive')} · ${rows.length} observed interval comparisons · ${rows.filter(r=>r.status==='Comparable snapshots').length} with matching pinned snapshots.</p>`+(rows.length?table(['Interval end UTC','Vault','OC/UC before','OC/UC after','Net buffer reduction','Direct receipt','Difference','Recipients & evidence'],rows.slice(0,200),r=>[esc(dt(r.after_utc)),addressLink(r.chain,r.vault_address,chain(r.chain)+' / '+r.vault),val(r.before_net_oc_units),val(r.after_net_oc_units),val(r.net_oc_reduction_units),val(r.receipt_units),val(r.unexplained_difference_units),arr(r.recipients).map(x=>addressLink(r.chain,x)).join('<br>')+'<br>'+arr(r.transactions).map(x=>txLink(r.chain,x)).join('<br>')]):callout(report?'No direct vault receipts eligible for comparison in this archive. Check transfer coverage; a missing comparison is not zero.':'Wallet archive not loaded.'))+'<p class="sub">Positive OC/UC = excess collateral; negative = shortfall. Difference = net buffer reduction minus observed direct receipts. No cross-token sum. <a href="#vaults">Vault health</a></p>');
}
function protocolTransferEvidence(){
    const scans=timelockGroups().filter(([c,g])=>(selectedChain==='all'||c===selectedChain)&&g.vault_token_transfers?.protocol_reconciliation).map(([c,g])=>({chain:c,...g.vault_token_transfers.protocol_reconciliation}));
    if(!scans.length)return '';
    const rows=scans.flatMap(g=>arr(g.rows).map(r=>({...r,chain:g.chain})));
    const labels={asset_send:'Matched asset send',lp_withdrawal:'Matched LP withdrawal',ambiguous:'Ambiguous match',unmatched:'No matching event',outside_overlap:'Outside overlapping coverage'};
    return '<details><summary>Independent ERC-20 receipt reconciliation</summary><p class="sub">Retained token outflows to current protocol addresses. These may describe the same movements as the vault event totals above; do not add them together.</p>'+ (rows.length?table(['Vault','Recipient','Evidence','Transfers','Collateral'],rows,r=>{const v=timelockVault({...r,target:r.address}),same=v&&addressKey(v.asset)===addressKey(r.asset),amount=typeof r.assets_raw==='string'&&/^\d+$/.test(r.assets_raw)?exactVaultAmount(BigInt(r.assets_raw),same?v.asset_decimals:null):'Unknown';return [esc(chain(r.chain)+' / '+r.vault),addressLink(r.chain,r.recipient),esc(labels[r.classification]||r.classification),fmt(r.count,0),esc(amount)+(same&&num(v.asset_decimals)!==null?' '+esc(vaultCollateralUnit(v)):!same?' '+addressLink(r.chain,r.asset):'')];}):'<p>No matching transfer rows in the retained validated ranges.</p>')+'<p class="sub">Historical wallet ownership and OC recovery purpose remain unverified.</p></details>';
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
    const detail=months.map(month=>`<details><summary>${esc(month)}</summary>${table(['UTC day','Vault','Recipient','Event type','Collateral'],rows.filter(r=>month==='Unknown date'?!/^\d{4}-\d{2}-\d{2}$/.test(r.day||''):r.day?.startsWith(month+'-')),r=>[esc(r.day||'Unknown'),esc(chain(r.chain)+' / '+r.vault),identity(r),esc(r.kind.replaceAll('_',' ')),typeof r.assets_raw==='string'&&/^\d+$/.test(r.assets_raw)?amount(r,BigInt(r.assets_raw)):'Unknown'])}</details>`).join('');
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
    return panel('Vault-to-wallet transfers','Direct underlying-token receipts only. These are candidates for OC retrieval, not proof of the purpose of the transfer.',`<p class="sub">${esc(scope)} · ${rows.length} observed transfer${rows.length===1?'':'s'} · uses the month selected in Daily wallet movements.</p>`+(rows.length?table(['UTC time','Vault','Amount (units)','Recipient','Match basis','Transaction'],rows.slice(0,200),e=>[esc(lockWhen(e.timestamp)),addressLink(e.chain,e.from,chain(e.chain)+' / '+e.vault),fmt(e.units,8),addressLink(e.chain,e.to,e.role==='operating'?'Operating wallet':'DAO treasury'),esc(e.basis),txLink(e.chain,e.transaction)]):callout(report?'No direct vault-to-wallet receipts retained in this archive. Indirect routes and incomplete scans may be missing.':'Load the wallet archive to view transfer evidence.'))+`<details class="holdings-detail" data-pref="treasury/vault-depletions"><summary>On-chain depletion events (${depletions.length})</summary><p class="sub">${scans.filter(x=>x.complete).length}/${scans.length} recorded depletion scans complete. Depletion may be ordinary OTC/burn activity, not DAO spending.</p>${table(['UTC time','Vault','Collateral units','GNS units','Caller','Matched recipient','Transaction'],depletions.slice(0,200),e=>[esc(lockWhen(e.timestamp)),addressLink(e.chain,e.vault_address,chain(e.chain)+' / '+e.vault),fmt(e.collateral_units,8),fmt(e.gns_units,8),addressLink(e.chain,e.caller),e.recipient?addressLink(e.chain,e.recipient):'Unverified',txLink(e.chain,e.transaction)])}</details>`);
}
function vaultOC(v){let n=netOC(v);return num(v.oc_usd)??(n===null?null:Math.max(0,n));}
function assetsOC(){let vs=arr(data.vaults),owned=vs.filter(v=>!unknownOC(v)),other=vs.filter(unknownOC),oc=owned.length?sum(...owned.map(vaultOC)):null,unknown=other.length?sum(...other.map(vaultOC)):null,shortfall=owned.length?sum(...owned.map(v=>{let n=netOC(v);return n===null?null:Math.max(0,-n)})):null;return {oc,unknown,shortfall,total:num(a().protocol_assets?.estimated_gross_assets_usd)??(a().protocol_assets?null:sum(a().wallet_dex_pending_gov_usd??sum(s().wallet_erc20_usd,s().dex_total_usd,s().pending_gov_usd),oc)),covered:owned.filter(v=>vaultOC(v)!==null).length,count:owned.length};}
function rewardWindows(){let windows=a().vault_reward_periods||{};return periodOptions.map(([key,label])=>({key,label:key==='all'?'Available history':label,...(windows[key]||{})}));}
function rewardElapsed(r){let ms=Date.parse(r.to_utc)-Date.parse(r.from_utc);if(!Number.isFinite(ms)||ms<0)return '—';let hours=Math.floor(ms/3600000),mins=Math.floor(ms/60000)%60;return (hours>=24?Math.floor(hours/24)+'d ':'')+(hours%24)+'h '+mins+'m';}
function rewardPanel(){let windows=rewardWindows(),w=windows.find(r=>r.key===rewardPeriod)||{},rows=filtered(w.rows),selected=selectedChain==='all';let coverage=xs=>xs.length?xs.filter(r=>num(r.reward_counter_delta_units)!==null).length+'/'+xs.length:'—';let totals=xs=>xs.length?sum(...xs):null;return panel('Vault rewards & fee accrual','Latest snapshot vs latest snapshot on the target UTC date (1/7/30/365 days back); all time starts at oldest available snapshot, not protocol inception. USD at current prices; implied fees = pending change + indexed claims, only with covered matching block ranges. Missing is not zero.',selector('rewardPeriod',periodOptions.map(([k,l])=>[k,k==='all'?'Available history':l]),rewardPeriod)+kpis(kpi('Reward increase',usd(totals(rows.map(r=>r.reward_delta_current_mark_usd))),coverage(rows)+' vaults with reward data'),kpi('Implied fee accrual',usd(totals(rows.map(r=>r.implied_gov_accrual_current_mark_usd))),rows.length?rows.filter(r=>num(r.implied_gov_accrual_units)!==null).length+'/'+rows.length+' vaults with accrual data':'No coverage'),kpi('From',dt(w.from_utc)),kpi('To',dt(w.to_utc)))+table(['Vault','Reward increase (units)','Reward USD','Pending fee change (units)','Indexed claims (units)','Implied fee accrual (units)','Implied fee accrual USD'],rows,r=>[vaultLink(r),fmt(r.reward_counter_delta_units,6),usd(r.reward_delta_current_mark_usd),fmt(r.pending_gov_net_change_units,6),fmt(r.indexed_claim_event_units,6),fmt(r.implied_gov_accrual_units,6),usd(r.implied_gov_accrual_current_mark_usd)])+(!w.from_utc?'<p class="sub">No archived snapshot on the required UTC baseline date. Choose Available history to see the measured interval; it may be shorter than this period.</p>':''))+panel('Vault rewards & accrual across periods','All configured vaults; totals require complete priced coverage. Available history may be shorter than a day. Missing target dates are not replaced with shorter intervals.',table(['Period','From UTC','To UTC','Elapsed','Reward USD','Implied fee accrual USD','Reward coverage','Fee coverage'],windows,r=>[esc(r.label),esc(dt(r.from_utc)),esc(dt(r.to_utc)),esc(rewardElapsed(r)),usd(r.reward_usd),usd(r.fee_accrual_usd),num(r.vault_count)>0?fmt(r.reward_covered,0)+'/'+fmt(r.vault_count,0):'—',num(r.vault_count)>0?fmt(r.fee_covered,0)+'/'+fmt(r.vault_count,0):'—']));}
// Configured wallet holdings: common configured symbol, but native GNS is kept distinct from lookalikes.
function walletGroups(){let rows=filtered(data.wallet_tokens),groups=new Map();for(let r of rows){let sym=String(r.symbol||'Unknown'),key=r.native_gns===true?'native:GNS':sym.toUpperCase()==='GNS'||!r.symbol?'contract:'+String(r.token||r.chain):'symbol:'+sym.toUpperCase();if(!groups.has(key))groups.set(key,{symbol:r.native_gns===true?'GNS':sym,rows:[]});groups.get(key).rows.push(r);}return [...groups.values()].map(g=>({symbol:g.symbol,units:sum(...g.rows.map(r=>r.amount)),usd:sum(...g.rows.map(r=>r.usd)),chains:[...new Set(g.rows.map(r=>r.chain))],count:g.rows.length,read:g.rows.filter(r=>num(r.amount)!==null).length})).sort((a,b)=>(b.usd??-1)-(a.usd??-1));}
function priceMark(){return num(audit().valuation?.price_usd);}
function stockRows(){let g=gains(),m=audit().valuation||{},day=String(data.observed_at).slice(0,10),rows=arr(a().daily_history?.stocks).filter(r=>r.day<day).map(r=>({...r,market_cap:r.market_cap_basis===m.basis?r.market_cap:null,p_revenue_1d:r.market_cap_basis===m.basis?r.p_revenue_1d:null,p_revenue_7d:r.market_cap_basis===m.basis?r.p_revenue_7d:null}));return [...rows,{day,observed_at:data.observed_at,market_cap:m.market_cap_usd,market_cap_basis:m.basis,p_revenue_1d:g.p_revenue_1d,p_revenue_7d:g.p_revenue_7d,effective_supply:audit().four_chain_effective_supply,valuation_effective_supply:m.effective_supply_gns,protocol_assets_usd:assetsOC().total,asset_components:{wallet_erc20_usd:s().wallet_erc20_usd,dex_principal_usd:s().dex_principal_usd,dex_collectible_usd:s().dex_collectible_usd,pending_gov_usd:s().pending_gov_usd,protocol_oc_usd:assetsOC().oc,operating_wallet_usd:operatingSubtotal(),conditional_assets_usd:sum(assetsOC().total,operatingSubtotal())},vault_share_marks:Object.fromEntries(arr(data.vaults).filter(v=>v.contract&&String(v.vault).toLowerCase()==='ggns').map(v=>[v.contract,v.assets_per_share])),gns_price_usd:priceMark(),vault_oc:Object.fromEntries(arr(data.vaults).map(v=>[v.chain+'/'+v.vault,v.collateralization_pct]))}];}
function stockChange(key,days){let rows=stockRows(),now=rows.at(-1),d=new Date(Date.parse(now.day)-days*86400000).toISOString().slice(0,10),old=rows.find(r=>r.day===d),get=r=>key==='conditional_assets_usd'?r?.asset_components?.[key]:r?.[key];return num(get(now))!==null&&num(get(old))>0?(Number(get(now))/Number(get(old))-1)*100:null;}
function assetHistory(){let rows=stockRows(),days=({ '1d':1,'7d':7,'30d':30,'365d':365 })[assetsPeriod],now=rows.at(-1),cutoff=days?Date.parse(now.day)-days*86400000:-Infinity,shown=rows.filter(r=>Date.parse(r.day)>=cutoff),base=days?shown.find(r=>Date.parse(r.day)===cutoff):shown[0],components=[['Total estimated protocol assets','conditional_assets_usd'],['Assets excluding operating wallet','protocol_assets_usd'],['Operating wallet','operating_wallet_usd'],['Treasury token balances','wallet_erc20_usd'],['DEX principal','dex_principal_usd'],['DEX collectibles','dex_collectible_usd'],['Accrued governance fees','pending_gov_usd'],['Protocol-owned OC','protocol_oc_usd']],get=(r,k)=>k==='protocol_assets_usd'?r?.[k]:r?.asset_components?.[k];return panel('Protocol assets over time','Latest recorded daily USD marks. Changes reflect prices and balances, not necessarily realized income. Exact baseline day required for period changes.',selector('assetsPeriod',periodOptions,assetsPeriod)+table(['Asset component','Current','Baseline','Change USD','Change %'],components,([label,k])=>{let a=num(get(now,k)),b=base&&base.day!==now.day?num(get(base,k)):null,delta=a===null||b===null?null:a-b,p=safeRatio(delta,b,100);return [esc(label),usd(a),usd(b),colored(usd(delta),delta),colored(p===null?'—':signed(p)+'%',p)]})+`<p class="sub">Baseline: ${esc(base&&base.day!==now.day?base.day:'Not available')} · ${shown.length} daily observations</p>`+selector('assetHistoryChoice',components.map(([label,k])=>[k,label]),assetHistoryChoice)+chart(components.find(([,k])=>k===assetHistoryChoice)?.[0]||'Total estimated protocol assets',shown,r=>get(r,assetHistoryChoice)));}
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
function weightedOC(c){let rows=arr(data.vaults).filter(v=>c==='Configured chain sum'||v.chain===c);let weights=rows.map(v=>{let p=num(v.price_usd),claims=num(v.lp_claims),ratio=num(v.collateralization_pct);return p!==null&&p>=0&&claims!==null&&claims>=0&&ratio!==null&&ratio>=0?[p*claims,ratio]:null});if(!weights.length||weights.some(w=>w===null))return null;let denom=weights.reduce((n,w)=>n+w[0],0);return denom>0?weights.reduce((n,w)=>n+w[0]*w[1],0)/denom:null;}
function marketCapPanel(){let g=gains(),m=audit().valuation||{},t=sum(assetsOC().total,operatingSubtotal());return panel('GNS market capitalization','Effective GNS supply × Arbitrum GNS price. ApeChain enters the primary basis only with fresh pinned blocks, matched canonical mappings and exact backing, net of escrow. Global circulation remains unverified. Historical market-cap changes require the same valuation basis.',kpis(kpi('GNS market cap',usd(m.market_cap_usd),m.apechain_included?'Escrow-adjusted 5-chain estimate':'4-chain effective supply estimate'),kpi('GNS price',num(priceMark())===null?'—':'$'+fmt(priceMark(),6),'Arbitrum price mark'),kpi('Market cap / assets',mul(safeRatio(m.market_cap_usd,t)),'Gross identified assets'))+`<details class="holdings-detail" data-pref="overview/market-cap-detail"><summary>Valuation basis &amp; changes</summary>`+kpis(kpi('Effective GNS used',fmt(m.effective_supply_gns,2)),kpi('Assets / market cap',pct(safeRatio(t,m.market_cap_usd,100)),'Not net asset value'))+table(['Period','Market cap change','GNS price change','Protocol assets change'],[['Day',1],['Week',7],['Month',30],['Year',365]],r=>[esc(r[0]),...['market_cap','gns_price_usd','conditional_assets_usd'].map(k=>{let v=stockChange(k,r[1]);return colored(v===null?'—':signed(v)+'%',v)})])+'</details>');}
function apePanel(){let au=audit(),m=au.valuation||{},b=au.apechain_bridge||{};return panel('ApeChain GNS reconciliation','ApeChain standard gateway holds parent GNS backing. Simply adding the child supply can count the same tokens twice. Fresh pinned blocks, exact backing and pinned token mapping are required for primary valuation; current end-to-end availability is not established.',kpis(kpi('ApeChain effective GNS',fmt(au.apechain?.effective_supply,6)),kpi('Arbitrum gateway escrow',fmt(b.escrow_gns,6)),kpi('Escrow minus child gross supply',fmt(b.escrow_minus_child_supply,6)),kpi('Canonical mapping',yes(b.mapping_matches),b.state||'Not collected'),kpi('ApeChain block',num(au.apechain?.timestamp)===null?'—':dt(new Date(Number(au.apechain.timestamp)*1000).toISOString()),b.blocks_fresh===true?'Fresh':b.blocks_fresh===false?'Stale or unavailable':'Archived'))+table(['Valuation basis','Effective GNS','Market cap'],[['Four-chain estimate',au.four_chain_effective_supply,m.four_chain_market_cap_usd],['Five-chain sum (possible double count)',m.apechain_inclusive_supply_gns,m.apechain_inclusive_market_cap_usd],['Five-chain net of identified escrow',m.apechain_escrow_adjusted_supply_gns,m.apechain_escrow_adjusted_market_cap_usd],['Primary valuation basis',m.effective_supply_gns,m.market_cap_usd]],r=>[esc(r[0]),fmt(r[1],6),usd(r[2])])+`<p>${esc(m.apechain_status||'Awaiting new collector evidence')} · ${addressLink('arbitrum',b.gateway,'Gateway')} · ${link(b.source||'https://arbiscan.io/tx/0x8292274a1b4c433a27736c05e3f541cfa5d804eebdb401211d5dfe9ba38bd8c7','Historical GNS deposit')}</p>`);}
function bridgeDeliveryPanel(){const q=audit().delivery_summary;if(!q)return '';return panel('Verified bridge deliveries','Bounded recent matched receipts only, not a daily or lifetime bridge total. No global issuance adjustment is made.',kpis(kpi('Matched deliveries',fmt(q.matched_deliveries,0)),kpi('Observed bridged GNS',fmt(q.observed_matched_gns,6)),kpi('Conflicting candidates excluded',fmt(q.conflicting_candidates,0)),kpi('Rejected evidence rows',fmt(q.rejected_rows,0)))+table(['Source','Destination','Deliveries','Matched GNS'],arr(q.routes),r=>[esc(chain(r.source_chain)),esc(chain(r.destination_chain)),fmt(r.deliveries,0),fmt(r.matched_gns,6)]));}
function retainedBridgePanel(){const h=audit().delivery_history;if(!h)return '';const q=h.summary||{};return panel('Retained bridge deliveries','Unique receipt-matched candidates retained across publications. Not lifetime or period totals; no global issuance adjustment.',(h.capacity_reached?'<p>Archive capacity reached; totals unavailable.</p>':'')+kpis(kpi('Retained matched deliveries',fmt(q.matched_deliveries,0)),kpi('Retained matched GNS',fmt(q.observed_matched_gns,6)),kpi('Conflicting candidates',fmt(q.conflicting_candidates,0)))+table(['Source','Destination','Deliveries','Matched GNS'],arr(q.routes),r=>[esc(chain(r.source_chain)),esc(chain(r.destination_chain)),fmt(r.deliveries,0),fmt(r.matched_gns,6)]));}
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
      table(['Chain','24h volume','48h volume','72h volume','72h source update UTC'],Object.keys(ids),c=>[esc(chain(c)),...windows.map(w=>value(c,w)),esc(stamp(find(c,'72h')))])+
      (pairs.length?table(['Chain','Pair','Asset class','72h volume','Reported records'],pairs,r=>[esc(chain(r.chain)),esc(r.pair||'Index '+r.pair_index),esc(r.asset_class),reconciledVolumeCell(r),fmt(r.trades,0)]):'<p class="sub">Pair and asset-class breakdown unavailable: raw trade records have not been reconciled. See <a href="#sources">Sources &amp; coverage</a>.</p>')+
      (classes.length?table(['Chain','Asset class','72h volume'],classes,r=>[esc(chain(r.chain)),esc(r.asset_class),reconciledVolumeCell(r)]):'')+
      '<p class="sub"><a href="#sources">Volume sources &amp; reconciliation</a></p>');
}
function volumeEvidence(){
    const sources=a().volume_sources||{},pages=arr(sources.pages),n=arr(a().native_volume).filter(r=>r.window==='24h'),archive=arr(a().native_volume_history?.days),own=arr(a().free_volume_history?.venues?.gains?.days).map(([day,v])=>({day,v:num(v)})).filter(r=>r.v!==null&&r.v>=0).sort((a,b)=>a.day.localeCompare(b.day));
    let total=0;const cumulative=own.map(r=>({...r,subtotal:total+=r.v}));
    const ids={arbitrum:42161,base:8453,polygon:137,megaeth:4326,apechain:33139},api=c=>'https://backend-global.gains.trade/api/trading-history/24h/stats?chainId='+ids[c];
    return panel('Volume sources & reconciliation','Native Gains rolling 24-hour data is primary for current activity. Public lifetime counters are rounded and can have different historical scopes. OpenChainBench completed days are separate; never add providers or sum overlapping rolling windows.',
        table(['Provider / scope','Lifetime volume','Reported 24h','Reported 7d','Reported 30d','Retrieved UTC','Status / source'],['gains','defillama'].map(provider=>({provider,...pages.find(r=>r.provider===provider)})),r=>[esc(r.provider==='gains'?'Official Gains website':'DeFiLlama public page'),compact(r.values?.all?.value_usd),compact(r.values?.['24h']?.value_usd),compact(r.values?.['7d']?.value_usd),compact(r.values?.['30d']?.value_usd),esc(dt(r.observed_at)),esc(r.status||'Not collected')+' · '+link(r.provider==='gains'?'https://gains.trade/':'https://defillama.com/protocol/gains-network?groupBy=cumulative','Verify')])+
        `<p class="sub">DeFiLlama API lifetime: ${esc(compact(sources.defillama_api_lifetime_usd))} · ${link('https://defillama.com/protocol/gains-network','Verify protocol')} · ${link('https://github.com/GainsNetwork-org/gtrade-stats-subgraph','Official subgraph source')}</p>`+
        table(['Chain','Rolling 24h volume','Reported trades','API observation UTC','Source'],Object.keys(ids),c=>{const r=n.find(r=>r.chain===c),t=num(r?.updated_at_raw);return [esc(chain(c)),compact(r?.volume_usd),fmt(r?.trades,0),esc(t===null?'—':dt(new Date(t>=1e12?t:t*1000).toISOString())),link(api(c),'Verify JSON')];})+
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
function reportedFinancialComparison(rows){
    return panel('Provider-reported 30-day financials','DeFiLlama total30d counters are separate from sums of 30 completed UTC days. No gap filling; parent and product scopes can overlap. Revenue capture uses the same provider time basis.',table(['Protocol','Reported fees','Reported revenue',captureLabel,'Verify source'],rows,r=>[marketLabel(r),compact(r.reported_fees_30d),compact(r.reported_revenue_30d),captureCell(revenueCapture(r,'30d',true)),[num(r.reported_fees_30d)!==null?link(financialApi(r.protocol,'fees'),'Fees JSON'):'',num(r.reported_revenue_30d)!==null?link(financialApi(r.protocol,'revenue'),'Revenue JSON'):''].filter(Boolean).join(' · ')||'—'])+`<p class="sub">Snapshot: ${esc(dt(data.observed_at))}. Live API values may have changed. A dash means no validated observation, not zero.</p>`);
}
function protocolTotals(includeEvidence=true){
    const g=gains(),n=nativeVolume(),h=a().free_volume_history||{},pages=arr(a().volume_sources?.pages),official=pages.find(r=>r.provider==='gains'),llama=pages.find(r=>r.provider==='defillama'),periods=['1d','7d','30d','365d','all'],fields=[['Trading volume — OpenChainBench','ocb'],['Trading volume — DeFiLlama','volume'],['Trading fees','fees'],['Protocol revenue','revenue'],['Verified holder revenue','holder_revenue'],[captureLabel,'capture']];
    const end=h.end_exclusive_utc,parsed=Date.parse(end),last=Number.isFinite(parsed)?new Date(parsed-86400000).toISOString().slice(0,10):'Unavailable';
    return panel('gTrade totals by period','Completed UTC days are distinct from rolling 24 hours. OpenChainBench and DeFiLlama can use different historical scopes; do not add their figures. Lifetime volume is only a provider-reported cumulative total. Missing values are not zero. Revenue as % of reported fees is period revenue divided by period fees, not profit margin.',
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
// Composition of the existing gross asset scope, not additional assets. Match GNS by chain contract, never ticker alone.
function ownGnsComposition(){
    const cs=arr(data.chains), address=v=>String(v||'').match(/0x[0-9a-f]{40}$/i)?.[0].toLowerCase(), canonical=new Map(cs.map(c=>[c.chain,address(c.token||c.supply?.token)])), isGns=(c,t)=>!!canonical.get(c)&&canonical.get(c)===address(t), complete=cs.length>0&&cs.every(c=>canonical.get(c.chain));
    const wallet=arr(data.wallet_tokens).filter(r=>isGns(r.chain,r.token)), dex=arr(data.dex_positions).flatMap(r=>arr(r.tokens).filter(t=>isGns(r.chain,t.token)).map(t=>({...t,chain:r.chain}))), fees=arr(data.governance_fees).filter(r=>isGns(r.chain,r.token)), vaults=arr(data.vaults).filter(v=>!unknownOC(v)&&isGns(v.chain,v.asset)), operating=arr(a().operating_wallet?.chains).flatMap(r=>arr(r.tokens).filter(t=>isGns(r.chain,t.token)).map(t=>({...t,chain:r.chain}))), allChains=rs=>complete&&cs.every(c=>rs.some(r=>r.chain===c.chain));
    const row=(label,rs,units,mark,ok)=>({label,units:ok?sum(...rs.map(units)):null,usd:ok?sum(...rs.map(mark)):null});
    const rows=[row('DAO / configured wallet holdings',wallet,r=>r.amount,r=>r.usd,allChains(wallet)),row('DEX principal',dex,r=>r.principal,r=>r.principal_usd,complete&&Array.isArray(data.dex_positions)&&num(s().dex_principal_usd)!==null&&data.dex_positions.every(r=>arr(r.tokens).length)),row('DEX collectibles',dex,r=>r.collectible,r=>r.collectible_usd,complete&&Array.isArray(data.dex_positions)&&num(s().dex_collectible_usd)!==null&&data.dex_positions.every(r=>arr(r.tokens).length)),row('Pending governance fees',fees,r=>r.pending,r=>r.usd,complete&&fees.length>0&&num(s().pending_gov_usd)!==null),row('Estimated protocol-owned vault OC',vaults,r=>{let n=netOCUnits(r);return n===null?null:Math.max(0,n)},vaultOC,complete&&vaults.length>0&&num(assetsOC().oc)!==null)];
    const op=row('Operating wallet',operating,r=>r.amount,r=>r.usd,allChains(operating)&&operatingSubtotal()!==null), total={label:'Excluding operating wallet',units:sum(...rows.map(r=>r.units)),usd:sum(...rows.map(r=>r.usd))};
    return {rows,op,total,combined:{label:'Total including operating wallet',units:sum(total.units,op.units),usd:sum(total.usd,op.usd)}};
}
function ownGnsPanel(existing,combined){
    const g=ownGnsComposition(),other=(t,v)=>num(t)!==null&&num(v)!==null&&t>=v?t-v:null;
    return '<div class="own-token-summary"><h3>Asset composition · own GNS</h3>'+table(['Asset scope','Own GNS units','Own GNS USD','Other assets USD','Own GNS share'],[[g.combined,combined],[g.total,existing]],([r,t])=>[esc(r.label),fmt(r.units,2),usd(r.usd),usd(other(t,r.usd)),pct(safeRatio(r.usd,t,100))])+'<details class="holdings-detail" data-pref="assets/own-gns"><summary>GNS component breakdown</summary>'+table(['Included component','GNS units','USD value'],[...g.rows,g.total,g.op,g.combined],r=>[esc(r.label),fmt(r.units,6),usd(r.usd)])+'<p class="sub">Already included in the gross estimate, not added again. Vault OC is an ownership assumption; pending fees and LP claims are not liquid wallet balances. User staking custody is excluded. “Other assets” includes non-GNS assets and is not necessarily liquid. Missing coverage remains unavailable. '+link('https://gains.trade/gns','GNS token')+'</p></details></div>';
}
function protocolAssetsPanel(){
    const z=s(),oc=assetsOC(),pa=a().protocol_assets||{},op=operatingSubtotal(),combined=sum(oc.total,op);
    const description='Gross identified assets, not net equity or unrestricted cash. Standard vault positive overcollateralization (OC) is classified as protocol-owned under a research assumption.';
    return panel('Estimated total protocol assets',description,
        `<div class="asset-totals"><div><span class="sub">Total including operating wallet</span><div class="valuehero">${usd(combined)}</div></div><div><span class="sub">Assets excluding operating wallet</span><div class="valuehero">${usd(oc.total)}</div></div><div><span class="sub">Operating wallet</span><div class="valuehero">${usd(op)}</div></div></div><p class="sub">Gross identified assets · ${esc(dt(data.observed_at))}. Includes the confirmed operating wallet.</p>`+
        bars([['Treasury token balances',z.wallet_erc20_usd],['DEX principal',z.dex_principal_usd],['DEX collectibles',z.dex_collectible_usd],['Pending governance fees',z.pending_gov_usd,'accent'],['Protocol-owned OC',oc.oc,'accent'],['Operating wallet',op]],usd)+
        ownGnsPanel(oc.total,combined)+
        `<p class="sub">OC coverage: ${oc.covered}/${oc.count} standard vaults · OC of unknown ownership (excluded): ${usd(oc.unknown)} · Standard vault shortfalls (not netted): ${usd(oc.shortfall)}</p>`+
        `<details><summary>Calculation, ownership and exclusions</summary><p>${esc(pa.scope||'Wallet balances + DEX principal and collectibles + pending governance fees + positive standard-vault OC. gBTCUSD and gUSDm OC excluded because ownership is not established. Address-held LP positions are reported separately.')}</p><p>Pending governance fees are receivables, not cash. Missing components are not assumed to be zero. The total includes priced ERC-20 holdings of the operating wallet, assuming no overlap with assets already included. Unpriced native currencies and other DeFi positions are excluded. Operating wallet role confirmed on Arbitrum; other network roles are not independently verified.</p></details>`+
        `<p class="sub"><a href="#treasury">Treasury balances &amp; asset history</a> · <a href="#vaults">Vault collateralization</a> · <a href="#sources">Pinned block &amp; pricing evidence</a> · ${link('https://gains.trade/vaults','Official vaults')}</p>`);
}
function overview(){let g=gains(),z=s(),ag=a(),sp=supply();
return head('Protocol overview','Financial snapshot')+sourceHealthWarning()+protocolAssetsPanel()+protocolTotals(false)+marketCapPanel()+kpis(kpi('Vault token balances',compact(vaultCashTotal()),'On-chain · all configured vaults','USD value of tokens held by vault contracts. Includes LP capital and is not protocol-owned assets or provider TVL.'))+kpis(kpi('24h trading volume',compact(nativeVolume().volume_usd),'Gains API · '+nativeVolume().covered_chains+'/4 chains','Rolling 24h native volume, not a completed UTC day. Missing or stale chain data leaves total unavailable.'),kpi('Weekly volume',compact(completedVolume('7d')??g.volume_7d),completedVolume('7d')!==null?'OpenChainBench · completed UTC days':'DeFiLlama · completed UTC days'),kpi('P / revenue (24h)',mul(g.p_revenue_1d),'Annualized','Market cap divided by last completed UTC day revenue × 365; not P/E.'),kpi('Vault reward increase',usd(ag.vault_reward_daily_usd),'Previous UTC-day snapshot to latest','Actual interval: '+dt(ag.vault_reward_daily_from)+' to '+dt(ag.vault_reward_daily_to)+'. Current price marks; not claimable cash or a fixed 24h total.'))+pair(panel('Revenue & fees','Seven completed UTC days from historical provider fallback. On-chain governance accrual is separately reported in Vaults.',bars([['Fees',g.fees_7d],['Revenue',g.revenue_7d,'accent'],['Verified holder revenue',g.holder_revenue_7d]],usd)+kpis(kpi('Revenue / fees',pct(revenueCapture(g,'7d')),'Seven completed UTC days',captureHelp),kpi('Revenue change vs prior week',num(g.revenue_wow_pct)===null?'—':signed(g.revenue_wow_pct)+'%','Completed UTC weeks','',g.revenue_wow_pct))),panel('Pending governance fees by chain','Share of priced pending balances',table(['Chain','USD','Share'],arr(ag.balances_by_chain).filter(x=>!String(x.chain).includes('subtotal')),r=>[esc(chain(r.chain)),usd(r.pending_gov_usd),num(r.pending_gov_share_pct)===null?shares(r.pending_gov_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct)])))+kpis(kpi('Effective GNS supply',fmt(audit().valuation?.effective_supply_gns??sp.sum_effective_chain_supply,2),'Calculated supply'),kpi('Identified dead GNS',fmt(sp.sum_dead_balances,2)),kpi('Vault positions',usd(z.address_held_vault_usd),'Address-held','Ownership and restrictions not established.'))+pair(overviewVaultCoverage(),panel('Weekly trading fees by chain','Historical provider fallback, completed UTC days',table(['Chain','Fees','Share','Revenue'],arr(ag.fee_flows_by_chain),r=>[esc(chain(r.chain)),usd(r.fees_7d),pct(r.fees_share_pct),usd(r.revenue_7d)])))+volumeEvidence()+nativeGranularVolume();}
// Independent, read-only audit report produced by audit_governance_fees.py.
let governanceReport=null, governanceOrigin='', governanceMessage='', governanceRequest=0;
function validateGovernanceReport(report){
    const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
    if(!object(report)||!object(report.chains)||!Number.isFinite(Date.parse(report.before_utc))||!Number.isFinite(Date.parse(report.after_utc))||Date.parse(report.before_utc)>Date.parse(report.after_utc))throw Error('Expected governance_audit.json from audit_governance_fees.py, with a valid snapshot interval.');
    const entries=Object.entries(report.chains);
    if(!entries.length||entries.some(([c,r])=>!Object.hasOwn(explorers,c)||!object(r)||['pending_changes','claims','treasury_outflows','errors'].some(k=>!Array.isArray(r[k]))||['pending_changes','claims','treasury_outflows'].some(k=>r[k].some(v=>!object(v)))||r.errors.some(e=>typeof e!=='string')))throw Error('Invalid audit chain data.');
    return report;
}
const auditAddr=(c,v)=>typeof v==='string'&&/^0x[0-9a-f]{40}$/i.test(v)?addressLink(c,v,v):'—';
// Day-bucketed transfer evidence is independent of the latest interval report.
let dailyGovernance=null,dailyGovernanceMessage='',dailyMovementDay='all',dailyMovementRequest=0,dailyMovementMonth='recent',dailyArchiveMonths=[], dailyLatestInterval=null;
async function loadDailyGovernance(background=false,inspectOnly=false){
    if(background&&local)return false;
    const before=dailyGovernance, beforeMessage=dailyGovernanceMessage, oldLatest=dailyLatestInterval, oldMonth=dailyMovementMonth;
    const request=++dailyMovementRequest;
    const selected=dailyMovementMonth;
    try{
        const parse=raw=>{if(raw.length>50000000)throw Error('Archive too large');const v=JSON.parse(raw);if(v.schema!==1||!['daily','events','intervals'].every(k=>Array.isArray(v[k])&&v[k].every(r=>r&&typeof r==='object')))throw Error('Invalid archive');return v;};
        const recent=parse(await freshText('governance_daily.json',background));
        const months=arr(recent.archive_months).filter(m=>typeof m==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(m));
        const chosen=months.includes(selected)?selected:'recent';
        const v=chosen==='recent'?recent:parse(await freshText('governance-'+chosen+'.json',background));
        if(chosen!=='recent'&&v.archive_month!==chosen)throw Error('Wrong archive month');
        if(request!==dailyMovementRequest||background&&local)return false;
        const latest=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;
        if(background&&dailyLatestInterval&&(!latest||Date.parse(latest)<Date.parse(dailyLatestInterval)))throw Error('Older archive received');
        if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(v)||oldLatest!==latest;
        dailyGovernance=v;dailyLatestInterval=arr(recent.intervals).map(r=>r.after_utc).filter(t=>Number.isFinite(Date.parse(t))).sort().at(-1)||null;dailyArchiveMonths=months;dailyMovementMonth=chosen;dailyGovernanceMessage='';
    }catch(e){if(request!==dailyMovementRequest||background&&local||inspectOnly)return false;dailyGovernanceMessage=dailyGovernance?'Previous archive retained; requested load failed.':'No published daily movement archive yet. Run the updated Monitor audit.';dailyMovementMonth=dailyGovernance?.archive_month||'recent';}
    const changed=JSON.stringify(before)!==JSON.stringify(dailyGovernance)||beforeMessage!==dailyGovernanceMessage||oldLatest!==dailyLatestInterval||oldMonth!==dailyMovementMonth;
    if(!background&&data&&['#treasury','#distribution','#sources'].includes(location.hash))render();
    return changed;
}

function dailyMovementPanel(role){
    const report=dailyGovernance, staking=role==='staking', title=staking?'Staking contract movements by UTC day':'Daily wallet movements';
    const wallet=staking?'0x7edde7e5900633f698eab0dbc97de640fc5dc015':'0xc07eed650ab255190ca9766162cfb47cfdf72f3a';
    const source=`<p class="sub">${addressLink('arbitrum',wallet,'Arbitrum contract')} · ${link('https://debank.com/profile/'+wallet,'DeBank portfolio')} · <a href="${report?.archive_month&&dailyArchiveMonths.includes(report.archive_month)?'governance-'+esc(report.archive_month)+'.json':'governance_daily.json'}" target="_blank" rel="noopener noreferrer">Daily archive JSON ↗</a></p>`;
    const desc=staking?'Staking custody is separate from DAO assets.':'ERC-20 movements by wallet. Transfers between the treasury and operating wallet appear in both ledgers; claims are not additive.';
    if(!report)return panel(title,desc,source+callout(dailyGovernanceMessage||'Loading daily archive…'));
    const scope=r=>(r.role===role||!staking&&['governance_claim','operating'].includes(r.role))&&(selectedChain==='all'||r.chain===selectedChain);
    const days=[...new Set(report.daily.filter(scope).map(r=>r.day))].sort().reverse();
    const day=days.includes(dailyMovementDay)?dailyMovementDay:'all', choose=r=>day==='all'||r.day===day;
    const rows=report.daily.filter(r=>scope(r)&&choose(r));
    const events=report.events.filter(r=>scope(r)&&choose(r)).slice(0,200);
    const scans=report.intervals.filter(scope);
    const roleLabel=r=>r.role==='governance_claim'?'Governance claim':r.role==='operating'?'Operating wallet':staking?'Staking custody':'DAO treasury';
    const transferAmount=(r,k)=>r[k+'_units']==null?(r[k+'_raw']!=null?esc(r[k+'_raw']+' raw'):'—'):fmt(r[k+'_units'],8);
    const eventAmount=r=>r.kind==='claim'?(r.claimed_units==null?esc(r.claimed_raw+' raw'):fmt(r.claimed_units,8)):(r.units==null?esc(r.raw+' raw'):fmt(r.units,8));
    const tokenLabel=r=>{const known=arr(data.wallet_tokens).find(t=>t.chain===r.chain&&String(t.token||'').split('/').pop().toLowerCase()===String(r.token||'').toLowerCase());const v=arr(data.vaults).find(t=>t.chain===r.chain&&String(t.asset||'').split('/').pop().toLowerCase()===String(r.token||'').toLowerCase());return addressLink(r.chain,r.token,known?.symbol||v?.vault||String(r.token||'').slice(0,8)+'…');};
    return panel(title,desc,'<span class="daily-wallet-ledger"></span>'+source+(dailyGovernanceMessage?callout(dailyGovernanceMessage):'')+
        (dailyArchiveMonths.length?selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...dailyArchiveMonths.map(m=>[m,m])],dailyMovementMonth):'')+
        selector('dailyMovementDay',[['all','All days in selected archive'],...days.map(d=>[d,d])],day)+
        '<p class="sub">Dates use actual block timestamps. These are observed totals, not guaranteed complete calendar days. Zero in a row means no event of that direction was retained, not proof of no movement. No USD sum across unlike tokens; unknown tokens are not valued.</p>'+
        (rows.length?table(['UTC day','Chain / wallet','Token','In','Out','Between wallets in','Between wallets out','Claimed','Events'],rows,r=>[esc(r.day),esc(chain(r.chain)+' / '+roleLabel(r)),tokenLabel(r),r.role==='governance_claim'?'—':transferAmount(r,'in'),r.role==='governance_claim'?'—':transferAmount(r,'out'),r.role==='governance_claim'?'—':transferAmount(r,'internal_in'),r.role==='governance_claim'?'—':transferAmount(r,'internal_out'),r.role==='governance_claim'?transferAmount(r,'claim'):'—',fmt(r.transfers+r.claims,0)]):callout('No dated events retained for this selection. Check scan coverage; this is not evidence of zero movements.'))+
        (!staking&&rows.length&&report.usd_scope?dailyUsdFlows(rows,report):!staking&&rows.some(r=>num(r.price_usd)!==null)?dailyUsdFlows(rows,report):'')+
        `<details class="holdings-detail"><summary>Transaction evidence (${events.length} shown, newest first; up to 200)</summary>${table(['UTC time','Chain / wallet','Token','Amount','From','To / recipient','Classification','Transaction'],events,r=>[esc(dt(new Date(r.timestamp*1000).toISOString())),esc(chain(r.chain)+' / '+roleLabel(r)),tokenLabel(r),eventAmount(r),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to||r.recipient),esc(r.kind==='claim'?'Claim':r.movement_scope==='treasury_operating'?'Treasury ↔ operating':'Other transfer'),txLink(r.chain,r.transaction)])}</details>`+
        `<details class="holdings-detail"><summary>Scan coverage (${scans.length} intervals; latest 100)</summary><p class="sub">Wallet-wide ERC-20 log queries are bounded and may fail. Native transfers, older unobserved tokens and DeFi positions are not covered by this archive. Intervals may overlap or leave gaps.</p>${table(['Chain / wallet','Snapshot interval (UTC)','Incoming scan','Outgoing scan','Errors'],scans.slice(0,100),r=>[esc(chain(r.chain))+' '+auditAddr(r.chain,r.wallet),esc(dt(r.before_utc)+' → '+dt(r.after_utc)),esc(r.incoming_complete===true?'Complete as reported':'Incomplete'),esc(r.outgoing_complete===true?'Complete as reported':'Incomplete'),esc(arr(r.errors).join('; ')||'—')])}<p class="sub">Undated or unidentified claim/transfer rows excluded across archive: ${esc(report.undated_or_unidentified_rows??'—')}. Invalid reports: ${esc(report.invalid_reports??'—')}.</p></details>`);
}
function dailyUsdFlows(rows,report){
    const groups=new Map();
    for(const r of rows){const key=r.day+'|'+r.chain+'|'+r.role;let g=groups.get(key);if(!g){g={day:r.day,chain:r.chain,role:r.role,priced:0,count:0,fields:{},quotes:[]};groups.set(key,g);}g.count++;
        if(num(r.price_usd)===null)continue;g.priced++;g.quotes.push(r);
        for(const f of ['in','out','claim','internal_in','internal_out','external_in','external_out']){const v=num(r[f+'_usd']);if(v!==null)g.fields[f]=(g.fields[f]??0)+v;}}
    const groupsArray=[...groups.values()];
    return `<details class="holdings-detail" data-pref="treasury/daily-usd"><summary>USD movements by day</summary><p class="sub">${esc(report.usd_scope||'Indicative same-day price marks.')} Claims and mirrored internal transfers must not be added across accounts.</p>${table(['UTC day','Network / account','In · USD','Out · USD','Internal in','Internal out','External out','Claimed','Priced tokens'],groupsArray,g=>[esc(g.day),esc(chain(g.chain)+' / '+(g.role==='governance_claim'?'Claims':g.role==='operating'?'Operating':'Treasury')),g.role==='governance_claim'?'—':usd(g.fields.in),g.role==='governance_claim'?'—':usd(g.fields.out),g.role==='governance_claim'?'—':usd(g.fields.internal_in),g.role==='governance_claim'?'—':usd(g.fields.internal_out),g.role==='governance_claim'?'—':usd(g.fields.external_out),g.role==='governance_claim'?usd(g.fields.claim):'—',esc(g.priced+'/'+g.count)])}<details><summary>Historical price evidence</summary>${table(['UTC day','Network','Token','USD mark','Quote UTC','Source'],rows.filter(r=>num(r.price_usd)!==null),r=>[esc(r.day),esc(chain(r.chain)),addressLink(r.chain,r.token,r.token),usd(r.price_usd),esc(dt(new Date(r.price_timestamp*1000).toISOString())),link(r.price_source,'Price quote')])}</details></details>`;
}
function governanceMovementPanel(){
    const report=governanceReport;
    const controls=`<div class="filters governance-controls"><button type="button" id="governanceOpen">Open audit JSON</button><input id="governanceFile" type="file" accept="application/json,.json" hidden><button type="button" id="governanceReload">Load published audit</button>${governanceOrigin==='published'?'<a class="button" href="governance_audit.json" download>Source JSON ↓</a>':''}</div>`;
    const message=governanceMessage?callout(governanceMessage):'';
    if(!report)return panel('Governance fee movements','Separate transaction audit using pinned snapshot blocks and ERC-20 receipt evidence.',controls+message+callout('No audit loaded. Open the governance_audit.json you generated, or publish that file beside metrics.json. Pending fees alone do not prove a claim or transfer.'));
    const entries=Object.entries(report.chains).filter(([c])=>selectedChain==='all'||c===selectedChain);
    const rows=k=>entries.flatMap(([c,r])=>arr(r[k]).map(x=>({...x,chain:c})));
    const pending=rows('pending_changes'),claims=rows('claims'),outflows=rows('treasury_outflows');
    const checked=entries.filter(([,r])=>r.claim_scan_complete===true&&!r.errors.some(e=>/claim|event layout/i.test(e))).length;
    const clean=entries.filter(([,r])=>r.claim_scan_complete===true&&!r.errors.length).length;
    const exact=claims.filter(r=>r.recipient_status==='unique exact-amount ERC20 transfer from Diamond'&&/^0x[0-9a-f]{40}$/i.test(r.recipient||''));
    const matched=exact.filter(r=>r.recipient_matches_configured_treasury===true);
    const pendingDrops=pending.filter(r=>num(r.net_change)!==null&&num(r.net_change)<0);
    const coverage=table(['Chain','Scanned blocks','Claim scan','Reported errors','Configured treasury'],entries,([c,r])=>[esc(chain(c)),esc(Array.isArray(r.blocks)?r.blocks.map(x=>fmt(x,0)).join(' – '):'—'),esc(r.claim_scan_complete===true&&!r.errors.some(e=>/claim|event layout/i.test(e))?'Complete as reported':r.claim_scan_complete===false?'Incomplete':'Unverified'),fmt(r.errors.length,0),auditAddr(c,r.configured_treasury)]);
    const issues=entries.flatMap(([c,r])=>r.errors.map(e=>({chain:c,error:e})));
    const state=Date.parse(report.after_utc)<Date.parse(data.observed_at)?'Audit ends before the current dashboard snapshot.':'Audit and dashboard may have different pinned blocks.';
    const recipient=r=>exact.includes(r)?auditAddr(r.chain,r.recipient):'—';
    return panel('Governance fee movements','Pending balance changes are not amounts claimed. This report links recorded claim events to immediate ERC-20 recipients where exact transfer matching succeeded. Subsequent treasury outflows are not proven to originate from the claimed funds.',
        controls+message+`<p class="sub">${esc(governanceOrigin==='local'?'Local audit file · not published':'Published audit JSON')} · ${esc(dt(report.before_utc))} → ${esc(dt(report.after_utc))} · ${esc(selectedChain==='all'?'All audited chains':chain(selectedChain))}</p><p class="sub">${esc(state)}</p>`+
        kpis(kpi('Pending balances decreased',pending.length?fmt(pendingDrops.length,0):'—',pending.length+' comparable collateral observations'),kpi('Claim events observed',claims.length||checked===entries.length&&entries.length?fmt(claims.length,0):'—',checked+'/'+entries.length+' claim scans complete'),kpi('Treasury recipient matches',claims.length?fmt(matched.length,0):'—',exact.length+' exact recipient matches'),kpi('Treasury outflows observed',outflows.length||clean===entries.length&&entries.length&&entries.every(([,r])=>r.configured_treasury)?fmt(outflows.length,0):'—','Monitored collateral tokens only'))+
        '<h3>Pending balances — net change</h3><p class="sub">Amounts are in each collateral’s own units. A decrease is not necessarily a claim, and accruals during the interval can offset claims.</p>'+
        table(['Chain / vault','Before','After','Net change','Evidence'],pending,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),fmt(r.before,8),fmt(r.after,8),colored(signed(r.net_change),num(r.net_change)),auditAddr(r.chain,r.token)])+
        '<h3>Claim transactions and recipients</h3><p class="sub">Unique exact-amount transfers from the Diamond are evidence of immediate receipt, not ultimate ownership. No USD aggregation across unlike tokens.</p>'+
        (claims.length?table(['Chain / vault','Claimed units','Block','Immediate recipient','Treasury match','Verification','Transaction'],claims,r=>[esc(chain(r.chain)+' / '+(r.vault||'Collateral '+r.collateral_index)),fmt(r.claimed_units,8),fmt(r.block,0),recipient(r),exact.includes(r)?yes(r.recipient_matches_configured_treasury):'—',esc(r.recipient_status||'Unverified')+(arr(r.candidate_transfers).length?' '+detailsButton(arr(r.candidate_transfers).filter(t=>t&&typeof t==='object').map((t,i)=>['Candidate transfer '+(i+1),auditAddr(r.chain,t.to)+' · '+fmt(t.units,8)+' units'])):''),txLink(r.chain,r.transaction)]):callout(entries.length&&checked===entries.length?'No claim events reported in the scanned interval.':'No claim events available. At least one scan is unverified or incomplete.'))+
        '<h3>Treasury outgoing transfers</h3><p class="sub">Transfers of monitored collateral tokens from the configured treasury during the same interval. These are candidate movements, not proven follow-on spending of a particular claim.</p>'+
        (outflows.length?table(['Chain / vault','Units','From','Destination','Block','Transaction'],outflows,r=>[esc(chain(r.chain)+' / '+(r.vault||'Unknown')),fmt(r.units,8),auditAddr(r.chain,r.from),auditAddr(r.chain,r.to),fmt(r.block,0),txLink(r.chain,r.transaction)]):callout('No outgoing transfers reported. Check scan coverage before interpreting this as zero.'))+
        '<h3>Audit coverage</h3>'+coverage+(issues.length?table(['Chain','Scan issue'],issues,r=>[esc(chain(r.chain)),esc(r.error)]):'<p class="sub">No scan errors reported in the selected chains. This does not establish independent verification or coverage outside the selected interval and tokens.</p>'));
}
function redrawGovernance(){if(data&&['#treasury','#sources'].includes(location.hash))render();}
async function loadPublishedGovernance(explicit=false,background=false,inspectOnly=false){
    if(background&&local)return false;
    const before=governanceReport, beforeMessage=governanceMessage;
    if(governanceOrigin==='local'&&!explicit)return;
    const request=++governanceRequest;
    try{const raw=await freshText('governance_audit.json',background);if(raw.length>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(raw));if(request!==governanceRequest||background&&local)return false;if(background&&governanceReport&&Date.parse(report.after_utc)<Date.parse(governanceReport.after_utc))throw Error('Older audit received');if(inspectOnly||background&&!autoRefresh)return JSON.stringify(before)!==JSON.stringify(report);governanceReport=report;governanceOrigin='published';governanceMessage='';}
    catch(e){if(request!==governanceRequest||background&&local||inspectOnly)return false;governanceMessage=(governanceReport?'Keeping the previously loaded audit. ':'')+(explicit?'Could not load published audit. Verify governance_audit.json exists alongside metrics.json.':'No published audit available. You can open a local audit JSON.');}
    if(!background)redrawGovernance();
    return JSON.stringify(before)!==JSON.stringify(governanceReport)||beforeMessage!==governanceMessage;
}
function bindGovernanceControls(){
    const open=$('governanceOpen'),file=$('governanceFile'),reload=$('governanceReload');if(!open||!file||!reload)return;
    open.onclick=()=>file.click();reload.onclick=()=>loadPublishedGovernance(true);
    file.onchange=async()=>{const f=file.files[0];if(!f)return;const request=++governanceRequest;try{if(f.size>20000000)throw Error('Audit file exceeds 20 MB.');const report=validateGovernanceReport(JSON.parse(await f.text()));if(request!==governanceRequest)return;governanceReport=report;governanceOrigin='local';governanceMessage='';}catch(e){if(request!==governanceRequest)return;governanceMessage='Could not open audit: '+e.message;}redrawGovernance();};
}

function operatingHistoryPanel(){
    const w=a().operating_wallet||{}, daily=a().operating_wallet_history||{}, day=String(data.observed_at).slice(0,10), rows=new Map(arr(daily.days).filter(r=>r.day<=day).map(r=>[r.day,r]));
    const current=arr(w.chains).filter(r=>r.collected);
    if(current.length){
        const chains=Object.fromEntries(current.map(r=>[r.chain,{usd:arr(r.tokens).length&&arr(r.tokens).every(t=>num(t.amount)!==null&&num(t.usd)!==null)?sum(...r.tokens.map(t=>t.usd)):null,native_balance:r.native_balance,tokens:Object.fromEntries(arr(r.tokens).map(t=>[String(t.token).toLowerCase(),t]))}]));
        rows.set(day,{day,observed_at:data.observed_at,usd:operatingSubtotal(),chains});
    }
    const history=[...rows.values()].sort((x,y)=>x.day.localeCompare(y.day)), days=({'1d':1,'7d':7,'30d':30,'365d':365})[operatingPeriod], cutoff=days?Date.parse(day)-days*86400000:-Infinity;
    const shown=history.filter(r=>Date.parse(r.day)>=cutoff), choices=new Map([['all','All configured chains · USD']]);
    for(const row of history)for(const [c,mark] of Object.entries(row.chains||{})){
        choices.set(c,chain(c)+' · USD');
        choices.set(c+'/native',chain(c)+' · Native currency (units)');
        for(const [token,t] of Object.entries(mark.tokens||{}))choices.set(c+'/'+token,chain(c)+' · '+(t.symbol||'Token')+' ('+token.slice(0,6)+'…'+token.slice(-4)+')');
    }
    const selection=choices.has(operatingSeries)?operatingSeries:'all', [c,token]=selection.split('/'), title=choices.get(selection), mark=r=>r.chains?.[c], tokenMark=r=>mark(r)?.tokens?.[token];
    const series=selection==='all'?[chart('Operating wallet · total identified USD',shown,'usd'),...Object.keys(Object.assign({},...history.map(r=>r.chains||{}))).map(c=>chart(chain(c)+' · operating wallet USD',shown,r=>r.chains?.[c]?.usd))]:token==='native'?[chart(title,shown,r=>mark(r)?.native_balance,v=>fmt(v,8))]:token?[chart(title+' · units',shown,r=>tokenMark(r)?.amount,v=>fmt(v,8)),chart(title+' · USD',shown,r=>tokenMark(r)?.usd)]:[chart(title,shown,r=>mark(r)?.usd)];
    return panel('Operating wallet history','Latest daily balances, using prices at each observation. USD changes include both token movements and price changes.',selector('operatingPeriod',periodOptions.map(([k,label])=>[k,k==='all'?'Available history (up to 366 days)':label]),operatingPeriod)+selector('operatingSeries',[...choices],selection)+`<p class="sub">${shown.length} retained days · ${link('https://debank.com/profile/'+(w.address||'0x467fa8933ec756a52b84bdcdd538b581450ba91f'),'Wallet portfolio')} · Reported ownership; unpriced native assets excluded from USD.</p>`+chartGroup(...series));
}
function operatingWalletPanel(){
    const w=a().operating_wallet||{}, address=w.address||'0x467fa8933ec756a52b84bdcdd538b581450ba91f';
    const core=arr(data.chains).map(c=>c.chain), rows=arr(w.chains);
    const treasuryAddress=c=>{const url=arr(data.chains).find(r=>r.chain===c)?.configured_treasury;return typeof url==='string'?url.split('/').pop():null;};
    const directory=core.flatMap(c=>[{chain:c,role:'DAO treasury',address:treasuryAddress(c),status:'Configured on-chain'},{chain:c,role:'Operating wallet',address,status:c==='arbitrum'?'Role manually confirmed':'Same address; network role unverified'}]);
    const tokens=rows.flatMap(r=>arr(r.tokens).map(t=>({...t,chain:r.chain,address:r.address,block:r.block})));
    const valued=tokens.filter(t=>num(t.usd)!==null), subtotal=valued.length?valued.reduce((n,t)=>n+Number(t.usd),0):null;
    return panel('Treasury accounts','DAO treasury and confirmed operating wallet.',
      '<div class="wallet-directory">'+table(['Account','Known ERC-20 USD','Address'],[
        ['DAO treasury',s().wallet_erc20_usd,treasuryAddress('arbitrum')],['Operating wallet',subtotal,address]
      ],r=>[esc(r[0]),usd(r[1]),r[2]?addressLink('arbitrum',r[2],r[2]):'—'])+'</div>'+
      '<p class="sub">Portfolio: '+link('https://debank.com/profile/'+address,'Operating wallet')+' · '+link('https://debank.com/profile/0xc07eed650ab255190ca9766162cfb47cfdf72f3a','DAO treasury')+'</p>'+
      '<details class="holdings-detail"><summary>Wallet addresses by network</summary>'+table(['Account','Network','Wallet address','Ownership'],directory,r=>[esc(r.role),esc(chain(r.chain)),r.address?addressLink(r.chain,r.address,r.address):'—',esc(r.status)])+'</details>'+
      '<details class="holdings-detail"><summary>Operating wallet balances</summary><div class="account-summary"><strong>'+usd(subtotal)+'</strong><span>Priced ERC-20 subtotal · '+valued.length+'/'+tokens.length+' token reads valued</span></div>'+
      (!rows.some(r=>r.collected)?'<p class="sub">Requires a new Monitor snapshot. No balances assumed.</p>':table(['Network','Token','Units','USD','Block'],filtered(tokens),r=>[esc(chain(r.chain)),addressLink(r.chain,r.token,r.symbol||r.token),fmt(r.amount,8),usd(r.usd),fmt(r.block,0)]))+
      table(['Network','Native units (unpriced)','Collection'],filtered(rows),r=>[esc(chain(r.chain)),fmt(r.native_balance,8),esc(r.collected?'Observed':'Not collected')])+
      '<p class="sub">Known token balances. Excludes unpriced native assets and unidentified DeFi positions. Operating wallet role confirmed on Arbitrum; other network roles are not independently verified.</p></details>');
}
function observedDexVenue(c,emitter){
    const key=addressKey(emitter);if(!key)return '';
    const matches=arr(data.dex_positions).filter(p=>p.chain===c&&(addressKey(p.pool)===key||addressKey(p.manager)===key));
    const names=[...new Set(matches.map(p=>p.dex).filter(Boolean))];
    return names.length===1?names[0]+' (snapshot address match)':'';
}
function dexReceiptLabel(c,e){
    const v=e.pool_verification||{};
    if(v.status==='verified_pool'&&v.venue==='Uniswap V3')return esc(v.venue+' · Factory verified at block '+fmt(v.block,0))+' · '+addressLink(c,v.factory,'Factory');
    const labels={different_factory:'Different factory',factory_mismatch:'Factory pool mismatch',unavailable:'Verification unavailable',budget_exhausted:'Verification budget reached',unsupported_chain:'Verification unsupported on this chain'};
    return esc([observedDexVenue(c,e.emitter),labels[v.status]].filter(Boolean).join(' · ')||'Venue unverified');
}
function walletObservedRate(row){
    const r=row.observed_exchange_rate;
    if(!r||!addressKey(r.received_token)||!addressKey(r.sent_token)||!/^\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(String(r.received_per_sent)))return '—';
    return esc(r.received_per_sent)+' '+addressLink(row.chain,r.received_token)+' / '+addressLink(row.chain,r.sent_token);
}
function protocolGnsTrades(rows){
    const seen=new Set(),out=[];
    for(const r of arr(rows)){
        const c=arr(data.chains).find(x=>x.chain===r.chain),token=addressKey(c?.token),wallet=addressKey(r.wallet),tx=String(r.transaction||'').toLowerCase();
        if(!token||!wallet||!/^0x[0-9a-f]{64}$/.test(tx)||!(wallet===addressKey(c?.configured_treasury)||r.chain==='arbitrum'&&wallet==='0x467fa8933ec756a52b84bdcdd538b581450ba91f'))continue;
        const incoming=arr(r.incoming),outgoing=arr(r.outgoing),events=arr(r.swap_events);
        if(incoming.length!==1||outgoing.length!==1||events.length!==1||events[0].category!=='swap'||events[0].pool_verification?.status!=='verified_pool'||r.pool_amount_comparison?.status!=='amounts_match')continue;
        const buy=addressKey(incoming[0].token)===token,sell=addressKey(outgoing[0].token)===token;
        if(buy===sell)continue;
        const g=buy?incoming[0]:outgoing[0],counter=buy?outgoing[0]:incoming[0],proof=events[0].pool_verification;
        if(!addressKey(counter.token)||![addressKey(proof.token0),addressKey(proof.token1)].includes(token)||![addressKey(proof.token0),addressKey(proof.token1)].includes(addressKey(counter.token))||!(num(g.units)>0)||!(num(counter.units)>0))continue;
        const key=r.chain+'/'+tx+'/'+wallet;if(seen.has(key))continue;seen.add(key);out.push({...r,side:buy?'Buy':'Sell',gns:g.units,counter});
    }return out;
}
// Aggregate only verified swaps in the loaded archive; no extrapolation across missing days.
function protocolGnsTradeRaw(value){
    const m=/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i.exec(String(value??''));
    if(!m||m[1].length+(m[2]||'').length>100)return null;
    const exponent=Number(m[3]||0);if(!Number.isInteger(exponent)||Math.abs(exponent)>100)return null;
    const shift=18+exponent-(m[2]||'').length,n=BigInt(m[1]+(m[2]||''));
    if(shift>=0)return n*10n**BigInt(shift);
    const divisor=10n**BigInt(-shift);return n%divisor===0n?n/divisor:null;
}
function protocolGnsTradeHistory(trades){
    const groups=new Map(),days=new Map();let excluded=0,bought=0n,sold=0n,count=0;
    for(const r of trades){const key=r.chain+'/'+String(r.transaction).toLowerCase();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);}
    for(const group of groups.values()){
        if(group.length!==1){excluded+=group.length;continue;}
        const r=group[0],raw=protocolGnsTradeRaw(r.gns),day=String(r.day||''),t=Date.parse(day);
        if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(t)||new Date(t).toISOString().slice(0,10)!==day||raw===null||raw<=0n||!['Buy','Sell'].includes(r.side)){excluded++;continue;}
        const d=days.get(day)||{day,bought:0n,sold:0n,count:0};
        if(r.side==='Buy'){d.bought+=raw;bought+=raw;}else{d.sold+=raw;sold+=raw;}d.count++;count++;days.set(day,d);
    }
    let cumulative=0n;
    const rows=[...days.values()].sort((a,b)=>a.day.localeCompare(b.day)).map(d=>{const net=d.bought-d.sold;cumulative+=net;return {...d,net,cumulative};});
    return {rows,bought,sold,net:bought-sold,count,excluded};
}
const protocolGnsAmount=raw=>(raw<0n?'−':'')+exactVaultAmount(raw<0n?-raw:raw,18);
function protocolGnsTradeHistoryPanel(trades){
    const h=protocolGnsTradeHistory(trades);if(!h.count)return h.excluded?callout('No unambiguous dated trades available for totals. '+h.excluded+' records excluded.') : '';
    const points=h.rows.map(r=>({day:r.day,net:Number(r.net)/1e18,cumulative:Number(r.cumulative)/1e18}));
    return kpis(kpi('Observed GNS bought',protocolGnsAmount(h.bought)),kpi('Observed GNS sold',protocolGnsAmount(h.sold)),kpi('Net GNS acquired',protocolGnsAmount(h.net)),kpi('Verified trades',fmt(h.count,0)))+
        '<p class="sub">Selected archive and network only · '+esc(h.rows[0].day)+' to '+esc(h.rows.at(-1).day)+' UTC. Totals cover observed trades, not complete protocol activity. Missing dates are not zero.'+(h.excluded?' '+h.excluded+' ambiguous or invalid records excluded from totals.':'')+'</p>'+
        chartGroup(chart('Observed daily net GNS traded',points,'net',fmt),chart('Cumulative observed net GNS acquired',points,'cumulative',fmt))+
        '<details class="holdings-detail"><summary>Daily trade totals</summary>'+table(['UTC date','GNS bought','GNS sold','Net GNS','Trades'],h.rows.slice().reverse(),r=>[esc(r.day),esc(protocolGnsAmount(r.bought)),esc(protocolGnsAmount(r.sold)),esc(protocolGnsAmount(r.net)),fmt(r.count,0)])+'</details>';
}
function protocolGnsTradesPanel(){
    const trades=protocolGnsTrades(filtered(dailyGovernance?.wallet_exchange_candidates));
    const scope='<p class="sub">Archive: '+esc(dailyGovernance?.archive_month||'Recent retained observations')+' · '+esc(dailyGovernanceMessage||'')+'</p>';
    return panel('Protocol GNS buys & sells','Observed matched single-pool swaps by configured DAO treasuries or the confirmed Arbitrum operating wallet. Partial evidence; excludes transfers, mint/burn, liquidity events and unsupported routes.',scope+(trades.length?protocolGnsTradeHistoryPanel(trades)+'<details class="holdings-detail"><summary>Verified trade transactions ('+trades.length+')</summary>'+table(['Date UTC','Network / wallet','Side','GNS','Counter-token amount','Counter-token / GNS','Transaction'],trades,r=>[esc(r.day),esc(chain(r.chain))+' · '+addressLink(r.chain,r.wallet),esc(r.side),esc(r.gns),esc(r.counter.units)+' '+addressLink(r.chain,r.counter.token),fmt(Number(r.counter.units)/Number(r.gns),8),txLink(r.chain,r.transaction)])+'</details>':'<p class="empty">No verified GNS buys or sells in the loaded evidence. This does not establish zero trading activity.</p>'));
}
function walletExchangePanel(){
    const r=dailyGovernance, rows=filtered(r?.wallet_exchange_candidates);
    const legs=(c,items)=>arr(items).map(t=>{const v=arr(data.vaults).find(v=>v.chain===c&&addressKey(v.asset)===addressKey(t.token));const w=arr(data.wallet_tokens).find(w=>w.chain===c&&addressKey(w.token)===addressKey(t.token));return esc(t.units??t.raw)+' '+addressLink(c,t.token,v?vaultCollateralUnit(v):w?.symbol||undefined)+(t.units==null?' (raw units)':'');}).join('<br>')||'No observed leg';
    const period=selector('dailyMovementMonth',[['recent','Recent 90 calendar days'],...dailyArchiveMonths.map(m=>[m,m])],dailyMovementMonth).replaceAll('dailyMovementMonth','exchangeMovementMonth');
    return panel('Treasury swaps, liquidity & exchanges','Net observed ERC-20 legs per wallet and transaction. Supported swap and liquidity events are evidence. Where available, Uniswap V3 factory verification identifies the emitting pool at the receipt block, not wallet routing or attribution. One-sided liquidity evidence may be included. Native token movements and incomplete scans may be missing. Received / sent is an observed net wallet leg ratio for single verified pool swaps, not market price or slippage.',period+(Array.isArray(r?.wallet_exchange_candidates)?table(['Date UTC','Network / wallet','Sent','Received','Received / sent','Evidence','Transaction'],rows,x=>[esc(x.day),esc(chain(x.chain))+' · '+addressLink(x.chain,x.wallet),legs(x.chain,x.outgoing),legs(x.chain,x.incoming),walletObservedRate(x)+(x.pool_amount_comparison?'<br><small>'+esc(x.pool_amount_comparison.status==='amounts_match'?'Pool amounts match':'Pool amounts differ')+'</small>':''),esc(x.classification)+(arr(x.swap_events).length?'<details><summary>Event evidence</summary>'+arr(x.swap_events).map(e=>esc(e.event)+' · '+addressLink(x.chain,e.emitter)+' · '+dexReceiptLabel(x.chain,e)).join('<br>')+'</details>':''),txLink(x.chain,x.transaction)]):callout('Exchange history unavailable in this archive.')));
}
let treasuryView='balances';
function treasury(){let z=s(),ag=a();const heading=head('Treasury & liquidity','Identified assets, accrued governance fees, liquidity positions and historical balances.')+sectionTabs('treasury-view',treasuryView,[['balances','Balances'],['activity','Wallet activity'],['liquidity','Liquidity positions'],['history','Asset history'],['fees','Governance fees']]);
if(treasuryView==='activity')return heading+chooseChain()+protocolGnsTradesPanel()+walletExchangePanel()+dailyMovementPanel('treasury')+protocolReceiptPanel()+vaultWalletTransferPanel()+ocReconciliationPanel();
if(treasuryView==='history')return heading+assetHistory()+operatingHistoryPanel();
if(treasuryView==='fees')return heading+chooseChain()+panel('Governance fees by collateral','Same collateral units grouped across chains',table(['Collateral','Chains','Pending units','USD','Share'],arr(ag.fees_by_collateral),r=>[esc(r.collateral),fmt(r.known_chains,0),fmt(r.pending_token_units,6),usd(r.known_usd),num(r.pending_gov_share_pct)===null?shares(r.known_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct)]))+panel('Pending fee evidence','Balances at pinned blocks',table(['Chain / vault','Pending units','USD','Diamond balance','Coverage','Treasury','Diamond','Token'],filtered(data.governance_fees),r=>[esc(chain(r.chain)+' / '+r.vault),fmt(r.pending,6),usd(r.usd),fmt(r.diamond_balance,6),yes(r.balance_at_least_pending),link(r.configured_treasury,'Wallet'),link(r.diamond,'Diamond'),link(r.token,'Token')]))+governanceMovementPanel();
if(treasuryView==='liquidity')return heading+chooseChain()+panel('DEX positions','Assets are distinct tokens in each recorded LP position. Token amounts show position principal and collectibles, not whole-pool reserves.',kpis(kpi('Principal',usd(s().dex_principal_usd),'All configured chains'),kpi('Collectibles',usd(s().dex_collectible_usd),'All configured chains'))+table(['Chain / DEX','NFT','Pair','Assets','Position token amounts','Principal','Collectible','Total','Pool','Owner','Manager'],filtered(data.dex_positions),r=>[esc(chain(r.chain)+' / '+r.dex),nftLink(r),arr(r.tokens).map(t=>link(t.token,String(t.symbol||'Token').toUpperCase().replace(/^GGNS$/,'gGNS'))).join(' / '),fmt(dexAssets(r),0),dexAmounts(r),usd(r.principal_usd),usd(r.collectible_usd),usd(r.total_usd),link(r.pool,'Pool'),link(r.owner,'Wallet'),link(r.manager,'Manager')]))+panel('Address-held vault shares','Beneficial ownership and restrictions not established',table(['Chain / vault','Shares','Share','Underlying','USD','Wallet'],filtered(data.vault_holdings),r=>[vaultLink(r),fmt(r.shares,6),pct(r.share_pct),fmt(r.underlying,6),usd(r.usd),link(r.wallet,'Wallet')]));
return heading+protocolAssetsPanel()+operatingWalletPanel()+panel('Consolidated balances','DEX total includes collectibles; separate vault positions',table(['Chain','Wallet','DEX','Pending fees','Fee share','Vaults'],arr(ag.balances_by_chain),r=>[esc(chain(r.chain)),usd(r.wallet_usd),usd(r.dex_usd),usd(r.pending_gov_usd),num(r.pending_gov_share_pct)===null?shares(r.pending_gov_usd,z.pending_gov_usd):pct(r.pending_gov_share_pct),usd(r.address_held_vault_usd)]))+chooseChain()+panel('Wallet balances by token','Configured wallet ERC-20 holdings grouped by configured token symbol across chains; native GNS separate from lookalikes. Wrapped/bridged versions may share a symbol. Missing balances or prices are not zero; DEX/vault holdings are excluded.',table(['Token','Total units','USD value','Chains','Balance reads'],walletGroups(),r=>[esc(String(r.symbol).replace(/^ggns$/i,'gGNS')),fmt(r.units,8),usd(r.usd),esc(r.chains.map(chain).join(', ')),esc(r.read+'/'+r.count)]))+panel('Wallet balances — chain detail','',table(['Chain','Token','Units','USD','Wallet'],filtered(data.wallet_tokens),r=>[esc(chain(r.chain)),link(r.token,r.symbol),fmt(r.amount,6),usd(r.usd),link(r.wallet,'Wallet')]));}
function burnAddressDetails(){
    const chains=arr(data.chains),rows=chains.flatMap(c=>arr(c.supply?.sinks).map(r=>({...r,chain:c.chain,block:c.block??c.block_number}))),covered=chains.filter(c=>arr(c.supply?.sinks).length&&arr(c.supply.sinks).every(r=>num(r.balance)!==null));
    return `<details class="holdings-detail burn-address-list"><summary>Burn addresses</summary><p class="sub">${covered.length}/${chains.length} collected chains have balances for their listed sinks. Configured nonzero addresses are assumed inaccessible; this is not proof of permanent destruction. Transfers to the zero address that reduce totalSupply are contract burns, not additional sink balances.</p>`+table(['Chain','Burn address','GNS balance','Classification'],rows,r=>[esc(chain(r.chain)),addressLink(r.chain,r.address,r.address),fmt(r.balance,8),esc(r.reason||'Configured sink (assumption)')])+'<p class="sub">These are the sinks listed in the latest snapshot; other addresses or deployments may be missing.</p></details>';
}
function supplyReconciliationPanel(){
    const h=data.history||{},rows=arr(h.snapshot_reconciliation),total=h.snapshot_reconciliation_total||{};
    const expected=['arbitrum','base','polygon','megaeth'];
    const matched=expected.filter(c=>rows.filter(r=>r.chain===c).length===1&&rows.find(r=>r.chain===c)?.status==='reconciled').length;
    return panel('Mint & burn reconciliation','Latest indexed snapshot interval. Chain-local changes may include bridging; this is not global issuance.',kpis(kpi('Reconciled chains',matched+' / '+expected.length),kpi('Contract supply change',fmt(total.contract_supply_delta,6)),kpi('Indexed net change',fmt(total.event_net,6)))+table(['Chain','Status','Supply change','Indexed net','Residual','Effective residual'],expected.map(c=>rows.find(r=>r.chain===c)||{chain:c}),r=>[esc(chain(r.chain)),esc(r.status||'Unavailable'),fmt(r.contract_supply_delta,6),fmt(r.event_net,6),fmt(r.supply_residual,8),fmt(r.effective_residual,8)])+'<p class="sub">A zero total residual does not prove individual chains reconcile. <a href="#history">View mint and burn history</a>.</p>');
}
function supplyPage(){let sp=supply(),au=audit();return head('Token supply','')+kpis(kpi('Effective GNS supply',fmt(au.valuation?.effective_supply_gns??sp.sum_effective_chain_supply,2),au.valuation?.apechain_included?'Escrow-adjusted 5 chains':'4 chains','Subtracts identified burn sink balances once. Not verified global circulation.'),kpi('Effective supply + legacy exposure',fmt(identifiedLegacyAdjusted(au,'four_chain_effective_supply','four_chain_effective_plus_identified_legacy'),2),'4 chains · theoretical GFARM2 conversion','Effective GNS plus identified GFARM2 equivalent; not circulating supply or confirmed redeemable GNS.'),kpi('Contract supply sum',fmt(sp.sum_contract_supply,2),'4 chains'),kpi('Burn-address GNS',fmt(sp.sum_dead_balances,2)))+supplyCharts()+panel('Effective supply including legacy exposure','Four-chain effective GNS plus identified GFARM2 equivalent. Not verified redeemable supply or global circulation.',supplyCharts('scenario'))+supplyReconciliationPanel()+stakingExchangeSupplyCharts()+grossLegacyReconciliation(au)+pair(panel('Supply reconciliation','Distinct scopes; no bridge-adjusted global total yet.',table(['Metric','GNS'],[['Contract sum (4 chains)',sp.sum_contract_supply],['Effective sum (4 chains)',sp.sum_effective_chain_supply],['Contract sum (5 chains)',au.five_chain_contract_sum],['Effective sum (5 chains; possible double count)',au.five_chain_effective_sum]],r=>[esc(r[0]),fmt(r[1],2)])+`<p>${link(au.official_backend_source,'Backend')} · ${link(au.official_source,'Official page')} · ${link(au.dune_method_source,'Dune')}</p>`),panel('Legacy exposure (GFARM2)','GFARM2 outside identified custody multiplied by 1,000. This is potential conversion exposure, not confirmed redeemable or circulating GNS.',kpis(kpi('Total legacy GFARM2',fmt(au.legacy_outside_identified_custody,6)),kpi('Total GNS equivalent',fmt(au.legacy_theoretical_gns_equivalent,2)))+supplyCharts('legacy')+table(['Metric','Units'],[['Polygon outside migration',au.polygon_outside_migration],['Ethereum outside identified bridge',au.ethereum_outside_identified_bridge],['Polygon GNS equivalent',legacyEquivalent(au)],['Ethereum GNS equivalent',num(au.ethereum_outside_identified_bridge)===null?null:Number(au.ethereum_outside_identified_bridge)*1000]],r=>[esc(r[0]),fmt(r[1],6)])))+apePanel()+panel('GNS by network','',supplyCharts('contract')+table(['Chain','Contract supply','Dead balances','Effective supply','Token'],[...arr(data.chains).map(r=>({chain:r.chain,...r.supply,token_url:r.token})),{chain:'apechain',total_supply:au.apechain?.total_supply,sink_total:au.apechain?.dead_balance,effective_supply:au.apechain?.effective_supply,token_url:explorers.apechain+'/address/'+(au.apechain?.token||'')}].filter(r=>r.chain!=='apechain'||/^0x[0-9a-f]{38,40}$/i.test(au.apechain?.token||'')),r=>[esc(chain(r.chain)),fmt(r.total_supply,6),fmt(r.sink_total,6),fmt(r.effective_supply,6),link(r.token_url)]))+panel('Burn sinks','Configured nonzero sink balances',burnAddressDetails())+panel('GFARM2 inventory','',table(['Chain','Supply','Dead','Migration custody','Outside migration','GNS in migration','Token','Migration'],arr(data.legacy_tokens),r=>[esc(chain(r.chain)),fmt(r.total_supply,6),fmt(r.dead_balance,6),fmt(r.migration_gfarm2,6),fmt(r.outside_known_migration,6),fmt(r.migration_gns,6),link(r.token),link(r.migration_contract,'Migration')]))+legacyRoutePanel(au)+panel('Bridge & migration status','Recent local contract events and role/flag probes do not prove successful cross-chain delivery.',table(['Route / contract','Status','Code','Paused','Mint role','Burn role','Recent event txs','Latest tx','Registry'],arr(au.bridge_checks),r=>[link(r.contract,chain(r.chain)+' / '+(r.name||'Contract')),bridgeStatus(r),yes(r.has_code),yes(r.paused_probe),yes(r.gns_minter_role),yes(r.gns_burner_role),r.recent_activity?.complete?fmt(r.recent_activity.transaction_count,0):'—',txLink(r.chain,r.migration_activity?.last_tx||r.recent_activity?.last_tx),link(r.source,'Source')])+arr(au.bridge_checks).map(r=>`<details><summary>${esc(chain(r.chain)+' / '+(r.name||'Contract'))}</summary><p>${link(r.contract,'Contract')} · ${addressLink(r.chain,r.owner_probe,'Owner')} · ${esc(r.status)}</p><p>Scanned blocks: ${fmt(r.recent_activity?.from_block,0)}–${fmt(r.recent_activity?.to_block,0)} · ${txLink(r.chain,r.recent_activity?.last_tx)}</p></details>`).join(''))+bridgeDeliveryPanel()+retainedBridgePanel()+bridgeMessages();
}
function vaultYieldPanel(){let y=a().vault_yields||{},rows=filtered(data.vaults),marks=arr(y.rows),explorers={base:'https://basescan.org',arbitrum:'https://arbiscan.io',polygon:'https://polygonscan.com',megaeth:'https://mega.etherscan.io'};return panel('Vault share returns & historical APY','Historical annualized underlying-token share returns. Not fee-only income, advertised APY or a guaranteed return. External incentives and token price changes excluded.',selector('yieldPeriod',periodOptions,yieldPeriod)+`<p class="sub">APY = (ending share price / starting share price) ^ (365 / actual days) − 1. Short-window annualization can magnify a recovery or loss. The actual period return is what was observed.</p>`+table(['Chain / vault','Period return','Historical APY','Observed days','Starting assets/share','Ending assets/share','From UTC / block','To UTC / block','Data source'],rows,v=>{let m=marks.find(r=>r.chain===v.chain&&r.vault===v.vault)?.periods?.[yieldPeriod],ex=explorers[v.chain],block=(n,t)=>esc(dt(t))+(ex&&Number.isInteger(n)?' · '+link(ex+'/block/'+n,String(n)):'');return [vaultLink(v),colored(pct(m?.return_pct),m?.return_pct),colored(pct(m?.apy_pct),m?.apy_pct)+(Math.abs(num(m?.apy_pct)||0)>=100&&num(m?.elapsed_days)<30?info('Large short-window annualization; check the underlying period return and pinned share prices. Not a forecast.'):'') ,fmt(m?.elapsed_days,2),fmt(m?.from_assets_per_share,9),fmt(m?.to_assets_per_share,9),block(m?.from_block,m?.from_utc),block(m?.to_block,m?.to_utc),esc(({local_pinned_snapshots:'Local snapshots',historical_rpc:'Historical RPC'})[m?.source]||'—')];})+`<p class="sub">${rows.filter(v=>num(marks.find(r=>r.chain===v.chain&&r.vault===v.vault)?.periods?.[yieldPeriod]?.apy_pct)!==null).length} / ${rows.length} vault APYs available · ${link(y.official_source||'https://gains.trade/vaults','Official vaults')} · ${link('https://docs.gains.trade/liquidity-farming-pools/gtoken-vaults','Vault mechanics')}</p>`);}
const liveVaultRPC={arbitrum:[42161,'https://arb1.arbitrum.io/rpc'],base:[8453,'https://mainnet.base.org'],polygon:[137,'https://polygon-bor-rpc.publicnode.com'],megaeth:[4326,'https://mainnet.megaeth.com/rpc']};
let liveVaultResults={},liveVaultBusy=false,liveVaultSource=null;
const LIVE_VAULT_MAX_AGE_MS=600000, PUBLISHED_VAULT_MAX_AGE_MS=7200000;
function liveVaultBlockFresh(utc,now=Date.now()){const age=now-Date.parse(utc);return Number.isFinite(age)&&age>=-300000&&age<=LIVE_VAULT_MAX_AGE_MS;}
async function liveVaultMapLimited(items,limit,fn){
    const result=new Array(items.length);let next=0;
    await Promise.all(Array.from({length:Math.min(limit,items.length)},async()=>{while(next<items.length){const i=next++;result[i]=await fn(items[i]);}}));return result;
}
const liveVaultWord=x=>{if(typeof x!=='string'||!/^0x[0-9a-f]{64}$/i.test(x))throw Error('Invalid ABI word');return BigInt(x);};
const liveVaultUnits=(x,d)=>{if(x==null)return null;const t=x.toString().padStart(d+1,'0');return d?t.slice(0,-d)+'.'+t.slice(-d):t;};
// Subtract exact decimal strings; never use binary floating-point for balances.
function exactVaultDelta(before,after){
    const normalize=x=>{if(typeof x!=='string'||x.length>120)return null;const m=x.match(/^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/);if(!m)return null;const e=Number(m[3]||0);if(!Number.isInteger(e)||Math.abs(e)>100)return null;const digits=m[1]+(m[2]||''), split=m[1].length+e;return split<=0?'0.'+'0'.repeat(-split)+digits:split>=digits.length?digits+'0'.repeat(split-digits.length):digits.slice(0,split)+'.'+digits.slice(split);};
    before=normalize(before);after=normalize(after);if(before===null||after===null)return null;
    const d=Math.max((before.split('.')[1]||'').length,(after.split('.')[1]||'').length);
    const raw=x=>{const [w,q='']=x.split('.');return BigInt(w+q.padEnd(d,'0'));};
    const n=raw(after)-raw(before), sign=n<0n?'−':n>0n?'+':'';
    const v=liveVaultUnits(n<0n?-n:n,d), [w,q='']=v.split('.');
    return sign+w.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(q.replace(/0+$/,'')?'.'+q.replace(/0+$/,''):'');
}
function positionExposureDetails(rows){
    const observations=rows.filter(r=>r.position_exposure&&Array.isArray(r.position_exposure.rows));
    if(!observations.length)return '';
    const groups=observations.flatMap(r=>r.position_exposure.rows.map(x=>({...x,chain:r.chain})));
    const vault=r=>{const vs=arr(data.vaults).filter(v=>v.chain===r.chain&&v.collateral_index===r.collateral_index);return vs.length===1?vs[0]:null;};
    const amount=(r,k,extra=0)=>{const v=vault(r),d=v?.asset_decimals,raw=r[k];if(typeof raw!=='string'||!/^\d+$/.test(raw)||!Number.isInteger(d)||d<0||d>36)return 'Unknown';return esc(exactVaultAmount(BigInt(raw),d+extra)+' '+vaultCollateralUnit(v));};
    return '<details><summary>Open position collateral and leverage exposure</summary><p class="sub">Returned backend rows only. Collateral × leverage is a nominal collateral-denominated exposure, not current open interest or PnL. Ambiguous identities and invalid rows are excluded; incomplete subtotals are not complete totals.</p>'+table(['Network / vault','Side','Included / observed','Collateral subtotal','Collateral × leverage'],groups,r=>[esc(chain(r.chain))+' / '+(vault(r)?vaultLink(vault(r)):esc('Collateral index '+(r.collateral_index??'unknown'))),esc(r.side),esc(r.included_rows+' / '+r.observed_rows),amount(r,'collateral_raw'),amount(r,'leveraged_collateral_raw_x1000',3)])+table(['Network','Missing identity','Ambiguous identity','Invalid inputs'],observations,r=>[esc(chain(r.chain)),...['missing_identity_rows','ambiguous_identity_rows','invalid_amount_or_group_rows'].map(k=>fmt(r.position_exposure[k],0))])+'</details>';
}
function openPositionCoverage(){
    const rows=filtered(data.chains).map(c=>({chain:c.chain,...arr(a().gns_distribution?.trader_staking).find(r=>r.chain===c.chain)}));
    const positions=[];
    for(const r of rows){
        const groups=new Map();
        for(const x of arr(r.open_positions_by_collateral)){
            if(!Number.isSafeInteger(x.count)||x.count<0)continue;
            const idx=x.collateral_index??null,g=groups.get(idx)||{chain:r.chain,index:idx,long:0,short:0,unknown:0};
            g[['long','short'].includes(x.side)?x.side:'unknown']+=x.count;groups.set(idx,g);
        }
        positions.push(...groups.values());
    }
    const label=r=>{if(r.index===null)return 'Unknown collateral';const vs=arr(data.vaults).filter(v=>v.chain===r.chain&&v.collateral_index===r.index);return vs.length===1?vaultLink(vs[0]):esc('Collateral index '+r.index);};
    return panel('Open market position coverage','Backend observations, not pinned contract state. Counts are returned open market-position rows; unsettled PnL and economic OC are not yet verified.',table(['Network','Open market rows','Pending order rows','Observed UTC'],rows,r=>[esc(chain(r.chain)),fmt(r.open_position_count,0),fmt(r.position_row_quality?.pending_order_rows,0),esc(dt(r.open_positions_observed_at))])+positionExposureDetails(rows)+(positions.length?'<details><summary>Open positions by collateral and direction</summary>'+table(['Network','Collateral / vault','Long','Short','Unknown side'],positions,r=>[esc(chain(r.chain)),label(r),fmt(r.long,0),fmt(r.short,0),fmt(r.unknown,0)])+'</details>':'')+(rows.some(r=>r.position_row_quality)?'<details><summary>Position row quality and pair counts</summary>'+table(['Network','Returned','Closed','Missing identity','Repeated candidate identity','Omitted pair groups'],rows,r=>[esc(chain(r.chain)),...['returned_rows','closed_rows','missing_position_identity_rows','repeated_position_identity_rows'].map(k=>fmt(r.position_row_quality?.[k],0)),fmt(r.open_position_pair_groups_omitted,0)])+table(['Network','Pair index','Open market rows'],rows.flatMap(r=>arr(r.open_positions_by_pair).map(x=>({...x,chain:r.chain}))),r=>[esc(chain(r.chain)),r.pair_index==null?'Unknown':fmt(r.pair_index,0),fmt(r.count,0)])+'<p class="sub">Repeated candidate identities are not deduplicated. Row counts are not notional or PnL.</p></details>':''));
}
async function readLiveEpoch(addr,optional,stamp){
    const integer=x=>typeof x==='bigint'&&x>=0n&&x<=BigInt(Number.MAX_SAFE_INTEGER)?Number(x):null;
    const [n,start,raw]=await liveVaultMapLimited(['0x76671808','0x61a8c8c4','0x1f91f287'],3,k=>optional(addr,k));
    const feed=typeof raw==='bigint'&&raw>0n&&raw<2n**160n?'0x'+raw.toString(16).padStart(40,'0'):null;
    const t=integer(start), result={epoch:integer(n),start_timestamp:t!==null&&t>0&&t<=stamp?t:null,feed,nominal_next_timestamp:null};
    const keys=['requests_start_seconds','requests_every_seconds','requests_count','observed_requests'];
    const values=feed?await liveVaultMapLimited(['0x2eb64ec4','0xa90d67a1','0xfbfa4b7f','0xb8feee64'],3,k=>optional(feed,k)):[];
    keys.forEach((k,i)=>result[k]=integer(values[i]));
    const [a,b,c]=keys.map(k=>result[k]);const duration=a===null||b===null||c===null?null:a+b*c;
    if(result.start_timestamp!==null&&duration!==null&&b>0&&c>0&&duration>0&&duration<=366*86400)result.nominal_next_timestamp=result.start_timestamp+duration;
    return result;
}
async function readLiveVaultChain(c,vs,rpc){
    const [id]=liveVaultRPC[c];if(BigInt(await rpc('eth_chainId',[]))!==BigInt(id))throw Error('Wrong network');
    const b=await rpc('eth_getBlockByNumber',['latest',false]);if(!b?.hash||!b.number||!b.timestamp)throw Error('Missing block');
    const read=async(to,data)=>liveVaultWord(await rpc('eth_call',[{to,data},b.number]));
    const optional=async(to,data)=>{try{return await read(to,data);}catch{return null;}};
    const rows=[];
    for(const v of vs){try{
        const addr=addressKey(v.contract);if(!addr)throw Error('Invalid vault address');
        const assetRaw=await read(addr,'0x38d52e0f');if(assetRaw===0n||assetRaw>=2n**160n)throw Error('Invalid collateral address');
        const asset='0x'+assetRaw.toString(16).padStart(40,'0');if(asset!==addressKey(v.asset))throw Error('Collateral differs from snapshot');
        const d=Number(await read(asset,'0x313ce567'));if(!Number.isInteger(d)||d<0||d>36)throw Error('Invalid decimals');
        const [oc,cash,supply,deplete,sd,mint,burn,withdraw]=await liveVaultMapLimited([[addr,'0xc63384ab'],[asset,'0x70a08231'+addr.slice(2).padStart(64,'0')],[addr,'0x18160ddd'],[addr,'0x66d8ecf1'],[addr,'0x313ce567'],[addr,'0x3cc77527'],[addr,'0x75cd9da9'],[addr,'0xd8bdfd48']],3,([to,call])=>optional(to,call));
        const claims=supply==null?null:await optional(addr,'0x07a2d13a'+supply.toString(16).padStart(64,'0'));
        const share=sd!==null&&sd<=36n?await optional(addr,'0x07a2d13a'+(10n**sd).toString(16).padStart(64,'0')):null;
        const epoch=await readLiveEpoch(addr,optional,Number(BigInt(b.timestamp)));
        rows.push({vault:v.vault,chain:c,contract:v.contract,unit:vaultCollateralUnit(v),epoch,oc:liveVaultUnits(oc,18),cash:liveVaultUnits(cash,d),claims:liveVaultUnits(claims,d),deplete:liveVaultUnits(deplete,d),share:liveVaultUnits(share,d),mint:liveVaultUnits(mint,18),burn:liveVaultUnits(burn,18),withdraw:withdraw?.toString()??null});
    }catch(e){rows.push({vault:v.vault,chain:c,contract:v.contract,error:String(e.message||e)});}}
    const check=await rpc('eth_getBlockByNumber',[b.number,false]);if(check?.hash!==b.hash)throw Error('Block reorganized during reads');
    return {block:Number(BigInt(b.number)),utc:new Date(Number(BigInt(b.timestamp))*1000).toISOString(),rows};
}
async function refreshLiveVaults(){
    if(liveVaultBusy||!data)return;
    const source=data, vs=arr(source.vaults), chains=[...new Set(vs.map(v=>v.chain))], results={};
    liveVaultBusy=true;
    if(liveVaultSource!==source){liveVaultResults={};liveVaultSource=source;}
    if(location.hash==='#vaults')renderPreservingView();
    try{
        await Promise.all(chains.map(async c=>{try{
            if(!liveVaultRPC[c])throw Error('No public RPC configured');
            // Bound the total time spent on a chain, including repeated optional reads.
            const deadline=Date.now()+45000;
            const rpc=async(method,params)=>{const remaining=deadline-Date.now();if(remaining<=0)throw Error('Chain refresh time budget exhausted');const response=await fetch(liveVaultRPC[c][1],{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params}),signal:AbortSignal.timeout(Math.min(10000,remaining))});if(!response.ok)throw Error('RPC HTTP '+response.status);const r=await response.json();if(r.error||r.result==null)throw Error('RPC unavailable');return r.result;};
            const group=await readLiveVaultChain(c,vs.filter(v=>v.chain===c),rpc);
            if(!liveVaultBlockFresh(group.utc))throw Error('RPC returned an old or future block');
            results[c]=group;
        }catch(e){results[c]={error:String(e.message||e)};}}));
        // Never publish results for a superseded snapshot (or uploaded file).
        if(data===source){liveVaultResults=results;liveVaultSource=source;}
    }finally{
        liveVaultBusy=false;
        if(location.hash==='#vaults')renderPreservingView();
    }
}
// Keep each vault observation coherent; prefer a newer successful browser read only.
function publishedVaultObservation(v){
    const chainRow=arr(data.chains).find(c=>c.chain===v.chain), block=v.block??chainRow?.block, utc=v.block_utc??chainRow?.utc, hash=v.block_hash??chainRow?.block_hash;
    if(!Number.isSafeInteger(block)||block<0||!hash||!Number.isFinite(Date.parse(utc))||Date.parse(utc)>Date.parse(data.completed_at||data.observed_at)+300000)return null;
    return {group:{block,utc,source:'Hourly snapshot'},row:{vault:v.vault,contract:v.contract,cash:v.cash,claims:v.lp_claims,oc:v.collateralization_pct,deplete:v.assets_to_deplete_units,share:v.assets_per_share,mint:v.mint_limit_pct,burn:v.losses_burn_pct,withdraw:v.withdraw_epochs,epoch:v.epoch_timing}};
}
function liveVaultRows(vaults=filtered(data.vaults)){
    return vaults.map(v=>{
        const published=publishedVaultObservation(v), browser=liveVaultSource===data?liveVaultResults[v.chain]:null;
        const br=arr(browser?.rows).find(r=>r.vault===v.vault&&addressKey(r.contract)===addressKey(v.contract));
        const useBrowser=br&&!br.error&&liveVaultBlockFresh(browser.utc)&&(!published||Date.parse(browser.utc)>=Date.parse(published.group.utc)&&browser.block>=published.group.block);
        const group=useBrowser?{...browser,source:'Direct RPC'}:published?.group, r=useBrowser?br:published?.row;
        const cash=num(r?.cash), claims=num(r?.claims), oc=num(r?.oc), price=num(v.price_usd);
        const valid=cash!==null&&cash>=0&&claims!==null&&claims>=0;
        const cashRatio=valid&&claims>0?100*cash/claims:null;
        const net=valid?cash-claims:null;
        const epochNet=oc!==null&&oc>=0&&claims!==null&&claims>=0?(oc/100-1)*claims:null;
        return {chain:v.chain,vault:v.vault,contract:v.contract,asset:v.asset,asset_symbol:vaultCollateralUnit(v),group,live:r,cash,lp_claims:claims,collateralization_pct:oc,cashRatio,net,epochNet,price:price!==null&&price>0?price:null,price_timestamp:v.price_timestamp,price_source:v.price_source||arr(data.chains).find(c=>c.chain===v.chain)?.price_source,browserError:browser?.error||br?.error};
    });
}
function liveVaultTotals(rows){
    const mark=(r,x)=>x===null||r.price===null?null:x*r.price;
    const total=k=>rows.length?sum(...rows.map(r=>mark(r,r[k]))):null;
    const cash=total('cash'),claims=total('lp_claims'),epochNet=total('epochNet');
    const oc=rows.length?sum(...rows.map(r=>mark(r,r.net===null?null:Math.max(0,r.net)))):null;
    const uc=rows.length?sum(...rows.map(r=>mark(r,r.net===null?null:Math.max(0,-r.net)))):null;
    return {cash,claims,oc,uc,contract:claims>0&&epochNet!==null?100*(1+epochNet/claims):null,cashRatio:claims>0&&cash!==null?100*cash/claims:null};
}
// Overview always covers all configured vaults, independently of other page filters.
function overviewCoverageRows(mode,rows){
    const epoch=mode==='epoch';
    return rows.map(r=>{
        const ratio=epoch?r.collateralization_pct:r.cashRatio, net=epoch?r.epochNet:r.net;
        return {...r,collateralization_pct:ratio!==null&&ratio>=0?ratio:null,coverageNet:net===null||r.price===null?null:net*r.price};
    });
}
function overviewVaultCoverage(){
    const rows=overviewCoverageRows(overviewCoverageMode,liveVaultRows(arr(data.vaults))), epoch=overviewCoverageMode==='epoch';
    const totals=liveVaultTotals(rows.map(r=>({...r,collateralization_pct:r.live?num(r.live.oc):null}))), ratio=epoch?totals.contract:totals.cashRatio;
    const total=fn=>rows.length?sum(...rows.map(r=>r.coverageNet===null?null:fn(r.coverageNet))):null;
    const stale=rows.filter(r=>r.group&&Date.now()-Date.parse(r.group.utc)>PUBLISHED_VAULT_MAX_AGE_MS).length;
    const observed=rows.filter(r=>r.collateralization_pct!==null).length;
    const tabs=`<div class="market-tabs" role="group" aria-label="Vault coverage basis">${[['current','Current coverage'],['epoch','Epoch coverage']].map(([v,label])=>`<button type="button" data-overview-coverage="${v}" aria-pressed="${overviewCoverageMode===v}">${label}</button>`).join('')}</div>`;
    return panel('Vault collateralization','Current coverage uses underlying collateral balance / LP claims. Epoch coverage uses contract-defined collateralization. Aggregate ratios are USD claim-weighted; USD amounts use published price marks. Neither basis proves ownership of surplus or full economic solvency.',tabs+
        `<p class="sub">${observed} / ${rows.length} vaults with coverage · Hourly on-chain observations${stale?' · '+stale+' stale vault reading(s)':''}</p>`+
        kpis(kpi(epoch?'Epoch coverage':'Current coverage',pct(ratio),'Aggregate'),kpi('Collateral surplus',usd(total(x=>Math.max(0,x)))),kpi('Collateral shortfall',usd(total(x=>Math.max(0,-x)))))+
        collateralBars(rows)+'<details class="holdings-detail" data-pref="overview/coverage-table"><summary>Per-vault amounts &amp; observation times</summary>'+table(['Vault','Ratio','Surplus (USD)','Shortfall (USD)','Observation (UTC)'],rows,r=>[vaultLink(r),colored(pct(r.collateralization_pct),r.collateralization_pct===null?null:r.collateralization_pct-100),usd(r.coverageNet===null?null:Math.max(0,r.coverageNet)),usd(r.coverageNet===null?null:Math.max(0,-r.coverageNet)),esc(dt(r.group?.utc))])+'</details>');
}
function currentCoverageSeries(row,period=vaultCoveragePeriod,mode="current"){
    const epoch=mode==='epoch', field=epoch?'epoch_coverage_pct':'current_coverage_pct';
    const key=row.chain+'/'+addressKey(row.contract)+'/'+addressKey(row.asset), marks=new Map();
    const hourly=['24h','7d'].includes(period), cadence=hourly?3600000:86400000;
    const retained=data.aggregates?.vault_coverage_history;
    const source=hourly?arr(retained?.hourly??data.aggregates?.vault_hourly_coverage):arr(retained?.daily??data.aggregates?.daily_history?.stocks);
    const t=Date.parse(row.group?.utc), end=Date.parse(data.completed_at||data.observed_at), latest=Math.max(Number.isFinite(t)?t:0,Number.isFinite(end)?end:0), bucket=Math.floor(latest/cadence)*cadence;
    const count=({'24h':24,'7d':168,'30d':30,'365d':365})[period]||168, cutoff=bucket-(count-1)*cadence;
    for(const entry of source){
        const stamp=Date.parse(hourly?entry.hour:entry.day), point=hourly||retained?entry.vaults?.[key]?.[field]:(epoch?null:entry.vault_current_coverage?.[key]), v=num(point);
        if(Number.isFinite(stamp)&&stamp>=cutoff&&stamp<=bucket&&v!==null&&v>=0)marks.set(stamp,{day:new Date(stamp).toISOString(),value:v});
    }
    if(Number.isFinite(t)){
        const h=Math.floor(t/cadence)*cadence;
        // Missing latest value must not inherit an older observation from the same bucket.
        if(h>=cutoff&&h<=bucket){const value=epoch?row.collateralization_pct:row.cashRatio;if(value===null||value<0)marks.delete(h);else marks.set(h,{day:new Date(h).toISOString(),value});}
    }
    return [...marks.values()].sort((a,b)=>a.day.localeCompare(b.day));
}
function epochRolloverStatus(end,observed,now=Date.now()){
    if(!Number.isSafeInteger(end)||end<=0||end>=4102444800||!Number.isFinite(observed)||!Number.isFinite(now))return 'Unknown';
    if(now-observed>PUBLISHED_VAULT_MAX_AGE_MS)return 'Stale observation';
    if(end*1000<=observed)return 'Estimate passed at observation';
    if(end*1000<=now)return 'Estimate passed; awaiting observation';
    const minutes=Math.ceil((end*1000-now)/60000), days=Math.floor(minutes/1440), hours=Math.floor(minutes%1440/60);
    return (days?days+'d ':'')+(hours?hours+'h ':'')+(minutes%60)+'m';
}
function vaultEpochPanel(rows){
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unknown';
    return panel('Epoch schedule','Actual epoch number and start are read on-chain. Nominal rollover = epoch start + request start delay + request interval × request count. Actual rollover requires a subsequent on-chain update and can differ.',table(['Vault','Current epoch','Started (UTC)','Estimated next epoch (UTC)','Time to estimate','Feed requests observed','Observation'],rows,r=>{
        const e=r.live?.epoch||{}, end=e.nominal_next_timestamp, when=Date.parse(r.group?.utc);
        return [vaultLink(r),fmt(e.epoch,0),esc(stamp(e.start_timestamp)),esc(stamp(end)),esc(epochRolloverStatus(end,when)),e.observed_requests==null||e.requests_count==null?'Unknown':fmt(e.observed_requests,0)+' / '+fmt(e.requests_count,0),esc(dt(r.group?.utc))];
    }));
}
function observedEpochHistoryPanel(){
    const v=selectedHistoryVault(liveVaultRows());if(!v)return '';
    const key=v.chain+'/'+addressKey(v.contract)+'/'+addressKey(v.asset), entry=data.aggregates?.vault_coverage_history?.epoch_history?.[key], rows=arr(entry?.rows).slice().reverse();
    const duration=x=>{if(!Number.isSafeInteger(x)||x<=0)return 'Unknown';const d=Math.floor(x/86400),h=Math.floor(x%86400/3600),m=Math.floor(x%3600/60);return (d?d+'d ':'')+(h?h+'h ':'')+m+'m';};
    const stamp=x=>Number.isSafeInteger(x)&&x>0&&x<4102444800?dt(new Date(x*1000).toISOString()):'Unknown';
    const history=entry?`<p class="sub">${esc(chain(v.chain)+' · '+v.vault)} · ${fmt(entry.observed_epochs,0)} observed epochs · latest ${rows.length} shown.</p>`+table(['Epoch','Actual start (UTC)','Observed duration','First seen (UTC)','Last seen (UTC)'],rows,r=>[fmt(r.epoch,0),r.conflicting_start?'Conflicting observations':esc(stamp(r.start_timestamp)),esc(duration(r.duration_seconds)),esc(dt(r.first_observed_utc)),esc(dt(r.last_observed_utc))]):'<p class="empty">No retained epoch starts for this vault yet.</p>';
    // Older name-keyed epoch history is retained separately, not merged into contract-keyed charts.
    const earliest=Math.min(...arr(data.aggregates?.vault_coverage_history?.daily).filter(r=>num(r.vaults?.[key]?.epoch_coverage_pct)!==null).map(r=>Date.parse(r.day)).filter(Number.isFinite));
    const legacy=stockRows().filter(r=>Date.parse(r.day)<earliest&&num(r.vault_oc?.[v.chain+'/'+v.vault])!==null);
    return '<details class="holdings-detail" data-pref="vaults/observed-epochs"><summary>Observed epoch rollover history (selected vault)</summary>'+history+'<p class="sub">Durations require consecutive, consistent observed epoch starts. Historical observations are not revalidated on every run.</p></details>'+(legacy.length?'<details class="holdings-detail" data-pref="vaults/legacy-epoch-history"><summary>Earlier epoch coverage (legacy daily observations)</summary><p class="sub">Older records are keyed by network and vault name, not contract identity.</p>'+chart(chain(v.chain)+' / '+v.vault+' earlier epoch coverage',legacy,r=>r.vault_oc?.[v.chain+'/'+v.vault],pct,collateralScale)+'</details>':'');
}
function selectedHistoryVault(rows){return rows.find(r=>r.chain+'/'+r.contract===vaultHistoryChoice)||rows[0];}
function liveVaultPanel(){
    const rows=liveVaultRows(), historyVault=selectedHistoryVault(rows), epoch=vaultCoverageMode==='epoch', basis=epoch?'Epoch':'Current', coverage=r=>{const x=epoch?r.collateralization_pct:r.cashRatio;return x!==null&&x>=0?x:null;}, net=r=>epoch?r.epochNet:r.net, amount=(r,k)=>num(r.live?.[k])===null?'Unknown':fmt(r.live[k],6)+' '+esc(r.asset_symbol);
    const ratio=x=>x===null?'Unknown':colored(pct(x),x-100);
    const observed=r=>r.group?esc(r.group.source)+' · '+esc(r.group.block)+'<br>'+esc(dt(r.group.utc))+(Date.now()-Date.parse(r.group.utc)>PUBLISHED_VAULT_MAX_AGE_MS?'<br><small>Stale reading</small>':'')+(r.browserError&&r.group.source!=='Direct RPC'?'<br><small>RPC refresh failed</small>':''):r.browserError?esc(r.browserError):'Unavailable';
    const groups=[...new Set(rows.map(r=>r.chain))].map(c=>({chain:c,rows:rows.filter(r=>r.chain===c)}));
    if(groups.length>1)groups.push({chain:'Selected chain sum',rows});
    return panel('Vault health','Current coverage = actual collateral token balance / current LP claims. Epoch coverage = contract collateralizationP, which can reflect epoch accounting. Neither is a full mark-to-market solvency estimate.',
        `<p class="sub" role="status">${liveVaultBusy?'Reading contracts; latest published values remain visible.':'Latest published contract readings load immediately.'} ${local?'Local file; use manual RPC refresh for newer readings.':autoRefresh?'Hourly Monitor snapshots update automatically when published.':'Automatic snapshot updates paused.'} USD values use published collateral prices (${esc(dt(data.observed_at))}).</p><button type="button" id="refreshLiveVaults" ${liveVaultBusy?'disabled':''}>${liveVaultBusy?'Reading contracts…':'Refresh from contracts now'}</button>`+
        `<div class="market-tabs" role="group" aria-label="Vault coverage basis">${[['current','Current coverage'],['epoch','Epoch coverage']].map(([v,label])=>`<button type="button" data-vault-coverage="${v}" aria-pressed="${vaultCoverageMode===v}">${label}</button>`).join('')}</div>`+
        table(['Vault',basis+' coverage','Collateral balance','LP claims','Assets to deplete','Source / block / UTC'],rows,r=>[vaultLink(r),ratio(coverage(r)),amount(r,'cash'),amount(r,'claims'),amount(r,'deplete'),observed(r)])+vaultPriceDetails(rows))+
        panel(basis+' aggregate coverage','Coverage is claim-weighted using published USD marks. Missing inputs suppress totals. Surplus and shortfall are calculated using the selected basis.',table(['Chain','Vaults read','Balance · USD','LP claims · USD',basis+' coverage','Surplus · USD','Shortfall · USD'],groups,g=>{const t=liveVaultTotals(g.rows), total=f=>sum(...g.rows.map(r=>net(r)===null||r.price===null?null:f(net(r))*r.price));return [esc(chain(g.chain)),g.rows.filter(r=>coverage(r)!==null).length+' / '+g.rows.length,usd(t.cash),usd(t.claims),ratio(epoch?t.contract:t.cashRatio),usd(total(x=>Math.max(0,x))),usd(total(x=>Math.max(0,-x)))];}))+
        panel(basis+' coverage by vault','Selected coverage basis at the latest observed block.',collateralBars(rows.map(r=>({...r,collateralization_pct:coverage(r)}))))+
        panel(basis+' coverage history','Hourly observations for 24h and 7d; daily observations for longer periods. Retained history: '+fmt(data.aggregates?.vault_coverage_history?.retained_marks,0)+' vault observations. Optional direct RPC readings are session-only.',selector('vaultCoveragePeriod',[['24h','24 hours · hourly'],['7d','7 days · hourly'],['30d','30 days · daily'],['365d','1 year · daily']],vaultCoveragePeriod)+selector('vaultHistoryChoice',rows.map(r=>[r.chain+'/'+r.contract,chain(r.chain)+' · '+r.vault]),historyVault?historyVault.chain+'/'+historyVault.contract:'')+(historyVault?chart(chain(historyVault.chain)+' / '+historyVault.vault,currentCoverageSeries(historyVault,vaultCoveragePeriod,vaultCoverageMode),'value',pct,collateralScale,['24h','7d'].includes(vaultCoveragePeriod)?3600000:86400000):'<p class="empty">No vault observations available.</p>'))+
        panel('Current vault accounting & controls','Read at the same pinned block as the balances.',table(['Vault','Assets/share','Mint limit','Loss-burn','Withdrawal epochs','Contract'],rows,r=>[vaultLink(r),amount(r,'share'),pct(r.live?.mint),pct(r.live?.burn),fmt(r.live?.withdraw,0),link(r.contract)]))+
        panel(basis+' collateral surplus / shortfall','Selected coverage basis relative to LP claims. This is a diagnostic, not confirmed economic OC or recoverable assets.',table(['Vault','Surplus','Shortfall','Surplus · USD','Shortfall · USD'],rows,r=>{const n=net(r),o=n===null?null:Math.max(0,n),u=n===null?null:Math.max(0,-n);return [vaultLink(r),o===null?'Unknown':fmt(o,6)+' '+esc(r.asset_symbol),u===null?'Unknown':fmt(u,6)+' '+esc(r.asset_symbol),usd(o===null||r.price===null?null:o*r.price),usd(u===null||r.price===null?null:u*r.price)];}))+vaultEpochPanel(rows);
}
document.addEventListener('click',e=>{if(e.target.closest?.('#refreshLiveVaults'))refreshLiveVaults();});
document.addEventListener('change',e=>{if(e.target.id==='exchangeMovementMonth'){dailyMovementMonth=e.target.value;loadDailyGovernance();}});
function vaults(){return head('Vault health','Switch between current and epoch coverage. Historical statistics below.')+chooseChain()+liveVaultPanel()+openPositionCoverage()+panel('Historical & epoch data','Published snapshots, historical share returns, governance and backend observations are not live contract reads.',`<p class="sub">Published snapshot ${esc(dt(data.observed_at))}. Historical share returns and contract accounting may reflect epoch updates. <a href="#history">Full event history →</a></p>`)+observedEpochHistoryPanel()+vaultYieldPanel()+vaultOCMonitoringPanel()+rewardPanel()+vaultTimelockPanel();}
const mintBurnColumns=[
  [
    "Period",
    "Reporting window: day, 7 days, 30 days, 365 days or all time."
  ],
  [
    "Coverage",
    "Eligible chain windows out of four (Arbitrum, Base, Polygon, MegaETH). Eligibility requires complete indexing, available values, the required burn sinks and no known supply mismatch. Aggregate totals also require aligned dates for fixed periods."
  ],
  [
    "Minted",
    "GNS created by token Transfer events from the zero address. Includes vault mint and unclassified mint."
  ],
  [
    "Burned",
    "GNS destroyed by token Transfer events to the zero address. Includes vault burn and unclassified burn."
  ],
  [
    "Sink in",
    "GNS entering configured burn-sink addresses from outside that set. It increases excluded sink balances and is not necessarily a contract-level burn."
  ],
  [
    "Sink out",
    "GNS leaving configured burn-sink addresses for outside that set. It decreases excluded sink balances."
  ],
  [
    "Effective net",
    "Minted − Burned − Sink in + Sink out. Positive means effective supply increased; negative means it decreased."
  ],
  [
    "Vault mint",
    "Minted GNS matched to vault refill events by exact amounts within the same transaction. Already included in Minted."
  ],
  [
    "Vault burn",
    "Burned GNS matched to vault depletion events by exact amounts within the same transaction. Already included in Burned."
  ],
  [
    "Unclassified mint",
    "Minted minus Vault mint. May include bridges, migrations or unmatched vault events; the source has not been established."
  ],
  [
    "Unclassified burn",
    "Burned minus Vault burn. May include bridges, migrations or unmatched vault events; the source has not been established."
  ],
  [
    "Reconciled chains",
    "Number of chains whose indexed events reconcile with both independently measured contract supply and effective supply changes. Gross-only reconciliation is not counted."
  ]
];
function mintBurnGuide(){
    return `<details open class="holdings-detail" data-pref="history/mint-burn-guide"><summary>Column explanations</summary><dl>${mintBurnColumns.map(([label,definition])=>`<dt><strong>${esc(label)}</strong></dt><dd class="sub">${esc(definition)}</dd>`).join('')}</dl><p class="sub"><strong>Reading the totals:</strong> Vault and unclassified amounts are breakdowns, not additional supply flows. Gross cross-chain activity may include bridge movements; it is not necessarily global economic issuance. A dash (—) means unavailable, not zero. Lifetime vault counters are separate from confirmed token events.</p></details>`;
}
function timelockPanel(){
    const groups=Object.entries(a().timelocks||{}),controllers=groups.flatMap(([c,v])=>arr(v.controllers).map(r=>({...r,chain:c}))),ops=controllers.flatMap(r=>arr(r.operations).map(o=>({...o,chain:r.chain,controller:r.address,label:r.label}))),active=ops.filter(o=>['waiting','ready','waiting for predecessor'].includes(o.status)),unknown=ops.filter(o=>o.status==='unavailable'),roles=groups.flatMap(([c,v])=>arr(v.token_roles).map(r=>({...r,chain:c}))),controls=groups.flatMap(([c,v])=>arr(v.ownership_probes).map(r=>({...r,chain:c}))),when=t=>num(t)===null?'—':dt(new Date(Number(t)*1000).toISOString()),delay=v=>num(v)===null?'—':Number(v)%86400===0?fmt(Number(v)/86400,0)+'d':fmt(Number(v)/3600,2)+'h';
    const opTable=rows=>table(['Chain / controller','Action (selector match)','Target','State at block','Earliest execution UTC','Scheduled transaction / ID'],rows,o=>[addressLink(o.chain,o.controller,chain(o.chain)+' / '+o.label),esc(timelockAction(o).title)+' <small>'+esc(timelockAction(o).signature||o.selector)+'</small>',addressLink(o.chain,o.target,timelockAction(o).vault||'Target contract'),esc(o.status),esc(when(o.ready_at)),txLink(o.chain,o.transaction)+' '+info(o.id+' · batch index '+o.index)]);
    const complete=controllers.length>0&&controllers.every(r=>r.full_history&&!r.scan_error&&r.unavailable_operation_count===0&&r.omitted_active_call_rows===0&&r.scan_to!=null&&r.scan_to===r.head)&&groups.length===4;
    return panel('Contract timelocks & queued operations','On-chain status at each pinned block. Delay configuration is not an active operation.',
        (!controllers.length?'<p class="sub">Awaiting a new Monitor snapshot with timelock data.</p>':`<p><b>${controllers.reduce((n,r)=>n+Number(r.active_operation_count||0),0)}</b> known active operations · ${complete?'Full indexed history for discovered controllers':'Partial controller or schedule coverage'} · ${controllers.reduce((n,r)=>n+Number(r.unavailable_operation_count||0),0)} known operations with unavailable state</p>`)+
        (controllers.some(r=>r.omitted_active_call_rows)?'<p class="sub">Some active or unverified call rows omitted from the compact export; counts include them.</p>':'')+(active.length?opTable(active):'<p class="sub">No verified active operations in retained schedule history. Incomplete history cannot establish an empty queue.</p>')+
        (unknown.length?'<details><summary>Unverified operation states</summary>'+opTable(unknown)+'</details>':'')+
        table(['Chain / contract','Documented delay','On-chain minimum','Indexed blocks','Queue coverage','Source'],controllers,r=>[addressLink(r.chain,r.address,chain(r.chain)+' / '+r.label),esc(delay(r.documented_delay_seconds)),esc(delay(r.minimum_delay_seconds)),num(r.scan_from)===null?'—':fmt(r.scan_from,0)+' – '+fmt(r.scan_to,0),esc(r.scan_error||(r.full_history?'Full indexed history':r.scan_to===r.head?'At pinned head · older history incomplete':'Behind pinned head')),link(r.source,'Registry')])+
        '<details class="holdings-detail"><summary>GNS mint, burn and admin role holders</summary>'+table(['Chain','Role','Members / reported count','Read coverage'],roles,r=>[esc(chain(r.chain)),esc(r.role),arr(r.members).map(m=>addressLink(r.chain,m)).join('<br>')+' ('+fmt(r.count,0)+')',esc(r.complete?'Complete':'Incomplete / unsupported')])+'</details>'+
        '<details class="holdings-detail"><summary>Vault and upgrade control probes</summary>'+table(['Chain / contract','Getter','Returned address'],controls,r=>[addressLink(r.chain,r.target,chain(r.chain)+' / '+r.label),esc(r.getter),r.address?addressLink(r.chain,r.address):'Unavailable / unsupported'])+'</details>'+
        '<details class="holdings-detail"><summary>Recent executed or no-longer-queued operations</summary>'+opTable(ops.filter(o=>['executed','not queued'].includes(o.status)))+'</details>'+
        '<p class="sub">'+link('https://docs.gains.trade/developer/technical-reference/contracts/changelogs/v10-update','Emergency governance: documented 10h delay')+' · controller coverage not established. Direct mint/burn permissions are separate from timelock delays. Time-ready does not guarantee execution; selector labels are not full calldata decoding.</p>');
}
let historyView='mint';
function history(){const heading=head('On-chain history','Retained on-chain events and transaction evidence.')+sectionTabs('history-view',historyView,[['mint','Mint & burn'],['governance','Governance'],['vault','Vault flows'],['wallet','Wallet activity']]);if(historyView==='governance')return heading+timelockPanel()+timelockLifecyclePanel()+ocAssetHistoryPanel()+ocExecutionEvidencePanel();if(historyView==='vault'){const events=recentVaultEventsPanel(),transfers=vaultTokenTransfersPanel();return heading+chooseChain()+(events||transfers?events+transfers:panel('Vault collateral transfers & events','', '<p class="empty">No indexed vault events or transfers in this snapshot.</p>'));}if(historyView==='wallet')return heading+panel('Wallet activity','', '<p>Wallet transfers, swaps, liquidity and receipt reconciliation are available in <a href="#treasury">Treasury wallet activity →</a>.</p>');let h=data.history||{},hist=arr(a().history),progress=['arbitrum','base','polygon','megaeth'].map(c=>arr(h.progress).find(r=>r.period===period&&r.chain===c)||{chain:c,coverage_pct:null,complete:false});let rows=Object.entries(h.chains||{}).map(([c,r])=>({chain:c,...(r.windows?.[period]||{})}));return heading+selector('periodFilter',[['1d','Day'],['7d','7 days'],['30d','30 days'],['365d','365 days'],['all','All time']],period)+panel('Aggregate event activity','All token amounts are GNS. Minted and burned include vault-matched and unclassified activity; see definitions below.',table(mintBurnColumns.map(([label])=>label),hist,r=>[esc(r.period),esc(r.coverage),fmt(r.gross_mint,4),fmt(r.gross_burn,4),fmt(r.sink_in,4),fmt(r.sink_out,4),fmt(r.effective_supply_net_change,4),fmt(r.vault_matched_mint,4),fmt(r.vault_matched_burn,4),fmt(r.other_unclassified_mint,4),fmt(r.other_unclassified_burn,4),fmt(r.reconciled_chains,0)])+mintBurnGuide()+burnAddressDetails())+pair(panel('Index coverage',period+' selected window',bars(progress.map(r=>[chain(r.chain),r.coverage_pct,r.complete?'accent':'']),pct,100)+`<p class="sub">${progress.filter(r=>r.complete&&Number(r.coverage_pct)===100).length}/4 complete chain windows. Partial indexing does not establish total mint or burn activity.</p><details class="holdings-detail"><summary>Indexed block counts</summary>${table(['Chain','Indexed blocks','Requested blocks','Coverage','Supply check'],progress,r=>[esc(chain(r.chain)),fmt(r.covered_blocks,0),fmt(r.requested_blocks,0),pct(r.coverage_pct),esc(r.validation_status||'Not checked')])}</details>`),panel('Vault counters','Lifetime accounting counters, not verified token events',`<div class="counter"><span>Refill counter</span><strong>${fmt(s().vault_refilled_lifetime_counter_gns,2)} GNS</strong></div><div class="counter"><span>Depletion counter</span><strong>${fmt(s().vault_depleted_lifetime_counter_gns,2)} GNS</strong></div>`+note('Do not add these counters to indexed mint/burn totals.')))+panel('Chain-level event results',period+' · complete windows only',table(['Chain','Coverage','Gross mint','Gross burn','Effective net','Vault mint','Vault burn'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status==='mismatch'?'Mismatch':r.validation?.status==='reconciled'?'Reconciled':r.validation?.status==='gross_reconciled'?'Gross reconciled':r.complete?'Indexed only':'Incomplete'),fmt(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_mint:null,4),fmt(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_burn:null,4),fmt(r.complete&&r.validation?.status!=='mismatch'?r.values?.effective_supply_net_change:null,4),fmt(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_mint:null,4),fmt(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_burn:null,4)]))+panel('Period supply validation','Independent pinned totalSupply and effective supply comparisons, even when event coverage is incomplete. Net stock changes are not separate mint or burn totals. A mismatch suppresses affected event totals.',table(['Chain','Status','Contract supply change','Effective supply change','Gross residual','Effective residual'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status||'Not checked'),fmt(r.validation?.contract_supply_delta,6),fmt(r.validation?.effective_supply_delta,6),fmt(r.validation?.gross_residual,8),fmt(r.validation?.effective_residual,8)]))+panel('Mint & burn by vault and chain','Indexed vault amounts and aggregate attribution checks are shown separately. Mismatched totals are unavailable. Lifetime counters are not token events.',table(['Vault / chain','Coverage','Minted GNS','Burned GNS','Net GNS','Lifetime refill','Lifetime depletion','Counter net'],[...arr(a().vault_mint_burn).filter(r=>r.period===period),...arr(a().vault_mint_burn_totals).filter(r=>r.period===period).map(r=>({...r,is_total:true}))],r=>[r.vault?vaultLink(r):esc(chain(r.chain)),esc(r.attribution_status?`${r.coverage} · ${r.attribution_status}`:r.coverage??(r.complete?'Complete':'Incomplete')),fmt(r.minted_gns,4),fmt(r.burned_gns,4),fmt(r.net_gns,4),fmt(r.refill_counter_gns,4),fmt(r.deplete_counter_gns,4),fmt(r.counter_net_gns,4)]))+panel('Snapshot reconciliation','Contract supply changes compared with indexed events',table(['Chain','Status','Supply delta','Event net','Residual','Matched vault burn'],arr(h.snapshot_reconciliation),r=>[esc(chain(r.chain)),esc(r.status),fmt(r.contract_supply_delta,6),fmt(r.event_net,6),fmt(r.supply_residual,8),fmt(r.matched_vault_burn,6)]));}
