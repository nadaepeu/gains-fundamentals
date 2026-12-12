const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);const A='0x'+'1'.repeat(40),G='0x'+'2'.repeat(40),Q='0x'+'3'.repeat(40),H='0x'+'4'.repeat(64),M='0x'+'5'.repeat(40),O='0x'+'6'.repeat(40),utc='2026-12-09T23:00:00+00:00';
ctx.pool={chain:'arbitrum',address:A,gns_token:G,quote_token:Q,profile_kind:'concentrated_ticks',status:'observed_window',window_only:false,full_range_status:'complete_tick_coverage',block:123,block_hash:H,timestamp:1000,quote_price_usd:2,quote_price_timestamp:1000,spot_quote_per_gns:4,bands:[{lower_quote_per_gns:1,upper_quote_per_gns:16,liquidity_raw:100,gns_in_band:25,quote_in_band:100}]};
ctx.fixture={observed_at:utc,chains:[{chain:'arbitrum',block:123,block_hash:H,utc,configured_treasury:O}],dex_positions:[{chain:'arbitrum',manager:M,owner:O,pool:A,id:'1',block:123,block_utc:utc,tokens:[{token:G,principal:5},{token:Q,principal:20}]}],aggregates:{dex_liquidity_history:{schema:1,days:[]}}};
run('data=fixture;selectedChain="all"');let r=run('dexOwnershipRows([pool])[0]');assert.equal(r.gns,5);assert.equal(r.remainingGns,20);assert.equal(r.remainingQuote,80);assert.equal(r.share,20);
run('fixture.dex_positions[0].owner=pool.address');assert.equal(run('dexOwnershipRows([pool])[0].gns'),null);run('fixture.dex_positions[0].owner=fixture.chains[0].configured_treasury;delete fixture.chains[0].configured_treasury');assert.equal(run('dexOwnershipRows([pool])[0].gns'),null);ctx.fixture.chains[0].configured_treasury=O;
run('fixture.dex_positions[0].block=124');assert.equal(run('dexOwnershipRows([pool])[0].gns'),null);run('fixture.dex_positions[0].block=123;fixture.dex_positions.push(fixture.dex_positions[0])');assert.equal(run('dexOwnershipRows([pool])[0].gns'),null);run('fixture.dex_positions.pop()');
assert.equal(run('dexOwnershipRows([{...pool,window_only:true}]).length'),0);
assert.match(run('dexCustomTarget="18";dexCustomTargetPanel([pool],{reference:8},{rows:[]})'),/Buy GNS to \$18/);assert.match(run('dexCustomTarget="2";dexCustomTargetPanel([pool],{reference:8},{rows:[]})'),/Sell GNS to \$2/);assert.match(run('dexCustomTarget="-1";dexCustomTargetPanel([pool],{reference:8},{rows:[]})'),/Enter a positive price/);assert.match(run('dexCustomTarget="8";dexCustomTargetPanel([pool],{reference:8},{rows:[]})'),/Enter a positive price/);
const hist={chain:'arbitrum',address:A,gns_token:G,quote_token:Q,kind:'concentrated_ticks',gns:25,quote:100,quote_usd:200,bands:{'5':{gns:3,quote_usd:12},'10':{gns:5,quote_usd:20},'25':{gns:10,quote_usd:40}}};
ctx.fixture.aggregates.dex_liquidity_history.days=[{day:'2026-12-08',observed_at:'2026-12-08T23:00:00Z',pools:[hist]},{day:'2026-12-09',observed_at:utc,pools:[{...hist,bands:{...hist.bands,'10':{gns:6,quote_usd:22}}}]}];
assert.match(run('dexHistoricalLiquidityPanel()'),/1 comparable priced pools/);assert.match(run('dexHistoricalLiquidityPanel()'),/GNS share/);assert.equal(run('dexHistoryMap(fixture.aggregates.dex_liquidity_history.days[0]).size'),1);
ctx.fixture.aggregates.dex_liquidity_history.days[1].pools.push(hist);assert.equal(run('dexHistoryMap(fixture.aggregates.dex_liquidity_history.days[1]).size'),0);ctx.fixture.aggregates.dex_liquidity_history.days[1].pools.pop();
run('selectedChain="base"');assert.match(run('dexHistoricalLiquidityPanel()'),/0 comparable priced pools/);run('selectedChain="all"');
assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"dex_liquidity_history"},"overview",{})'),true);assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"dex_liquidity_history"},"distribution",{})'),false);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);dexCustomTarget=".20";selectedChain="all"');const rs=run('dexOwnershipRows(dexPoolProfiles())');console.log('Real snapshot ownership:',rs.length,rs.filter(r=>r.gns!==null).length);assert.ok(rs.some(r=>r.gns>0));const html=run('dexMarketPage()');assert.match(html,/Target price \(USD \/ GNS\)/);assert.match(html,/Historical liquidity/);assert.doesNotMatch(html,/>NaN<|>undefined</);}
console.log('Custom target, pinned ownership, history matching and deferred history passed.');
ctx.fixture.aggregates.dex_event_history={schema:1,pools:[{chain:'arbitrum',address:A,gns_token:G,quote_token:Q,kind:'v3',snapshot_block:123,windows:[{from_block:100,to_block:110,from_timestamp:1000,to_timestamp:1100,days:[{day:'2026-12-09',actions:{add:{gns:'0.000000000000000001',quote:'1.2',events:1}}}]}]}]};
run('data=fixture;selectedChain="all"');assert.equal(run('dexEventPools().length'),1);assert.equal(run('dexEventAmount([{gns:"0.000000000000000001"},{gns:"2.3"}],"gns")'),'2.300000000000000001');assert.equal(run('dexEventAmount([{}],"gns")'),null);assert.match(run('dexLiquidityEventsPanel()'),/Added principal/);assert.match(run('dexLiquidityEventsPanel()'),/scanned-window subtotals/);assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"dex_event_history"},"overview",{})'),true);assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"dex_event_history"},"distribution",{})'),false);run('selectedChain="base"');assert.match(run('dexLiquidityEventsPanel()'),/No verified event scan windows/);run('selectedChain="all"');
ctx.fixture.aggregates.dex_swap_history={schema:1,pools:[{...ctx.fixture.aggregates.dex_event_history.pools[0],windows:[{from_block:100,to_block:110,from_timestamp:1000,to_timestamp:1100,days:[{day:'2026-12-09',actions:{buy:{gns:'3.4',quote:'1.2',events:1},ambiguous:{gns:'5',quote:'7',events:1}}}]}]}]};
run('data=fixture;selectedChain="all"');assert.match(run('dexSwapHistoryPanel()'),/GNS buys/);assert.match(run('dexSwapHistoryPanel()'),/Ambiguous legs/);assert.match(run('dexSwapHistoryPanel()'),/Observed swap fees/);assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"dex_swap_history"},"overview",{})'),true);assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"dex_swap_history"},"distribution",{})'),false);run('selectedChain="base"');assert.match(run('dexSwapHistoryPanel()'),/No verified swap scan windows/);run('selectedChain="all"');

ctx.fixture.aggregates.dex_liquidity_history.days.forEach((d,i)=>{d.pools[0].depth={'10':{buy:{gns:1+i,quote_usd:8+i},sell:null}};});
assert.match(run('dexHistoricalLiquidityPanel()'),/Historical price impact/);assert.equal(run('dexHistoricalDepth(dexHistoryDays(),dexHistoryDays()[0],dexHistoryDays()[1],"10")[0].history[1].usd'),9);assert.equal(run('dexHistoricalDepth(dexHistoryDays(),dexHistoryDays()[0],dexHistoryDays()[1],"10")[1].history[0].usd'),null);

ctx.fixture.aggregates.dex_event_history.pools[0].kind='lb_v2_1';assert.equal(run('dexEventPools().length'),1);assert.match(run('dexLiquidityEventsPanel()'),/Liquidity Book deposit/);ctx.fixture.aggregates.dex_swap_history.pools[0].kind='lb_v2_1';assert.match(run('dexSwapHistoryPanel()'),/multiple bin-level logs/);

ctx.fixture.aggregates.dex_liquidity_history.days.forEach((d,i)=>{d.pools[0].venue='Uniswap';d.pools[0].gns=25+i;});
assert.equal(run('dexHistoricalDistribution(dexHistoryDays()[0],dexHistoryDays()[1],"venue")[0].gnsEnd'),26);assert.equal(run('dexHistoricalDistribution(dexHistoryDays()[0],dexHistoryDays()[1],"chain")[0].shareEnd'),100);assert.match(run('dexHistoricalLiquidityPanel()'),/Liquidity distribution changes/);
ctx.fixture.aggregates.dex_liquidity_history.days[1].pools[0].venue='Other';assert.equal(run('dexHistoricalDistribution(dexHistoryDays()[0],dexHistoryDays()[1],"venue").length'),0);

assert.match(run('dexHistoricalLiquidityPanel()'),/2 retained daily observations/);
assert.doesNotMatch(run('dexHistoricalLiquidityPanel()'),/30-day retention limit/);
ctx.fixture.aggregates.dex_liquidity_history.retention_days=365;
assert.match(run('dexHistoricalLiquidityPanel()'),/365-day retention limit/);

// Coverage distinguishes missing scans, gaps, publication limits and head lag.
assert.equal(run('dexEventCoverage({windows:[],retained_windows:0,snapshot_block:123}).blocks'),null);
assert.equal(run('dexEventCoverage({windows:[],retained_windows:0,snapshot_block:123}).status'),'Not scanned');
ctx.coveragePool={snapshot_block:130,retained_windows:5,windows:[{from_block:100,to_block:105},{from_block:109,to_block:110}]};
assert.equal(run('dexEventCoverage(coveragePool).blocks'),8);assert.equal(run('dexEventCoverage(coveragePool).gaps'),3);assert.equal(run('dexEventCoverage(coveragePool).lag'),20);assert.equal(run('dexEventCoverage(coveragePool).omitted'),3);
run('coveragePool.windows[1].from_block=106');assert.equal(run('dexEventCoverage(coveragePool).status'),'Publication limited');
run('fixture.aggregates.dex_event_history.pools[0].windows=[]');assert.match(run('dexLiquidityEventsPanel()'),/Not scanned/);assert.match(run('dexLiquidityEventsPanel()'),/0\/1 supported pools/);
run('delete fixture.aggregates.dex_event_history');assert.match(run('dexLiquidityEventsPanel()'),/metadata unavailable/);
assert.equal(run('dexSwapMarked([{quote_turnover_usd_estimate:"2.5"},{quote_turnover_usd_estimate:null}]).value'),'2.5');
assert.equal(run('dexSwapMarked([{quote_turnover_usd_estimate:null}]).value'),null);
assert.equal(run('dexSwapMarked([{quote_turnover_usd_estimate:"0"}]).value'),'0');
assert.equal(run('dexSwapFeeRows([{kind:"lb_v2_1",windows:[{days:[]}]}])[0].amount("total_gns")'),null);
assert.equal(run('dexSwapFeeRows([{kind:"lb_v2_1",windows:[{fee_evidence:"lb_swap_event_v1",days:[]}]}])[0].amount("total_gns")'),'0');
run('fixture.aggregates.dex_swap_history.pools[0].windows[0].days[0].actions.buy.quote_turnover_usd_estimate="1.2"');
assert.match(run('dexSwapHistoryPanel()'),/Marked turnover/);assert.match(run('dexSwapHistoryPanel()'),/Liquidity Book swap fees/);

assert.equal(run('dexEventAmount([{gns:"1E-18"},{gns:"2.3"}],"gns")'),'2.300000000000000001');
assert.equal(run('dexEventAmount([{gns:"1E999999"}],"gns")'),null);
assert.equal(run('dexSwapFeeRows([{kind:"lb_v2_1",windows:[{fee_evidence:"lb_swap_event_v1",days:[{actions:{buy:{fees:{total_gns:"1",total_quote:"0",dex_protocol_gns:"0.2",dex_protocol_quote:"0",lp_gns:"0.8",lp_quote:"0"}}}}]},{days:[]}]}])[0].amount("lp_gns")'),'0.8');

assert.equal(run(`dexHistoricalConcentration(new Map([["a",{gns:100,quote_usd:200,bands:{10:{gns:20,quote_usd:40}}}]]),new Map([["a",{gns:100,quote_usd:200,bands:{10:{gns:30,quote_usd:60}}}]]))[3].ge`),30);

assert.match(run(`dexHistoricalDistributionPanel(...fixture.aggregates.dex_liquidity_history.days)`),/Share change \(pp\)/);

assert.equal(run(`dexOwnershipSummary([{gns:5,r:{g:25}},{gns:null,r:{g:75}}]).minimum`),5);
