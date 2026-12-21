const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.match(run('data={aggregates:{}};traderPnlPanel()'),/Awaiting OC funding review/);
ctx.fixture={aggregates:{trader_pnl_periods:{schema:1,periods:{'24h':{expected_vaults:4,oc_reviewed_vaults:2,oc_adjusted_priced_vaults:2,oc_adjusted_subtotal_usd:'125'},'7d':{expected_vaults:4,oc_reviewed_vaults:4,oc_adjusted_priced_vaults:4,oc_adjusted_subtotal_usd:'0'},'30d':{expected_vaults:4,oc_reviewed_vaults:0,oc_adjusted_priced_vaults:0,oc_adjusted_subtotal_usd:null}}}}};
const html=run('data=fixture;traderPnlPanel()');assert.match(html,/2\/4 vaults priced · partial subtotal/);assert.match(html,/4\/4 vaults priced · configured scope/);assert.match(html,/Awaiting OC funding review/);assert.match(html,/known team and treasury wallets/);assert.match(html,/125/);
console.log('Trader PnL settlement evidence: partial coverage, legitimate zero, missing data and explicit scope passed.');

ctx.fixture.aggregates.trader_pnl_periods.periods['24h'].rows=[{chain:'base',vault:'gUSDC',status:'counter_delta_observed',delta_units:'-25',current_mark_usd:'-25',elapsed_seconds:86400},{chain:'base',vault:'gWETH',status:'missing_matching_baseline',delta_units:null,current_mark_usd:null}];
const detail=run('data=fixture;traderPnlBreakdown()');assert.match(detail,/Base · gUSDC/);assert.match(detail,/−\$25/);assert.match(detail,/Missing matching baseline/);assert.match(detail,/not verified net trader profit/);assert.match(detail,/No observations available/);

assert.match(run('data=fixture;traderPnlPanel(true)'),/href="#trading\/settlements"/);
assert.doesNotMatch(run('traderPnlPanel()'),/href="#trading\/settlements"/);
assert.match(src,/researchDetails\('overview\/trading-detail','Trader settlement P&L & history',\(\)=>traderPnlPanel\(true,vp\)/);

ctx.fixture.observed_at='2026-12-09T12:00:00Z';
const boundary=Date.parse('2026-12-09T00:00:00Z')/1000;
ctx.fixture.aggregates.trader_pnl_periods.calendar_periods={};
for(const [period,key,label,seconds] of [['1d','24h','Day',86400],['7d','7d','Week',604800],['30d','30d','Month (30 days)',2592000],['365d','365d','Year (365 days)',31536000]]){
 const calendar=ctx.fixture.aggregates.trader_pnl_periods.calendar_periods;
 assert.match(run(`data=fixture;traderPnlPanel(true, '${period}')`),/Awaiting matching UTC boundary observations/);
 calendar[key]={expected_vaults:4,oc_reviewed_vaults:2,oc_adjusted_priced_vaults:2,oc_adjusted_subtotal_usd:'987',target_from_timestamp:boundary-seconds,target_to_timestamp:boundary};
 const selected=run(`traderPnlPanel(true, '${period}')`);
 assert.ok(selected.includes(label+' · adjusted settlement'));assert.match(selected,/987/);assert.match(selected,/Completed UTC-day windows/);assert.match(selected,/overview-selected-period/);
 calendar[key].target_to_timestamp-=86400;
 assert.match(run(`traderPnlPanel(true, '${period}')`),/Awaiting matching UTC boundary observations/);
}
assert.match(run("traderPnlPanel(true, 'all')"),/All recovered · adjusted settlement/);
ctx.fixture.aggregates.trader_pnl_periods.calendar_periods.all={scope:'earliest_common_recovered_boundary',expected_vaults:4,oc_reviewed_vaults:4,oc_adjusted_priced_vaults:4,oc_adjusted_subtotal_usd:'4321',target_from_timestamp:boundary-400*86400,target_to_timestamp:boundary};
assert.match(run("traderPnlPanel(true, 'all')"),/4,321|4\.32K/);
assert.match(run("traderPnlPanel(true, 'all')"),/not protocol inception/);
ctx.fixture.aggregates.trader_pnl_periods.calendar_periods.all.oc_adjusted_priced_vaults=3;
assert.doesNotMatch(run("traderPnlPanel(true, 'all')"),/4,321|4\.32K/);

assert.match(run('data=fixture;dailyTraderCounterPanel()'),/Historical counter data unavailable/);
ctx.fixture.aggregates.trader_pnl_periods.observed_at='2026-12-09T12:00:00Z';
ctx.fixture.aggregates.trader_pnl_periods.daily_history={schema:1,rows:[
 {day:'2026-12-08',expected_vaults:4,observed_vaults:4,oc_reviewed_vaults:4,oc_adjusted_priced_vaults:4,oc_adjusted_subtotal_usd:'-125',oc_adjusted_configured_scope_usd:'-125'},
 {day:'2026-12-07',expected_vaults:4,observed_vaults:3,oc_reviewed_vaults:3,oc_adjusted_priced_vaults:3,oc_adjusted_subtotal_usd:'987654',oc_adjusted_configured_scope_usd:'987654'},
 {day:'2026-12-06',expected_vaults:4,observed_vaults:4,oc_reviewed_vaults:4,oc_adjusted_priced_vaults:4,oc_adjusted_subtotal_usd:'0',oc_adjusted_configured_scope_usd:'0'},
 {day:'2026-12-09',expected_vaults:4,observed_vaults:4,oc_reviewed_vaults:4,oc_adjusted_priced_vaults:4,oc_adjusted_subtotal_usd:'99999',oc_adjusted_configured_scope_usd:'99999'}]};
let daily=run('data=fixture;dailyTraderCounterPanel()');assert.match(daily,/2 \/ 30/);assert.match(daily,/125/);assert.doesNotMatch(daily,/987654|987\.65K|99999|100K/);assert.match(daily,/funding-adjusted settlement proxy/);
ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows.push(ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows[0]);
assert.match(run('dailyTraderCounterPanel()'),/1 \/ 30/);

assert.match(run('data=fixture;dailyOpenPnlPanel()'),/Historical open P&L unavailable/);
ctx.fixture.aggregates.trader_pnl_periods.open_history={schema:1,rows:[
 {day:'2026-12-08',observed_at:'2026-12-08T22:00:00Z',expected_chains:4,observed_chains:4,returned_positions:12,priced_positions:12,gross_priced_subset_usd:'-125',gross_all_returned_usd:'-125'},
 {day:'2026-12-07',observed_at:'2026-12-07T22:00:00Z',expected_chains:4,observed_chains:3,returned_positions:12,priced_positions:12,gross_priced_subset_usd:'987654',gross_all_returned_usd:'987654'},
 {day:'2026-12-06',observed_at:'2026-12-06T22:00:00Z',expected_chains:4,observed_chains:4,returned_positions:0,priced_positions:0,gross_priced_subset_usd:'0',gross_all_returned_usd:'0'},
 {day:'2026-12-05',observed_at:'2026-12-05T22:00:00Z',expected_chains:4,observed_chains:4,returned_positions:10,priced_positions:9,gross_priced_subset_usd:'99999',gross_all_returned_usd:'99999'}]};
let openHistory=run('dailyOpenPnlPanel()');assert.match(openHistory,/2 \/ 30/);assert.match(openHistory,/125/);assert.doesNotMatch(openHistory,/987654|987\.65K|99999|100K/);assert.match(openHistory,/must not be summed across dates/);
ctx.fixture.aggregates.trader_pnl_periods.open_history.rows.push(ctx.fixture.aggregates.trader_pnl_periods.open_history.rows[0]);
assert.match(run('dailyOpenPnlPanel()'),/1 \/ 30/);
console.log('Open PnL history: signed values, valid zero, partial network and position coverage, duplicate dates passed.');

assert.match(run('data=fixture;traderRealizedPnlHistoryPreviewPanel()'),/Recent trader realized P&amp;L history/);assert.match(run('traderRealizedPnlHistoryPreviewPanel()'),/1 \/ 30/);assert.match(run("traderRealizedPnlHistoryPreviewPanel('trading')"),/Chain selection does not apply/);assert.match(src,/traderRealizedPnlHistoryPreviewPanel\('trading'\)/);assert.match(run('overview.toString()'),/\$\{traderRealizedPnlHistoryPreviewPanel\('overview'\)\}/);assert.doesNotMatch(run('overview.toString()'),/traderPnlPanel\(true,vp\)\+traderRealizedPnlHistoryPreviewPanel/);

assert.match(run('traderRealizedPnlHistoryPreviewPanel()'),/Latest fully priced day/);
assert.match(run('traderRealizedPnlHistoryPreviewPanel()'),/pnl-zero-line/);
assert.match(run('traderRealizedPnlHistoryPreviewPanel()'),/pnl-gap/);
assert.match(run('traderRealizedPnlHistoryPreviewPanel()'),/pnl-zero/);
assert.match(run('dailyTraderCounterPanel()'),/Daily settlement coverage/);
assert.match(run(`signedDailyFlowChart('Test',[{day:'2026-12-01',value:-25},{day:'2026-12-02',value:15},{day:'2026-12-03',value:null}])`),/pnl-flow negative.*pnl-flow positive.*pnl-gap/);
assert.equal(run(`traderDailyStatusLabel({expected:2,value:null,statusCounts:{missing_matching_baseline:1,counter_delta_priced:1}})`),'Missing baseline · 1');
assert.equal(run(`traderDailyStatusLabel({expected:2,value:null,statusCounts:{missing_matching_baseline:3}})`),'Detailed reasons unavailable');

ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows=[
 {day:'2026-12-08',expected_vaults:10,observed_vaults:10,priced_vaults:10,configured_scope_counter_change_end_mark_usd:'48259.75'}];
const oldDaily=run('dailyTraderCounterPanel()');
assert.match(oldDaily,/10\/10 vault counter changes observed/);
assert.match(oldDaily,/predates OC funding adjustments/);
assert.doesNotMatch(oldDaily,/48259|48,259|48\.26K/);
Object.assign(ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows[0],{oc_reviewed_vaults:0,oc_adjusted_priced_vaults:0,oc_adjusted_configured_scope_usd:null,oc_adjusted_subtotal_usd:null,oc_adjusted_status_counts:{oc_review_missing:9,oc_unsupported_implementation:1}});
const pendingDaily=run('traderRealizedPnlHistoryPreviewPanel()');
assert.match(pendingDaily,/0\/10 OC reviewed/);
assert.match(pendingDaily,/Unsupported vault implementation/);
assert.doesNotMatch(pendingDaily,/predates OC funding adjustments/);

ctx.fixture.aggregates.trader_pnl_periods.calendar_periods['7d']={expected_vaults:4,oc_reviewed_vaults:2,oc_adjusted_priced_vaults:2,oc_adjusted_subtotal_usd:'-250',target_from_timestamp:boundary-604800,target_to_timestamp:boundary,rows:[{chain:'base',vault:'gUSDC',asset:'0x123',status:'counter_delta_observed',oc_adjusted_usd:'-250',oc_funding_raw:'0',delta_units:'-250',elapsed_seconds:604800}]};
assert.match(run('data=fixture;valuationPeriod="7d";settlementCalendarPanel()'),/Base \/ gUSDC/);assert.match(run('settlementCalendarPanel()'),/pnl-net-fill negative/);assert.match(run('settlementCalendarPanel()'),/Missing baselines remain unavailable/);
ctx.fixture.aggregates.trader_pnl_periods.calendar_periods['7d'].target_to_timestamp-=86400;
assert.doesNotMatch(run('settlementCalendarPanel()'),/pnl-net-fill negative/);

ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows=[{day:'2026-12-07',expected_vaults:4,observed_vaults:2,oc_reviewed_vaults:2,oc_adjusted_priced_vaults:2,oc_adjusted_subtotal_usd:'-320',oc_adjusted_configured_scope_usd:null},{day:'2026-12-08',expected_vaults:4,observed_vaults:4,oc_reviewed_vaults:4,oc_adjusted_priced_vaults:4,oc_adjusted_subtotal_usd:'0',oc_adjusted_configured_scope_usd:'0'}];
const partialChart=run('data=fixture;traderRealizedPnlHistoryPreviewPanel()');assert.match(partialChart,/pnl-partial negative/);assert.match(partialChart,/1 partial days/);assert.match(partialChart,/1 \/ 30/);assert.match(partialChart,/Partial subtotal/);assert.match(partialChart,/2\/4 vaults/);

// Older snapshots have unknown boundary provenance; new counts cannot exceed priced vaults.
assert.equal(run('traderRealizedPnlHistorySeries().recoveredDays'),null);
ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows[1].oc_adjusted_recovered_priced_vaults=4;
assert.equal(run('traderRealizedPnlHistorySeries().recoveredDays'),1);
assert.match(run('dailyTraderCounterPanel()'),/Recovered boundary days/);
ctx.fixture.aggregates.trader_pnl_periods.daily_history.rows[1].oc_adjusted_recovered_priced_vaults=5;
assert.equal(run('traderRealizedPnlHistorySeries().recoveredDays'),null);

assert.equal(run(`realizedPnlWindowSummary({rows:[{value:12},{value:-5},{value:0}]}).net`),7);
assert.equal(run(`realizedPnlWindowSummary({rows:[{value:12},{value:null,partialValue:999},{value:-5}]}).net`),null);
assert.equal(run(`realizedPnlWindowSummary({rows:[{value:12},{value:null,partialValue:999},{value:-5}]}).observedNet`),7);
assert.equal(run(`realizedPnlWindowSummary({rows:[{value:null}]}).observedNet`),null);
assert.equal(run(`realizedPnlWindowSummary({rows:[{value:0}]}).net`),0);
assert.match(run('dailyTraderCounterPanel()'),/Period net settlement proxy/);

assert.deepEqual(JSON.parse(run(`JSON.stringify(realizedPnlCumulativeRows({rows:[{day:'a',value:12},{day:'b',value:null,partialValue:999},{day:'c',value:-5},{day:'d',value:0}]}).map(r=>r.value))`)),[12,null,7,7]);
assert.match(run('realizedHistoryPeriod="7";dailyTraderCounterPanel()'),/Last 7 completed UTC days/);
assert.match(run('dailyTraderCounterPanel()'),/Cumulative realized P&amp;L proxy/);
assert.doesNotMatch(run('dailyTraderCounterPanel()'),/Observed cumulative change|Complete-period change/); // period totals already shown above the chart
assert.match(run('dailyTraderCounterPanel()'),/Incomplete daily coverage/);

assert.match(run('settlementCalendarPanel()'),/Network settlement breakdown/);
assert.match(run('settlementCalendarPanel()'),/Complete network proxy/);
assert.match(run('settlementCalendarPanel()'),/daily series uses the mark/);

// Pre-adjustment publications must never be treated as trader settlement values.
const legacy=ctx.fixture.aggregates.trader_pnl_periods;
legacy.periods['24h']={expected_vaults:1,priced_vaults:1,observed_counter_change_current_mark_usd:'123456789'};
legacy.daily_history.rows=[{day:'2026-12-08',expected_vaults:1,observed_vaults:1,priced_vaults:1,observed_counter_change_end_mark_usd:'123456789',configured_scope_counter_change_end_mark_usd:'123456789'}];
assert.doesNotMatch(run('traderPnlPanel()'),/123\.46M/);
assert.equal(run('traderRealizedPnlHistorySeries().rows.at(-1).value'),null);

assert.match(run('settlementCalendarPanel()'),/Vaults OC reviewed/);
assert.match(run('settlementCalendarPanel()'),/Observed OC funding excluded/);
assert.equal(run("settlementVaultStatus({status:'counter_delta_observed',oc_review_status:'oc_review_in_progress',oc_retained_blocks:12,from_block:100,to_block:130},false)"),'OC review in progress · 12 / 30 blocks');
assert.equal(run("settlementVaultStatus({status:'counter_delta_observed',oc_review_status:'oc_unsupported_implementation'},false)"),'Unsupported vault implementation');
assert.equal(run("settlementVaultStatus({status:'counter_delta_observed',oc_funding_raw:'0'},true)"),'OC reviewed');

ctx.fixture.vaults=[{chain:'base',vault:'gUSDC',contract:'0x'+'1'.repeat(40),asset:'0x'+'2'.repeat(40)}];
const vault=ctx.fixture.vaults[0], windowRow={chain:'base',vault:vault.vault,vault_address:vault.contract,asset:vault.asset,
    asset_decimals:6,status:'counter_delta_observed',oc_review_status:'oc_reviewed',
    oc_funding_raw:'5000000',oc_funding_transactions:2,boundary_basis:'recovered_pair'};
legacy.calendar_periods['7d']={target_from_timestamp:boundary-604800,target_to_timestamp:boundary,rows:[windowRow]};
run('valuationPeriod="7d";selectedChain="all";');
assert.match(run('vaultOCFundingPanel()'),/Protocol top-up transactions/);
assert.match(run('vaultOCFundingPanel()'),/>2<\/td>/);
assert.match(run('vaultOCFundingPanel()'),/Reviewed · recovered boundaries/);
windowRow.oc_funding_transactions=null;
assert.match(run('vaultOCFundingPanel()'),/Repeat funding scan for transaction count/);
windowRow.oc_funding_raw='0';windowRow.oc_funding_transactions=0;
assert.match(run('vaultOCFundingPanel()'),/>0<\/td>/);
legacy.calendar_periods['7d'].rows.push(windowRow);
assert.match(run('vaultOCFundingPanel()'),/Conflicting observations/);
