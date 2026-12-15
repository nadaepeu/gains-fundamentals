const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#trading'}});vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);const run=s=>vm.runInContext(s,ctx);
run(`data={observed_at:'2026-12-09T23:00:00Z',aggregates:{}}`);assert.match(run('dailyPairVolumePanel()'),/No completed daily buckets/);
run(`data.aggregates.daily_pair_volume={days:[{day:'2026-12-08',chain:'arbitrum',model:'size_usd',activity_records:2,execution_records:1,rows:[{pair:'BTC/USD',pair_index:0,collateral_index:3,activity_records:2,execution_records:1,reference_usd_exact:'50'}]},{day:'2026-12-07',chain:'base',activity_records:1,execution_records:1,rows:[{pair:'ETH/USD',pair_index:1,collateral_index:1,activity_records:1,execution_records:1,reference_usd_exact:null}]},{day:'2026-12-09',chain:'base',activity_records:1,execution_records:1,rows:[{pair:'FUTURE/USD',pair_index:2,collateral_index:1,activity_records:1,execution_records:1}]}]}`);
const html=run('dailyPairVolumePanel()');assert.match(html,/BTC\/USD/);assert.match(html,/ETH\/USD/);assert.match(html,/data-sort-number="50"/);assert.doesNotMatch(html,/FUTURE\/USD/);assert.match(html,/unverified/);
run(`dailyPairDay='2026-12-08'`);assert.doesNotMatch(run('dailyPairVolumePanel()'),/ETH\/USD/);run(`dailyPairDay='all'`);
run(`selectedChain='base'`);assert.doesNotMatch(run('dailyPairVolumePanel()'),/BTC\/USD/);
console.log('Daily market history: period and network filtering, candidate reference, missing days and future exclusion passed.');
// A missing candidate on one day must not hide another day's actual estimate.
run(`selectedChain='all'; dailyPairDay='all'; data.aggregates.daily_pair_volume={days:[
{day:'2026-12-08',chain:'arbitrum',model:null,estimate:{model:'size_times_leverage_times_collateral_price',status:'aggregate_mismatch_unverified',candidate_72h_usd_exact:'90',provider_72h_usd_exact:'100'},activity_records:1,execution_records:1,rows:[{pair:'BTC/USD',pair_index:0,collateral_index:3,activity_records:1,execution_records:1,reference_usd_exact:null,estimate_usd_exact:'60'}]},
{day:'2026-12-07',chain:'arbitrum',model:null,activity_records:1,execution_records:1,rows:[{pair:'BTC/USD',pair_index:0,collateral_index:3,activity_records:1,execution_records:1,reference_usd_exact:null}]},
{day:'2026-12-06',chain:'arbitrum',model:'size_usd',activity_records:1,execution_records:1,rows:[{pair:'BTC/USD',pair_index:0,collateral_index:3,activity_records:1,execution_records:1,reference_usd_exact:'11'}]},
{day:'2026-12-05',chain:'arbitrum',model:'size_times_leverage_times_collateral_price',activity_records:1,execution_records:1,rows:[{pair:'BTC/USD',pair_index:0,collateral_index:3,activity_records:1,execution_records:1,reference_usd_exact:'20'}]}
]}`);
const partial=run('dailyPairVolumePanel()');assert.match(partial,/data-sort-number="80"/);assert.match(partial,/2\/4 observed days/);assert.match(partial,/-10\.00%/);assert.doesNotMatch(partial,/data-sort-number="91"/);assert.match(partial,/USD estimate · unverified/);
run(`dailyPairDay='2026-12-07'`);assert.doesNotMatch(run('dailyPairVolumePanel()').split('<details><summary>Daily network history')[0],/data-sort-number="80"/);
run(`data.aggregates.daily_pair_volume.days[0].rows[0].estimate_usd_exact=null`);assert.equal(run('dailyEstimateVolume(data.aggregates.daily_pair_volume.days[0])'),null);
console.log('Partial estimated-day coverage, fixed model isolation, mismatch diagnostics and invalid estimate rejection passed.');
