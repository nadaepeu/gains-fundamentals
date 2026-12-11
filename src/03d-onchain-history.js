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
    const opTable=rows=>table(['Chain / controller','Action (selector match)','Target','State at block','Earliest execution','Scheduled transaction / ID'],rows,o=>[addressLink(o.chain,o.controller,chain(o.chain)+' / '+o.label),esc(timelockAction(o).title)+' <small>'+esc(timelockAction(o).signature||o.selector)+'</small>',addressLink(o.chain,o.target,timelockAction(o).vault||'Target contract'),esc(o.status),esc(when(o.ready_at)),txLink(o.chain,o.transaction)+' '+info(o.id+' · batch index '+o.index)]);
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
function independentSupplyHistoryPanel(h,period){
    const rows=Object.entries(h.chains||{}).filter(([,c])=>c.independent_supply_history).map(([c,r])=>({chain:c,index:r.independent_supply_history,w:r.independent_supply_history.windows?.[period]||{}}));
    if(!rows.length)return '';
    return panel('Independent token-only history',period+' · alternative evidence, never added to shared totals',table(['Chain','Index status','Coverage','Supply check','Minted GNS','Burned GNS','Effective net'],rows,r=>{const w=r.w,v=w.complete&&w.validation?.status!=='mismatch'?w.values:null;return [esc(chain(r.chain)),esc(r.index.status||'Unavailable'),pct(w.coverage_pct),esc(w.validation?.status||'Incomplete'),vaultAmount(v?.gross_mint),vaultAmount(v?.gross_burn),vaultAmount(v?.effective_supply_net_change)];})+note('Independent token-only evidence excludes vault attribution and governance claims. Indexed-only results lack independent historical stock verification. Incomplete or mismatched windows do not show totals.'));
}
// Use only complete, aligned fixed windows with collector-reconciled vault attribution.
// A complete event index is not necessarily a reconciled historical stock check.
const mintStatChains=['arbitrum','base','polygon','megaeth'];
const mintStatDays={'1d':1,'7d':7,'30d':30,'365d':365};
function mintStatWindow(p){
    const days=mintStatDays[p]??null, ag=a(), hist=arr(ag.history).filter(r=>r.period===p), totals=arr(ag.vault_mint_burn_totals).filter(r=>r.period===p), aggregate=totals.filter(r=>r.chain==='Configured chain sum');
    const h=hist.length===1?hist[0]:null,t=aggregate.length===1?aggregate[0]:null;
    const validAmounts=(r,keys)=>keys.every(k=>num(r?.[k])!==null&&Number(r[k])>=0);
    // Approximate numerical comparisons only guard display; source decimal strings are retained.
    const equal=(x,y)=>num(x)!==null&&num(y)!==null&&Math.abs(Number(x)-Number(y))<=Math.max(1e-8,Math.abs(Number(x))*1e-12);
    const windows=mintStatChains.map(c=>data.history?.chains?.[c]?.windows?.[p]);
    const eligible=w=>w?.complete===true&&['indexed_only','gross_reconciled','reconciled'].includes(w.validation?.status);
    const from=num(windows[0]?.from_utc),to=num(windows[0]?.to_utc);
    const aligned=days!==null&&from!==null&&to!==null&&from>=0&&to<=Date.parse(data.observed_at)/1000&&to-from===days*86400&&from%86400===0&&windows.every(w=>num(w?.from_utc)===from&&num(w?.to_utc)===to);
    const coverage=t?.coverage??'Unavailable';
    const full=/^(\d+)\/\1$/.test(String(coverage))&&!/^0\//.test(String(coverage));
    const usable=(r,w)=>eligible(w)&&r?.attribution_status==='Reconciled attribution'&&/^(\d+)\/\1$/.test(String(r.coverage))&&!/^0\//.test(String(r.coverage))&&validAmounts(r,['minted_gns','burned_gns'])&&equal(r.net_gns,Number(r.minted_gns)-Number(r.burned_gns))&&equal(r.minted_gns,w.values?.vault_matched_mint)&&equal(r.burned_gns,w.values?.vault_matched_burn);
    const chains=mintStatChains.map((c,i)=>{const matches=totals.filter(r=>r.chain===c);const r=matches.length===1?matches[0]:null;return {chain:c,row:usable(r,windows[i])?r:null,coverage:r?.coverage??'Unavailable'};});
    const sumField=k=>chains.reduce((n,x)=>n+Number(x.row?.[k]??0),0);
    const valid=aligned&&h?.complete===true&&h.coverage==='4/4'&&h.mismatched_chains===0&&full&&t?.attribution_status==='Reconciled attribution'&&validAmounts(t,['minted_gns','burned_gns'])&&equal(t.net_gns,Number(t.minted_gns)-Number(t.burned_gns))&&chains.every(x=>x.row)&&Number(String(coverage).split('/')[0])===chains.reduce((n,x)=>n+Number(String(x.coverage).split('/')[0]),0)&&equal(t.minted_gns,sumField('minted_gns'))&&equal(t.burned_gns,sumField('burned_gns'))&&equal(t.minted_gns,h.vault_matched_mint)&&equal(t.burned_gns,h.vault_matched_burn);
    const r=valid?t:null,m=num(r?.minted_gns),b=num(r?.burned_gns),net=num(r?.net_gns);
    const global=valid&&validAmounts(h,['gross_mint','gross_burn','sink_in','sink_out','other_unclassified_mint','other_unclassified_burn'])&&equal(h.gross_mint,m+Number(h.other_unclassified_mint))&&equal(h.gross_burn,b+Number(h.other_unclassified_burn))&&equal(h.effective_supply_net_change,Number(h.gross_mint)-Number(h.gross_burn)-Number(h.sink_in)+Number(h.sink_out))?h:null;
    return {period:p,days,from,to,aligned,coverage,chains,row:r,global,mint:m,burn:b,net,ratio:m!==null&&m>0?100*b/m:null,dailyMint:m===null?null:m/days,dailyBurn:b===null?null:b/days,dailyNet:net===null?null:net/days};
}
function mintStatPanel(p){
    const x=mintStatWindow(p),r=x.row,g=x.global,ratio=(n,d)=>num(n)!==null&&num(d)!==null&&Number(d)>0?Number(n)/Number(d)*100:null;
    const dates=x.aligned?dt(new Date(x.from*1000).toISOString())+' – '+dt(new Date(x.to*1000).toISOString())+' (end exclusive)':'Fixed, aligned period unavailable';
    const percent=(n,d)=>pct(ratio(n,d));
    const periods=Object.keys(mintStatDays).map(mintStatWindow);
    const metricRows=[['Gross mint',g?.gross_mint,r?.minted_gns,g?.other_unclassified_mint],['Gross burn',g?.gross_burn,r?.burned_gns,g?.other_unclassified_burn]];
    const stats=kpis(tokenKpi('Vault-attributed mint',r?.minted_gns,'GNS · indexed events','Exact transaction-matched vault refill mints.'),tokenKpi('Vault-attributed burn',r?.burned_gns,'GNS · indexed events','Exact transaction-matched vault depletion burns.'),tokenKpi('Vault-attributed net',r?.net_gns,'GNS · mint less burn','Not total token supply change.'),kpi('Burn / mint',pct(x.ratio),'Vault-attributed only','Burned GNS divided by minted GNS; unavailable if minted is zero.'),tokenKpi('Average daily mint',x.dailyMint,'GNS/day','Total divided by the completed UTC-day window.'),tokenKpi('Average daily burn',x.dailyBurn,'GNS/day'),tokenKpi('Average daily net',x.dailyNet,'GNS/day'),kpi('Vault attribution coverage',x.coverage,r?'Reconciled attribution':'Aggregate unavailable'));
    const comparison=table(['Period','Vault mint (GNS)','Vault burn (GNS)','Vault net (GNS)','Burn / mint','Net GNS / day','Coverage'],periods,y=>[esc(y.period),vaultAmount(y.row?.minted_gns),vaultAmount(y.row?.burned_gns),vaultAmount(y.row?.net_gns,'',true),esc(pct(y.ratio)),vaultAmount(y.dailyNet,'',true),esc(y.coverage)]);
    // Stock change ratios use a current stock denominator, not a reconstructed opening supply.
    const current=supply().sum_effective_chain_supply;
    const stock=supply().supply_reads===4&&supply().expanded_sink_coverage===4&&supply().configured_chains===4&&num(current)>0?current:null;
    const breakdown=table(['Activity','Total (GNS)','Vault matched (GNS)','Other / unclassified (GNS)','Vault share'],metricRows,y=>[esc(y[0]),vaultAmount(y[1]),vaultAmount(y[2]),vaultAmount(y[3]),esc(percent(y[2],y[1]))]);
    const network=table(['Network','Vault mint (GNS)','Vault burn (GNS)','Net GNS','Mint share','Burn share','Coverage'],x.chains,y=>[esc(chain(y.chain)),vaultAmount(y.row?.minted_gns),vaultAmount(y.row?.burned_gns),vaultAmount(y.row?.net_gns,'',true),esc(percent(y.row?.minted_gns,x.mint)),esc(percent(y.row?.burned_gns,x.burn)),esc(y.coverage)]);
    const rawVaults=arr(a().vault_mint_burn).filter(v=>v.period===p&&v.complete===true&&x.chains.some(c=>c.chain===v.chain&&c.row)&&num(v.minted_gns)!==null&&num(v.burned_gns)!==null&&Number(v.minted_gns)>=0&&Number(v.burned_gns)>=0&&num(v.net_gns)!==null);
    const vaults=rawVaults.filter(v=>rawVaults.filter(z=>z.chain===v.chain&&addressKey(z.contract)===addressKey(v.contract)).length===1&&addressKey(v.contract)).sort((a,b)=>Math.max(Number(b.minted_gns),Number(b.burned_gns))-Math.max(Number(a.minted_gns),Number(a.burned_gns)));
    return panel('Mint & burn statistics','Vault attribution uses transaction-matched events, not lifetime counters. Four-chain gross flows may include bridges and migrations.',`<p class="sub">${esc(dates)}</p>`+(r?'':callout('Complete aligned four-chain vault attribution unavailable for this period. Missing values are not zero.'))+stats+kpis(tokenKpi('Gross token mint · four chains',g?.gross_mint,'Includes unclassified / bridge activity'),tokenKpi('Gross token burn · four chains',g?.gross_burn,'Includes unclassified / bridge activity'))+pair(panel('Vault-attributed mint by network','Common GNS scale across the two charts',bars(x.chains.map(y=>[chain(y.chain),y.row?.minted_gns,'accent']),compactAmountLabel,Math.max(0,...x.chains.flatMap(y=>[num(y.row?.minted_gns)??0,num(y.row?.burned_gns)??0])))),panel('Vault-attributed burn by network','Common GNS scale across the two charts',bars(x.chains.map(y=>[chain(y.chain),y.row?.burned_gns,'']),compactAmountLabel,Math.max(0,...x.chains.flatMap(y=>[num(y.row?.minted_gns)??0,num(y.row?.burned_gns)??0])))))+network+`<h3>Period comparison</h3>${comparison}<p class="sub">Overlapping completed UTC windows, not period-over-period growth.</p><h3>Token event attribution</h3>${breakdown}`+kpis(tokenKpi('Four-chain effective net',g?.effective_supply_net_change,'GNS · including burn-sink flows'),kpi('Effective net / current inventory',percent(g?.effective_supply_net_change,stock),'Current four-chain stock denominator','Not a global inflation rate or opening-stock return.'),kpi('Vault net / current inventory',percent(r?.net_gns,stock),'Current four-chain stock denominator'),kpi('Stock-reconciled chains',g?String(g.reconciled_chains??'—')+' / 4':'—','Independent gross and effective supply checks'))+`<h3>Largest indexed vault contributors</h3>`+table(['Vault / chain','Minted GNS','Burned GNS','Net GNS'],vaults,v=>[vaultLink(v),vaultAmount(v.minted_gns),vaultAmount(v.burned_gns),vaultAmount(v.net_gns,'',true)])+'<p class="sub">Ranked by larger of gross mint or burn. These are vault totals, not individual transactions. Lifetime counters and independent token-only indexes below are not additive.</p>');
}
function historyPage(){const heading=head('On-chain history','Retained on-chain events and transaction evidence.')+sectionTabs('history-view',historyView,[['mint','Mint & burn'],['governance','Governance'],['vault','Vault flows'],['wallet','Wallet activity']]);if(historyView==='governance')return heading+timelockPanel()+timelockLifecyclePanel()+ocAssetHistoryPanel()+ocExecutionEvidencePanel();if(historyView==='vault'){const events=recentVaultEventsPanel(true),transfers=vaultTokenTransfersPanel(true);return heading+chooseChain()+protocolReceiptPanel()+vaultWalletTransferPanel()+ocAssetHistoryPanel()+(events||transfers?events+transfers:callout('Protocol-scoped vault index not yet collected. Older unfiltered trader and LP histories are omitted.'));}if(historyView==='wallet')return heading+chooseChain()+dailyMovementPanel('treasury','ledger');let h=data.history||{},hist=arr(a().history),progress=['arbitrum','base','polygon','megaeth'].map(c=>arr(h.progress).find(r=>r.period===period&&r.chain===c)||{chain:c,coverage_pct:null,complete:false});let rows=Object.entries(h.chains||{}).map(([c,r])=>({chain:c,...(r.windows?.[period]||{})}));return heading+selector('periodFilter',[['1d','Day'],['7d','7 days'],['30d','30 days'],['365d','365 days'],['all','All time']],period)+mintStatPanel(period)+panel('Aggregate event activity','All token amounts are GNS. Minted and burned include vault-matched and unclassified activity; see definitions below.',table(mintBurnColumns.map(([label])=>label),hist,r=>[esc(r.period),esc(r.coverage),vaultAmount(r.gross_mint),vaultAmount(r.gross_burn),vaultAmount(r.sink_in),vaultAmount(r.sink_out),vaultAmount(r.effective_supply_net_change),vaultAmount(r.vault_matched_mint),vaultAmount(r.vault_matched_burn),vaultAmount(r.other_unclassified_mint),vaultAmount(r.other_unclassified_burn),fmt(r.reconciled_chains,0)])+mintBurnGuide()+burnAddressDetails())+pair(panel('Index coverage',period+' selected window',bars(progress.map(r=>[chain(r.chain),r.coverage_pct,r.complete?'accent':'']),pct,100)+`<p class="sub">${progress.filter(r=>r.complete&&Number(r.coverage_pct)===100).length}/4 complete chain windows. Partial indexing does not establish total mint or burn activity.</p><details class="holdings-detail"><summary>Indexed block counts</summary>${table(['Chain','Indexed blocks','Requested blocks','Coverage','Supply check'],progress,r=>[esc(chain(r.chain)),fmt(r.covered_blocks,0),fmt(r.requested_blocks,0),pct(r.coverage_pct),esc(r.validation_status||'Not checked')])}</details>`),panel('Vault counters','Lifetime accounting counters, not verified token events',`<div class="counter"><span>Refill counter</span><strong>${vaultAmount(s().vault_refilled_lifetime_counter_gns,"GNS")}</strong></div><div class="counter"><span>Depletion counter</span><strong>${vaultAmount(s().vault_depleted_lifetime_counter_gns,"GNS")}</strong></div>`+note('Do not add these counters to indexed mint/burn totals.')))+independentSupplyHistoryPanel(h,period)+panel('Chain-level event results',period+' · complete windows only',table(['Chain','Coverage','Gross mint','Gross burn','Effective net','Vault mint','Vault burn'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status==='mismatch'?'Mismatch':r.validation?.status==='reconciled'?'Reconciled':r.validation?.status==='gross_reconciled'?'Gross reconciled':r.complete?'Indexed only':'Incomplete'),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_mint:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_burn:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.effective_supply_net_change:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_mint:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_burn:null)]))+panel('Period supply validation','Independent pinned totalSupply and effective supply comparisons, even when event coverage is incomplete. Net stock changes are not separate mint or burn totals. A mismatch suppresses affected event totals.',table(['Chain','Status','Contract supply change','Effective supply change','Gross residual','Effective residual'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status||'Not checked'),fmt(r.validation?.contract_supply_delta,6),fmt(r.validation?.effective_supply_delta,6),fmt(r.validation?.gross_residual,8),fmt(r.validation?.effective_residual,8)]))+panel('Mint & burn by vault and chain','Indexed vault amounts and aggregate attribution checks are shown separately. Mismatched totals are unavailable. Lifetime counters are not token events.',table(['Vault / chain','Coverage','Minted GNS','Burned GNS','Net GNS','Lifetime refill','Lifetime depletion','Counter net'],[...arr(a().vault_mint_burn).filter(r=>r.period===period),...arr(a().vault_mint_burn_totals).filter(r=>r.period===period).map(r=>({...r,is_total:true}))],r=>[r.vault?vaultLink(r):esc(chain(r.chain)),esc(r.attribution_status?`${r.coverage} · ${r.attribution_status}`:r.coverage??(r.complete?'Complete':'Incomplete')),vaultAmount(r.minted_gns),vaultAmount(r.burned_gns),vaultAmount(r.net_gns),vaultAmount(r.refill_counter_gns),vaultAmount(r.deplete_counter_gns),vaultAmount(r.counter_net_gns)]))+panel('Snapshot reconciliation','Contract supply changes compared with indexed events. Supply-only evidence does not establish vault attribution.',table(['Chain','Status','Evidence','Supply delta','Event net','Residual','Matched vault burn'],arr(h.snapshot_reconciliation),r=>[esc(chain(r.chain)),esc(r.status),esc(reconciliationEvidence(r)),fmt(r.contract_supply_delta,6),fmt(r.event_net,6),fmt(r.supply_residual,8),fmt(r.matched_vault_burn,6)]));}
