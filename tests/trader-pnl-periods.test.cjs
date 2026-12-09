const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.match(run('data={aggregates:{}};traderPnlPanel()'),/Awaiting matching pinned observations/);
ctx.fixture={aggregates:{trader_pnl_periods:{schema:1,periods:{'24h':{expected_vaults:4,priced_vaults:2,observed_counter_change_current_mark_usd:'125'},'7d':{expected_vaults:4,priced_vaults:4,observed_counter_change_current_mark_usd:'0'},'30d':{expected_vaults:4,priced_vaults:0,observed_counter_change_current_mark_usd:null}}}}};
const html=run('data=fixture;traderPnlPanel()');assert.match(html,/2\/4 vaults priced · partial subtotal/);assert.match(html,/4\/4 vaults priced · configured scope/);assert.match(html,/Awaiting matching pinned observations/);assert.match(html,/not yet verified/);assert.match(html,/125/);
console.log('Trader PnL settlement evidence: partial coverage, legitimate zero, missing data and explicit scope passed.');

ctx.fixture.aggregates.trader_pnl_periods.periods['24h'].rows=[{chain:'base',vault:'gUSDC',status:'counter_delta_observed',delta_units:'-25',current_mark_usd:'-25',elapsed_seconds:86400},{chain:'base',vault:'gWETH',status:'missing_matching_baseline',delta_units:null,current_mark_usd:null}];
const detail=run('data=fixture;traderPnlBreakdown()');assert.match(detail,/Base · gUSDC/);assert.match(detail,/−\$25/);assert.match(detail,/Missing matching baseline/);assert.match(detail,/not verified net trader profit/);assert.match(detail,/No observations available/);

assert.match(run('data=fixture;traderPnlPanel(true)'),/href="#trading"/);
assert.doesNotMatch(run('traderPnlPanel()'),/href="#trading"/);
assert.match(src,/overviewPeriodFinancialPanel\(g,vp,f\)\+traderPnlPanel\(true,vp\)/);

for(const [period,key] of [['1d','24h'],['7d','7d'],['30d','30d']]){
 const selected=run(`traderPnlPanel(true, '${period}')`);
 assert.ok(selected.includes(key+' · vault counter change'));
 for(const other of ['24h','7d','30d'].filter(x=>x!==key))assert.ok(!selected.includes(other+' · vault counter change'));
 assert.match(selected,/rolling snapshot window, not the completed UTC-day revenue window/);
}
for(const period of ['365d','all'])assert.match(run(`traderPnlPanel(true, '${period}')`),/Period not collected/);
