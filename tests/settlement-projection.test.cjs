const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`let p={scope:'aggregates',key:'trader_pnl_periods'},valid={...p,overview_v1:{schema:1,calendar_periods:{},daily_history:{schema:1,rows:[]}}},invalid={...valid,overview_v1:{schema:1}},pairField={scope:'aggregates',key:'daily_pair_volume'}`);
assert.equal(run('mayDeferMetrics(valid,"overview",{})'),true);
assert.equal(run('mayDeferMetrics(p,"overview",{})'),false);
assert.equal(run('mayDeferMetrics(invalid,"overview",{})'),false);
for(const profile of ['trading','trading/settlements','trading/history','vaults','vaults/accounting','sources'])assert.equal(run(`mayDeferMetrics(valid,${JSON.stringify(profile)},{})`),false);
for(const profile of ['treasury','distribution','supply','news','history','markets','timelocks','trading/positions','trading/open-pnl'])assert.equal(run(`mayDeferMetrics(valid,${JSON.stringify(profile)},{})`),true);
assert.equal(run('mayDeferMetrics(pairField,"overview",{})'),true);
assert.equal(run('mayDeferMetrics(pairField,"trading",{})'),false);
assert.equal(run('mayDeferMetrics(pairField,"sources",{})'),false);
console.log('Settlement projection: fail-closed legacy Overview and detailed route dependencies passed.');
// A real zero, a partial day and a missing day must render identically when
// detailed vault evidence is omitted from the Overview projection.
ctx.fullPnl={schema:1,observed_at:'2026-12-15T15:00:00Z',calendar_periods:{'24h':{expected_vaults:2,priced_vaults:2,observed_counter_change_end_mark_usd:0,target_from_timestamp:Date.parse('2026-12-14T00:00:00Z')/1000,target_to_timestamp:Date.parse('2026-12-15T00:00:00Z')/1000,rows:[{vault:'gUSDC'}]}},daily_history:{schema:1,rows:[{day:'2026-12-14',expected_vaults:2,observed_vaults:2,priced_vaults:2,observed_counter_change_end_mark_usd:0,configured_scope_counter_change_end_mark_usd:0},{day:'2026-12-13',expected_vaults:2,observed_vaults:1,priced_vaults:1,observed_counter_change_end_mark_usd:42,configured_scope_counter_change_end_mark_usd:null}],vault_days:[{vault:'gUSDC'}]},periods:{},open_history:{}};
ctx.projectedPnl={schema:1,observed_at:ctx.fullPnl.observed_at,calendar_periods:{'24h':{...ctx.fullPnl.calendar_periods['24h']}},daily_history:{schema:1,rows:ctx.fullPnl.daily_history.rows}};
delete ctx.projectedPnl.calendar_periods['24h'].rows;
run('data={observed_at:fullPnl.observed_at,aggregates:{trader_pnl_periods:fullPnl}}');
const html=run('traderPnlPanel(true,"1d")+traderRealizedPnlHistoryPreviewPanel("overview")');
run('data.aggregates.trader_pnl_periods=projectedPnl');
assert.equal(run('traderPnlPanel(true,"1d")+traderRealizedPnlHistoryPreviewPanel("overview")'),html);
