const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`data={observed_at:'2026-12-09T16:00:00Z',aggregates:{},financials:[]};var g={protocol:'gains-network',fees_1d:520,fees_7d:77577,revenue_1d:386,revenue_7d:56930,fees_coverage_1d:1,fees_coverage_7d:7,revenue_coverage_1d:1,revenue_coverage_7d:7,market_data_coverage:{fees:{last_day:'2026-12-08'},revenue:{last_day:'2026-12-08'}},p_revenue_1d:27.7,market_cap:3900000,valuation_scope_eligible:true};`);
assert.equal(run('revenueReliability(g,data.observed_at).sharp'),true);
assert.equal(run("peerRankValue(g,'p_revenue','1d',1)"),null);
assert.match(run('revenueReliabilityPanel(g)'),/review required/);
assert.match(run('independentRevenuePanel()'),/unavailable/);
run(`data.aggregates.independent_revenue={status:'observed_only',day_utc:'2026-12-08',chains:{arbitrum:{observed_components_usd:{governance:'12.34'}}}}`);
assert.match(run('independentRevenuePanel()'),/12\.34/);
assert.match(run('independentRevenuePanel()'),/not additive/);
run(`data.aggregates.independent_revenue.day_utc='2026-12-07'`);
assert.match(run('independentRevenuePanel()'),/unavailable/);
run(`g.market_data_coverage={}`);
assert.equal(run('revenueReliability(g,data.observed_at).sharp'),false);
console.log('Revenue anomaly, ranking suppression, date alignment and independent components passed.');

assert.equal(run("observedGovernanceSummary([{observed_components_usd:{governance:'1.89'}},{observed_components_usd:{governance:'338.90'}},{observed_components_usd:{governance:'10.83'}},{}]).subtotal").toFixed(2),'351.62');
assert.equal(run('observedGovernanceSummary([{}]).subtotal'),null);
assert.equal(run("observedFeeDisplay(observedFeeAmount('0.001'))"),'<$0.01');
assert.equal(run('observedGovernanceCoverage({component_coverage:{governance:{observed_events:100,valued_events:2}}})'),'2 / 100');

run(`g.market_data_coverage={fees:{last_day:'2026-12-08'},revenue:{last_day:'2026-12-08'}}; var q={reference_accounting:{day_utc:'2026-12-08',status:'observed_proxy_only',reference_revenue_proxy_usd:'12.35',reference_fee_proxy_usd:'14.35',missing_reference_chains:['apechain']}}`);
assert.match(run("referenceRevenueComparison(q,g,'2026-12-08')"),/12\.35/);
assert.match(run("referenceRevenueComparison(q,g,'2026-12-08')"),/386/);
assert.match(run("referenceRevenueComparison(q,g,'2026-12-08')"),/No verified discrepancy/);
assert.equal(run("referenceRevenueComparison(q,g,'2026-12-07')"),'');
run(`g.market_data_coverage={}`);
assert.doesNotMatch(run("referenceRevenueComparison(q,g,'2026-12-08')"),/386/);
run(`data.aggregates.market_history={protocols:{'gains-network':{revenue:{days:[['2026-12-07',386],['2026-12-09',999]]}}}}; var hist={reference_history:{status:'observed_proxy_only',days:[{day:'2026-12-06',revenue:'12.34',fees:'15',chains_with_revenue:1},{day:'2026-12-07',revenue:null,fees:null,chains_with_revenue:0},{day:'2026-12-08',revenue:'20',fees:'25',chains_with_revenue:2},{day:'2026-12-09',revenue:'999',fees:'999',chains_with_revenue:4}]}}`);
const history=run("independentRevenueHistory(hist,'2026-12-08')");
assert.match(history,/Daily revenue · observed proxy vs reported/);
assert.match(history,/12\.34/);
assert.match(history,/386/);
assert.doesNotMatch(history,/999/);
assert.match(history,/Chains with observed revenue/);
assert.equal(run("independentRevenueHistory({},'2026-12-08')"),'');
run(`g.market_data_coverage={fees:{last_day:'2026-12-08'},revenue:{last_day:'2026-12-08'}}; var periods={reference_periods:{periods:{week:{status:'observed_proxy_only',from_utc:'2026-12-02',to_exclusive_utc:'2026-12-09',calendar_days:7,revenue_days_observed:2,fee_days_observed:3,revenue:'123.45',fees:'234.56'}}}}`);
assert.match(run("referencePeriodComparison(periods,g,'2026-12-08','7d')"),/123\.45/);
assert.match(run("referencePeriodComparison(periods,g,'2026-12-08','7d')"),/2 \/ 7/);
assert.match(run("referencePeriodComparison(periods,g,'2026-12-07','7d')"),/unavailable/);
assert.match(run("referencePeriodComparison(periods,g,'2026-12-08','30d')"),/unavailable/);

assert.match(run('data.aggregates.independent_revenue={status:"observed_only",day_utc:"2026-12-08",...periods};independentRevenuePanel("7d")'),/Latest completed day · 2026-12-08/);

const countChart=run("chart('Chains with observed revenue', [{day:'2026-12-08',count:4}], 'count',v=>fmt(v,0),'linear',86400000,false,4)");
assert.doesNotMatch(countChart,/100%|oc-chart-reference/);
assert.match(countChart,/>4<\/text>/);
assert.match(countChart,/cy="32"/);

const blocks=run("referenceFinancialBlocks([['Revenue',386,0.001,'1 / 7 observed days'],['Fees',520,null,'Unknown']])");
assert.match(blocks,/Independent coverage/);
assert.match(blocks,/&lt;\$0\.01/);
assert.match(blocks,/1 \/ 7 observed days/);
assert.match(blocks,/Our partial estimate/);assert.match(blocks,/>—<\/td>/);
assert.match(blocks,/<table>/);

// The headline overview is provider-only; independent evidence stays in financial research.
run(`data.financials=[g];g.market_data_coverage={fees:{last_day:'2026-12-08'},revenue:{last_day:'2026-12-08'}};`);
const headline=run("overviewPeriodFinancialPanel(g,'7d',overviewFinancialPeriod(g,'7d'))");
assert.match(headline,/\$77\.58K/);
assert.match(headline,/\$56\.93K/);
assert.match(headline,/DeFiLlama figures are not independently verified/);
assert.match(headline,/#markets\/financials/);
assert.doesNotMatch(headline,/Our partial estimate|Our observed governance fees|Historical comparison charts|123\.45/);
assert.match(run("revenueReliabilityPanel(g,'7d')"),/Our partial estimate/);
assert.match(run("overviewPeriodFinancialPanel(g,'30d',overviewFinancialPeriod(g,'30d'))"),/—/);
assert.match(run("overviewPeriodFinancialPanel(g,'1d',overviewFinancialPeriod(g,'1d'))"),/withheld for review/);

// A source-reported total is a separate reference, never a calendar valuation or rank.
run(`g.market_cap=3875139.6778466594;g.valuation_scope_eligible=true;g.reported_fees_30d=245901;g.reported_revenue_30d=190301;g.fees_coverage_30d=26;g.revenue_coverage_30d=26;g.fees_30d=null;g.revenue_30d=null;g.p_fees_30d=null;g.p_revenue_30d=null;`);
assert.ok(Math.abs(run("reported30dMultiple(g,'fees')")-1.29525553395834)<1e-10);
assert.ok(Math.abs(run("reported30dMultiple(g,'revenue')")-1.6736886882144066)<1e-10);
assert.equal(run("peerRankValue(g,'p_revenue','30d',30)"),null);
assert.match(run('allPeriodValuation()'),/Provider-reported 30d/);
assert.match(run('allPeriodValuation()'),/Excluded from rankings and calendar totals/);
assert.match(run('reportedFinancialComparison([g])'),/Reference P \/ revenue/);
assert.equal(run("reported30dMultiple({...g,valuation_scope_eligible:false},'fees')"),null);
assert.equal(run("reported30dMultiple({...g,reported_revenue_30d:0},'revenue')"),null);

// A date-matched subtotal is not a verified discrepancy or a full-period total.
run(`var matched={date_matched_comparison:{status:'date_matched_proxy_only',protocol_revenue_complete:false,verified_discrepancy_usd:null,history_limit_days:90,to_exclusive_utc:'2026-12-09',periods:{day:{requested_days:1,comparison_days:1,from_utc:'2026-12-08',to_exclusive_utc:'2026-12-09',fees:{provider_days:1,proxy_days:1,matched_days:1,provider_matched_usd:'520',proxy_matched_usd:'795.92',status:'scope_review',proxy_above_provider_dates:['2026-12-08']}}}}}`);
const sameDate=run("matchedFeeComparison(matched,'2026-12-08','1d')");
assert.match(sameDate,/Scope review required/);assert.match(sameDate,/795\.92/);assert.match(sameDate,/Not a verified discrepancy/);
assert.equal(run("matchedFeeComparison(matched,'2026-12-07','1d')"),'');
run(`matched.date_matched_comparison.periods.day.fees.matched_days=2`);
assert.doesNotMatch(run("matchedFeeComparison(matched,'2026-12-08','1d')"),/795\.92/);
assert.match(run(`feeValuationDiagnostics([{name:'arbitrum',component_coverage:{governance:{observed_events:100,valued_events:2}},valuation_gaps:{components:{governance:{missing_mapping:80,missing_price:18}},undated_events_upper_bound:7}}])`),/Missing mapping/);
assert.equal(run('feeValuationDiagnostics([{}])'),'');
run(`var feeFixture={name:'arbitrum',component_coverage:{governance:{observed_events:100,valued_events:2},vault:{observed_events:8,valued_events:3}},valuation_gaps:{components:{governance:{missing_mapping:80,missing_price:18},vault:{missing_mapping:5,missing_price:0}},undated_events_upper_bound:7}}`);
assert.match(run('feeValuationDiagnostics([feeFixture])'),/Governance events valued/);
assert.match(run('feeValuationDiagnostics([feeFixture])'),/2 \/ 100/);
assert.match(run('feeValuationDiagnostics([feeFixture])'),/Missing price/);
assert.equal(run('feeComponentCounts({component_coverage:{vault:{observed_events:1,valued_events:2}}},"vault")'),null);
run(`var coverageFixture={component_coverage:{expected_chain_days:28,components:{governance:{chain_days_with_amount:5,chain_days_complete_signatures:3}}}}`);
assert.match(run('feePeriodCoverage(coverageFixture,7)'),/Coverage by fee type/);
assert.equal(run('feePeriodCoverage(coverageFixture,30)'),'');
run(`feeFixture.identity_recovery={queue_budget:64,queue_selected:100,queue_processed:22,queue_resolved:20,queue_unresolved_attempted:2,rpc_attempts:64}`);
assert.match(run('feeIdentityRecovery([feeFixture])'),/Identity recovery · latest run/);
assert.match(run('feeIdentityRecovery([feeFixture])'),/22 \/ 100/);
assert.match(run('feeIdentityRecovery([feeFixture])'),/64 \/ 64/);
assert.equal(run('feeIdentityRecovery([{}])'),'');
assert.equal(run('feeIdentityRecovery([{identity_recovery:{...feeFixture.identity_recovery,queue_resolved:21}}])'),'');


assert.equal(run("revenueHeadline({...g,revenue_coverage_30d:26},'30d').reference"),true);
assert.equal(run("revenueHeadline({...g,revenue_coverage_30d:26},'30d').referenceValue"),run("reported30dMultiple(g,'revenue')"));
assert.equal(run("revenueHeadline({...g,valuation_scope_eligible:false},'30d').value"),null);
assert.equal(run("revenueHeadline({...g,revenue_coverage_30d:30},'30d').reference"),false);
assert.equal(run("revenueHeadline(g,'all').reference"),false);
assert.equal(run("peerRankValue(g,'p_revenue','30d',30)"),null);
assert.equal(run("revenueHeadline(g,'30d').value"),null);
assert.match(run("providerRevenueReference(revenueHeadline(g,'30d'))"),/Separate DeFiLlama 30-day reference/);
assert.equal(run("revenueHeadline({...g,reported_revenue_30d:0},'30d').value"),null);
assert.match(src,/function marketSummary\(\)[^\n]+headline=revenueHeadline\(g,p\)/);

// Optional daily breakdown is not a verified discrepancy; malformed rows fail closed.
run(`var dailyMatch={from_utc:'2026-12-06',to_exclusive_utc:'2026-12-09',fees:{provider_days:2,proxy_days:2,matched_days:2,provider_matched_usd:'520',proxy_matched_usd:'795.92',matched_daily:[{day:'2026-12-07',provider_usd:'100',proxy_usd:'0'},{day:'2026-12-08',provider_usd:'420',proxy_usd:'795.92'}]}}`);
assert.match(run('matchedFeeDailyPanel(dailyMatch,3)'),/Provider higher/);
assert.match(run('matchedFeeDailyPanel(dailyMatch,3)'),/Independent proxy higher/);
assert.match(run('matchedFeeDailyPanel(dailyMatch,3)'),/Neither is a verified missing payment/);
assert.match(run('matchedFeeDailyPanel(dailyMatch,3)'),/795\.92/);
assert.equal(run('matchedFeeDailyRows({...dailyMatch.fees,provider_matched_usd:"521"},dailyMatch.from_utc,dailyMatch.to_exclusive_utc,3)'),null);
assert.equal(run('matchedFeeDailyRows({...dailyMatch.fees,matched_daily:[dailyMatch.fees.matched_daily[0],dailyMatch.fees.matched_daily[0]]},dailyMatch.from_utc,dailyMatch.to_exclusive_utc,3)'),null);
assert.equal(run('matchedFeeDailyRows({...dailyMatch.fees,matched_daily:[{...dailyMatch.fees.matched_daily[0],day:"2026-12-09"},dailyMatch.fees.matched_daily[1]]},dailyMatch.from_utc,dailyMatch.to_exclusive_utc,3)'),null);
assert.equal(run('matchedFeeDailyRows({...dailyMatch.fees,matched_daily:undefined},dailyMatch.from_utc,dailyMatch.to_exclusive_utc,3)'),null);

run(`data.aggregates.independent_revenue={status:'observed_only',day_utc:'2026-12-08',report_basis:'single_cycle_checkpoint',hourly_checkpoint:{snapshot_at:'2026-12-09T15:00:00Z',generated_at:'2026-12-09T15:01:00Z',requested_chains:['base','polygon','megaeth','arbitrum'],completed_chains:['base','polygon']}}`);
assert.match(run('independentRevenuePanel()'),/Single-cycle checkpoint used/);
assert.match(run('independentRevenuePanel()'),/2 \/ 4 chain passes/);
assert.match(run('independentRevenuePanel()'),/do not establish complete event coverage/);
assert.equal(run(`hourlyRevenueCheckpointNote({hourly_checkpoint:{requested_chains:['base','base'],completed_chains:['base']}})`),'');
run(`data.aggregates.recovered_financial_windows={fields:{fees:{'7d':{retained_days:6,missing_retained_dates:['2026-12-08']}}}}; data.aggregates.financial_refresh={status:'checked',observed_at:'2026-12-09T15:00:00Z',fields:{fees:{status:'available',latest_returned_day:'2026-12-08',recovered_dates:['2026-12-08']}}}`);
assert.match(run('retainedFinancialGaps()'),/6 \/ 7/);
assert.match(run('retainedFinancialGaps()'),/1 missing/);
assert.match(run('retainedFinancialGaps()'),/Provider refresh/);

run(`var readDetails={multicall_enabled:1,configured_archive_preferred:1,multicall_requests:4,multicall_failures:1,multicall_resolved:3,multicall_valid_words:9,multicall_direct_candidates:3,direct_read_failed:2,direct_reverse_unresolved:1,direct_reverse_conflict:0,index_read_failed:1,decimals_read_failed:0,incomplete_candidate_set:1,archive_deferred:0};var readFixture={name:'arbitrum',identity_recovery:{rpc_attempts:6},identity_read_details:readDetails};`);
assert.match(run('feeIdentityReadDetails([readFixture])'),/Collateral identity read diagnostics/);
assert.match(run('feeIdentityReadDetails([readFixture])'),/Resolved without further reads/);
assert.match(run('feeIdentityReadDetails([readFixture])'),/Yes/);
assert.equal(run('feeIdentityReadDetails([{...readFixture,identity_read_details:{...readDetails,multicall_resolved:4}}])'),'');
assert.equal(run('feeIdentityReadDetails([{name:"arbitrum"}])'),'');
assert.doesNotMatch(run('feeIdentityReadDetails([{...readFixture,identity_read_details:{...readDetails,secret:"private-endpoint"}}])'),/private-endpoint/);
assert.equal(run(`identityRecentCounts({queue_latest_day_processed:5,queue_latest_day_resolved:3,queue_processed:7,queue_resolved:4})`),'3 / 5');
assert.equal(run(`identityRecentCounts({queue_latest_day_processed:5,queue_latest_day_resolved:6,queue_processed:7,queue_resolved:7})`),'—');

// New period diagnostics are a partition of chain-days, not inferred zero fees.
run(`var diagQ={from_utc:'2026-12-02',to_exclusive_utc:'2026-12-09',calendar_days:7};var diagChains=Object.fromEntries(['arbitrum','base','polygon','megaeth'].map(name=>[name,Object.fromEntries(Object.keys(FEE_COMPONENT_LABELS).map(kind=>[kind,{barriers:{no_daily_evidence:7,block_incomplete:0,timestamp_incomplete:0,valuation_incomplete:0,unknown_component:0,complete:0},count_days:0,dated_events:null,valued_events:null,missing_mapping:null,missing_price:null,unknown_reason:null}]))]));var diagRow=diagChains.arbitrum.governance;Object.assign(diagRow,{barriers:{no_daily_evidence:1,block_incomplete:1,timestamp_incomplete:1,valuation_incomplete:1,unknown_component:1,complete:2},count_days:6,dated_events:19,valued_events:8,missing_mapping:8,missing_price:2,unknown_reason:1});var diagR={recovery_periods:{status:'observed_recovery_only',periods:{week:{...diagQ,chains:diagChains}}}};`);
assert.equal(run('feeRecoveryPeriodRows(diagR,diagQ,"week",7).length'),24);
const diagnostics=run('feePeriodRecovery(diagR,diagQ,"week",7)');
assert.match(diagnostics,/Recovery blockers for selected period/);
assert.match(diagnostics,/8 \/ 19/);
assert.match(diagnostics,/2 \/ 28/);
assert.match(diagnostics,/6 \/ 28/);
assert.match(diagnostics,/not verified historical ABI or economic allocation/);
assert.equal(run('feePeriodRecovery({},diagQ,"week",7)'), '');
assert.equal(run('feePeriodRecovery(diagR,{...diagQ,to_exclusive_utc:"2026-12-10"},"week",7)'), '');
assert.equal(run('diagRow.barriers.complete=3;feePeriodRecovery(diagR,diagQ,"week",7)'), '');
assert.equal(run('diagRow.barriers.complete=2;diagRow.missing_mapping=9;feePeriodRecovery(diagR,diagQ,"week",7)'), '');
run('diagRow.missing_mapping=8;diagRow.secret="private-endpoint"');
assert.doesNotMatch(run('feePeriodRecovery(diagR,diagQ,"week",7)'),/private-endpoint/);
assert.equal(run('diagRow.count_days=7;feePeriodRecovery(diagR,diagQ,"week",7)'), '');
assert.equal(run('diagRow.count_days=2;feePeriodRecovery(diagR,diagQ,"week",7)'), '');
run('diagRow.count_days=6');
assert.match(src,/researchDetails\('overview\/independent-revenue-coverage','Why is accounting partial\?'/);
assert.match(src,/researchDetails\('overview\/revenue-coverage','Financial coverage & previous complete periods'/);
console.log('Period recovery partitions, exact dated-event counts, legacy and malformed data rejection, and separate disclosure keys passed.');
run(`var incomplete={...g,fees_coverage_7d:0,revenue_coverage_7d:0,revenue_7d:null,reported_revenue_30d:166192,market_cap:3664739.3644408286};
var proxy={revenue:'3.000000000000000001',fees:'4',fee_days_observed:1,revenue_days_observed:1,proxy_by_chain:{}};
for(const name of ['arbitrum','base','polygon','megaeth'])proxy.proxy_by_chain[name]={revenue:{usd:null,observed_days:0,fully_valued_days:0},fee:{usd:null,observed_days:0,fully_valued_days:0}};
proxy.proxy_by_chain.base={revenue:{usd:proxy.revenue,observed_days:1,fully_valued_days:0},fee:{usd:'4',observed_days:1,fully_valued_days:0}};`);
assert.equal(run('proxyBreakdown(proxy,7).length'),4);
assert.equal(run('proxy.revenue="3";proxyBreakdown(proxy,7)'),null);
assert.equal(run('revenueHeadline(incomplete,"7d").value'),null);
assert.match(run('providerRevenueReference(revenueHeadline(incomplete,"7d"))'),/1\.81×/);
run(`var focused={chain:'arbitrum',from_utc:'2026-12-02',to_exclusive_utc:'2026-12-09',generated_at:'2026-12-09T15:00:00Z',collateral_index:3,queue:{queue_processed:16,queue_resolved:12,queue_unresolved_attempted:4,rpc_attempts:16,queue_budget:16,queue_utc_days_selected:7,queue_utc_days_processed:5}};`);
assert.match(run('focusedRevenueRecoveryPanel([focused])'),/Focused collateral recovery/);
assert.match(run('focusedRevenueRecoveryPanel([focused])'),/5 \/ 7/);
assert.match(run('focusedRevenueRecoveryPanel([focused])'),/12 \/ 16/);
assert.equal(run('focusedRevenueRecoveryPanel([{...focused,chain:"unsupported"}])'),'');
assert.equal(run('focusedRevenueRecoveryPanel([{...focused,queue:{...focused.queue,queue_unresolved_attempted:50}}])'),'');
run(`selectedChain='arbitrum';data.observed_at='2026-12-09T16:00:00Z';var noCounts={barrier:'unknown_component',dated_events:null,valued_events:null,missing_mapping:null,missing_price:null,unknown_reason:null};
var dailyGaps={from_utc:'2026-11-09',to_exclusive_utc:'2026-12-09',rows:[{day:'2026-12-08',chain:'arbitrum',components:{governance:{barrier:'block_incomplete',dated_events:9,valued_events:2,missing_mapping:5,missing_price:2,unknown_reason:0},gns_otc:noCounts}}]};`);
assert.equal(run('dailyRevenueRecoveryRows(dailyGaps,data.observed_at,selectedChain).length'),30);
assert.equal(run('dailyRevenueRecoveryRows(dailyGaps,data.observed_at,selectedChain)[0].totals.missing_mapping'),5);
assert.equal(run('dailyRevenueRecoveryRows(dailyGaps,data.observed_at,selectedChain)[1].totals'),null);
assert.match(run('dailyRevenueRecoveryPanel(dailyGaps)'),/Block coverage · Component evidence/);
assert.match(run('dailyRevenueRecoveryPanel(dailyGaps)'),/1\/2 fee types/);
assert.match(run('dailyRevenueRecoveryPanel(dailyGaps)'),/No daily evidence/);
run('dailyGaps.rows.push(dailyGaps.rows[0]);');
assert.match(run('dailyRevenueRecoveryPanel(dailyGaps)'),/Conflicting or invalid evidence/);
assert.equal(run('dailyRevenueRecoveryRows(dailyGaps,"2026-12-10T00:00:00Z",selectedChain)'),null);
run(`dailyGaps.rows.pop();dailyGaps.rows[0].mapping_backlog={omitted_events:0,indexes:[{collateral_index:3,missing_events:5,blocked_events:1,lookup_keys:2}]};`);
assert.match(run('dailyRevenueRecoveryPanel(dailyGaps)'),/Collateral mapping backlog by index/);
assert.match(run('dailyRevenueRecoveryPanel(dailyGaps)'),/Distinct lookup keys/);
run('dailyGaps.rows[0].mapping_backlog.indexes[0].missing_events=4;');
assert.doesNotMatch(run('dailyRevenueRecoveryPanel(dailyGaps)'),/Collateral mapping backlog by index/);
