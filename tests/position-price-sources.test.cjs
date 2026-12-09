const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#trading'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),time='2026-12-09T12:19:00Z',stamp=Date.parse(time)/1000;
ctx.sample={chains:[{chain:'arbitrum'}],aggregates:{gns_distribution:{trader_staking:[{chain:'arbitrum',open_position_count:3,open_positions_observed_at:time,open_pnl_estimate:{observed_rows:3,included_rows:3,observed_at:time,mark_coverage:[{kind:'gtrade_v4_mark',positions:2,nominal_exposure_usd:800},{kind:'external_crypto_reference',positions:1,nominal_exposure_usd:100}],input_status:{protocol_feed:{status:'partial',active_pair_count:3,mark_pairs:2,index_pairs:1,registry_mismatch_pairs:1}}}}]}}};
run('data=JSON.parse(JSON.stringify(sample));selectedChain="all"');let s=run('positionMarkSources()');assert.equal(s.length,1);assert.equal(s[0].native,2);assert.equal(s[0].nativeUsd,800);assert.equal(s[0].external,1);assert.equal(s[0].indexPairs,1);
let html=run('positionMarkSourcePanel()');for(const t of ['gTrade priced positions','External priced positions','Registry mismatches','partial','Core-market skew'])assert.ok(html.includes(t),t);
assert.equal(run('positionMarkKind({mark_kind:"gtrade_v4_mark",mark_source:"wss://backend-pricing.eu.gains.trade/v4",mark_price:110})'),'gTrade v4');assert.equal(run('positionMarkKind({mark_price:100})'),'Legacy / unspecified');
run('data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.mark_coverage[0].positions=10');assert.equal(run('positionMarkSources().length'),0);
run('data=JSON.parse(JSON.stringify(sample));delete data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.mark_coverage');assert.match(run('positionMarkSourcePanel()'),/not included in this snapshot/);
ctx.row={side:'long',liquidation_price:100,liquidation_status:'protocol_calculated',liquidation_timestamp:stamp,liquidation_source:'https://example.invalid/protocol',mark_price:95,mark_timestamp:stamp,index_price:110,index_timestamp:stamp,index_source:'wss://backend-pricing.eu.gains.trade/v4'};ctx.time=time;
assert.ok(run('positionLiquidation(row,time).distance')>0);assert.equal(run('positionLiquidation({...row,index_timestamp:row.index_timestamp-61},time)'),null);assert.equal(run('positionLiquidation({...row,index_price:null},time)'),null);assert.equal(run('positionLiquidation({...row,liquidation_status:"not_verified"},time)'),null);
console.log('Price-source coverage, distinct mark/index prices, stale index rejection and legacy fallback passed.');

run('data=JSON.parse(JSON.stringify(sample));data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.mark_coverage.push({kind:"gtrade_charts_mark",positions:1,nominal_exposure_usd:300});data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.included_rows=4');
let mixed=run('positionMarkSources()[0]');assert.equal(mixed.native,3);assert.equal(mixed.stream,2);assert.equal(mixed.snapshot,1);assert.equal(mixed.nativeUsd,1100);
assert.equal(run('positionMarkKind({mark_kind:"gtrade_charts_mark",mark_source:"https://backend-pricing.eu.gains.trade/charts",mark_price:110})'),'gTrade snapshot');
run('data.aggregates.gns_distribution.trader_staking[0].open_pnl_estimate.mark_coverage.push({kind:"gtrade_charts_mark",positions:1,nominal_exposure_usd:300})');assert.equal(run('positionMarkSources().length'),0);
