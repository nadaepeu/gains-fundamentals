const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/previous-team'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
ctx.e={h:{daily_candidates:[{day:'2026-01-03',claims:1,development_dai_raw:'2',governance_dai_raw:'0'},{day:'2026-01-01',claims:1,development_dai_raw:'3',governance_dai_raw:'1'}]},summary:{full:true,months:[{month:'2026-01',claims:2,development_dai_raw:'5',governance_dai_raw:'1'}]}};
assert.equal(run('developmentDailyHistory(e,Date.parse("2026-02-01")/1000)[1].cumulative_raw'),'5');
assert.equal(run('e.h.daily_candidates[0].development_dai_raw="4";developmentDailyHistory(e,Date.parse("2026-02-01")/1000)'),null);
console.log('Daily development claim reconciliation passed');

ctx.snapshot={aggregates:{development_fee_claims:{status:'observed',asset:'asset',retained_candidates:2,historical_reference_valuation:{source:'https://coins.llama.fi',coin:'polygon:asset',claims:2,valued_claims:1,missing_price_claims:1,observed_development_usd:'9.5'}}}};
assert.match(run('data=snapshot;historicalClaimValuationPanel()'),/9\.5/);
assert.match(run('reviewedCostComponentsPanel({earnings_coverage:{}})'),/Only complete operator-reviewed days/);

ctx.e.h.daily_candidates[0].development_dai_raw='2';
assert.match(run('data={observed_at:"2026-02-01"};developmentDailyPanel(e)'),/Cumulative observed development claims/);

assert.match(run('settlementRetainedHistoryPanel([{chain:"arbitrum",vault:"gUSDC",retained_history:{from_block:10,to_block:20,reviewed_blocks:5,missing_blocks:5,gap_count:1}}])'),/50/);
assert.equal(run('settlementRetainedHistoryPanel([{retained_history:{from_block:10,to_block:20,reviewed_blocks:6,missing_blocks:5,gap_count:1}}])'),"");

assert.match(run('data=snapshot;reviewedClaimClassificationPanel()'),/Not available/);
assert.match(run('snapshot.aggregates.development_fee_claims.reviewed_classification={status:"invalid_review"};reviewedClaimClassificationPanel()'),/Invalid review/);
assert.match(run('snapshot.aggregates.development_fee_claims.reviewed_classification={status:"operator_reviewed_candidates",rows:[{chain:"polygon",category:"internal_transfer",claims:2,development_dai_raw:"1000000000000000000"}]};reviewedClaimClassificationPanel()'),/Operator-reviewed candidates/);

assert.equal(run('migrationDepthCoverageHistory({days:[]})'),"");
assert.match(run('migrationDepthCoverageHistory({days:[{observed_at:"2026-01-01T00:00:00Z",cohorts:{}}]})'),/Daily liquidity depth coverage/);

assert.equal(run('migrationCoverageSeries([{day:"2026-01-01",cohorts:{}}],"all_observed","buy")[0].value'),null);
assert.equal(run('migrationCoverageSeries([{day:"2026-01-01",cohorts:{all_observed:{pools:4,depth:{"2":{buy:{observed:2,expected:4,gns:10}}}}}}],"all_observed","buy")[0].value'),50);
assert.equal(run('migrationConcentrationSeries([{day:"2026-01-01"}],"buy")[0].value'),null);

assert.match(run('data=snapshot;historicalClaimValuationPanel()'),/Price coverage/);
assert.match(run('independentEarningsReadinessPanel({earnings_coverage:{"30d":{verified_earnings_days:21}}})'),/Missing verified days/);

assert.match(run('rekuWatchPanel({})'),/Reku GNS\/IDR/);
assert.equal(run('rekuStatusValue({status:"unavailable",services:{sell:"offline"}},"sell")'),"Unavailable");
assert.equal(run('rekuStatusValue({status:"observed",services:{withdraw:"active"}},"withdraw")'),"Active");
assert.match(run('rekuWatchPanel({reku:{service_status:{status:"unavailable"},last_observed_service_status:{status:"observed",services:{withdraw:"active"}}}})'),/Last successful observation/);

assert.match(run('data={aggregates:{}};delistingBanner()'),/Reku/);
assert.match(run('rekuServiceHistory({})'),/Reku service observation history/);

ctx.rw={reku:{service_history:[{observed_at:'2026-01-01T01:00:00Z',status:'observed',services:{deposit:'offline',withdraw:'active',buy:'offline',sell:'offline'}},{observed_at:'2026-01-01T02:00:00Z',status:'unavailable'}]}};
assert.equal(run('rekuDailyAccessibility(rw,Date.parse("2026-01-02"))[0].services.withdraw'),'active');
assert.equal(run('rekuDailyAccessibility(rw,Date.parse("2025-01-01")).length'),0);

ctx.mr={days:[{observed_at:'2026-01-01T00:00:00Z',cohorts:{}},{observed_at:'2026-01-02T00:00:00Z',cohorts:{},matched_previous_at:'2026-01-01T00:00:00Z',matched_previous:{'2':{buy:{before_gns:100,after_gns:120,delta_gns:20,matched_pools:1,before_pools:2,after_pools:3}}}}]};
assert.equal(run('migrationMatchedHistoryRows(mr)[0].r.delta_gns'),20);
assert.equal(run('migrationMatchedHistoryRows(mr)[1].r'),null);
assert.match(run('migrationMatchedHistoryTable(mr)'),/20%/);
