const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{
const snapshot=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):await readMetricsFixture();
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#trading'},snapshot});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);run('data=validate(JSON.parse(JSON.stringify(snapshot)))');
const get=s=>JSON.parse(run(`JSON.stringify(${s})`));
const result=get(`(()=>{const end=activityDay('2026-12-09'),m=activityDayMap([['2026-12-05',100],['2026-12-06',0],['2026-12-07',3],['2026-12-07',4],['2026-12-08',200],['2026-12-09',999],['2026-11-31',9],['2026-12-04',null]],end);return activityWindow(m,end,4)})()`);
assert.equal(result.observed,3);assert.equal(result.total,300);assert.equal(result.average,100);assert.equal(result.complete,false);
assert.equal(get(`activityWindow(new Map(),null,7)`).total,null);
const html=run('renderPage("trading")');
for(const label of ['Protocol activity · fees, revenue and volume','Current trader exposure','Open positions','Trader P&amp;L · vault settlement proxy'])assert.ok(html.includes(label),label);
for(const label of ['Open market position coverage','Protocol activity history','Average activity &amp; fee efficiency','Open positions · PnL and risk'])assert.ok(!html.includes(label),label);
assert.doesNotMatch(html,/Protocol GNS buys &amp; sells|GNS trading flows/);
assert.match(run('trading("history")'),/id="activityLookbackDays"/);
assert.match(run(`activityLookbackDays='7';activityHistoryPanel(activityStatistics(data))`),/Daily volume/);
assert.match(run(`activityMoney(1234567.89)`),/data-sort-number="1234567.89"/);
assert.equal(run('activityMoney(null)'),'—');
const synthetic=get(`(()=>{const m={window_utc:['2026-12-02','2026-12-09'],aggregates:{free_volume_history:{venues:{gains:{days:[['2026-12-07',100],['2026-12-08',200]]}}},market_history:{protocols:{'gains-network':{fees:{days:[['2026-12-08',0]]}}}}}};return activityStatistics(m).periods})()`);
assert.equal(synthetic[0].values.volume.growth,100);assert.equal(synthetic[0].values.fees.total,0);assert.equal(synthetic[0].values.fees.growth,null);assert.equal(synthetic[1].values.volume.complete,false);
const countHTML=run(`(()=>{const old=a().granular_volume;a().granular_volume={chains:[{chain:'arbitrum',activity:{status:'count_reconciled',activity_records:2,unique_observed_addresses:1,registry_matched_records:2,action_counts:{opened:2},rows:[{pair:'BTC/USD',asset_class:'Crypto',activity_records:2}]}},{chain:'base',activity:{status:'duplicate_identity',activity_records:999}}]};try{return reconciledActivityPanel()}finally{a().granular_volume=old}})()`);
assert.match(countHTML,/BTC\/USD/);assert.match(countHTML,/duplicate_identity/);assert.doesNotMatch(countHTML,/999/);
// Each tab renders its own scope; technical tables stay out of Overview.
const expectations={overview:['Protocol activity · fees, revenue and volume','Current trader exposure'], 'open-pnl':['Current trader exposure','Open PnL by direction','Open PnL by collateral','data-pref="trading/pnl-breakdown"'],settlements:['Trader P&amp;L · vault settlement proxy','Vault P&amp;L counter breakdown'],positions:['Open positions · PnL and risk'],financials:['Period totals &amp; growth','Average activity &amp; fee efficiency','Activity by network','Reconciled trading activity · rolling 72h','Native Gains trading volume by market'],history:['Protocol activity history','Daily vault PnL counter history','Historical open trader P&amp;L'],coverage:['Open market position coverage','Revenue reconciliation','Volume sources &amp; reconciliation']};
for(const [view,labels] of Object.entries(expectations)){
    const h=run(`trading(${JSON.stringify(view)})`);
    assert.equal((h.match(/data-trading-view=/g)||[]).length,5);
    if(['open-pnl','coverage'].includes(view))assert.match(h,new RegExp('href="#trading/'+view+'(?:\\?chain=[a-z]+)?" aria-current="page"'));
    else assert.match(h,new RegExp('data-trading-view="'+view+'" aria-pressed="true"'));
    assert.match(h,/href="#trading\/open-pnl/);assert.match(h,/href="#trading\/coverage/);
    for(const label of labels)assert.ok(h.includes(label),view+': '+label);
    assert.doesNotMatch(h,/Protocol GNS buys &amp; sells|GNS trading flows/);
    assert.equal((h.match(/id="chainFilter"/g)||[]).length,['settlements','history'].includes(view)?0:1,view);
}
assert.ok(html.indexOf('Protocol activity · fees, revenue and volume')<html.indexOf('Trader P&amp;L · vault settlement proxy'));
assert.ok(html.indexOf('Trader P&amp;L · vault settlement proxy')<html.indexOf('Current trader exposure'));
assert.match(html,/id="page-data-health"/);
const global=run('protocolActivitySections().core+protocolActivitySections().periodPanel+protocolActivitySections().efficiencyPanel');
run("restoreViewHash('#trading/open-pnl?chain=base')");
assert.equal(run('tradingView'),'open-pnl');assert.equal(run('selectedChain'),'base');assert.equal(run('shareViewHash("trading")'),'#trading/open-pnl?chain=base');
assert.equal(run('protocolActivitySections().core+protocolActivitySections().periodPanel+protocolActivitySections().efficiencyPanel'),global);
assert.match(run('trading()'),/Global financial totals and native historical activity remain global/);
run("tradingView='history'");const globalHealth=run('JSON.stringify(pageHealthRows("trading",0))');run("selectedChain='all'");assert.equal(run('JSON.stringify(pageHealthRows("trading",0))'),globalHealth);run("selectedChain='base';tradingView='open-pnl'");
assert.match(run('trading("overview")'),/href="#trading\/open-pnl\?chain=base"/);assert.match(run('trading("overview")'),/href="#trading\/coverage\?chain=base"/);
run("restoreViewHash('#trading/invalid?chain=invalid')");assert.equal(run('tradingView'),'overview');assert.equal(run('selectedChain'),'all');
run("restoreViewHash('#trading')");assert.equal(run('tradingView'),'overview');
if(process.argv[2]){run("selectedChain='all'");const positions=get('activityPositionCounts()'),p=get('activityStatistics(data).periods');assert.equal(positions.observed,853);assert.equal(positions.exposure.included,853);assert.equal(positions.pnl.included,509);assert.equal(p[3].values.volume.observed,365);assert.equal(p[3].values.fees.observed,361);assert.equal(p[3].values.revenue.observed,361);console.log('Dec 9 snapshot: exposure 853/853, PnL 509/853; annual volume 365/365, fees and revenue 361/365.');}
assert.equal(run(`(()=>{const original=activityPositionCounts;let calls=0;activityPositionCounts=()=>{calls++;return original()};try{const p=protocolActivitySections();void p.core;void p.periodPanel;void p.efficiencyPanel;void p.chainPanel;if(calls!==0)throw Error('inactive position panel constructed');void p.positionPanel;return calls;}finally{activityPositionCounts=original;}})()`),1);
run("lazyResearchActive=true;lazyResearchBodies.clear();uiPrefs.clear()");
const lazyFin=run('trading("financials")');
assert.equal((lazyFin.match(/id="activityLookbackDays"/g)||[]).length,1);
assert.match(lazyFin,/<h2>Activity by network<\/h2>/);assert.match(lazyFin,/<h2>Period totals &amp; growth<\/h2>/);
for(const [key,title] of [['efficiency','Average activity &amp; fee efficiency'],['daily-markets','Daily market activity'],['rolling-markets','Native Gains trading volume by market'],['activity-records','Reconciled trading activity · rolling 72h']]){assert.ok(lazyFin.includes(`data-lazy-research="trading/${key}"`));assert.ok(!lazyFin.includes(`<h2>${title}</h2>`));const content=run(`lazyResearchBodies.get('trading/${key}').body()`);assert.ok(content.includes(`<h2>${title}</h2>`));assert.doesNotMatch(content,/id="activityLookbackDays"/);}
run('lazyResearchBodies.clear()');const lazyOverview=run('trading("overview")');assert.match(lazyOverview,/<h2>Current trader exposure<\/h2>/);assert.doesNotMatch(lazyOverview,/data-lazy-research="trading\/recent-pnl"/);assert.match(lazyOverview,/<h2>Recent trader realized P&amp;L history<\/h2>/);assert.ok(lazyOverview.indexOf('Recent trader realized P&amp;L history')<lazyOverview.indexOf('Current trader exposure'));assert.match(run('trading("settlements")'),/<h2>Daily vault PnL counter history<\/h2>/);
console.log('Protocol Activity period, coverage, count reconciliation, sorting and layout tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
