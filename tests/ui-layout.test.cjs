const {localStamp}=require("./local-time-fixture.cjs");
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{
const snapshot=await readMetricsFixture();
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'},snapshot});
// Page builders are pure HTML functions. Skip browser startup and RPC/network calls.
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext('data=validate(JSON.parse(JSON.stringify(snapshot)))',ctx);
const run=s=>vm.runInContext(s,ctx), count=(s,r)=>(s.match(r)||[]).length;
const indexMarkup=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
assert.equal(count(indexMarkup,/class="nav-group"/g),4);assert.match(indexMarkup,/aria-label="Governance and news"/);assert.match(indexMarkup,/<a href="#news">News &amp; releases<\/a>/);assert.match(indexMarkup,/id="navToggle" aria-controls="nav" aria-expanded="false"/);
assert.equal(count(indexMarkup,/<a href="#(?:overview|treasury|supply|distribution|vaults|trading|markets|history|news|timelocks|sources|network-benchmarks)">/g),12);
assert.match(run(`pointAttrs(Date.parse('2026-12-07T17:00:00Z'),'12 GNS')`),/data-point="2026-12-07 · 12 GNS"/);
assert.ok(run(`pointAttrs(Date.parse('2026-12-07T17:00:00Z'),'12 GNS','',true)`).includes(`data-point="${run(`localTimestamp("2026-12-07T17:00:00Z")`)} · 12 GNS"`));
assert.match(run(`pointAttrs(Date.parse('2026-12-07'),'12 GNS','CEX wallets')`),/data-point="2026-12-07 · CEX wallets · 12 GNS"/);
for(const page of ['overview','treasury','supply','distribution','vaults','trading','history','markets','news','timelocks','sources','network-benchmarks']){
 const html=run(`renderPage('${page}')`); assert.ok(html.includes('<h1>'),page);assert.ok(!html.includes('>undefined<'),page);
 assert.equal(count(html,/id="page-data-health"/g),1,page);assert.equal(count(html,/data-page-health>/g),1,page);
 assert.ok(html.indexOf('data-page-health>')<html.indexOf('id="page-data-health"'),page);assert.ok(html.endsWith('</div></details>'),page);
 assert.match(html,/<details id="page-data-health" class="panel page-data-health" data-health-route="[^"]+"><summary>/,page);
 assert.match(html,/aria-controls="page-data-health" aria-expanded="false" data-page-health>/,page);
}
assert.equal(run(`pageHealthStatus([{coverage:'available',freshness:'Fresh'}])`),true);
assert.equal(run(`pageHealthStatus([{coverage:'partial',freshness:'Fresh'}])`),false);
assert.equal(run(`pageHealthStatus([{coverage:'available',freshness:'Stale'}])`),false);
assert.equal(run(`pageHealthStatus([])`),false);
// Both disclosure controls share one native details element; no navigation hash changes.
assert.deepEqual(JSON.parse(run(`(()=>{const calls=[],handlers={},attributes={};const panel={open:false,addEventListener:(k,fn)=>handlers[k]=fn,scrollIntoView:()=>calls.push('scroll'),querySelector:()=>({focus:()=>calls.push('focus')})};const indicator={setAttribute:(k,v)=>attributes[k]=v,addEventListener:(k,fn)=>handlers[k]=fn};const root={querySelector:s=>s==='#page-data-health'?panel:indicator};bindPageHealth(root);const closed=attributes['aria-expanded'];handlers.click();const opened=panel.open&&attributes['aria-expanded']==='true';panel.open=false;handlers.toggle();const closedAgain=attributes['aria-expanded'];bindPageHealth(root,true);return JSON.stringify({closed,opened,closedAgain,retained:panel.open,calls})})()`)),{closed:'false',opened:true,closedAgain:'false',retained:true,calls:['scroll','focus']});
assert.match(run(`chart('Receipt history',[{day:'2026-12-01',v:2},{day:'2026-12-04',v:4}],'v',fmt,null,86400000,true)`),/2 receipt dates/);
assert.doesNotMatch(run(`chart('Receipt history',[{day:'2026-12-01',v:2},{day:'2026-12-04',v:4}],'v',fmt,null,86400000,true)`),/missing days/);
assert.match(run(`spotDiscoveryPanel({},'cex','all')`),/Market discovery not collected/);
const marketDiscovery=run(`spotDiscoveryPanel({spot_discovery:[{provider:'CoinGecko',status:'ok',rows:[{venue:'Test Exchange',pair:'GNS/USDT',matched_addresses:0,read_addresses:0}]}],rows:[{chain:'arbitrum',category:'cex',venue:'Test Exchange',address:'0x'+'1'.repeat(40),balance_gns:null,status:'token_balance_unavailable'}]},'cex','all')`);
assert.match(marketDiscovery,/Test Exchange/);assert.match(marketDiscovery,/token_balance_unavailable/);assert.match(marketDiscovery,/0\/1/);
assert.match(run(`(()=>{const old=a().legacy_nfts;a().legacy_nfts={rows:[{tier:'Bronze',count_backing_matched:false,pos_escrow_minus_polygon_supply:1,backing_issues:['backing_count_mismatch']}]};const html=legacyNftPanel();a().legacy_nfts=old;return html})()`),/Full NFT exposure is unresolved/);
assert.match(run(`multichainNftClaimsPanel({})`),/Multichain NFT claim index not collected/);
const gfHTML=run(`(()=>{const au=audit(),old=au.gfarm2_reconciliation;au.gfarm2_reconciliation={schema:1,ethereum_residual:'306.877861',polygon_residual:'72.119380',residual_gfarm2:'378.997241',theoretical_gns:'378997.241',bridge_minus_polygon_supply:'4585.324617',direct_mint_role:false,streams:[{chain:'polygon',kind:'migration',status:'partial',coverage_blocks:100,verified_conversions:0,verified_gns:'0',observed_events:0}]};const result=gfarm2Panel();au.gfarm2_reconciliation=old;return result})()`);
assert.match(gfHTML,/4,585\.324617/);assert.match(gfHTML,/378,997\.24/);assert.match(gfHTML,/Absent/);assert.match(gfHTML,/Excluded from effective supply/);assert.match(gfHTML,/Historical migration and burn evidence/);
assert.match(run(`multichainNftClaimsPanel({multichain_claims:{schema:1,coverage_complete:false,chains:{polygon:{fresh:true,coverage_pct:0,redemption_era_covered_blocks:5,redemption_era_requested_blocks:100}},rows:[]}})`),/Redemption-era search coverage/);
const nftClaimHTML=run(`multichainNftClaimsPanel({multichain_claims:{schema:1,status:'partial',coverage_complete:false,totals:{nfts:2,claim_gns:'1400',minted_gns:'1600',locked_claim_gns:'800',unlocked_claim_gns:'600',penalty_gns:'200'},tiers:[{tier:'Bronze',original_cap:500,by_chain:{arbitrum:1,polygon:1},matched_nfts:2,unaccounted_original_nfts:498,unaccounted_original_gns:398400}],chains:{polygon:{fresh:true,coverage_pct:20}},rows:[{chain:'polygon',tx:'0x'+'1'.repeat(64),handler:'0x'+'2'.repeat(40),observed_at:'2023-10-01T00:00:00Z',nfts:[{tier:'Bronze',token_id:'7'}],claim_gns:'600',penalty_gns:'200',minted_gns:'800',locked:false}]}})`);
assert.match(nftClaimHTML,/Historical scan incomplete/);assert.match(nftClaimHTML,/398,400/);assert.match(nftClaimHTML,/1,600/);assert.match(nftClaimHTML,/polygonscan.com\/tx\//);assert.match(nftClaimHTML,/not confirmed remaining redeemable/);
assert.match(run('distributionView="delisting";distribution()'),/Delisting Watch/);
// The publication fixture changes hourly; exercise both collection states explicitly.
const missingDelistingHTML=run(`(()=>{const state=a(),old=state.delisting_watch,had=Object.prototype.hasOwnProperty.call(state,'delisting_watch');try{delete state.delisting_watch;return delistingWatch();}finally{if(had)state.delisting_watch=old;else delete state.delisting_watch;}})()`);
assert.match(missingDelistingHTML,/New Monitor collection required/);
const observedDelistingHTML=run(`(()=>{const state=a(),old=state.delisting_watch,had=Object.prototype.hasOwnProperty.call(state,'delisting_watch');try{state.delisting_watch={observed_at:'2026-12-08T08:26:00Z'};return delistingWatch();}finally{if(had)state.delisting_watch=old;else delete state.delisting_watch;}})()`);
assert.ok(observedDelistingHTML.includes("Snapshot: "+localStamp("2026-12-08T08:26:00Z")));
assert.doesNotMatch(observedDelistingHTML,/New Monitor collection required/);
assert.doesNotMatch(observedDelistingHTML,/Market-making capital &amp; buyback scenarios|Public market-maker statements/);
assert.doesNotMatch(run(`treasuryView='balances';treasury()`),/Market-making inventory and recovery scenarios/);
const delistingHTML=run(`(()=>{const old=a().delisting_watch;a().delisting_watch={observed_at:data.observed_at,reference_price_usd:'0.15',books:[{venue:'Binance',status:'observed',quote_currency:'USDT',sell_quote:'0',execution_quotes:[{status:'insufficient_returned_depth',side:'buy',quote_target:50000,gns:'999999999',average_price:'999999999'}]}],binance_windows:[{chain:'base',status:'unverified',inflow_gns:'999999999'}],stablecoin_windows:[{chain:'base',status:'rpc_or_log_unavailable',tokens:[{incoming:'999999999'}]}],history:[]};const html=delistingWatch();a().delisting_watch=old;return html;})()`);
assert.match(delistingHTML,/0 USDT/);assert.match(delistingHTML,/Insufficient returned depth/);assert.doesNotMatch(delistingHTML,/999,999,999/);
const batchHTML=run(`(()=>{const old=a().delisting_watch;a().delisting_watch={schedule:[{service:'Deposit credit ends',cutoff_utc:'2026-12-23T03:00:00Z'}],spot_market_status:{status:'observed',trading_status:'TRADING'},mm_public_evidence:{status:'operator_attributed_public_statement',inventory:[{venue:'Binance',asset:'USDT',units:'250000'}]},treasury_windows:[{chain:'base',tokens:[{symbol:'GNS',status:'reconciled',incoming:'5',outgoing:'2',net:'3'},{symbol:'USDC',status:'balance_mismatch',net:'999999999'}]}],treasury_receipts:[{chain:'base',status:'canonical_receipt',kind:'operator_labelled_mm_transfer',tx:'0x'+'1'.repeat(64),flows:[{symbol:'GNS',net:'3'}]}],vault_backstop:[{chain:'base',vault:'gUSDC',status:'role_unverified'}]};const html=delistingWatch();a().delisting_watch=old;return html;})()`);
assert.match(batchHTML,/Deposit credit ends/);assert.match(batchHTML,/TRADING/);assert.doesNotMatch(batchHTML,/250,000|operator labelled mm transfer|role_unverified|Realized net profit/);assert.doesNotMatch(batchHTML,/999,999,999/);


const trendHTML=run(`(()=>{const state=a(),oldW=state.delisting_watch,oldD=state.gns_distribution,oldTime=data.observed_at;try{data.observed_at='2026-12-08T09:00:00Z';const b=(v,status='observed')=>({venue:'Binance',quote_currency:'USDT',status,sell_quote:v,buy_quote:v,spread_pct:'1',sell_band_covered:true,buy_band_covered:true});const mark=(at,v,status)=>({observed_at:at,books:[b(v,status)],ticker_rows:[{venue:'Binance',quote_currency:'USDT',status:'observed',volume_quote:'50'}]});state.delisting_watch={...mark(data.observed_at,50),history:[mark('2026-12-08T07:00:00Z',100),mark('2026-12-08T07:30:00Z',999999999,'unavailable'),mark('2026-12-08T08:00:00Z',0)],pre_announcement_baseline:mark('2026-12-08T02:00:00Z',100)};state.gns_distribution={custody_cohorts:[{id:'venue:cex:binance',coverage_key:'same',complete_configured:true,gns:'123',read_count:2,expected_count:2}],hourly_history:[{observed_at:'2026-12-08T08:00:00Z',cohorts:{'venue:cex:binance':{coverage_key:'other',gns:999999999}}},{observed_at:data.observed_at,cohorts:{'venue:cex:binance':{coverage_key:'same',gns:123}}}]};return delistingWatch();}finally{state.delisting_watch=oldW;state.gns_distribution=oldD;data.observed_at=oldTime;}})()`);
assert.match(trendHTML,/Binance bid depth/);assert.match(trendHTML,/Identified Binance GNS balances/);assert.match(trendHTML,/Binance rolling 24h volume/);assert.match(trendHTML,/-50%/);assert.ok(trendHTML.includes(localStamp("2026-12-08T08:00:00Z")+" · 0"));assert.doesNotMatch(trendHTML,/999,999,999/);
const marks=run(`delistingMarks([{observed_at:'2026-12-08T07:00:00Z',v:1},{observed_at:'2026-12-08T07:30:00Z',v:null},{observed_at:'2026-12-08T10:00:00Z',v:4}],true,'2026-12-08T09:00:00Z')`);assert.equal(marks.length,1);assert.equal(marks[0].v,null);

run('distributionView="all"');
const overviewMarkup=run('overview()');assert.match(overviewMarkup,/Trading volume · 24h/);assert.match(overviewMarkup,/Standard vault shortfalls are not netted/);assert.match(overviewMarkup,/data-pref="overview\/financial-detail"/);assert.match(overviewMarkup,/Gains trade totals by period/);assert.match(overviewMarkup,/Vault collateralization/);
assert.match(run(`(()=>{const old=a().quality_report;delete a().quality_report;const html=publicationQualityPanel();a().quality_report=old;return html;})()`),/not collected/);
assert.match(run(`(()=>{const old=a().quality_report;a().quality_report={schema:1,rows:[{group:'matrix',dataset:'BTC',coverage:'partial',freshness:'fresh',detail:'Missing venue'},{group:'collection',dataset:'Polygon',coverage:'available',freshness:'stale'}],integrity_available:false};const html=publicationQualityPanel();a().quality_report=old;return html;})()`),/1 available · 1 partial/);
assert.match(run(`(()=>{const old=a().collection_integrity;delete a().collection_integrity;const html=collectionIntegrityPanel();a().collection_integrity=old;return html;})()`),/Not collected/);
assert.match(run(`(()=>{const old=a().collection_integrity;a().collection_integrity={checks:[{check:'Base evidence',status:'partial',detail:'Range incomplete'},{check:'Custody',status:'fail',detail:'Counts disagree'}]};const html=collectionIntegrityPanel();a().collection_integrity=old;return html;})()`),/1 incomplete · 0 unknown · 1 inconsistent/);
assert.match(run(`(()=>{const old=a().valuation_backfill;delete a().valuation_backfill;const html=valuationBackfillPanel();a().valuation_backfill=old;return html;})()`),/not collected/);
assert.match(run(`(()=>{const old=a().valuation_backfill;a().valuation_backfill={candidate_dates:2,scanned_dates:2,rejected_dates:['2026-12-01'],retained_recovered_fields:1,recovered_fields:{p_revenue_1d:1}};const html=valuationBackfillPanel();a().valuation_backfill=old;return html;})()`),/2026-12-01/);
assert.match(run(`(()=>{const old=a().treasury_movements;a().treasury_movements={periods:{'1d':{status:'scope_changed',change_usd:999999999},'7d':{status:'comparable_identified_marks',change_usd:0,change_pct:0}}};const html=treasuryMovementsPanel();a().treasury_movements=old;return html})()`),/Reported inventory changed/);
assert.doesNotMatch(run(`(()=>{const old=a().treasury_movements;a().treasury_movements={periods:{'1d':{status:'scope_changed',change_usd:999999999}}};const html=treasuryMovementsPanel();a().treasury_movements=old;return html})()`),/999,999,999/);
assert.match(run('vaultShareHistoryPanel()'),/Historical vault share performance/);
for(const [view,title] of [['overview','Staked vault capital history'],['capital','Physical backing history'],['accounting','Evolving aggregate coverage'],['governance','Pending withdrawals &amp; fund removals'],['performance','Historical vault share performance'],['rewards','Vault rewards &amp; fee accrual'],['locks','Vault withdrawal monitor'],['mint','Mint &amp; burn controls'],['history','Evolving coverage history']])assert.ok(run(`vaults('${view}')`).includes(title),view);
assert.equal(count(run('vaults("locks")'),/data-vault-view="/g),5);
assert.match(run('vaults("locks")'),/href="#vaults\/mint"/);
assert.match(run('vaults("mint")'),/href="#vaults\/mint" aria-current="page"/);
assert.doesNotMatch(run('vaults("locks")'),/<h2>Mint &amp; burn controls<\/h2>/);
assert.doesNotMatch(run('vaults("mint")'),/<h2>Vault withdrawal monitor/);
assert.equal(run('restoreViewHash("#vaults/controls");vaultView'),'locks');
run('restoreViewHash("#vaults")');
assert.doesNotMatch(run('vaults("overview")'),/Historical vault share performance/);assert.match(run('vaults("accounting")'),/id="vaultOCSeries"/);assert.equal(count(run('vaults("history")'),/id="vaultHistoryChoice"/g),1);

assert.equal(run(`(()=>{const v={chain:'base',contract:'0x'+'1'.repeat(40),asset:'0x'+'2'.repeat(40),share_decimals:18,asset_decimals:6},k='base/'+v.contract+'/'+v.asset,m={assets_per_share:'1.01',share_decimals:18,asset_decimals:6,daily_share_return_pct:'0'};const rows=[{day:'2026-12-01',vaults:{[k]:m}},{day:'2026-12-02',vaults:{[k]:{...m,share_decimals:6}}},{day:'2026-12-03',vaults:{[k]:{...m,assets_per_share:null}}},{day:'2026-12-07',vaults:{[k]:{...m,assets_per_share:'1.02',daily_share_return_pct:null}}},{day:'2026-12-08',vaults:{[k]:m}}];return JSON.stringify(vaultShareSeries(v,'7d',rows,'2026-12-07T12:00:00Z'));})()`),JSON.stringify([{day:'2026-12-01',share:1.01,return_pct:0},{day:'2026-12-07',share:1.02,return_pct:null}]));
assert.ok(run('allPeriodValuation()').includes('Gains trade valuation across all periods'));
assert.ok(run('valuationPeriodCell({market_cap:100,p_revenue_1d:2,valuation_period_status:{"1d":{revenue:"incomplete_window"}}},"revenue","1d")').includes('Incomplete window'));
assert.equal(run('valuationPeriodCell({market_cap:100,p_revenue_1d:2},"revenue","1d")'),'2×');
assert.ok(run('historyPage()').includes('On-chain history'));
assert.match(run(`(()=>{const old=audit().inventory_reconciliation;delete audit().inventory_reconciliation;const html=inventoryReconciliationPanel();audit().inventory_reconciliation=old;return html;})()`),/Not collected/);
assert.match(run(`(()=>{const old=audit().inventory_reconciliation;audit().inventory_reconciliation={four_chain_status:'aggregate_mismatch',four_chain_effective_gns:'999999999',canonical_status:'backing_not_matched',canonical_adjusted_gns:'999999999',four_chain_residual_gns:'-0.000000000000000001',chains:[]};const html=inventoryReconciliationPanel();audit().inventory_reconciliation=old;return html;})()`),/-0\.000000000000000001/);
assert.doesNotMatch(run(`(()=>{const old=audit().inventory_reconciliation;audit().inventory_reconciliation={four_chain_status:'aggregate_mismatch',four_chain_effective_gns:'999999999',canonical_status:'backing_not_matched',canonical_adjusted_gns:'999999999',chains:[]};const html=inventoryReconciliationPanel();audit().inventory_reconciliation=old;return html;})()`),/999,999,999/);
assert.match(run(`(()=>{const old=audit().inventory_reconciliation;audit().inventory_reconciliation={four_chain_status:'reconciled',four_chain_effective_gns:'3960',canonical_status:'reconciled',canonical_adjusted_gns:'3959',chains:[]};const html=inventoryReconciliationPanel();audit().inventory_reconciliation=old;return html;})()`),/3\.96K/);
assert.match(run('supplyPage("mint")'),/Supply inventory reconciliation/);
assert.match(run('supplyPage("mint")'),/Event indexing coverage/);
const partialReconciliation=run(`reconciliationCoverageDetails([{chain:'base',from_block:100,to_block:110,event_coverage:{indexed_from_block:103,indexed_to_block:107,coverage_pct:50,missing_ranges:[[101,102],[108,110]],reason:'range_incomplete',scan_status:'budget_exhausted'}}])`);
assert.match(partialReconciliation,/101 – 102; 108 – 110/);assert.match(partialReconciliation,/Missing indexed blocks/);assert.match(partialReconciliation,/Scan budget exhausted/);
assert.match(run(`reconciliationCoverageDetails([{chain:'polygon'}])`),/Not collected/);
const supplyOnly=run(`reconciliationCoverageDetails([{chain:'base',coverage_complete:true,evidence_source:'supply_only_index',from_block:100,to_block:110,event_coverage:{indexed_from_block:101,indexed_to_block:110,coverage_pct:100,missing_ranges:[],reason:'event_comparison_available',scan_status:'complete',shared_index:{scan_status:'single_block_failure'},independent_supply_scan:{scan_status:'complete',covered_blocks:10,requested_blocks:10,coverage_pct:100,missing_ranges:[]}}}])`);
assert.match(supplyOnly,/Supply-only index/);assert.match(supplyOnly,/Independent GNS transfer scan/);assert.match(supplyOnly,/Single-block log query failed/);assert.match(supplyOnly,/10 \/ 10/);assert.match(supplyOnly,/does not establish vault attribution/);
const incompleteSupplyOnly=run(`reconciliationCoverageDetails([{chain:'polygon',from_block:100,to_block:110,event_coverage:{reason:'range_incomplete',shared_index:{scan_status:'budget_exhausted'},independent_supply_scan:{scan_status:'time_budget_exhausted',covered_blocks:3,requested_blocks:10,coverage_pct:30,missing_ranges:[[104,110]]}}}])`);
assert.match(incompleteSupplyOnly,/Time budget exhausted/);assert.match(incompleteSupplyOnly,/3 \/ 10/);assert.match(incompleteSupplyOnly,/104 – 110/);assert.doesNotMatch(incompleteSupplyOnly,/Supply-only index/);
assert.equal(run(`reconciliationEvidence({coverage_complete:true})`),'Shared index');


assert.match(run(`chart('Test gaps',[{day:'2026-12-01',v:0},{day:'2026-12-04',v:3}],'v')`),/2 missing days/);
assert.doesNotMatch(run(`chart('Test complete',[{day:'2026-12-01',v:0},{day:'2026-12-02',v:3}],'v')`),/missing days<\/span>/);
assert.match(run(`(()=>{const old=a().data_quality;a().data_quality={stock_coverage:[{metric:'effective_supply',observed_days:2,windows:[{period:'7d',expected_days:7,observed_days:2,missing_days:['2026-12-02']}]}]};const html=historicalStockCoverage();a().data_quality=old;return html;})()`),/2 \/ 7/);

assert.match(run(`(()=>{const old=audit().delivery_history;audit().delivery_history={capacity_reached:true,summary:{matched_deliveries:null}};const html=retainedBridgePanel();audit().delivery_history=old;return html;})()`),/Archive capacity reached/);
assert.doesNotMatch(run('supplyPage()'),/Legacy token &amp; NFT conversion exposure/);assert.match(run('supplyPage("bridges")'),/ApeChain GNS reconciliation/);assert.match(run('supplyPage("legacy")'),/id="supplyPeriod"/);assert.match(run('supplyPage()'),/id="supplySeries"/);
const supply=run('supplyPage()');assert.equal(count(supply,/id="custodyMetric"/g),1);assert.equal(count(supply,/id="custodyUnit"/g),1);assert.ok(!supply.includes('<h2>Arbitrum · Official stake history (GNS)</h2>'));assert.equal(count(run('stakingExchangeSupplyCharts()'),/class="panel chart-card"/g),1);
assert.ok(run('custodyUnit="pct";stakingExchangeSupplyCharts()').includes('history (% of supply)'));
for(const [mode,title] of [['mint','Aggregate event activity'],['governance','Governance operation history'],['vault','Protocol wallet vault receipts'],['wallet','Wallet transactions']])assert.ok(run(`historyView='${mode}';historyPage()`).includes(title),mode);
assert.equal(run(`vaultCollateralUnit({asset_symbol:'gns'})`),'GNS');
assert.equal(run(`displayTokenSymbol('gGNS')`),'gGNS');
const stakingOverview=run(`distributionView='all';distribution()`);
assert.doesNotMatch(stakingOverview,/<h2>Total identified GNS holdings|GNS deployed in LPs|GNS inventory value/);
for(const title of ['CEX summary','DEX summary','Silo Finance · GNS lending market','Vibe Trading · GNS perpetual liquidity'])assert.ok(stakingOverview.includes('<h2>'+title+'</h2>'),title);
assert.doesNotMatch(stakingOverview,/<h2>(Legacy staking|GNS staked by traders)/);
assert.match(stakingOverview,/href="#distribution\/lending">Explore Silo &(?:amp;)? Vibe/);
const stakingDetail=run(`distributionView='staking';distribution()`);
assert.match(stakingDetail,/<h2>Legacy staking/);
assert.match(stakingDetail,/<h2>GNS staked by traders/);
run(`distributionView='all'`);
const legacyPair=run(`supplyCharts('legacy')`);
assert.match(legacyPair,/^<div class="chart-grid-layout legacy-supply-pair">/);
assert.equal(count(legacyPair,/class="panel chart-card"/g),2);
assert.match(legacyPair,/Legacy GNS equivalent/);
assert.match(legacyPair,/Effective GNS \+ theoretical GFARM2 equivalent/);
assert.doesNotMatch(stakingOverview,/Treasury LP price ranges/);
assert.doesNotMatch(run(`distributionView='dex';distribution()`),/Treasury LP price ranges/);
assert.match(run(`treasuryView='liquidity';treasury()`),/Treasury LP price ranges/);
assert.doesNotMatch(run(`historyView='vault';historyPage()`),/<h2>Independent vault event history<\/h2>/);
assert.match(run(`historyView='wallet';historyPage()`),/Wallet transactions/);

const treasuryBalanceLayout=run("treasuryView='balances';treasury()");
assert.ok(treasuryBalanceLayout.indexOf('<h2>Treasury accounts')<treasuryBalanceLayout.indexOf('<h2>Consolidated balances'));
assert.match(treasuryBalanceLayout,/Exact token quantities and coverage/);
assert.match(treasuryBalanceLayout,/Exact chain balances and fee shares/);

for(const [mode,title] of [['balances','Consolidated balances'],['activity','Operational costs'],['swaps','Swaps'],['transactions','Wallet transactions'],['liquidity','DEX positions'],['history','Protocol assets over time'],['fees','Governance fees by collateral']])assert.ok(run(`treasuryView='${mode}';treasury()`).includes(title),mode);
for(const [mode,title] of [['collection','Collection status'],['history','Historical flow coverage'],['wallets','Known wallets &amp; contracts'],['governance','Controller interface &amp; roles'],['markets','Native volume reconciliation'],['methods','Methodology and qualifications']])assert.ok(run(`sourceView='${mode}';sources()`).includes(title),mode);
assert.equal(run('collateralScale'),'linear');
assert.equal(run('vaultCoverageMode'),'evolving');
assert.ok(run('vaultCoverageMode="current";liveVaultPanel()').includes('data-vault-coverage="current" aria-pressed="true"'));
assert.ok(run('liveVaultPanel()').includes('<h2>Cash / LP claims aggregate coverage</h2>'));
assert.ok(run('liveVaultPanel()').includes('<h2>Cash / LP claims coverage history ·'));
assert.ok(run('liveVaultPanel()').includes('<h2>Cash / capital coverage history ·'));
assert.ok(run('liveVaultPanel()').includes('Linear axis'));
assert.ok(run('vaultCoverageMode="epoch";liveVaultPanel()').includes('data-vault-coverage="epoch" aria-pressed="true"'));
assert.ok(run('liveVaultPanel()').includes('<h2>Epoch aggregate coverage</h2>'));
assert.ok(run('liveVaultPanel()').includes('<h2>Epoch coverage history ·'));
assert.ok(run('liveVaultPanel()').includes('<h2>Epoch collateral surplus / shortfall</h2>'));
assert.ok(!run('liveVaultPanel()').includes('<h2>Cash / LP claims aggregate coverage</h2>'));
assert.ok(run('collateralScale="linear";liveVaultPanel()').includes('Linear axis'));
run('collateralScale="log";vaultCoverageMode="current"');
assert.match(run('overviewVaultCoverage()'),/Evolving coverage/);
assert.doesNotMatch(run('overviewVaultCoverage()'),/data-overview-coverage|Cash \/ LP claims aggregate coverage|Epoch aggregate coverage/);
assert.match(run('overview()'),/Open positions/);
assert.equal(count(run('liveVaultPanel()'),/id="vaultHistoryChoice"/g),1);assert.equal(count(run('vaultCharts()'),/class="panel chart-card"/g),1);
assert.ok(!run('newsView="news";news()').includes('<h2>Governance operation history</h2>'));
assert.ok(run('newsView="news";news()').includes('<h1>News &amp; releases</h1>'));
assert.ok(!run('news()').includes('<h2>Active governance operations</h2>'));
assert.doesNotMatch(run('newsView="news";news()'),/<h2>Today&#39;s fund movements<\/h2>/);assert.match(run('news()'),/href="#news\/funds"/);assert.match(run('news()'),/href="#news\/liquidity"/);
assert.match(run('newsView="funds";news()'),/Today&#39;s fund movements/);
assert.doesNotMatch(run('newsView="funds";news()'),/Official product updates/);
assert.ok(run('newsView="pairs";news()').includes('Pair registry changes'));
assert.ok(run('timelocks()').includes('<h2>Active governance operations</h2>'));
assert.match(run('timelocks()'),/On-chain state at collection, not live/);
assert.doesNotMatch(run('timelocks()'),/Latest indexed terminal operations/);assert.match(run('timelocks()'),/href="#timelocks\/history"/);assert.match(run('timelockView="history";timelocks()'),/Latest indexed terminal operations/);run('timelockView="active"');
const terminalFixture=run(`(()=>{const t='0x'+'1'.repeat(64),e='0x'+'2'.repeat(64),addr='0x'+'3'.repeat(40),row={id:t,transaction:t,index:0,target:addr,status:'executed',terminal_kind:'executed',terminal_transaction:e,terminal_at:1700000000};return timelockTerminalOverview([['arbitrum',{controllers:[{address:addr,operations:[row]}]}]])})()`);
assert.match(terminalFixture,/Executed · event matched/);
assert.match(terminalFixture,/arbiscan.io\/tx\/0x2{64}/);
const terminalPartial=run(`(()=>{const t='0x'+'1'.repeat(64),e='0x'+'2'.repeat(64),addr='0x'+'3'.repeat(40),row={id:t,transaction:t,index:0,target:addr,status:'executed',terminal_kind:'executed',terminal_transaction:e,terminal_at:1700000000};return timelockTerminalOverview([['arbitrum',{controllers:[{address:addr,operations:[row,{...row,index:1,terminal_transaction:null}]}]}]])})()`);
assert.match(terminalPartial,/Executed · state only/);assert.doesNotMatch(terminalPartial,/arbiscan.io\/tx\/0x2{64}/);

assert.doesNotMatch(run('timelocks()'),/data-pref="timelocks\/coverage"/);
for(const view of ['staking','vault','cex','dex','delisting'])assert.doesNotMatch(run(`distributionView='${view}';distribution()`),/Four-chain holdings summary/);
run('distributionView="all"');
// Selector-aware labels are target scoped. Decode bounded bytes[] without trusting a selector collision.
const abiWord=n=>BigInt(n).toString(16).padStart(64,'0');
const nested='0xac9650d8'+[32,2,64,128,4].map(abiWord).join('')+'1f931c1c'.padEnd(64,'0')+abiWord(4)+'1f931c1c'.padEnd(64,'0');
ctx.nested=nested;
assert.equal(run('JSON.stringify(multicallSelectors(nested))'),JSON.stringify(['0x1f931c1c','0x1f931c1c']));
assert.equal(run('multicallSelectors(nested.slice(0,-2))'),null);
assert.equal(run(`timelockAction({chain:'megaeth',target:governanceDiamondTargets.megaeth,selector:'0xac9650d8',calldata:nested,action:'Unknown selector'}).title`),'Diamond facet changes (2 cuts)');
assert.equal(run(`timelockAction({chain:'megaeth',target:'0x'+'1'.repeat(40),selector:'0xac9650d8',calldata:nested,action:'Unknown selector'}).title`),'Unidentified contract call');
assert.equal(run(`timelockAction({chain:'polygon',target:governanceDiamondTargets.polygon,selector:'0xbe2091dc',action:'Unknown selector'}).title`),'Pair trading-fee overrides');
assert.equal(run(`timelockAction({chain:'polygon',target:governanceDiamondTargets.polygon,selector:'0xbe2091dc',calldata:nested,action:'Unknown selector'}).title`),'Unidentified contract call');
// Strict shape decoding and malformed/truncated data rejection.
ctx.feePayload='0xbe2091dc'+[96,160,224,1,1,1,91,1,0,0,0,0,0,0,0].map(abiWord).join('');
assert.equal(run('decodeFeeOverrideShape(feePayload)[0].pair'),91);
assert.equal(run('decodeFeeOverrideShape(feePayload)[0].words.length'),7);
assert.equal(run('decodeFeeOverrideShape(feePayload.slice(0,-2))'),null);
ctx.cutPayload='0x1f931c1c'+[96,0,320,1,32,1,1,96,1].map(abiWord).join('')+'be2091dc'.padEnd(64,'0')+abiWord(0);
assert.equal(run('decodeDiamondCut(cutPayload).cuts[0].action'),'Replace');
assert.equal(run('decodeDiamondCut(cutPayload).cuts[0].selectors[0]'),'0xbe2091dc');
assert.equal(run('decodeDiamondCut(cutPayload.slice(0,-2))'),null);
assert.match(run('liveVaultPanel("accounting")'),/Vault accounting reconciliation/);
assert.match(run('liveVaultPanel("overview")'),/Evolving coverage/);
// APY uses the published vault identity and selected lookback, independently of live OC.
assert.match(run('overviewVaultCoverage()'),/<th[^>]*>Historical APY<\/th>/);
assert.match(run('liveVaultPanel("overview")'),/<th[^>]*>Historical APY<\/th>/);
assert.equal(count(run("renderPage('overview')"),/id="yieldPeriod"/g),0);assert.equal(count(run("renderPage('vaults')"),/id="yieldPeriod"/g),1);
assert.match(run('vaults("performance")'),/Since first observation/);
assert.equal(run(`(()=>{const old=a().vault_yields,prev=yieldPeriod;try{
 const v=data.vaults[0],m={apy_pct:0,return_pct:0,elapsed_days:7,from_assets_per_share:'1',to_assets_per_share:'1',from_utc:new Date(Date.parse(data.observed_at)-7*86400000).toISOString(),to_utc:data.observed_at,source:'local_pinned_snapshots'};
 a().vault_yields={rows:[{chain:v.chain,vault:v.vault,address:addressKey(v.contract),periods:{'7d':m,'30d':{...m,apy_pct:-2}}}]};yieldPeriod='7d';
 if(!vaultYieldCell(v).includes('0%')||vaultYieldCell({...v,contract:'0x'+'0'.repeat(40)})!=='—'||vaultYieldCell({...v,chain:'other'})!=='—')return false;
 yieldPeriod='30d';if(!vaultYieldCell(v).includes('-2%'))return false;
 yieldPeriod='1d';if(vaultYieldCell(v)!=='—')return false;
 yieldPeriod='7d';a().vault_yields.rows.push(a().vault_yields.rows[0]);return vaultYieldCell(v)==='—';
 }finally{a().vault_yields=old;yieldPeriod=prev;}})()`),true);
assert.match(run(`pageHealthRows('overview').find(r=>r.dataset==='Vault historical APY').detail`),/vaults with comparable pinned share returns/);
assert.equal(run(`(()=>{const old=a().vault_yields,prev=yieldPeriod;try{
 const v=data.vaults[0],m={apy_pct:5,return_pct:0.03,elapsed_days:2.15,from_assets_per_share:'1',to_assets_per_share:'1.0003',from_utc:new Date(Date.parse(data.observed_at)-2.15*86400000).toISOString(),to_utc:data.observed_at,source:'local_pinned_snapshots'};
 a().vault_yields={rows:[{chain:v.chain,vault:v.vault,address:addressKey(v.contract),periods:{all:m}}]};yieldPeriod='7d';
 return vaultYieldMark(v)===null&&vaultYieldCell(v).includes('2.15d retained')&&!vaultYieldCell(v).includes('>5%<');
 }finally{a().vault_yields=old;yieldPeriod=prev;}})()`),true);

// First vault table follows the toggle; detailed reconciliation keeps all four ratios.
for(const mode of ['current','capital','epoch','evolving']){
 const first=run(`vaultCoverageMode='${mode}';liveVaultPanel('overview')`).split('</table>')[0];
 const labels={current:'Cash / LP claims coverage',capital:'Cash / capital coverage',epoch:'Epoch coverage',evolving:'Evolving coverage'};
 assert.match(first,new RegExp('<th[^>]*>'+labels[mode]+'<\/th>'));
 for(const other of Object.keys(labels).filter(x=>x!==mode))assert.doesNotMatch(first,new RegExp('<th[^>]*>'+labels[other]+'<\/th>'));
}
// Each mode has an independent, named information popup on both sets of controls.
for(const [attr,mode] of [['vault-coverage','evolving']]){
 const html=run(`vaultCoverageTabs('${attr}','${mode}')`);
 assert.equal(count(html,/class="info" data-info=/g),4);
 for(const label of ['Evolving coverage','Cash / LP claims coverage','Cash / capital coverage','Epoch coverage'])assert.ok(html.includes('aria-label="Explanation: '+label+'"'));
 assert.match(html,/accPnlPerTokenUsed/);assert.match(html,/convertToAssets/);assert.match(html,/accPnlPerToken \/ maxAccPnlPerToken/);
 assert.equal(count(html,/aria-pressed="true"/g),1);
}
assert.doesNotMatch(run('vaults("history")'),/Logarithmic y-axis/);
assert.match(run('vaults("accounting")'),/Explanation: Evolving coverage/);
run('vaultCoverageMode="current"');
// Aggregate exact raw quantities within a UTC bucket, not across wallets or tokens.
ctx.movementFixture=[{day:'2026-11-30',chain:'base',role:'treasury',wallet:'0x'+'1'.repeat(40),token:'0x'+'2'.repeat(40),decimals:6,in_raw:'1000001',out_raw:'0',claim_raw:'0',internal_in_raw:'0',internal_out_raw:'0',transfers:1,claims:0}];
ctx.movementFixture.push({...ctx.movementFixture[0],day:'2026-12-01',in_raw:'2000002'}, {...ctx.movementFixture[0],day:'2026-12-02',transfers:0}, {...ctx.movementFixture[0],day:'2026-12-01',wallet:'0x'+'3'.repeat(40)}, {...ctx.movementFixture[0],day:'2026-12-07',in_raw:'900719925474099300001'});
assert.equal(run(`movementBucket('2026-12-06','week')`),'2026-11-30');
assert.equal(run(`movementBucket('2026-12-07','week')`),'2026-12-07');
assert.equal(run(`movementTotals(movementFixture,'week').length`),3);
assert.equal(run(`movementTotals(movementFixture,'week').find(r=>r.activeDays===2).in_raw`),'3000003');
assert.equal(run(`movementTotals(movementFixture,'month').length`),3);
assert.equal(run(`movementTotals(movementFixture,'period').find(r=>r.activeDays===3).in_raw`),'900719925474102300004');
assert.equal(run(`movementTotals([movementFixture[0],{...movementFixture[0],decimals:null}],'period')[0].in_units`),null);
assert.equal(run(`movementTotals([movementFixture[0],{...movementFixture[0],in_raw:null}],'period')[0].in_raw`),null);
const movementMarkup=run(`(()=>{const old=dailyGovernance;try{dailyGovernance={daily:movementFixture.map(r=>({...r,token:addressKey(data.chains.find(c=>c.chain==='base').token)})),events:[],intervals:[]};dailyMovementGroup='week';return dailyMovementPanel('treasury')}finally{dailyGovernance=old;dailyMovementGroup='day'}})()`);
assert.match(movementMarkup,/4 active UTC days|3 active UTC days/);assert.match(movementMarkup,/Week starting/);assert.match(movementMarkup,/Selected period total/);assert.match(movementMarkup,/walletMovementRange/);
assert.equal(run('majorReleaseArchive.length'),12);
assert.equal(run('new Set(majorReleaseArchive.map(r=>r[3])).size'),12);
assert.match(run('newsView="releases";news()'),/2022-06-25/);
assert.match(run('news()'),/v10\.2/);
assert.doesNotMatch(run('news()'),/recorded items · .*release sections/);
assert.match(run('newsView="news";news()'),/Official product updates/);
assert.doesNotMatch(run('news()'),/Historical major releases/);
// Use an explicit fixture date and period, independent of the live metrics publication.
const releaseCheck=run(`(()=>{const old=data.observed_at,previousPeriod=newsPeriod;try{
 data.observed_at='2026-12-12T12:00:00Z';newsPeriod='7d';
 const fixture={official_releases:[{published_date:'2026-12-05',title:'Test'},{published_date:'2026-12-05',title:' test ',notes:['Detailed note']},{published_date:'2026-12-04',title:'Too old'},{published_date:'2026-12-12',title:'Today'},{published_date:'2026-12-13',title:'Future'}]};
 const week=officialReleases(fixture);newsPeriod='all';const all=officialReleases(fixture);newsPeriod='1d';const today=officialReleases(fixture);
 return JSON.stringify({week:week.map(r=>r.title),notes:week[0]?.notes,all:all.map(r=>r.title),today:today.map(r=>r.title)});
}finally{data.observed_at=old;newsPeriod=previousPeriod;}})()`);
assert.deepEqual(JSON.parse(releaseCheck),{week:[' test '],notes:['Detailed note'],all:['Today',' test ','Too old'],today:['Today']});
// Decode actual retained calls when present, without requiring the same live publication forever.
assert.equal(run(`(()=>{const o=timelockCalls().find(x=>x.chain==='polygon'&&x.transaction==='0xe82f7935c3b44037ed9b40cb393f6712ba65e4cf1786f042d2c2c4d8ad19a3a5');return !o||decodeFeeOverrideShape(o.calldata)?.length===32})()`),true);
assert.equal(run(`(()=>{const o=timelockCalls().find(x=>x.chain==='megaeth'&&x.transaction==='0xd9b90cac8ea3bd5db0cd73dfd1a8b9608e985c38fde91f05549e2066026832f4');if(!o)return true;const g=governanceMulticall(o.calldata)?.map(decodeDiamondCut);return g?.length===5&&g.every(Boolean)&&g.flatMap(x=>x.cuts).reduce((n,c)=>n+c.selectors.length,0)===205})()`),true);
// Explicitly check no-audit, zero-interval, partial-chain and retained-history states.
const auditHTML=run(`(()=>{const old=governanceReport,origin=governanceOrigin,daily=dailyGovernance,msg=governanceMessage,selected=selectedChain;try{selectedChain='all';governanceOrigin='published';governanceMessage='';const row={pending_changes:[{vault:'gUSDC',before:'1',after:'2',net_change:'1'}],claims:[],treasury_outflows:[],claim_scan_complete:true,configured_treasury:'0x'+'1'.repeat(40),errors:[]};governanceReport={before_utc:'2026-12-01T00:00:00Z',after_utc:'2026-12-01T01:00:00Z',chains:Object.fromEntries(['arbitrum','base','megaeth','polygon'].map(c=>[c,row]))};dailyGovernance={events:[{kind:'claim',role:'governance_claim',chain:'polygon',vault:'gUSDC',claimed_units:'42',timestamp:1796083200,transaction:'0x'+'1'.repeat(64)}]};return governanceMovementPanel();}finally{governanceReport=old;governanceOrigin=origin;dailyGovernance=daily;governanceMessage=msg;selectedChain=selected;}})()`);
assert.match(auditHTML,/Claim scans complete \(4\/4\)/);assert.match(auditHTML,/No claim events found in this interval/);assert.match(auditHTML,/1 observed claim events/);assert.match(auditHTML,/Retained claim history/);assert.match(auditHTML,/<summary>Audit tools<\/summary>/);assert.doesNotMatch(auditHTML,/Load published audit/);
const partialAudit=run(`(()=>{const old=governanceReport,selected=selectedChain;try{selectedChain='all';governanceReport={before_utc:'2026-12-01T00:00:00Z',after_utc:'2026-12-01T01:00:00Z',chains:{base:{pending_changes:[],claims:[],treasury_outflows:[],claim_scan_complete:true,errors:[]}}};return governanceMovementPanel();}finally{governanceReport=old;selectedChain=selected;}})()`);
assert.match(partialAudit,/Partial claim coverage \(1\/4\)/);assert.match(partialAudit,/Not audited/);assert.doesNotMatch(partialAudit,/No claim events found in this interval/);
assert.match(run(`(()=>{const old=governanceMessage;try{governanceMessage='Audit unavailable';return governanceMovementPanel();}finally{governanceMessage=old;}})()`),/<summary>Audit tools<\/summary>/);

assert.ok(run('timelockView="history";timelocks()').includes('<h2>Governance operation history</h2>'));
assert.ok(run('timelockView="coverage";timelocks()').includes('<h2>Governance coverage</h2>'));
assert.match(run(`(()=>{const old=a().governance_coverage;a().governance_coverage={chains:[{chain:'base',status:'partial',controllers:1,complete_indexes:0,active_operations:null,unindexed_candidates:['0x0000000000000000000000000000000000000001']}]};const html=governanceCoveragePanel();a().governance_coverage=old;return html;})()`),/1 unindexed candidates/);

assert.ok(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').includes('href="#timelocks">Governance</a>'));
assert.doesNotMatch(run('trading()'),/Protocol GNS buys &amp; sells|Swap and liquidity transaction evidence|GNS trading flows/);
assert.match(run('trading("coverage")'),/Open market position coverage/);
assert.doesNotMatch(run('trading()'),/Open market position coverage/);
assert.doesNotMatch(run('vaults("overview")'),/Top open PnL gainers|Open market position coverage/);
assert.doesNotMatch(run('treasuryView="activity";treasury()'),/Swap and liquidity transaction evidence|Unverified token activity/);
assert.ok(run(`(()=>{const old=dailyGovernance;try{dailyGovernance={daily:[],events:[],intervals:[],wallet_exchange_candidates:[]};const h=dailyMovementPanel('treasury');return h.includes('Protocol GNS buys &amp; sells')&&h.indexOf('Protocol GNS buys &amp; sells')<h.indexOf('<h3>Daily wallet movements</h3>');}finally{dailyGovernance=old;}})()`));
assert.match(run('overview()'),/Total vault collateral/);
assert.equal(run(`(()=>{const token=addressKey(data.chains.find(c=>c.chain==='arbitrum').token),counter='0xaf88d065e77c8cc2239327c5edb3a432268e5831',wallet='0x467fa8933ec756a52b84bdcdd538b581450ba91f',row={chain:'arbitrum',wallet,transaction:'0x'+'b'.repeat(64),incoming:[{token,units:'100',raw:'100000000000000000000'}],outgoing:[{token:counter,units:'20',raw:'20000000'}],router_verification:{status:'verified_router_exchange',router:'0x111111125421ca6dc452d289314280a0f8842a65',wallet,net_raw:{[token]:'100000000000000000000',[counter]:'-20000000'}}};return protocolGnsTrades([row]).length+':'+protocolGnsTrades([{...row,router_verification:{...row.router_verification,net_raw:{}}}]).length;})()`),'1:0');
console.log('All eleven pages rendered; Changelog and Timelocks separation passed.');
const flow=run(`exchangeFlowsPanel({exchange_flows:[{chain:'arbitrum',status:'reconciled',inflow_gns:'7',outflow_gns:'2',net_gns:'5'},{chain:'base',status:'balance_mismatch',inflow_gns:'123456789'}]},'all')`);
assert.ok(flow.includes('Reconciled'));assert.ok(flow.includes('Balance mismatch'));assert.ok(!flow.includes('123,456,789'));assert.ok(run('liveVaultPanel()').includes('USD price sources &amp; timestamps'));
assert.ok(run(`exchangeFlowsPanel({exchange_flows:[{chain:'base',from_block:1,to_block:2,status:'reconciled',net_gns:'12345'}],exchange_flow_history:[{chain:'base',from_block:1,to_block:2,status:'conflicting_observations'}],exchange_flow_archive:{retained_observations:2,export_limit:672}})`).includes('Conflicting observations'));
assert.ok(!run(`exchangeFlowsPanel({exchange_flows:[{chain:'base',from_block:1,to_block:2,status:'reconciled',net_gns:'12345'}],exchange_flow_history:[{chain:'base',from_block:1,to_block:2,status:'conflicting_observations'}]})`).includes('12,345'));
const periodFlow=run(`exchangeFlowsPanel({exchange_flow_archive:{periods:[{chain:'base',target_hours:24,covered_seconds:43200,status:'partial',inflow_gns:'7',outflow_gns:'2',net_gns:'5'}]}})`);
assert.ok(periodFlow.includes('Recent contiguous flows'));assert.ok(periodFlow.includes('Partial interval'));assert.ok(periodFlow.includes('12.00')||periodFlow.includes('>12<'));

const staleFlow=run(`exchangeFlowsPanel({exchange_flow_archive:{periods:[{chain:'base',target_hours:24,to_utc:'2026-12-07T10:00:00Z',covered_seconds:86400,status:'complete',stale:true,net_gns:'5'}]}})`);
assert.ok(staleFlow.includes('Stale endpoint'));assert.ok(staleFlow.includes('As of'));

const ambiguousFlow=run(`exchangeFlowsPanel({exchange_flow_archive:{periods:[{chain:'base',target_hours:24,status:'unavailable',stop_reason:'ambiguous_endpoint',net_gns:'123456789'}]}})`);
assert.ok(ambiguousFlow.includes('Overlapping endpoint windows'));
assert.ok(!ambiguousFlow.includes('123,456,789'));

const shell=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
assert.match(shell,/<aside[^>]*>[\s\S]*id="version"[\s\S]*<\/aside>/);
assert.equal(count(shell,/id="version"/g),1);
assert.ok(!shell.includes('Data details'));
assert.ok(!shell.includes('id="refreshState"'));
assert.ok(!src.includes("'Checked '+dt(lastChecked)"));
assert.ok(!src.includes("'Loaded '+dt(lastRefresh)"));

assert.equal(run('marketPeer'),'hyperliquid-perps');
assert.match(run('marketView="history";markets()'),/Perp volume history/);
assert.match(run('marketView="activity";markets()'),/Perp trading volume comparison/);
// Use deterministic observations, not the freshness of the checked-in publication.
run('valuationPeriod="7d";a().free_volume_history={end_exclusive_utc:new Date(Date.parse(data.observed_at)).toISOString().slice(0,10),venues:{gains:{name:"Gains",windows:{"7d":{expected_days:7,observed_days:7,value:12345}}},hyperliquid:{name:"Hyperliquid",windows:{"7d":{expected_days:7,observed_days:7,value:23456}}}}}');
assert.ok(run('valuationPeriod="7d";ocbPeriodRows().some(r=>r.slug==="gains"&&r.complete)'));
assert.match(run('marketMetric="volume";marketRank()'),/OpenChainBench/);
assert.ok(run('marketCohort="direct";ocbPeriodRows().some(r=>r.slug==="hyperliquid")'));
run('marketCohort="all";let savedFreeHistory=a().free_volume_history;a().free_volume_history={...savedFreeHistory,end_exclusive_utc:"2000-01-01"}');
assert.ok(run('ocbPeriodRows().every(r=>!r.complete&&r.value===null)'));
run('a().free_volume_history={}');
const rankEmpty=run(`valuationPeriod='7d';marketMetric='volume';data.financials=[{protocol:'gains-network',name:'Gains trade',market_data_coverage:{volume:{status:'api_plan_required'}},fees_7d:10,fees_coverage_7d:7}];marketRank()`);
assert.ok(rankEmpty.includes('Historical trading volume requires'));assert.ok(rankEmpty.includes('Fees (1)'));assert.ok(!rankEmpty.includes('No observations available'));
assert.ok(run(`marketMetric='fees';marketRank()`).includes('1 / 1'));

assert.ok(!rankEmpty.includes('Gains trade rank'));
assert.ok(rankEmpty.includes('0 of 1 tracked protocols'));
// Valuation rankings use positive, scope-aligned, complete-period multiples.
const valuationRank=run(`(()=>{const old=data.financials;try{const base={market_cap:1000,revenue_7d:20,revenue_coverage_7d:7,valuation_scope_eligible:true,valuation_period_status:{'7d':{revenue:'available'}}};data.financials=[{...base,protocol:'gains-network',name:'Gains trade',p_revenue_7d:2},{...base,protocol:'cheap',name:'Lower multiple',p_revenue_7d:1},{...base,protocol:'high',name:'Higher multiple',p_revenue_7d:9},{...base,protocol:'mismatch',name:'Scope mismatch peer',p_revenue_7d:.1,valuation_scope_eligible:false},{...base,protocol:'partial',name:'Partial peer',p_revenue_7d:.2,revenue_coverage_7d:6},{...base,protocol:'zero',name:'Zero peer',p_revenue_7d:0,revenue_7d:0},{...base,protocol:'status',name:'Status peer',p_revenue_7d:.3,valuation_period_status:{'7d':{revenue:'flow_unavailable'}}}];marketMetric='p_revenue';return marketRank()}finally{data.financials=old}})()`);
assert.match(valuationRank,/2 \/ 3/);
assert.match(valuationRank,/Lowest multiple first/);
assert.match(valuationRank,/Token \/ product scope not aligned/);
assert.ok(valuationRank.indexOf('Lower multiple')<valuationRank.indexOf('Higher multiple'));
assert.doesNotMatch(valuationRank,/0\.10×|0\.20×|0\.30×/);
const combinedValuationRank=run(`(()=>{const old=data.financials;try{const base={market_cap:1000,revenue_7d:20,revenue_coverage_7d:7,valuation_scope_eligible:true,p_revenue_7d:2};data.financials=[{...base,protocol:'gains-network',name:'Gains trade'},{...base,protocol:'hyperliquid',name:'Combined eligible',p_revenue_7d:2},{...base,protocol:'hyperliquid-perps',name:'Overlapping product',p_revenue_7d:1}];return marketRank()}finally{data.financials=old}})()`);
assert.match(combinedValuationRank,/Combined eligible/);
assert.doesNotMatch(combinedValuationRank,/Overlapping product/);
assert.match(combinedValuationRank,/1 \/ 2/);
assert.match(run(`valuationPeriod='all';marketRank()`),/value="p_revenue"/);
run(`valuationPeriod='7d';marketMetric='fees'`);
run('a().free_volume_history=savedFreeHistory');

// The notice and version metadata share one bottom-aligned sidebar footer.
const footer=shell.match(/<footer class="railfoot">([\s\S]*?)<\/footer>/);
assert.ok(footer);assert.match(footer[1],/class="wip"[\s\S]*Not affiliated with Gains Network\.[\s\S]*id="version"/);
assert.equal(count(shell,/class="wip"/g),1);
assert.ok(!shell.includes('>INDEPENDENT DATA<'));

assert.match(run(`exchangeFlowsPanel({exchange_flow_history:[{chain:"base"}],exchange_flow_archive:{first_observed_epoch:1796600000,last_observed_epoch:1796603600}})`),/Gaps may exist within this range/);

const chainArchive=run(`exchangeFlowsPanel({exchange_flow_archive:{chain_coverage:[{chain:'base',first_observed_epoch:1796600000,last_observed_epoch:1796603600,distinct_windows:5,conflicting_windows:1},{chain:'polygon',distinct_windows:9,conflicting_windows:0}]}},'base')`);
assert.match(chainArchive,/Distinct windows/);assert.match(chainArchive,/Conflicting windows/);assert.match(chainArchive,/Base/);assert.doesNotMatch(chainArchive,/Polygon/);

assert.ok(run("protocolAssetsPanel()").includes("Total including operating wallet"));
assert.match(shell,/<a href="#treasury">Treasury<\/a><a href="#vaults">Vaults<\/a><a href="#supply">GNS supply<\/a><a href="#distribution">Liquidity &amp; staking<\/a>/);
assert.match(run('distributionDomainLinks()'),/href="#distribution\/staking"/);
assert.match(run('distributionDomainLinks()'),/href="#distribution\/delisting"/);
const treasuryPol=run("treasuryView='balances';treasury()");
assert.match(treasuryPol,/<h1>Treasury<\/h1>/);
assert.equal(count(treasuryPol,/Protocol assets &amp; GNS exposure/g),1);
assert.doesNotMatch(treasuryPol,/Protocol-owned GNS · Treasury liquidity/);
assert.ok(/Estimated total protocol assets|Priced protocol asset subtotal/.test(treasuryPol));
const expandedAssetLayout=run('expandedAssetEvidence()!==null');
if(expandedAssetLayout){
 assert.match(treasuryPol,/Previous-scope asset and GNS breakdown/);
 assert.equal(count(treasuryPol,/Estimated total protocol assets|Priced protocol asset subtotal/g),1);
 assert.ok(treasuryPol.search(/Estimated total protocol assets|Priced protocol asset subtotal/)<treasuryPol.indexOf('Previous-scope asset and GNS breakdown'));
 assert.match(treasuryPol,/Direct &amp; LP GNS/);
}else{
 assert.ok(treasuryPol.search(/Estimated total protocol assets|Priced protocol asset subtotal/)<treasuryPol.indexOf('Own GNS units'));
 assert.doesNotMatch(treasuryPol,/Previous-scope asset and GNS breakdown/);
}
assert.match(treasuryPol,/GNS component breakdown/);
assert.doesNotMatch(run('protocolAssetsPanel()'),/class="fill accent"/);
assert.doesNotMatch(treasuryPol,/class="label">Operating wallet GNS<|class="account-summary"/);
assert.equal(count(treasuryPol,/class="label">GNS deployed in LPs · share</g),1);
assert.match(treasuryPol,/aria-label="DEX principal [^"]+ GNS"/);
assert.match(treasuryPol,/Operating wallet: /);
assert.match(treasuryPol,/Coverage: treasury /);
assert.match(run('protocolAssetsPanel()'),/GNS component breakdown/);
assert.doesNotMatch(run("protocolAssetsPanel()"),/excluding operating wallet/i);
assert.ok(run("protocolAssetsPanel()").includes("Treasury token balances"));
assert.ok(run("assetHistory()").includes("Treasury token balances"));
assert.match(shell,/id="metricTooltip" role="tooltip" popover="manual"/);
assert.ok(!run("protocolAssetsPanel()").includes("(conditional)"));
assert.ok(!run("assetHistory()").includes("(conditional)"));
assert.ok(run("operatingWalletPanel()").includes("confirmed operating wallet"));
// Matrix unit scenarios must not inherit rolling production benchmark rows.
// Page-render smoke tests above still use the real published snapshot.
run(`data=validate(JSON.parse(JSON.stringify(snapshot))); data.benchmarks=[{id:'perp-fees:BTC',unit:'bps',stale:false,as_of:data.observed_at,rows:[{slug:'gains',venue:'Gains',mean:4,value:4,success_pct:100},{slug:'hyperliquid',venue:'Hyperliquid',mean:5,value:5,success_pct:100}]}]; a().execution_spread={rows:[]}; a().execution_fees={rows:[]}; tierAsset='BTC'; venueFilter='all'; executionUnit='usd'; marketView='execution'; benchmark='perp-fees'; a().opening_cost_tiers={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_open_bps:4,as_of:data.observed_at},{venue:'hyperliquid',asset:'BTC',notional_usd:10000,mean_open_bps:6,as_of:data.observed_at},{venue:'gains',asset:'BTC',notional_usd:100000,mean_open_bps:9,as_of:data.observed_at},{venue:'gains',asset:'BTC',notional_usd:100000,mean_open_bps:8,as_of:data.observed_at},{venue:'gains',asset:'BTC',notional_usd:1000000,mean_open_bps:5,as_of:'2000-01-01'}]}`);
assert.equal(run('executionMatrixRows().filter(r=>r.size===10000).length'),2);
assert.equal(run('executionMatrixRows().filter(r=>r.size>=100000).length'),0);
assert.match(run('marketExecution()'),/Execution cost matrix/);
run(`a().opening_cost_tiers.rows.push({venue:'gains',asset:'BTC',notional_usd:1000,mean_open_bps:4,as_of:data.observed_at})`);
assert.ok(run('executionMatrixRows().some(r=>r.size===1000&&r.source==="$1k benchmark")')); // missing venues retain headline fallback
assert.equal(run('comparableExecutionRows(executionMatrixRows().find(r=>r.slug==="gains"&&r.size===1000),executionMatrixRows()).length'),1); // fallback cannot compete with gauge
run(`a().opening_cost_tiers.rows.push({venue:'gmx',asset:'BTC',notional_usd:10000,mean_open_bps:5,as_of:data.observed_at})`);
assert.match(run('marketExecution()'),/execution-best/);
assert.match(run('executionUnit="bps";marketExecution()'),/4 bps/);
assert.ok(!run('marketExecution()').includes('Opening cost by order size'));

run(`a().execution_spread={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_spread_impact_bps:0,as_of:data.observed_at}]}; executionBasis='spread'`);
assert.equal(run('executionMatrixRows().length'),1);
assert.equal(run('executionMatrixRows()[0].rate'),0);
assert.match(run('marketExecution()'),/Spread \+ impact/);
run(`a().execution_spread={rows:[]}`);
assert.equal(run('executionMatrixRows().length'),0); // never use all-in fallback for spread
// Reproduce a live publication containing nine independent $100k observations.
run(`data.benchmarks.push({id:'perp-execution-quality:BTC',unit:'bps',stale:false,as_of:data.observed_at,rows:Array.from({length:9},(_,i)=>({slug:'rest-'+i,venue:'REST '+i,mean:0.2,value:0.2,success_pct:100}))});a().execution_spread={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_spread_impact_bps:0,as_of:data.observed_at}]}`);
assert.equal(run('executionMatrixRows().length'),10);
assert.equal(run('executionMatrixRows().filter(r=>r.source==="Size-specific gauge").length'),1);
assert.equal(run('executionMatrixRows().filter(r=>r.source==="$100k execution-quality benchmark"&&r.size===100000).length'),9);
assert.equal(run('executionMatrixRows("fee").length'),1); // only the matching tier pair, no REST fee derivation
run(`data.benchmarks=data.benchmarks.filter(b=>b.id!=='perp-execution-quality:BTC');a().execution_spread={rows:[]}`);


run(`executionBasis='open';tierNotional='10000';a().execution_history={daily:[{basis:'open',asset:'BTC',venue:'gains',notional_usd:10000,day:data.observed_at.slice(0,10),as_of:data.observed_at,bps:0},{basis:'spread',asset:'BTC',venue:'gains',notional_usd:10000,day:data.observed_at.slice(0,10),as_of:data.observed_at,bps:99}],retained_marks:2,conflicting_marks:0}`);
assert.match(run('executionHistoryPanel()'),/Execution cost history/);
assert.match(run('executionHistoryPanel()'),/0 bps/);
assert.match(run('executionHistoryPanel()'),/1 \/ 30 UTC dates/);
assert.equal(run(`executionHistoryInPeriod({day:new Date(Date.parse(data.observed_at)-40*86400000).toISOString().slice(0,10),as_of:new Date(Date.parse(data.observed_at)-40*86400000).toISOString()})`),false);
run(`executionHistoryPeriod='90'`);
assert.match(run('executionHistoryPanel()'),/1 \/ 90 UTC dates/);
run(`executionHistoryPeriod='30'`);
assert.doesNotMatch(run('executionHistoryPanel()'),/99 bps/);

run(`a().execution_spread={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_spread_impact_bps:1,as_of:data.observed_at}]};executionBasis='open';`);
assert.match(run('sizeTiers()'),/aria-haspopup="dialog"/);
assert.match(run('sizeTiers()'),/Expand matrix/);
assert.match(run('sizeTiers()'),/Implied fee difference/);
assert.match(run('sizeTiers()'),/3 bps/);
run(`a().execution_history.paired_daily=[{basis:'open',asset:'BTC',venue:'hyperliquid',notional_usd:10000,day:data.observed_at.slice(0,10),as_of:data.observed_at,gains_bps:4,peer_bps:6,same_direction_scope:false}]`);
assert.match(run('executionComparisonPanel()'),/Hyperliquid/);
assert.match(run('executionComparisonPanel()'),/not a cost-advantage ranking/);
assert.match(run('executionComparisonPanel()'),/2 bps/);

run(`data.benchmarks=data.benchmarks.filter(b=>b.id!=='perp-funding');data.benchmarks.push({id:'perp-funding',unit:'bp',metric:'Funding cost to hold a long 24h',as_of:data.observed_at,stale:false,rows:[{slug:'hyperliquid',venue:'Hyperliquid',value:3,p90:-2,p99:0,success_pct:100},{slug:'gains',venue:'Gains',value:1,p90:1,success_pct:100},{slug:'gmx',venue:'GMX',value:1,p90:1,success_pct:100},{slug:'missing',venue:'Missing',value:2,success_pct:100}]});tierAsset='BTC';venueFilter='all';fundingSide='long';fundingHours='24'`);
assert.equal(run('fundingMatrixRows().length'),1);
assert.equal(run('fundingMatrixRows()[0].rate'),-2);
assert.equal(run('fundingScenario(-2,8,"short")'),2/3);
assert.match(run('fundingMatrix()'),/Received/);
assert.match(run('benchmark="perp-funding";marketExecution()'),/Funding cost matrix/);
assert.doesNotMatch(run('marketExecution()'),/Execution cost matrix/);
assert.match(run('fundingMatrix()'),/aria-haspopup="dialog"/);
assert.equal(run('tierAsset="SOL";fundingMatrixRows()[0].rate'),0);
assert.equal(run('data.benchmarks.find(b=>b.id==="perp-funding").stale=true;fundingMatrixRows().length'),0);
console.log('Funding matrix signed costs, market mapping, missing values and staleness passed.');

// Matching source windows are required for cost differences and rankings.
run(`data=validate(JSON.parse(JSON.stringify(snapshot))); data.benchmarks=[]; a().execution_fees={rows:[]}; tierAsset='BTC'; venueFilter='all'; executionBasis='open'; executionUnit='bps'; a().opening_cost_tiers={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_open_bps:4,as_of:data.observed_at},{venue:'gmx',asset:'BTC',notional_usd:10000,mean_open_bps:5,as_of:new Date(Date.parse(data.observed_at)-60000).toISOString()}]}; a().execution_spread={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_spread_impact_bps:0,as_of:data.observed_at}]}`);
assert.match(run('sizeTiers()'),/Implied fee difference/);
assert.match(run('executionDetail(executionMatrixRows()[0],executionMatrixRows(),executionMatrixRows("spread"))'),/0 bps/);
assert.match(run('executionDetail(executionMatrixRows()[0],executionMatrixRows(),executionMatrixRows("spread"))'),/4 bps/);
assert.doesNotMatch(run('sizeTiers()'),/execution-best/);
run(`a().execution_spread.rows[0].as_of=new Date(Date.parse(data.observed_at)-60000).toISOString()`);
assert.match(run('sizeTiers()'),/separate observation/);
assert.match(run('sizeTiers()'),/source windows do not match/);
run(`a().execution_spread={rows:[],status:'Tier tool query rejected'}`);
assert.match(run('sizeTiers()'),/Tier tool query rejected/);
assert.match(run('sizeTiers()'),/missing cost component/);
run(`data.completed_at=new Date(Date.parse(data.observed_at)+1200000).toISOString();a().opening_cost_tiers.rows[0].as_of=data.completed_at`);
assert.equal(run('executionMatrixRows().length'),2);
console.log('Execution component matching, diagnostic reasons, zero cost, timestamp-scoped rankings and collection-completion cutoff passed.');

run(`executionBasis='fee';a().execution_spread={rows:[{venue:'gains',asset:'BTC',notional_usd:10000,mean_spread_impact_bps:0,as_of:data.completed_at}]}`);
assert.equal(run('executionMatrixRows().length'),1);
assert.equal(run('executionMatrixRows()[0].rate'),4);
assert.match(run('sizeTiers()'),/Implied fee difference/);
assert.match(run('sizeTiers()'),/4 bps/);
run(`a().execution_spread.rows[0].mean_spread_impact_bps=4`);
assert.equal(run('executionMatrixRows()[0].rate'),0);
run(`a().execution_spread.rows[0].mean_spread_impact_bps=5`);
assert.equal(run('executionMatrixRows().length'),0);
run(`a().execution_spread.rows[0].mean_spread_impact_bps=0;a().execution_spread.rows[0].as_of=data.observed_at`);
assert.equal(run('executionMatrixRows().length'),0);
console.log('Implied fee matrix: matched components, zero, inconsistent and separate source windows passed.');

run(`executionBasis='fee';tierAsset='BTC';tierNotional='10000';a().execution_history={paired_daily:[{basis:'fee',venue:'gmx',asset:'BTC',notional_usd:10000,day:data.observed_at.slice(0,10),as_of:data.observed_at,gains_bps:0,peer_bps:4,same_direction_scope:true}]}`);
assert.match(run('executionComparisonPanel()'),/Historical execution comparison/);
assert.match(run('executionComparisonPanel()'),/Same direction scope/);

// Directional book simulations preserve quantity, direction and incomplete depth.
run(`data=validate(JSON.parse(JSON.stringify(snapshot)));directionalClass='all';directionalPair='BTC/USD';directionalBasis='round';directionalSide='long';directionalLeverage='10';a().directional_execution={rows:[{pair:'BTC/USD',coin:'BTC',venue:'Hyperliquid',status:'observed',as_of:data.observed_at,funding_retrieved_at:data.observed_at,max_leverage:40,funding_hourly_long_bps:-1,sizes:[{notional_usd:1000,buy_quote:1010,sell_quote:990},{notional_usd:10000,buy_quote:10100,sell_quote:null}]}]};a().gains_execution_scenarios={rows:[{chain:'arbitrum',pair:'BTC/USD',collateral:'USDC',side:'long',as_of:data.observed_at,opening_bps:4,closing_bps:4,funding_daily_bps:0,borrowing_v1_apr_pct:0,borrowing_v2_apr_pct:36.5}]}`);
assert.equal(run('directionalCosts(a().directional_execution.rows[0],1000,"long",24,10).round'),20);
assert.equal(run('directionalCosts(a().directional_execution.rows[0],1000,"short",24,10).funding'),2.4);
assert.equal(run('directionalCosts(a().directional_execution.rows[0],10000,"long",24,10).round'),null);
assert.equal(run('directionalCosts(a().directional_execution.rows[0],1000,"long",24,50).round'),undefined);
assert.equal(run('directionalCosts(a().directional_execution.rows[0],1000,"long",24,10).modeled_with_fees'),null);
run(`a().directional_execution.rows[0].taker_fee_scenario={bps:4.5,basis:'standard_tier_assumption'}`);
assert.ok(Math.abs(run('directionalCosts(a().directional_execution.rows[0],1000,"long",24,10).open_fee')-0.4545)<1e-10);
assert.ok(Math.abs(run('directionalCosts(a().directional_execution.rows[0],1000,"short",24,10).open_fee')-0.4455)<1e-10);
assert.ok(Math.abs(run('directionalCosts(a().directional_execution.rows[0],1000,"long",24,10).modeled_with_fees')-18.5)<1e-10);
assert.equal(run('directionalCosts({...a().directional_execution.rows[0],coin:"xyz:BTC"},1000,"long",24,10).modeled_with_fees'),null);
assert.equal(run('directionalCosts({...a().directional_execution.rows[0],funding_retrieved_at:new Date(Date.parse(data.observed_at)-180000).toISOString()},1000,"long",24,10).modeled_with_fees'),null);
assert.equal(run('directionalCosts(a().directional_execution.rows[0],10000,"long",24,10).modeled_with_fees'),null);

assert.equal(run('gainsScenarioCosts(a().gains_execution_scenarios.rows[0],1000,24).combined'),1.8);
assert.match(run('directionalMatrix()'),/aria-haspopup="dialog"/);
assert.match(run('directionalMatrix()'),/trading fees excluded/i);
run('a().gains_execution_scenarios.rows[0].borrowing_v1_apr_pct=null');
assert.equal(run('gainsScenarioCosts(a().gains_execution_scenarios.rows[0],1000,24).combined'),null);
assert.equal(run('directionalCosts({...a().directional_execution.rows[0],as_of:"2000-01-01T00:00:00Z"},1000,"long",24,10).round'),undefined);
console.log('Directional execution, same-quantity round trip, funding sign, leverage, missing components and stale observations passed.');
run(`a().gains_execution_api={rows:[{pair:'BTC/USD',group:'crypto',market_open:true,retrieved_at:data.observed_at,as_of:data.observed_at,rates_as_of:data.observed_at,book_status:'observed',min_leverage:2,max_leverage:100,min_position_usd:100,min_collateral_usd:10,fee_floor_usd:2000,open_fee_bps:4,close_fee_bps:4,spread_bps:2,funding_long_hourly_bps:0,funding_short_hourly_bps:-1,borrowing_hourly_bps:0.2,sizes:[{notional_usd:1000,buy_quote:1010,sell_quote:990}]}]}`);
assert.equal(run('gainsApiCosts(a().gains_execution_api.rows[0],1000,"long",24,10).round'),20);
assert.equal(run('gainsApiCosts(a().gains_execution_api.rows[0],1000,"long",24,10).trade_fees'),1.6);
assert.equal(run('gainsApiCosts(a().gains_execution_api.rows[0],1000,"short",24,10).funding'),-2.4);
assert.equal(run('gainsApiCosts(a().gains_execution_api.rows[0],1000,"long",24,10).funding'),0);
assert.match(run('directionalMatrix()'),/Gains trade · Arbitrum API/);
assert.equal(run('gainsApiCosts({...a().gains_execution_api.rows[0],borrowing_hourly_bps:null},1000,"long",24,10).combined'),null);
assert.equal(run('gainsApiCosts(a().gains_execution_api.rows[0],1000,"long",24,1).round'),undefined);
console.log('Native Gains market scenarios: fee floor, signed funding, missing rates and leverage checks passed.');
// Supply charts must all be rendered, not hidden behind a series selector.
run('data=validate(JSON.parse(JSON.stringify(snapshot)));supplyPeriod="all";distributionView="all";distributionHistoryUnit="gns"');
const supplyAll=run(`['effective','contract_supply_four_chain','burn_sink_gns','market_cap','gns_price_usd'].map(k=>{supplySeries=k;return supplyPage('overview')}).join('')+supplyPage('legacy')+supplyPage('mint')`);run('supplySeries="effective"');
for(const title of ['Effective GNS supply history','Contract supply (4 chains)','Legacy GNS equivalent','Reconstructed gross supply','GNS at burn addresses','Calculated GNS market cap','GNS price'])assert.ok(supplyAll.includes('<h2>'+title+'</h2>'),title);
// Combined holdings charts belong to Protocol Overview, not distribution detail tabs.
for(const view of ['all','staking','vault','cex','dex','delisting']){
 const html=run(`distributionView='${view}';distribution()`);
 if(view==='vault'){assert.match(html,/<h2>gGNS staked capital history<\/h2>/);assert.match(html,/<h2>GNS backing gGNS history<\/h2>/);}else assert.doesNotMatch(html,/<h2>gGNS staked capital history<\/h2>/);
 assert.doesNotMatch(html,/id="distributionHistoryChoice"|id="distributionHistoryUnit"|<h2>Holdings changes over time<\/h2>|<h2>Total identified GNS holdings — comparable observations<\/h2>/,view);
}
// Hourly history is an optional drill-down, not a primary tab. Old links still resolve.
run('restoreViewHash("#distribution/all")');
assert.doesNotMatch(run('distribution()'),/data-distribution-view="hourly"/);
assert.doesNotMatch(run('distribution()'),/href="#distribution\/hourly"/);
run('restoreViewHash("#distribution/hourly")');
assert.equal(run('distributionView'),'hourly');
assert.equal(run('shareViewHash("distribution")'),'#distribution/hourly');
assert.match(run('distribution()'),/Hourly GNS history/);
assert.match(run('identifiedHoldingsEvidencePanel()'),/<h2>Total identified GNS holdings<\/h2>/);
assert.match(run('distribution()'),/Identified holdings and registry evidence/);
assert.match(run('distribution()'),/href="#distribution\/all">Back to GNS markets/);

run('restoreViewHash("#distribution/all")');
const holdingsOverview=run('overview()');assert.match(holdingsOverview,/<h2>GNS holdings history<\/h2>/);assert.match(holdingsOverview,/id="distributionHistoryChoice"/);assert.match(holdingsOverview,/Week change %/);assert.doesNotMatch(holdingsOverview,/id="distributionPeriod"/);
assert.doesNotMatch(run(`distributionView='all';distribution()`),/<h2>Official staking contracts<\/h2>/);assert.match(run(`distributionView='cex';distribution()`),/<h2>Centralized exchanges<\/h2>/);assert.match(run(`distributionView='dex';distribution()`),/<h2>Decentralized exchanges<\/h2>/);assert.match(run(`distributionView='all';distribution()`),/Market listings &amp; missing address coverage/);
// Aggregate-first CEX/DEX layout and quote-currency isolation.
for(const [view,title,next] of [['cex','CEX summary','CEX spot order-book liquidity'],['dex','DEX summary','Pool-wide liquidity by price']]){
 const html=run(`distributionView='${view}';distribution()`);
 assert.ok(html.indexOf('<h2>'+title+'</h2>')>=0&&html.indexOf('<h2>'+title+'</h2>')<html.indexOf('<h2>'+next+'</h2>'),view);
 assert.ok(html.indexOf('<h2>'+title+'</h2>')<html.indexOf('Market listings &amp; missing address coverage'),view);
}
const spotSummaryFixture=run(`(()=>{const addr='0x'+'1'.repeat(40),row={chain:'base',address:addr,status:'balance_read',balance_gns:'0'},pool={chain:'base',address:addr,reported_volume_24h_usd:'123'},other={chain:'polygon',address:addr,reported_volume_24h_usd:'99999'},book={venue:'A',pair:'GNS/USDT',quote_currency:'USDT',status:'observed',buy_gns:'10',sell_gns:'5',buy_quote:'15',sell_quote:'7'},eur={...book,venue:'B',pair:'GNS/EUR',quote_currency:'EUR',buy_quote:'19',sell_quote:'11'},ticker={venue:'A',quote_currency:'USDT',status:'observed',volume_quote:'50'},bad={...ticker,venue:'C',status:'unavailable',volume_quote:'99999'};
 const d={exchange_depth:{rows:[book,book,eur]},dex_quotes:{rows:[]}},w={ticker_rows:[ticker,ticker,bad],dex_volume_pools:[pool,pool,other]};
 return {cex:spotActivitySummary(d,w,'base','cex',[row,row],1,100),dex:spotActivitySummary(d,w,'base','dex',[row],1,100),missing:spotActivitySummary({}, {},'base','dex',[],1,100),conflicts:spotCustodySummary([row,{...row,balance_gns:'2'}]).value};})()`);
assert.match(spotSummaryFixture.cex,/50 USDT/);assert.match(spotSummaryFixture.cex,/7 USDT/);assert.match(spotSummaryFixture.cex,/11 EUR/);assert.doesNotMatch(spotSummaryFixture.cex,/99,999|18 USDT/);assert.match(spotSummaryFixture.cex,/Global market observations/);
assert.match(spotSummaryFixture.dex,/\$123/);assert.doesNotMatch(spotSummaryFixture.dex,/99,999|\$246/);assert.match(spotSummaryFixture.dex,/1\/1 identified pools read/);assert.doesNotMatch(spotSummaryFixture.missing,/\$0/);assert.equal(spotSummaryFixture.conflicts,null);
const vaultSummaryFixture=run(`(()=>{const r={price:2,cash:90,lp_claims:100,capital:120,net:-10,epochNet:-20,evolvingNet:12,cashRatio:90,collateralization_pct:83.333333,evolvingRatio:110},s={...r,price:1,cash:120,net:20,epochNet:24,evolvingNet:-12,cashRatio:120,collateralization_pct:120,evolvingRatio:90};return {cash:vaultSummaryMetrics([r,s],'current'),epoch:vaultSummaryMetrics([r,s],'epoch'),evolving:vaultSummaryMetrics([r,s],'evolving'),missing:vaultSummaryMetrics([r,{...s,evolvingNet:null,evolvingRatio:null}],'evolving'),empty:vaultSummaryMetrics([],'evolving')};})()`);
assert.equal(vaultSummaryFixture.cash.capital,300);assert.equal(vaultSummaryFixture.cash.surplus,20);assert.equal(vaultSummaryFixture.cash.shortfall,20);assert.equal(vaultSummaryFixture.cash.ratio,100);
assert.equal(vaultSummaryFixture.epoch.capital,360);assert.equal(vaultSummaryFixture.epoch.surplus,24);assert.equal(vaultSummaryFixture.epoch.shortfall,40);
assert.equal(vaultSummaryFixture.evolving.surplus,24);assert.equal(vaultSummaryFixture.evolving.shortfall,12);assert.equal(vaultSummaryFixture.evolving.under,1);assert.equal(vaultSummaryFixture.missing.ratio,null);assert.equal(vaultSummaryFixture.missing.surplus,null);assert.equal(vaultSummaryFixture.missing.observed,1);assert.equal(vaultSummaryFixture.empty.capital,null);
const vaultSummaryHTML=run('vaults("overview")');assert.ok(vaultSummaryHTML.indexOf('Physical collateral')<vaultSummaryHTML.indexOf('Network / vault'));assert.doesNotMatch(vaultSummaryHTML,/<h2>Vault accounting reconciliation<\/h2>/);assert.match(vaultSummaryHTML,/<h2>Staked vault capital history<\/h2>/);assert.doesNotMatch(vaultSummaryHTML,/<h2>Staked vault capital<\/h2>/);const accountingHTML=run('vaults("accounting")');assert.ok(accountingHTML.indexOf('Evolving aggregate coverage')<accountingHTML.indexOf('Vault accounting reconciliation'));
assert.match(run('liveVaultPanel("overview")'),/Coverage flags/);
assert.match(run(`vaultCashSignalCell({cashRatio:102.29,cash:35503.39,capital:62492.84,evolvingRatio:55.54})`),/LP claims covered; cash below capital/);
assert.match(run(`vaultCashSignalCell({cashRatio:98.04,cash:2434317,capital:2482879,evolvingRatio:100.18})`),/Cash below LP claims/);
const sameCashFlag=run(`vaultCashSignalCell({cashRatio:98.02,cash:2430900,lp_claims:2480000,capital:2480000,evolvingRatio:100.16})`);
assert.match(sameCashFlag,/Cash below LP claims and capital/);assert.doesNotMatch(sameCashFlag,/Cash below capital|class="negative/);
assert.match(run('liveVaultPanel("overview")'),/Share conversion and coverage comparison/);
assert.match(run(`vaultCashSignalCell({cashRatio:null,cash:null,capital:null,evolvingRatio:null})`),/Coverage incomplete/);
assert.match(run(`vaultCashSignalCell({cashRatio:101,cash:101,capital:100,evolvingRatio:101})`),/No cash coverage flag/);
const holdingsFixture=run(`(()=>{const state=a(),old=state.gns_distribution,at=data.observed_at,choice=distributionHistoryChoice,unit=distributionHistoryUnit,p=distributionPeriod;try{
 data.observed_at='2026-12-08T10:00:00Z';distributionHistoryChoice='identified_holdings';distributionHistoryUnit='gns';distributionPeriod='all';
 const entry=(day,gns,coverage_key='same',price_usd=1)=>({day,observed_at:day+'T09:00:00Z',price_usd,totals:{identified_holdings:{gns,coverage_key}}});
 const d={observed_at:data.observed_at,identified_holdings:{gns:'120',coverage_key:'same',complete_identified:true,read_count:3,expected_count:3},history:[entry('2026-12-06','100'),entry('2026-12-07','110'),entry('2026-12-07','999999999','other'),entry('2026-12-09','999999999')]};state.gns_distribution=d;
 const complete=overviewHoldingsHistory('all');distributionHistoryUnit='usd';const usdChart=overviewHoldingsHistory('all');distributionHistoryUnit='gns';d.identified_holdings={...d.identified_holdings,coverage_key:null,complete_identified:false,read_count:2};const partial=overviewHoldingsHistory();d.identified_holdings={...d.identified_holdings,coverage_key:'same',complete_identified:true,read_count:3};d.history=[entry('2026-12-06','100')];const single=overviewHoldingsHistory('all');return {complete,usdChart,partial,single};
 }finally{state.gns_distribution=old;data.observed_at=at;distributionHistoryChoice=choice;distributionHistoryUnit=unit;distributionPeriod=p;}})()`);
assert.match(holdingsFixture.complete,/<h2>Total identified GNS holdings history \(GNS\)<\/h2>/);assert.match(holdingsFixture.complete,/2 daily observations/);assert.doesNotMatch(holdingsFixture.complete,/999,999,999/);assert.match(holdingsFixture.usdChart,/<h2>Total identified GNS holdings history \(USD\)<\/h2>/);assert.match(holdingsFixture.partial,/Partial observed balance/);assert.match(holdingsFixture.partial,/2 \/ 3/);assert.doesNotMatch(holdingsFixture.partial,/class="trend/);assert.match(holdingsFixture.single,/at least two are required/);assert.doesNotMatch(holdingsFixture.single,/class="trend/);


assert.equal(run(`JSON.stringify(custodyPercentChanges([{day:'2026-12-06',observed_at:'2026-12-06T10:00:00Z',totals:{staking:{coverage_key:'a',gns:'100'}}},{day:'2026-11-30',observed_at:'2026-11-30T10:00:00Z',totals:{staking:{coverage_key:'b',gns:'50'}}},{day:'2026-11-07',observed_at:'2026-11-07T10:00:00Z',totals:{staking:{coverage_key:'a',gns:'0'}}}], 'totals','staking',{coverage_key:'a',gns:'120'},'2026-12-07T10:00:00Z'))`),'[20,null,null,null]');
assert.equal(run(`(()=>{const token=addressKey(data.chains.find(c=>c.chain==='arbitrum').token),counter='0x'+'1'.repeat(40),row={chain:'arbitrum',wallet:'0x467fa8933ec756a52b84bdcdd538b581450ba91f',transaction:'0x'+'a'.repeat(64),incoming:[{token,units:'100'}],outgoing:[{token:counter,units:'20'}],swap_events:[{category:'swap',pool_verification:{status:'verified_pool',token0:token,token1:counter}}],pool_amount_comparison:{status:'amounts_match'}};const sale={...row,transaction:'0x'+'b'.repeat(64),incoming:row.outgoing,outgoing:row.incoming};return JSON.stringify(protocolGnsTrades([row,row,sale,{...row,transaction:'0x'+'c'.repeat(64),pool_amount_comparison:{status:'amounts_differ'}},{...row,transaction:'0x'+'d'.repeat(64),wallet:counter}]).map(x=>x.side));})()`),'["Buy","Sell"]');
console.log('Visible supply charts, overview-only holdings history, exact-period percentage changes, and matched protocol GNS trades passed.');
assert.equal(run(`protocolGnsTradeRaw('1E-18').toString()`),'1');
assert.equal(run(`protocolGnsTradeRaw('1E-19')`),null);
assert.equal(run(`(()=>{const h=protocolGnsTradeHistory([{chain:'arbitrum',transaction:'a',day:'2026-12-01',side:'Buy',gns:'100.000000000000000001'},{chain:'arbitrum',transaction:'b',day:'2026-12-03',side:'Sell',gns:'40'},{chain:'base',transaction:'c',day:'2026-12-03',side:'Buy',gns:'1E-18'},{chain:'base',transaction:'d',day:'2026-12-03',side:'Buy',gns:'10'},{chain:'base',transaction:'d',day:'2026-12-03',side:'Sell',gns:'10'},{chain:'base',transaction:'e',day:'2026-02-30',side:'Buy',gns:'10'}]);return JSON.stringify([h.net.toString(),h.count,h.excluded,h.rows.map(x=>x.day),h.rows.at(-1).cumulative.toString()]);})()`),'["60000000000000000002",3,3,["2026-12-01","2026-12-03"],"60000000000000000002"]');
assert.match(run(`protocolGnsTradeHistoryPanel([{chain:'arbitrum',transaction:'a',day:'2026-12-01',side:'Sell',gns:'20'}])`),/Cumulative observed net GNS acquired/);
assert.doesNotMatch(run(`protocolGnsTradeHistoryPanel([{chain:'arbitrum',transaction:'a',day:'2026-12-01',side:'Sell',gns:'20'}])`),/Observed daily net GNS traded/);
console.log('Protocol GNS trade totals, signed net, date gaps, exact token arithmetic and ambiguous transaction exclusion passed.');
assert.deepEqual(JSON.parse(run(`(()=>{const token='0xaf88d065e77c8cc2239327c5edb3a432268e5831',wallet='0x467fa8933ec756a52b84bdcdd538b581450ba91f',row={chain:'arbitrum',wallet,day:'2026-12-07',side:'Buy',gns:'100.000000000000000001',counter:{token,units:'1000.123456'},transaction:'a'},sale={...row,transaction:'b',day:'2026-12-08',side:'Sell',gns:'40',counter:{token,units:'200.000001'}},other={...row,transaction:'c',counter:{token:'0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9',units:'1'}},invalid={...row,transaction:'d',counter:{token:'0x'+'9'.repeat(40),units:'1000'}};const h=protocolGnsWalletFlows([row,sale,other,invalid],'week'),usdc=h.rows.find(r=>r.token===token);return JSON.stringify({count:h.count,excluded:h.excluded,rows:h.rows.length,bought:h.bought.toString(),sold:h.sold.toString(),net:signedWalletRawUnits(usdc.counterIn-usdc.counterOut,36).replace(/0+$/,'')})})()`)),{count:3,excluded:1,rows:2,bought:'200000000000000000002',sold:'40000000000000000000',net:'-800.123455'});
assert.match(run(`walletGnsCashFlowPanel([],'day','UTC day')`),/Missing evidence is not zero activity/);



run(`data=validate(JSON.parse(JSON.stringify(snapshot))); tierAsset='BTC'; venueFilter='all'; executionBasis='open'; data.benchmarks=[]; a().opening_cost_tiers={rows:[{venue:'lighter',asset:'BTC',notional_usd:1000,mean_open_bps:.315,as_of:data.observed_at}]}; a().execution_spread={rows:[],status:'Tier tool query rejected'}; a().execution_fees={rows:[{venue:'lighter',asset:'BTC',mean_fee_bps:0,as_of:data.observed_at}]}`);
assert.match(run('sizeTiers()'),/indicative; separate fee window/);
assert.match(run('sizeTiers()'),/Source taker fee/);
assert.equal(run('executionMatrixRows("fee").length'),0);
run(`a().execution_fees.rows[0].as_of='2000-01-01'`);
assert.doesNotMatch(run('sizeTiers()'),/indicative; separate fee window/);
run(`data.benchmarks=[{id:'perp-execution-quality:BTC',unit:'bps',stale:false,as_of:data.observed_at,rows:[{slug:'lighter',venue:'Lighter',mean:.2,value:.2,success_pct:100}]}]`);
assert.equal(run('executionMatrixRows("spread")[0].size'),100000);
assert.equal(run('executionMatrixRows("spread")[0].rate'),.2);
assert.equal(run('executionMatrixRows("fee").length'),0);
// Legacy NFT exposure is separate from effective supply; missing and zero are distinct.
assert.match(run(`(()=>{delete a().legacy_nfts;return legacyNftPanel()})()`),/Not collected/);
run(`a().legacy_nfts={status:'retirement_custody_only',remaining_budget_ceiling_gns:12345,retirement_custody_count:0,identified_unretired_gns:null,rows:[{tier:'Bronze',original_cap:500,gns_per_nft:800,retirement_custody:0}]}`);
assert.match(run('legacyNftPanel()'),/Retirement custody observed/);
assert.match(run('legacyNftPanel()'),/12,345/);
assert.match(run('legacyNftPanel()'),/Not part of effective GNS supply/);
assert.match(run('supplyPage("legacy")'),/Legacy token &amp; NFT conversion exposure/);
assert.equal(run('relativeScale'), 'log');
assert.equal(run('rankingScale'), 'log');
assert.equal(run('marketHistoryScale'), 'log');
assert.match(run(`comparisonBars([['A',1],['B',100],['Zero',0],['Missing',null]],fmt,'log')`),/Logarithmic value axis/);
assert.match(run(`comparisonBars([['A',1],['B',100]],fmt,'linear')`),/width:1%/);
assert.doesNotMatch(run(`comparisonBars([['A',null],['B',0]],fmt,'log')`),/width:NaN|width:Infinity/);
assert.match(run(`comparisonChart('Daily',[['2026-12-01',10],['2026-12-02',0]],[], 'Gains','Peer')`),/Logarithmic y-axis/);
assert.match(run(`comparisonChart('Daily',[['2026-12-01',10],['2026-12-02',0]],[], 'Gains','Peer','DefiLlama',usd,compact,'linear')`),/Linear y-axis/);
assert.match(run('relativeValuation()'),/id="relativeScale"/);
assert.match(run('marketHistory()'),/id="marketHistoryScale"/);
assert.match(run('marketHistoryMetric="revenue";marketHistory()'),/Daily revenue comparison/);
assert.match(run('marketHistoryMetric="capture";marketHistory()'),/Daily revenue as % of reported fees/);
assert.match(run('gainsHistoryMetric="ocb";historyCharts()'),/Daily volume \(OpenChainBench\)/);
run('marketHistoryMetric="fees";gainsHistoryMetric="fees"');
run('delete a().legacy_nfts');
assert.equal(run('scenarioScale'),'log');
assert.match(run(`scenarioPriceBars([['A',1],['B',100]],'log')`),/Logarithmic price axis/);
assert.match(run(`scenarioPriceBars([['A',1],['B',100]],'linear')`),/width:1%/);
assert.equal(run(`executionScheduleEstimate({slug:'hyperliquid',rate:4.7244,stamp:'2026-12-07T18:37:00Z'}).spread.toFixed(4)`),'0.2244');
assert.equal(run(`executionScheduleEstimate({slug:'hyperliquid',rate:4.4,stamp:'2026-12-07T18:37:00Z'})`),null);
assert.equal(run(`executionScheduleEstimate({slug:'other',rate:5})`),null);
run(`data=validate(JSON.parse(JSON.stringify(snapshot))); data.observed_at='2026-12-07T18:37:00Z';data.completed_at=data.observed_at;data.benchmarks=[];tierAsset='BTC';venueFilter='all';a().execution_spread={rows:[],status:'Tier tool query rejected'};a().execution_fees={rows:[]};a().opening_cost_tiers={rows:[{venue:'dydx',asset:'BTC',notional_usd:1000,mean_open_bps:7.7941,as_of:data.observed_at},{venue:'lighter',asset:'BTC',notional_usd:1000,mean_open_bps:.315,as_of:data.observed_at},{venue:'gmx',asset:'BTC',notional_usd:1000,mean_open_bps:6,as_of:data.observed_at},{venue:'binance',asset:'BTC',notional_usd:10000,mean_open_bps:5.25,as_of:data.observed_at}]};executionBasis='open'`);
assert.equal(run(`executionScheduleEstimate({slug:'dydx',rate:7.7941,stamp:data.observed_at}).spread.toFixed(4)`),'2.7941');
assert.equal(run(`executionScheduleEstimate({slug:'dydx',rate:7.7941,stamp:'2027-02-01T00:00:00Z'})`),null);
assert.match(run('sizeTiers()'),/Reference taker fee/);
assert.match(run('sizeTiers()'),/2.7941 bps/);
assert.equal(run('executionMatrixRows("fee").length'),0);
assert.equal(run('executionMatrixRows("spread").length'),0);
assert.equal(run('executionMatrixRows("reference_fee").length'),3);
assert.equal(run(`executionMatrixRows('reference_fee').find(x=>x.slug==='lighter').rate`),0);
run(`executionBasis='estimated_spread'`);
assert.match(run('sizeTiers()'),/≈ /);
assert.match(run('sizeTiers()'),/Not ranked/);
assert.doesNotMatch(run('sizeTiers()'),/execution-best/);
assert.equal(run('executionHistoryPanel()'),'');
assert.equal(run('executionComparisonPanel()'),'');
run(`a().execution_fees.rows=[{venue:'dydx',asset:'BTC',mean_fee_bps:4,as_of:data.observed_at}]`);
assert.equal(run(`executionMatrixRows('reference_fee').find(x=>x.slug==='dydx').rate`),4);
run(`a().execution_fees.rows[0].mean_fee_bps=8`);
assert.equal(run(`executionMatrixRows('estimated_spread').some(x=>x.slug==='dydx')`),false);
console.log('Independent fee fallback, stale exclusion, $100k REST scope and multi-venue estimates passed.');
// Receipt-matched sends are displayed in token units, not classified as OC recovery.
run(`data=validate(JSON.parse(JSON.stringify(snapshot)));ocHistoryPeriod='all';a().collateral_send_history={status:'observed',controllers:2,controllers_with_history:1,matched_transactions:2,excluded_transactions:1,ambiguous_transactions:1,invalid_send_rows:0,omitted_rows:3,controllers_unknown_omission:0,rows:[]};const testVault={chain:'base',vault:'Test vault',contract:'https://example.test/address/0x'+'a'.repeat(40),asset:'0x'+'b'.repeat(40),asset_decimals:6,asset_symbol:'USDC'};data.vaults.push(testVault);a().collateral_send_history.rows=[{chain:'base',address:'0x'+'a'.repeat(40),asset:'0x'+'b'.repeat(40),day:data.observed_at.slice(0,10),assets_raw:'123456789012345678901',count:2}]`);
assert.match(run('collateralSendHistoryContent()'),/123,456,789,012,345\.678901 USDC/);
assert.match(run('collateralSendHistoryContent()'),/OC purpose unverified/);
assert.match(run('collateralSendHistoryContent()'),/3 reported omitted rows/);
assert.match(run('timelockView="collateral";timelocks()'),/Historical matched collateral sends/);
assert.match(run('collateralSendHistoryContent()'),/matched sends/);
run(`a().collateral_send_history.recipient_rows=[{...a().collateral_send_history.rows[0],recipient:'0x'+'c'.repeat(40)}]`);
assert.match(run('collateralSendHistoryContent()'),/Matched send recipients \(1\/1 daily vault\/asset rows reconciled\)/);
run('a().collateral_send_history.recipient_rows[0].count=1');
assert.match(run('collateralSendHistoryContent()'),/Matched send recipients \(0\/1 daily vault\/asset rows reconciled\)/);
run('delete a().collateral_send_history.recipient_rows');
run(`a().governance_lifecycle_daily={status:'observed',rows:[{chain:'base',kind:'executed',day:data.observed_at.slice(0,10),count:2}],exported_rows:2,omitted_rows:0,conflicting_events:0}`);
assert.match(run('governanceDailyPanel()'),/executed calls/);
assert.match(run('governanceDailyPanel()'),/Missing days are not zero/);
run('delete a().governance_lifecycle_daily');
run('a().collateral_send_history.rows.push({...a().collateral_send_history.rows[0]})');
assert.match(run('collateralSendHistoryContent()'),/1 duplicate daily keys excluded/);
assert.doesNotMatch(run('collateralSendHistoryContent()'),/123,456,789,012,345/);
run('delete a().collateral_send_history');assert.match(run('collateralSendHistoryContent()'),/Not collected yet/);
console.log('Historical matched collateral sends, exact amounts, ambiguous coverage and legacy publication passed.');
run(`a().stock_backfill={retained_recovered_days:1,candidate_days:2,attempted_days:2,recovered_days:['2026-12-01'],failed_days:['2026-12-02']}`);
assert.match(run('stockBackfillPanel()'),/2026-12-01/);
assert.match(run('stockBackfillPanel()'),/2026-12-02/);
run('delete a().stock_backfill');assert.match(run('stockBackfillPanel()'),/not collected/);


// Release and payload diagnostics survive older snapshots.
run(`delete a().legacy_nfts`);
assert.match(run('supplyPage("legacy")'),/NFT payload missing: refresh Monitor/);
assert.ok(run('supplyPage("legacy")').includes('Dashboard v'+require('../version.json').dashboard_version));
assert.match(run('supplyPage("legacy")'),/Supply if fully converted/);
assert.doesNotMatch(run('supplyPage()'),/Effective supply including GFARM2 exposure/);
run(`a().legacy_nfts={status:'incomplete',errors:[{chain:'ethereum',method:'snapshot pin',reason:'missing_or_stale_pin'}],rows:[{tier:'Bronze',backing_issues:['missing_count']}]}`);
assert.match(run('legacyNftPanel()'),/NFT payload present/);
assert.match(run('legacyNftPanel()'),/missing_or_stale_pin/);
assert.match(run('legacyNftPanel()'),/missing_count/);
run(`a().legacy_nfts={rows:[{tier:'Silver',count_backing_matched:true,identified_unretired_nfts:213,identified_unretired_gns:255600},{tier:'Bronze',ethereum_pos_escrow:479,polygon_supply:478}]}`);
assert.match(run('legacyNftPanel()'),/Matched-tier NFT equivalent/);
assert.match(run('legacyNftPanel()'),/255,600/);
assert.match(run('legacyNftPanel()'),/1 \/ 5 tiers/);
assert.match(run('legacyNftPanel()'),/PoS escrow minus Polygon/);
run(`a().legacy_nfts.redemption_events={coverage_blocks:250000,requested_blocks:1000000,coverage_pct:25,next_gap:[136826855,137576854],backfill_chunk_budget:4,verified_nfts_by_tier:{Silver:12}}`);
assert.match(run('legacyNftPanel()'),/Anchor-to-snapshot coverage/);
assert.match(run('legacyNftPanel()'),/25%/);
assert.match(run('legacyNftPanel()'),/Redemption coverage by tier/);
assert.match(run('legacyNftPanel()'),/136,826,855/);
run(`a().legacy_nfts.remaining_budget_ceiling_gns=1884100;a().legacy_nfts.theoretical_ceiling_supply_gns=25620587.77;a().legacy_nfts.retirement_custody_full_rate_gns=1475900;a().legacy_nfts.redemption_events.retirement_identity_reconciliation=[{tier:'Bronze',custody_count:152,receipt_count:2,custody_receipt_overlap:1,custody_without_receipt_ids:['861'],receipt_outside_custody_ids:['862']}]`);
assert.match(run('supplyPage("legacy")'),/Combined retirement inventory unavailable or incomplete/);
assert.match(run('supplyPage("legacy")'),/25,620,587.77/);
assert.match(run('legacyNftPanel()'),/1,475,900/);
assert.match(run('legacyNftPanel()'),/Custody IDs without verified receipt/);
assert.match(run('legacyNftPanel()'),/861/);
run(`a().legacy_nfts.rows[0].sink_custody=[{chain:'arbitrum',balance:1,token_ids:['99999']}];a().legacy_nfts.rows[0].identity={counterpart_owners:[{chain:'polygon',route:'Ethereum escrow → Polygon',owners:[{token_id:'88888',owner:null}]}]}`);
assert.match(run('legacyNftPanel()'),/99999/);
assert.match(run('legacyNftPanel()'),/88888/);
assert.match(run('legacyNftPanel()'),/No exposure deduction/);
run(`a().legacy_nfts.historical_identity={status:'partial',observed_at:'2026-01-01T00:00:00Z',cached_reads:1234,new_rpc_reads:100,pins:{arbitrum:{block:98765}},rows:[{tier:'Bronze',identity:{status:'unavailable',retirement_ids:['654321']}}]}`);
assert.match(run('legacyNftPanel()'),/Resumable historical NFT identities/);
assert.match(run('legacyNftPanel()'),/1,234 cached reads/);
assert.match(run('legacyNftPanel()'),/654321/);
assert.match(run('legacyNftPanel()'),/Historical ownership only, never current exposure/);
run(`a().legacy_nfts.history_backfill={retained_recovered_days:3}`);
assert.match(run('legacyNftPanel()'),/3 recovered archive days/);
assert.match(run('legacyNftPanel()'),/Receipt-verified NFTs at observation/);
assert.match(run('legacyNftPanel()'),/Missing days are not reconstructed/);





// The governance-fee overview retains precise sort keys without adding disclosure elements.
assert.deepEqual(JSON.parse(run(`(()=>{const cell={children:[],colSpan:1,textContent:'13,930.081234',dataset:{}},headers=[{textContent:'Pending units'}],panel={querySelector:()=>({textContent:'Governance fees by collateral'})},table={querySelectorAll:s=>s==='thead th'?headers:[{cells:[cell]}],closest:()=>panel},root={querySelectorAll:()=>[table]};compactQuantityCells(root);return JSON.stringify([cell.textContent,cell.title,cell.dataset.displayPrecision,cell.children.length]);})()`)),['13.93K','Full displayed precision: 13,930.081234','13,930.081234',0]);
assert.deepEqual(JSON.parse(run(`(()=>{const cell={children:[],colSpan:1,textContent:'35,835.407690',dataset:{}},headers=[{textContent:'Contract supply (GFARM2)'}],table={querySelectorAll:s=>s==='thead th'?headers:[{cells:[cell]}]},root={querySelectorAll:()=>[table]};compactQuantityCells(root);return JSON.stringify([cell.textContent,cell.title,cell.dataset.displayPrecision,cell.children.length]);})()`)),['35.84K','Full displayed precision: 35,835.407690','35,835.407690',0]);
assert.doesNotMatch(gfHTML,/&amp;amp;/);
assert.match(run(`dexExecutionPrices([{chain:'base',venue:'Uniswap',pair:'GNS/USDC',quote_currency:'USDC',block:1,notional_quotes:[{quote_target:1000,quote_units:'1000',buy_status:'simulated',buy_gns:'5000',sell_status:'unavailable',sell_gns:'999999999'}]}])`),/0\.2/);
assert.doesNotMatch(run(`dexExecutionPrices([{chain:'base',venue:'Uniswap',pair:'GNS/USDC',quote_currency:'USDC',notional_quotes:[{quote_target:1000,quote_units:'1000',sell_status:'unavailable',sell_gns:'999999999'}]}])`),/999,999,999/);
assert.match(run(`dexPositionRanges([{chain:'base',dex:'Uniswap V3',id:'1',tokens:[{native_gns:true},{symbol:'USDC'}],price_range:{lower_quote_per_gns:'0.1',upper_quote_per_gns:'0.3',spot_quote_per_gns:'0.2',quote_price_usd:'1',range_status:'in_range'}}])`),/In range/);
assert.match(run(`dexPositionRanges([{chain:'base',dex:'Uniswap V3',id:'1',tokens:[{native_gns:true}]}])`),/Not collected/);
const fullLP=run(`dexPositionRanges([{chain:'base',dex:'Uniswap V3',id:'1',tokens:[{native_gns:true},{symbol:'USDC'}],price_range:{tick_lower:-887220,tick_upper:887220,lower_quote_per_gns:'2.954e-27',upper_quote_per_gns:'338492131855223783697272027725896695719848892805316',spot_quote_per_gns:'0.162249',quote_price_usd:'1',range_status:'in_range'}}])`);
assert.match(fullLP,/<td[^>]*>Full range<\/td>/);assert.match(fullLP,/338492131855223783697272027725896695719848892805316/);assert.doesNotMatch(fullLP,/338,492,131,855/);
assert.equal(run(`lpPriceText(1e-20,true)`),'$1.000e-20');assert.equal(run(`lpFullRange({tick_lower:-69000,tick_upper:69000})`),false);
const operating=run('operatingHistoryPanel()');assert.match(operating,/class="dashboard-filter-row"/);assert.match(operating,/<label for="operatingPeriod">Period<\/label>/);assert.match(operating,/<label for="operatingSeries">Series<\/label>/);
assert.ok(run('delistingWatch()').indexOf('Binance on-chain GNS movements')<run('delistingWatch()').indexOf('Delisting trends · Binance'));
assert.match(run(`(()=>{const d=a().gns_distribution,old=d.trader_staking;d.trader_staking=[];try{return openPnlPanel()}finally{d.trader_staking=old}})()`),/Open PnL estimates are not included/);
assert.doesNotMatch(run(`(()=>{const d=a().gns_distribution,old=d.trader_staking;d.trader_staking=[];try{return openPnlPanel()}finally{d.trader_staking=old}})()`),/Top open PnL gainers/);

// Pool-wide bands preserve empty intervals, native units and selected pool failures.
run(`selectedChain='all'; distributionView='dex'; a().gns_distribution.dex_liquidity_ranges={rows:[{chain:'base',address:'0xpool',pair:'GNS/USDC',venue:'Uniswap',status:'observed_window',spot_quote_per_gns:'0.2',quote_price_usd:'1',quote_price_timestamp:1000,timestamp:1000,quote_currency:'USDC',block:1,initialized_ticks_read:2,bands:[{lower_quote_per_gns:'0.1',upper_quote_per_gns:'0.15',liquidity_raw:'0',gns_in_band:'0',quote_in_band:'0'},{lower_quote_per_gns:'0.15',upper_quote_per_gns:'0.25',liquidity_raw:'100',gns_in_band:'10',quote_in_band:'2'},{lower_quote_per_gns:'0.25',upper_quote_per_gns:'0.3',liquidity_raw:'0',gns_in_band:'0',quote_in_band:'0'}]},{chain:'polygon',address:'0xother',status:'read_or_validation_failed',bands:[]}]};poolLiquidityChoice='base/0xpool';poolLiquidityZoom='full'`);
assert.match(run('dexPoolLiquidity()'),/pool-liquidity-chart/);
assert.match(run('dexPoolLiquidity()'),/Spot \$0\.2/);
assert.match(run('dexPoolLiquidity()'),/height="0"/);
assert.match(run('renderPage("distribution")'),/Pool-wide liquidity by price/);
// A flat, measured window is displayed as many bins, without inventing
// initialized ticks or multiplying its inventory. Preserve true boundaries.
const split=run(`liquidityDisplayBins([{lo:0.1,hi:0.4,l:100,gns_in_band:'10',quote_in_band:'2'}],0.2,40)`);
assert.equal(split.length,40);assert.ok(split.every(r=>r.l===100));
assert.ok(Math.abs(split.reduce((s,r)=>s+r.gns,0)-10)<1e-10);
assert.ok(Math.abs(split.reduce((s,r)=>s+r.quote,0)-2)<1e-10);
assert.ok(split.every(r=>r.hi<=0.2?r.gns===0:r.quote===0));
assert.ok(split.some(r=>r.hi===0.2));
const irregular=run(`liquidityDisplayBins([{lo:0.1,hi:0.17,l:0,gns_in_band:0,quote_in_band:0},{lo:0.17,hi:0.4,l:123,gns_in_band:8,quote_in_band:3}],0.23,80)`);
assert.ok(irregular.length>=80&&irregular.some(r=>r.hi===0.17&&r.l===0)&&irregular.some(r=>r.lo===0.17&&r.l===123));
assert.ok(irregular.filter(r=>r.l===0).every(r=>r.gns===0&&r.quote===0));
assert.equal(run(`liquidityDisplayBins([{lo:0.1,hi:0.4,l:100,quote_in_band:0}],0.2,20)[0].gns`),null);
const flatHTML=run(`(()=>{const r=a().gns_distribution.dex_liquidity_ranges.rows[0],old={...r};try{r.bands=[{lower_quote_per_gns:'0.1',upper_quote_per_gns:'0.4',liquidity_raw:'100',gns_in_band:'10',quote_in_band:'2'}];r.initialized_ticks_read=0;poolLiquidityDetail='80';return dexPoolLiquidity()}finally{Object.assign(r,old);poolLiquidityDetail='40'}})()`);
assert.match(flatHTML,/No initialized ticks inside this window/);assert.match(flatHTML,/80 display intervals/);assert.equal(count(flatHTML,/<rect class="liquidity-(?:gns|quote)"/g),240);assert.equal(count(flatHTML,/<svg class="pool-liquidity-chart"/g),3);assert.match(flatHTML,/Cumulative asks &amp; bids/);assert.match(flatHTML,/GNS tokens/);
run(`poolLiquidityMetric='inventory'`);assert.match(run('dexPoolLiquidity()'),/Inventory shown in native units with matching USD marks/);run(`poolLiquidityMetric='active'`);
run(`poolLiquidityChoice='polygon/0xother'`);
assert.match(run('dexPoolLiquidity()'),/No validated curve/);
assert.doesNotMatch(run('dexPoolLiquidity()'),/pool-liquidity-chart/);
run(`poolLiquidityChoice='base/0xpool';a().gns_distribution.dex_liquidity_ranges.rows[0].bands[1].lower_quote_per_gns='0.16'`);
assert.doesNotMatch(run('dexPoolLiquidity()'),/pool-liquidity-chart/);
run(`a().gns_distribution.trader_staking=[{chain:'base',open_pnl_estimate:{status:'partial_returned_rows',observed_rows:3,included_rows:2,rows:[{pair:'BTC/USD',positions:2,gross_gains_usd:120,gross_losses_usd:-20,gross_net_usd:100}],top_gainers:[{pair:'BTC/USD',side:'long',gross_pnl_usd:120,notional_usd:1000}],top_losers:[{pair:'BTC/USD',side:'short',gross_pnl_usd:-20,notional_usd:200}],vaults:[]}}]`);
assert.match(run('openPnlPanel()'),/Top open PnL gainers/);
assert.match(run('openPnlPanel()'),/Top open PnL losers/);
assert.match(run('openPnlPanel()'),/2 \/ 3/);
assert.match(run('openPnlPanel()'),/−\$20/);
run(`Object.assign(a().gns_distribution.trader_staking[0].open_pnl_estimate.top_gainers[0],{collateral_index:1,collateral_units:'250.5',collateral_usd:250.5,collateral_symbol:'USDC',leverage:'4'})`);
const pnlDetail=run('openPnlPanel()');for(const h of ['Collateral asset','Collateral size','Collateral USD','Leverage','Position size','250.5','4×','USDC'])assert.ok(pnlDetail.includes(h),h);
const oldQuote=run(`dexExecutionPrices([{chain:'base',venue:'Uniswap',pair:'GNS/USDC',quote_currency:'USDC',notional_quotes:[{quote_target:1000,buy_status:'simulated',buy_gns:'5000'}]}])`);assert.match(oldQuote,/0\.2/);
const lb=run(`joeLiquidityChart({status:'observed_window',profile_kind:'liquidity_book',spot_quote_per_gns:'0.2',quote_price_usd:'1',bins:[{bin_id:1,price_quote_per_gns:'0.19',gns:'0',quote:'10'},{bin_id:2,price_quote_per_gns:'0.2',gns:'1',quote:'2',active:true},{bin_id:3,price_quote_per_gns:'0.21',gns:'0',quote:'0'}]})`);assert.match(lb,/Liquidity Book actual reserve bins/);assert.match(lb,/2 nonempty/);assert.match(lb,/height="0"/);
assert.match(run(`joeLiquidityChart({status:'observed_window',profile_kind:'liquidity_book',window_only:false,spot_quote_per_gns:'0.2',bins:[{bin_id:1,price_quote_per_gns:'0.01',gns:'0',quote:'10'},{bin_id:2,price_quote_per_gns:'0.2',gns:'0',quote:'0',active:true},{bin_id:3,price_quote_per_gns:'5',gns:'10',quote:'0'}]})`),/Total GNS reserves/);
const poolStatuses=run(`(()=>{const d=a().gns_distribution,old=d.dex_liquidity_ranges;try{d.dex_liquidity_ranges={rows:[{chain:'base',address:'0xpool',status:'observed_window',active_liquidity_raw:'0',bands:[{liquidity_raw:'0'}]}],excluded:[{chain:'arbitrum',address:'0xunsupported',venue:'traderjoe',reason:'unsupported_venue_or_chain'}]};return dexPoolProfiles().map(r=>dexPoolStatus(r))}finally{d.dex_liquidity_ranges=old}})()`);assert.ok(poolStatuses.includes('Unsupported pool interface'));assert.ok(poolStatuses.includes('Zero liquidity in scanned window'));

assert.equal(run(`validateLiveVolume({totalVolume:'12',totalTrades:2,updatedAt:1700000000000},'base',1700000000001).volume_usd`),12);
assert.equal(run(`validateLiveVolume({totalVolume:12,totalTrades:2,updatedAt:1700000000000},'base',1700010000000)`),null);
assert.equal(run(`validateLiveVolume({totalVolume:0,totalTrades:0,updatedAt:1700000000000},'base',1700000000001).volume_usd`),0);
assert.match(run('overviewVaultCoverage()'),/Refresh from contracts/);
console.log('Pool-wide price bands, failed windows, open PnL rankings and live volume validation passed.');
assert.strictEqual(run('compactQuantityValue("1,234.567891","GNS balance")'), '1.23K');
assert.strictEqual(run('compactQuantityValue("0.000123","GNS balance")'), null);
assert.strictEqual(run('compactQuantityValue("123.456789","GNS residual")'), null);
assert.strictEqual(run('compactQuantityValue("123.456789","GNS price")'), null);

// Cross-page valuation, explicit health marker and compact vault amounts.
run(`valuationPeriod='7d'; marketMetric='p_revenue'; marketCohort='all';`);
assert.equal(run(`overviewRevenueMultiple(gains(),'7d')`),run(`peerRankValue(gains(),'p_revenue','7d',7)`));
assert.match(run(`overview()`),/P \/ revenue · Week/);
run(`valuationPeriod='1d'`);assert.match(run(`overview()`),/P \/ revenue · Day/);
assert.match(run(`renderPage('markets')`),/<h1>Market benchmarks<button[^>]+data-page-health>/);
assert.match(run(`registeredMarketSummary()`),/Listed base assets/);
assert.match(run(`vaultAmount('2352882.801412252015999548','GNS')`),/2.35M GNS/);
assert.match(run(`vaultAmount('2352882.801412252015999548','GNS')`),/title="2352882.801412252015999548 GNS"/);
assert.match(run(`vaultAmount('-0.00000001','WETH',true)`),/−1.00e-8 WETH/);
assert.equal(run(`rawVaultNet({live:{claims:'1000',cash:'2345.67'}},'current')`),'1345.67');
assert.equal((run(`overviewVaultCoverage()`).match(/id="refreshLiveVaults"/g)||[]).length,1);
assert.doesNotMatch(run(`overviewVaultCoverage()`),/id="refreshVaultYield"/);
assert.match(run(`overviewVaultCoverage()`),/APY lookback:[\s\S]*id="refreshLiveVaults"/);
assert.match(run(`yieldPeriod='all';vaultYieldControls([])`),/id="refreshLiveVaults" >/);
assert.equal(run(`compactQuantityValue("$1,234,567.89","Total assets")`),"$1.23M");
assert.equal(run(`compactQuantityValue("12,345.678 USDC","Collateral balance")`),"12.35K USDC");
assert.equal(run(`compactQuantityValue("531465114","Pinned block")`),null);
run(`yieldPeriod='7d'`);

// Each sidebar entry has exactly one active target even for old bookmarked
// subroutes. No extra data route or hash rewriting is needed.
for(const [hash,active,title,tab,excluded] of [
 ['#treasury/liquidity','#treasury','Protocol-owned liquidity (POL)','data-treasury-view="liquidity" aria-pressed="true"','data-treasury-view="previous-team" aria-pressed="true"'],
 ['#treasury/previous-team','#treasury','Previous team costs','data-treasury-view="previous-team" aria-pressed="true"','data-treasury-view="liquidity" aria-pressed="true"'],
 ['#distribution/staking','#distribution','Staking','data-distribution-view="staking"','data-distribution-view="dex"'],
 ['#distribution/vault','#distribution','Staking','data-distribution-view="vault"','data-distribution-view="cex"'],
 ['#distribution/dex','#distribution','GNS markets','data-distribution-view="dex"','data-distribution-view="staking"'],
 ['#distribution/delisting','#distribution','Delisting Watch','data-distribution-view="capital-migration"','data-distribution-view="vault"'],
 ['#distribution/delisting-cex','#distribution','Delisting Watch','data-distribution-view="delisting-cex"','data-distribution-view="vault"'],
 ['#distribution/delisting-dex','#distribution','Delisting Watch','data-distribution-view="delisting-dex"','data-distribution-view="vault"'],
 ['#distribution/capital-migration','#distribution','Post-Delisting Capital Migration','data-distribution-view="capital-migration"','data-distribution-view="vault"'],
 ['#distribution/hourly','#distribution','GNS markets','data-distribution-view="all"','data-distribution-view="staking"']
]){
 ctx.testHash=hash;run('restoreViewHash(testHash)');const route=hash.split('/')[0].slice(1);
 assert.equal(run(`activeNavHash('${route}')`),active,hash);
 const html=run(`renderers['${route}']()`);assert.ok(html.includes('<h1>'+title+'</h1>'),hash);if(tab)assert.ok(html.includes(tab),hash);assert.ok(!html.includes(excluded),hash);
}
console.log('Separate Treasury/POL and Staking/markets navigation: old deep links, headings, tab groups and active sidebar state passed.');

})().catch(e=>{console.error(e);process.exitCode=1});

assert.deepEqual([...fs.readFileSync(path.join(__dirname,"../index.html"),"utf8").match(/<nav[^>]*>(.*?)<\/nav>/s)[1].matchAll(/href="#([^"]+)"/g)].map(m=>m[1]), ["overview","trading","markets","network-benchmarks","treasury","vaults","supply","distribution","timelocks","news","history","sources"]);

assert.ok(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8').includes('href="#history">On-chain history</a>'));
