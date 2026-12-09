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
for(const label of ['Protocol activity · fees, revenue and volume','Average activity &amp; fee efficiency','Open positions','Reconciled trading activity · rolling 72h','Protocol activity history','Open market position coverage','Lifetime counters'])assert.ok(html.includes(label),label);
assert.ok(html.indexOf('Open market position coverage')<html.indexOf('id="page-data-health"'));
assert.ok(html.indexOf('Protocol activity history')<html.indexOf('Open market position coverage'));
assert.doesNotMatch(html,/Protocol GNS buys &amp; sells|GNS trading flows/);
assert.match(html,/id="activityLookbackDays"/);
assert.match(run(`activityLookbackDays='7';activityHistoryPanel(activityStatistics(data))`),/Daily volume/);
assert.match(run(`activityMoney(1234567.89)`),/data-sort-number="1234567.89"/);
assert.equal(run('activityMoney(null)'),'—');
const synthetic=get(`(()=>{const m={window_utc:['2026-12-02','2026-12-09'],aggregates:{free_volume_history:{venues:{gains:{days:[['2026-12-07',100],['2026-12-08',200]]}}},market_history:{protocols:{'gains-network':{fees:{days:[['2026-12-08',0]]}}}}}};return activityStatistics(m).periods})()`);
assert.equal(synthetic[0].values.volume.growth,100);assert.equal(synthetic[0].values.fees.total,0);assert.equal(synthetic[0].values.fees.growth,null);assert.equal(synthetic[1].values.volume.complete,false);
const countHTML=run(`(()=>{const old=a().granular_volume;a().granular_volume={chains:[{chain:'arbitrum',activity:{status:'count_reconciled',activity_records:2,unique_observed_addresses:1,registry_matched_records:2,action_counts:{opened:2},rows:[{pair:'BTC/USD',asset_class:'Crypto',activity_records:2}]}},{chain:'base',activity:{status:'duplicate_identity',activity_records:999}}]};try{return reconciledActivityPanel()}finally{a().granular_volume=old}})()`);
assert.match(countHTML,/BTC\/USD/);assert.match(countHTML,/duplicate_identity/);assert.doesNotMatch(countHTML,/999/);
// The page prioritizes current exposure and history before supporting records; the chain selector
// must remain above all scoped widgets and must not alter the global finance panels.
const ordered=['<h2>Protocol activity · fees, revenue and volume</h2>','id="chainFilter"','<h2>Open positions</h2>','<h2>Protocol activity history</h2>','data-pref="trading/financial-details"','<h2>Period totals &amp; growth</h2>','<h2>Average activity &amp; fee efficiency</h2>','<h2>Activity by network</h2>','<h2>Reconciled trading activity · rolling 72h</h2>','data-pref="trading/position-risk"','<h2>Open positions · PnL and risk</h2>','data-pref="trading/pnl-breakdown"','<h2>Open market position coverage</h2>','id="page-data-health"'];
for(let i=0;i<ordered.length;i++)assert.ok(html.indexOf(ordered[i])>=0&&(i===0||html.indexOf(ordered[i])>html.indexOf(ordered[i-1])),ordered[i]);
assert.equal((html.match(/id="chainFilter"/g)||[]).length,1);
const global=run('protocolActivitySections().core+protocolActivitySections().periodPanel+protocolActivitySections().efficiencyPanel');
run("selectedChain='base'");
assert.equal(run('protocolActivitySections().core+protocolActivitySections().periodPanel+protocolActivitySections().efficiencyPanel'),global);
const scoped=run('trading()');assert.match(scoped,/Selected network: Base/);assert.match(scoped,/Financial totals and historical activity remain global/);
assert.match(scoped,/data-pref="trading\/pnl-breakdown"/);
assert.equal((scoped.match(/id="chainFilter"/g)||[]).length,1);
if(process.argv[2]){run("selectedChain='all'");const positions=get('activityPositionCounts()'),p=get('activityStatistics(data).periods');assert.equal(positions.observed,853);assert.equal(positions.exposure.included,853);assert.equal(positions.pnl.included,509);assert.equal(p[3].values.volume.observed,365);assert.equal(p[3].values.fees.observed,361);assert.equal(p[3].values.revenue.observed,361);console.log('Dec 9 snapshot: exposure 853/853, PnL 509/853; annual volume 365/365, fees and revenue 361/365.');}
console.log('Protocol Activity period, coverage, count reconciliation, sorting and layout tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
