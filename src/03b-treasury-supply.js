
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
function inventoryReconciliationPanel(){
    const r=audit().inventory_reconciliation;
    if(!r)return panel('Supply inventory reconciliation','', '<p class="sub">Not collected. Requires Monitor v0.6.41 or later.</p>');
    const labels={reconciled:'Reconciled',pinned_block_unavailable_or_stale:'Missing / stale pinned block',inventory_incomplete:'Incomplete inventory',inventory_mismatch:'Inventory mismatch',aggregate_unavailable:'Aggregate unavailable',aggregate_mismatch:'Aggregate mismatch',four_chain_unavailable:'Four-chain inventory unavailable',child_inventory_unavailable:'ApeChain inventory unavailable',mapping_or_pins_unverified:'Mapping / pinned blocks unverified',token_decimals_unverified:'Token decimals unverified',escrow_unavailable_or_invalid:'Escrow unavailable / invalid',backing_not_matched:'Backing not matched',unverified:'Unverified'};
    const status=v=>labels[v]||'Unavailable';
    const amount=v=>num(v)===null?'—':`<span title="${esc(String(v))}">${fmt(v,6)}</span>`;
    // Residuals must not be rounded to zero. Preserve the collector's decimal text.
    const residual=v=>num(v)===null?'—':esc(String(v));
    const four=r.four_chain_status==='reconciled'?r.four_chain_effective_gns:null;
    const adjusted=r.canonical_status==='reconciled'&&four!==null?r.canonical_adjusted_gns:null;
    return panel('Supply inventory reconciliation','Fresh pinned inventories and the canonical ApeChain route only. Other escrows and in-flight transfers remain unverified.',
        kpis(kpi('Four-chain inventory',fmt(four,6),status(r.four_chain_status)),kpi('Canonical escrow-adjusted supply',fmt(adjusted,6),status(r.canonical_status)),kpi('Global supply','Unverified','Other routes and legacy liabilities unresolved'))+
        table(['Chain','Inventory status','Contract supply (GNS)','Burn sinks (GNS)','Effective (GNS)','Residual (GNS)'],arr(r.chains),x=>[esc(chain(x.chain)),esc(status(x.status)),amount(x.gross_gns),amount(x.sink_gns),amount(x.effective_gns),residual(x.residual_gns)])+
        table(['Check','GNS'],[['Four-chain aggregate residual',r.four_chain_residual_gns],['Five-chain sum before escrow deduction',r.five_chain_unadjusted_gns],['Canonical gateway escrow (observed)',r.canonical_escrow_gns],['Escrow minus child contract supply',r.canonical_backing_residual_gns]],x=>[esc(x[0]),x[0].includes('residual')||x[0].includes('minus')?residual(x[1]):amount(x[1])]));
}
function supplyPage(){let sp=supply(),au=audit();return head('Token supply','')+kpis(kpi('Effective GNS supply',fmt(au.valuation?.effective_supply_gns??sp.sum_effective_chain_supply,2),au.valuation?.apechain_included?'Escrow-adjusted 5 chains':'4 chains','Subtracts identified burn sink balances once. Not verified global circulation.'),kpi('Effective supply + legacy exposure',fmt(identifiedLegacyAdjusted(au,'four_chain_effective_supply','four_chain_effective_plus_identified_legacy'),2),'4 chains · theoretical GFARM2 conversion','Effective GNS plus identified GFARM2 equivalent; not circulating supply or confirmed redeemable GNS.'),kpi('Contract supply sum',fmt(sp.sum_contract_supply,2),'4 chains'),kpi('Burn-address GNS',fmt(sp.sum_dead_balances,2)))+supplyCharts()+panel('Effective supply including legacy exposure','Four-chain effective GNS plus identified GFARM2 equivalent. Not verified redeemable supply or global circulation.',supplyCharts('scenario'))+inventoryReconciliationPanel()+supplyReconciliationPanel()+stakingExchangeSupplyCharts()+grossLegacyReconciliation(au)+pair(panel('Supply reconciliation','Distinct scopes; no bridge-adjusted global total yet.',table(['Metric','GNS'],[['Contract sum (4 chains)',sp.sum_contract_supply],['Effective sum (4 chains)',sp.sum_effective_chain_supply],['Contract sum (5 chains)',au.five_chain_contract_sum],['Effective sum (5 chains; possible double count)',au.five_chain_effective_sum]],r=>[esc(r[0]),fmt(r[1],2)])+`<p>${link(au.official_backend_source,'Backend')} · ${link(au.official_source,'Official page')} · ${link(au.dune_method_source,'Dune')}</p>`),panel('Legacy exposure (GFARM2)','GFARM2 outside identified custody multiplied by 1,000. This is potential conversion exposure, not confirmed redeemable or circulating GNS.',kpis(kpi('Total legacy GFARM2',fmt(au.legacy_outside_identified_custody,6)),kpi('Total GNS equivalent',fmt(au.legacy_theoretical_gns_equivalent,2)))+supplyCharts('legacy')+table(['Metric','Units'],[['Polygon outside migration',au.polygon_outside_migration],['Ethereum outside identified bridge',au.ethereum_outside_identified_bridge],['Polygon GNS equivalent',legacyEquivalent(au)],['Ethereum GNS equivalent',num(au.ethereum_outside_identified_bridge)===null?null:Number(au.ethereum_outside_identified_bridge)*1000]],r=>[esc(r[0]),fmt(r[1],6)])))+apePanel()+panel('GNS by network','',supplyCharts('contract')+table(['Chain','Contract supply','Dead balances','Effective supply','Token'],[...arr(data.chains).map(r=>({chain:r.chain,...r.supply,token_url:r.token})),{chain:'apechain',total_supply:au.apechain?.total_supply,sink_total:au.apechain?.dead_balance,effective_supply:au.apechain?.effective_supply,token_url:explorers.apechain+'/address/'+(au.apechain?.token||'')}].filter(r=>r.chain!=='apechain'||/^0x[0-9a-f]{38,40}$/i.test(au.apechain?.token||'')),r=>[esc(chain(r.chain)),fmt(r.total_supply,6),fmt(r.sink_total,6),fmt(r.effective_supply,6),link(r.token_url)]))+panel('Burn sinks','Configured nonzero sink balances',burnAddressDetails())+panel('GFARM2 inventory','',table(['Chain','Supply','Dead','Migration custody','Outside migration','GNS in migration','Token','Migration'],arr(data.legacy_tokens),r=>[esc(chain(r.chain)),fmt(r.total_supply,6),fmt(r.dead_balance,6),fmt(r.migration_gfarm2,6),fmt(r.outside_known_migration,6),fmt(r.migration_gns,6),link(r.token),link(r.migration_contract,'Migration')]))+legacyRoutePanel(au)+panel('Bridge & migration status','Recent local contract events and role/flag probes do not prove successful cross-chain delivery.',table(['Route / contract','Status','Code','Paused','Mint role','Burn role','Recent event txs','Latest tx','Registry'],arr(au.bridge_checks),r=>[link(r.contract,chain(r.chain)+' / '+(r.name||'Contract')),bridgeStatus(r),yes(r.has_code),yes(r.paused_probe),yes(r.gns_minter_role),yes(r.gns_burner_role),r.recent_activity?.complete?fmt(r.recent_activity.transaction_count,0):'—',txLink(r.chain,r.migration_activity?.last_tx||r.recent_activity?.last_tx),link(r.source,'Source')])+arr(au.bridge_checks).map(r=>`<details><summary>${esc(chain(r.chain)+' / '+(r.name||'Contract'))}</summary><p>${link(r.contract,'Contract')} · ${addressLink(r.chain,r.owner_probe,'Owner')} · ${esc(r.status)}</p><p>Scanned blocks: ${fmt(r.recent_activity?.from_block,0)}–${fmt(r.recent_activity?.to_block,0)} · ${txLink(r.chain,r.recent_activity?.last_tx)}</p></details>`).join(''))+bridgeDeliveryPanel()+retainedBridgePanel()+bridgeMessages();
}
function vaultYieldPanel(){let y=a().vault_yields||{},rows=filtered(data.vaults),marks=arr(y.rows),explorers={base:'https://basescan.org',arbitrum:'https://arbiscan.io',polygon:'https://polygonscan.com',megaeth:'https://mega.etherscan.io'};return panel('Vault share returns & historical APY','Historical annualized underlying-token share returns. Not fee-only income, advertised APY or a guaranteed return. External incentives and token price changes excluded.',selector('yieldPeriod',periodOptions,yieldPeriod)+`<p class="sub">APY = (ending share price / starting share price) ^ (365 / actual days) − 1. Short-window annualization can magnify a recovery or loss. The actual period return is what was observed.</p>`+table(['Chain / vault','Period return','Historical APY','Observed days','Starting assets/share','Ending assets/share','From UTC / block','To UTC / block','Data source'],rows,v=>{let m=marks.find(r=>r.chain===v.chain&&r.vault===v.vault)?.periods?.[yieldPeriod],ex=explorers[v.chain],block=(n,t)=>esc(dt(t))+(ex&&Number.isInteger(n)?' · '+link(ex+'/block/'+n,String(n)):'');return [vaultLink(v),colored(pct(m?.return_pct),m?.return_pct),colored(pct(m?.apy_pct),m?.apy_pct)+(Math.abs(num(m?.apy_pct)||0)>=100&&num(m?.elapsed_days)<30?info('Large short-window annualization; check the underlying period return and pinned share prices. Not a forecast.'):'') ,fmt(m?.elapsed_days,2),fmt(m?.from_assets_per_share,9),fmt(m?.to_assets_per_share,9),block(m?.from_block,m?.from_utc),block(m?.to_block,m?.to_utc),esc(({local_pinned_snapshots:'Local snapshots',historical_rpc:'Historical RPC'})[m?.source]||'—')];})+`<p class="sub">${rows.filter(v=>num(marks.find(r=>r.chain===v.chain&&r.vault===v.vault)?.periods?.[yieldPeriod]?.apy_pct)!==null).length} / ${rows.length} vault APYs available · ${link(y.official_source||'https://gains.trade/vaults','Official vaults')} · ${link('https://docs.gains.trade/liquidity-farming-pools/gtoken-vaults','Vault mechanics')}</p>`);}
