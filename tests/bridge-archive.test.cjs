const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#supply/bridges'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
ctx.fixture={aggregates:{supply_audit:{delivery_history:{summary:{matched_deliveries:1,observed_matched_gns:'1.25',conflicting_candidates:0,routes:[{source_chain:'base',destination_chain:'arbitrum',deliveries:1,matched_gns:'1.25'}],matched_by_chain:[{chain:'base',matched_burn_gns:'1.25',matched_mint_gns:null}]},archive_recovery:{status:'available',available_sources:30,checked_available:3,failed_available:1,attempted_this_run:3}}}}};
run('data=fixture');let html=run('retainedBridgePanel()');
assert.match(html,/Archive files checked/);assert.match(html,/3 \/ 30/);assert.match(html,/Matched burn &amp; mint legs/);assert.match(html,/Burned GNS/);assert.match(html,/Minted GNS/);assert.match(html,/1\.25/);assert.match(html,/—/);
run('audit().delivery_history.capacity_reached=true');html=run('retainedBridgePanel()');assert.match(html,/Archive capacity reached/);assert.doesNotMatch(html,/Matched burn &amp; mint legs/);
run('delete audit().delivery_history.archive_recovery; delete audit().delivery_history.summary.matched_by_chain');html=run('retainedBridgePanel()');assert.doesNotMatch(html,/Archive files checked/);
console.log('Bridge archive recovery, native legs, unavailable and legacy rendering passed.');
run('delete audit().bridge_index');assert.equal(run('bridgeIndexPanel()'),'');
run(`audit().bridge_index={rows:[{chain:'arbitrum',status:'available',covered_blocks:100,first_block:1000,last_block:1100,internal_gap_blocks:1,candidate_transactions:3,matched:1,pending_reported:1,unattempted:1,lookups_this_run:2,failed_windows:0},{chain:'base',status:'pin_unavailable',candidate_transactions:99}],pending_example_count:1,pending_examples:[{chain:'arbitrum',destination_chain:'base',source_tx:'0x'+'1'.repeat(64),block:1001,message_status:'INFLIGHT',source_burn_gns:'1.234567',checked_at:'2026-12-10T12:00:00Z'}]}`);
html=run('bridgeIndexPanel()');assert.match(html,/Historical bridge event index/);assert.match(html,/Scanned blocks/);assert.match(html,/Internal gaps/);assert.match(html,/Pin unavailable/);assert.match(html,/INFLIGHT/);assert.match(html,/1\.234567/);assert.doesNotMatch(html,/>99</);assert.match(html,/not current in-flight balances/);
console.log('Historical bridge index coverage and pending evidence passed.');
// The supply route must actually include the new index, not just its standalone renderer.
assert.match(run('renderPage("supply")'),/<h1>/);
assert.match(run('supplyPage.toString()'),/bridgeIndexPanel\(\)/);
if(process.env.METRICS_FIXTURE){ctx.legacy=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(legacy)');assert.equal(run('bridgeIndexPanel()'),'');html=run('supplyPage("bridges")');assert.match(html,/Retained bridge deliveries/);assert.doesNotMatch(html,/Historical bridge event index/);console.log('Uploaded legacy metrics bridge route passed.');}
run(`audit().apechain_bridge={gateway:'0x'+'1'.repeat(40),active_gateway:'0x'+'1'.repeat(40),child_token:'0x'+'2'.repeat(40),mapped_child:'0x'+'3'.repeat(40),root_token:'0x'+'4'.repeat(40),mapped_root:null,observed_gateway_balance_gns:'100',mapping_matches:null,state:'rpc_read_failed'}`);
html=run('apePanel()');assert.match(html,/Canonical mapping evidence/);assert.match(html,/Mismatch/);assert.match(html,/Observed gateway balance/);assert.match(html,/diagnostic only/);assert.match(html,/data-address="0x3333333333333333333333333333333333333333"/);assert.match(html,/Unavailable/);
run('audit().apechain_bridge.escrow_minus_child_supply="0.000000000000000001"');assert.match(run('apePanel()'),/0\.000000000000000001/);
console.log('Partial mapping evidence, direct address links and exact residual passed.');
