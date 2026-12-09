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
function independentSupplyHistoryPanel(h,period){
    const rows=Object.entries(h.chains||{}).filter(([,c])=>c.independent_supply_history).map(([c,r])=>({chain:c,index:r.independent_supply_history,w:r.independent_supply_history.windows?.[period]||{}}));
    if(!rows.length)return '';
    return panel('Independent token-only history',period+' · alternative evidence, never added to shared totals',table(['Chain','Index status','Coverage','Supply check','Minted GNS','Burned GNS','Effective net'],rows,r=>{const w=r.w,v=w.complete&&w.validation?.status!=='mismatch'?w.values:null;return [esc(chain(r.chain)),esc(r.index.status||'Unavailable'),pct(w.coverage_pct),esc(w.validation?.status||'Incomplete'),vaultAmount(v?.gross_mint),vaultAmount(v?.gross_burn),vaultAmount(v?.effective_supply_net_change)];})+note('Independent token-only evidence excludes vault attribution and governance claims. Indexed-only results lack independent historical stock verification. Incomplete or mismatched windows do not show totals.'));
}
function history(){const heading=head('On-chain history','Retained on-chain events and transaction evidence.')+sectionTabs('history-view',historyView,[['mint','Mint & burn'],['governance','Governance'],['vault','Vault flows'],['wallet','Wallet activity']]);if(historyView==='governance')return heading+timelockPanel()+timelockLifecyclePanel()+ocAssetHistoryPanel()+ocExecutionEvidencePanel();if(historyView==='vault'){const events=recentVaultEventsPanel(true),transfers=vaultTokenTransfersPanel(true);return heading+chooseChain()+protocolReceiptPanel()+vaultWalletTransferPanel()+ocAssetHistoryPanel()+(events||transfers?events+transfers:callout('Protocol-scoped vault index not yet collected. Older unfiltered trader and LP histories are omitted.'));}if(historyView==='wallet')return heading+chooseChain()+dailyMovementPanel('treasury');let h=data.history||{},hist=arr(a().history),progress=['arbitrum','base','polygon','megaeth'].map(c=>arr(h.progress).find(r=>r.period===period&&r.chain===c)||{chain:c,coverage_pct:null,complete:false});let rows=Object.entries(h.chains||{}).map(([c,r])=>({chain:c,...(r.windows?.[period]||{})}));return heading+selector('periodFilter',[['1d','Day'],['7d','7 days'],['30d','30 days'],['365d','365 days'],['all','All time']],period)+panel('Aggregate event activity','All token amounts are GNS. Minted and burned include vault-matched and unclassified activity; see definitions below.',table(mintBurnColumns.map(([label])=>label),hist,r=>[esc(r.period),esc(r.coverage),vaultAmount(r.gross_mint),vaultAmount(r.gross_burn),vaultAmount(r.sink_in),vaultAmount(r.sink_out),vaultAmount(r.effective_supply_net_change),vaultAmount(r.vault_matched_mint),vaultAmount(r.vault_matched_burn),vaultAmount(r.other_unclassified_mint),vaultAmount(r.other_unclassified_burn),fmt(r.reconciled_chains,0)])+mintBurnGuide()+burnAddressDetails())+pair(panel('Index coverage',period+' selected window',bars(progress.map(r=>[chain(r.chain),r.coverage_pct,r.complete?'accent':'']),pct,100)+`<p class="sub">${progress.filter(r=>r.complete&&Number(r.coverage_pct)===100).length}/4 complete chain windows. Partial indexing does not establish total mint or burn activity.</p><details class="holdings-detail"><summary>Indexed block counts</summary>${table(['Chain','Indexed blocks','Requested blocks','Coverage','Supply check'],progress,r=>[esc(chain(r.chain)),fmt(r.covered_blocks,0),fmt(r.requested_blocks,0),pct(r.coverage_pct),esc(r.validation_status||'Not checked')])}</details>`),panel('Vault counters','Lifetime accounting counters, not verified token events',`<div class="counter"><span>Refill counter</span><strong>${vaultAmount(s().vault_refilled_lifetime_counter_gns,"GNS")}</strong></div><div class="counter"><span>Depletion counter</span><strong>${vaultAmount(s().vault_depleted_lifetime_counter_gns,"GNS")}</strong></div>`+note('Do not add these counters to indexed mint/burn totals.')))+independentSupplyHistoryPanel(h,period)+panel('Chain-level event results',period+' · complete windows only',table(['Chain','Coverage','Gross mint','Gross burn','Effective net','Vault mint','Vault burn'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status==='mismatch'?'Mismatch':r.validation?.status==='reconciled'?'Reconciled':r.validation?.status==='gross_reconciled'?'Gross reconciled':r.complete?'Indexed only':'Incomplete'),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_mint:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.gross_burn:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.effective_supply_net_change:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_mint:null),vaultAmount(r.complete&&r.validation?.status!=='mismatch'?r.values?.vault_matched_burn:null)]))+panel('Period supply validation','Independent pinned totalSupply and effective supply comparisons, even when event coverage is incomplete. Net stock changes are not separate mint or burn totals. A mismatch suppresses affected event totals.',table(['Chain','Status','Contract supply change','Effective supply change','Gross residual','Effective residual'],rows,r=>[esc(chain(r.chain)),esc(r.validation?.status||'Not checked'),fmt(r.validation?.contract_supply_delta,6),fmt(r.validation?.effective_supply_delta,6),fmt(r.validation?.gross_residual,8),fmt(r.validation?.effective_residual,8)]))+panel('Mint & burn by vault and chain','Indexed vault amounts and aggregate attribution checks are shown separately. Mismatched totals are unavailable. Lifetime counters are not token events.',table(['Vault / chain','Coverage','Minted GNS','Burned GNS','Net GNS','Lifetime refill','Lifetime depletion','Counter net'],[...arr(a().vault_mint_burn).filter(r=>r.period===period),...arr(a().vault_mint_burn_totals).filter(r=>r.period===period).map(r=>({...r,is_total:true}))],r=>[r.vault?vaultLink(r):esc(chain(r.chain)),esc(r.attribution_status?`${r.coverage} · ${r.attribution_status}`:r.coverage??(r.complete?'Complete':'Incomplete')),vaultAmount(r.minted_gns),vaultAmount(r.burned_gns),vaultAmount(r.net_gns),vaultAmount(r.refill_counter_gns),vaultAmount(r.deplete_counter_gns),vaultAmount(r.counter_net_gns)]))+panel('Snapshot reconciliation','Contract supply changes compared with indexed events. Supply-only evidence does not establish vault attribution.',table(['Chain','Status','Evidence','Supply delta','Event net','Residual','Matched vault burn'],arr(h.snapshot_reconciliation),r=>[esc(chain(r.chain)),esc(r.status),esc(reconciliationEvidence(r)),fmt(r.contract_supply_delta,6),fmt(r.event_net,6),fmt(r.supply_residual,8),fmt(r.matched_vault_burn,6)]));}
