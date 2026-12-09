const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.match(run('data={aggregates:{}};traderPnlPanel()'),/Awaiting matching pinned observations/);
ctx.fixture={aggregates:{trader_pnl_periods:{schema:1,periods:{'24h':{expected_vaults:4,priced_vaults:2,observed_counter_change_current_mark_usd:'125'},'7d':{expected_vaults:4,priced_vaults:4,observed_counter_change_current_mark_usd:'0'},'30d':{expected_vaults:4,priced_vaults:0,observed_counter_change_current_mark_usd:null}}}}};
const html=run('data=fixture;traderPnlPanel()');assert.match(html,/2\/4 vaults priced · partial subtotal/);assert.match(html,/4\/4 vaults priced · configured scope/);assert.match(html,/Awaiting matching pinned observations/);assert.match(html,/not yet verified/);assert.match(html,/125/);
console.log('Trader PnL settlement evidence: partial coverage, legitimate zero, missing data and explicit scope passed.');
