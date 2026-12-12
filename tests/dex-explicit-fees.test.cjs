const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr=c=>'0x'+c.repeat(40),t=Date.parse('2026-12-09T00:00:00Z')/1000;
const p={chain:'base',address:addr('1'),gns_token:addr('2'),quote_token:addr('3'),kind:'aerodrome_volatile',snapshot_block:200,retained_windows:1,windows:[{from_block:1,to_block:2,from_timestamp:t,to_timestamp:t+1,fee_evidence:'aerodrome_fees_event_v1',days:[{day:'2026-12-09',actions:{fee:{events:1,gns:'0.000000000000000001',quote:'0.2'}}}]}]};
ctx.fixture={observed_at:'2026-12-12T12:00:00Z',aggregates:{dex_fee_history:{schema:1,pools:[p]},dex_event_history:{schema:1,pools:[p]}}};run('data=fixture;selectedChain="all"');assert.equal(run('dexEventPools("dex_fee_history").length'),1);assert.equal(run('dexEventAmount(dexEventValues(dexEventPools("dex_fee_history")[0],"fee"),"gns")'),'0.000000000000000001');assert.match(run('dexExplicitFeeHistoryPanel()'),/Gross pool fee accrual/);p.windows[0].fee_evidence='wrong';assert.equal(run('dexEventPools("dex_fee_history").length'),0);assert.match(run('dexExplicitFeeHistoryPanel()'),/Missing coverage is not zero fees/);p.windows[0].fee_evidence='aerodrome_fees_event_v1';p.windows[0].days[0].actions.fee.gns='-1';assert.equal(run('dexEventPools("dex_fee_history").length'),0);p.kind='quickswap_v2';assert.equal(run('dexEventPools().length'),1);assert.equal(run('dexEventPools("dex_fee_history").length'),0);console.log('Explicit fee evidence, exact native amount, missing coverage and reserve pool compatibility passed.');

assert.deepEqual(JSON.parse(run(`JSON.stringify(dexExplicitFeeDaily({windows:[{from_timestamp:${t},to_timestamp:${t+1},days:[{day:"2026-12-09",actions:{fee:{gns:"0.1",quote:"2",events:1}}}]},{from_timestamp:${t},to_timestamp:${t+1},days:[{day:"2026-12-09",actions:{fee:{gns:"0.2",quote:"3",events:2}}}]}]}))`)),[{day:"2026-12-09",gns:"0.3",quote:"5",events:3}]);

assert.equal(run(`dexExplicitFeeTrend({windows:[{from_timestamp:${t},to_timestamp:${t+86400},days:[{day:"2026-12-09",actions:{fee:{gns:"0.1",quote:"2",events:1}}},{day:"2026-12-10",actions:{fee:{gns:"0.2",quote:"3",events:1}}}]}]}).at(-1).cumulativeGns`),"0.3");

assert.equal(run(`dexExplicitFeeTokenTotals([{chain:"base",gns_token:fixture.aggregates.dex_fee_history.pools[0].gns_token,quote_token:fixture.aggregates.dex_fee_history.pools[0].quote_token,retainedDaily:{days:[{actions:{fee:{gns:"1",quote:"2"}}}]}}]).length`),2);

assert.match(run("dexExplicitFeeScanSummary([{windows:[]},{windows:[{days:[]}]}])"),/Scanned pools without retained events/);

assert.match(run(`dexHistoricalCohortPanel(new Map([["a",{chain:"base",address:fixture.aggregates.dex_fee_history.pools[0].address}]]),new Map(),[])`),/Why pools are excluded from the comparison \(1\)/);
