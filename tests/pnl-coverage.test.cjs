const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#trading'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),time='2026-12-09T12:19:00Z';
const rows=[{pair:'BTC/USD',notional_usd:100,mark_price:10,gross_pnl_usd:0},{pair:'EUR/USD',notional_usd:900,mark_price:null,gross_pnl_usd:null}];
ctx.sample={chains:[{chain:'arbitrum',utc:'2026-12-09T12:00:00Z'}],aggregates:{gns_distribution:{trader_staking:[{chain:'arbitrum',open_position_count:2,open_pnl_estimate:{observed_rows:2,included_rows:1,observed_at:time,rows:[{positions:1,gross_net_usd:0}]}}]},position_risk:{schema:1,chains:[{chain:'arbitrum',observed_rows:2,unique_rows:2,excluded_identity_rows:0,omitted_rows:0,observed_at:time,rows}]}}};
const reset=()=>run('data=JSON.parse(JSON.stringify(sample));selectedChain="all"');reset();
let d=run('pnlCoverageSummary()');assert.equal(d.countPct,50);assert.equal(d.exposurePct,10);assert.equal(d.rows[0].gross,0);assert.equal(d.missing[0].exposure,900);
let html=run('pnlCoverageDetails(pnlCoverageSummary())');assert.match(html,/Net trader open PnL/);assert.match(html,/Unpriced markets by nominal exposure/);assert.match(html,/EUR\/USD/);assert.match(html,/Pinned chain UTC/);
for(const mutation of ['delete data.aggregates.position_risk','data.aggregates.position_risk.chains[0].omitted_rows=1','data.aggregates.position_risk.chains[0].rows[1].notional_usd=null','data.aggregates.position_risk.chains[0].observed_at="2026-12-09T12:20:00Z"','data.aggregates.position_risk.chains[0].rows[1].gross_pnl_usd=7;data.aggregates.position_risk.chains[0].rows[1].mark_price=1']){reset();run(mutation);d=run('pnlCoverageSummary()');assert.equal(d.exposurePct,null,mutation);assert.equal(d.countPct,50);}
reset();run('data.chains.push({chain:"base"})');d=run('pnlCoverageSummary()');assert.equal(d.returned,null);assert.equal(d.countPct,null);assert.equal(d.exposurePct,null);
reset();run('data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.rows[0].gross_net_usd=null');assert.equal(run('pnlCoverageSummary().rows[0].gross'),null);
reset();run('data.aggregates.gns_distribution.trader_staking.push(data.aggregates.gns_distribution.trader_staking[0])');assert.equal(run('pnlCoverageSummary().countPct'),null);
assert.equal(run('OVERVIEW_DEFERRED_FIELDS.has("position_risk")'),true);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=snapshot;selectedChain="all"');d=run('pnlCoverageSummary()');assert.equal(d.returned,845);assert.equal(d.priced,646);assert.ok(Math.abs(d.exposurePct-49.61)<.02);assert.equal(d.missing[0].pair,'EUR/USD');assert.match(run('overviewTradingSummary()'),/Net trader open PnL/);assert.match(run('overviewTradingSummary()'),/Gross open PnL · priced subset/);console.log(JSON.stringify({returned:d.returned,priced:d.priced,exposure:d.exposure,pricedExposure:d.pricedExposure,exposurePct:d.exposurePct,missing:d.missing.slice(0,4)},null,2));}
console.log('PnL coverage, missing markets, snapshot alignment, strict denominators and unavailable net PnL passed.');
reset();run(`data.vaults=[{chain:'arbitrum',collateral_index:4,asset_symbol:'GNS'}];Object.assign(data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate,{collateral_coverage:[{collateral_index:4,returned_rows:1,priced_rows:1},{collateral_index:8,returned_rows:1,priced_rows:0}],vaults:[{collateral_index:4,positions:1,gross_net_usd:0}]})`);
let collateral=run('pnlCollateralCoverage()');assert.equal(collateral.length,2);assert.equal(collateral[0].label,'GNS');assert.equal(collateral[0].gross,0);assert.equal(collateral[1].gross,null);assert.match(run('pnlCollateralPanel()'),/Collateral #8/);
run('data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.collateral_coverage[1].collateral_index=4');assert.equal(run('pnlCollateralCoverage().length'),0);

reset();assert.match(run("overviewTradingSummary()"),/Gross open PnL · priced subset/);assert.match(run("overviewTradingSummary()"),/Before fees and realized adjustments/);
reset();run(`Object.assign(data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate,{collateral_coverage:[{collateral_index:4,returned_rows:2,priced_rows:1}],vaults:[{collateral_index:4,positions:1,gross_net_usd:0}],trading_collateral_registry:[{collateral_index:4,status:'verified',asset:'0x'+'ab'.repeat(20),asset_symbol:'GNS'}]})`);
assert.equal(run('pnlCollateralCoverage()[0].label'),'GNS');
run('data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.trading_collateral_registry[0].asset_symbol="<script>"');assert.equal(run('pnlCollateralCoverage()[0].label'),'Collateral #4');
reset();run(`Object.assign(data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate,{side_pnl:[{side:'long',positions:1,gross_gains_usd:2,gross_losses_usd:-2,gross_net_usd:0}]})`);
assert.match(run('pnlSidePanel()'),/Long positions/);
run('data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.side_pnl[0].gross_net_usd=1');
assert.match(run('pnlSidePanel()'),/direction data unavailable/);
reset();
const order=run('trading()');
assert.ok(order.indexOf('Protocol activity · fees, revenue and volume')<order.indexOf('Open positions'));
assert.match(order,/data-pref="trading\/financial-details"/);
assert.match(order,/data-pref="trading\/position-risk"/);
