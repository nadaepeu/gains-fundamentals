const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),wallet='0x1b10bb2958a3dfeca6f16919dba47f5bf4a2e2ea',gns='0xfb1aaba03c31ea98a3eec7591808acb1947ee7ac',usdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913',block_hash='0x'+'b'.repeat(64),block=10;
ctx.fixture={chains:[{chain:'base',block,block_hash,token:'https://basescan.org/address/'+gns,configured_treasury:'0x'+'1'.repeat(40)}],aggregates:{provisional_treasury:{schema:1,chain:'base',address:wallet,attribution:'pending_confirmation',block,block_hash,tokens:[{token:gns,amount:'20',usd:'10'},{token:usdc,amount:'0',usd:'0'}],direct_erc20_usd:'10',lp_manager:'0x03a520b32c04bf3beef7beb72e919cf822ed34f1',lp_nft_count:'4',native_balance:'0'}},wallet_tokens:[]};
run('data=fixture');assert.equal(run('provisionalTreasuryEvidence().subtotal'),10);assert.equal(run('provisionalTreasuryEvidence().gns'),'20');assert.equal(run('provisionalTreasuryEvidence().count'),'4');
const html=run('provisionalTreasurySummary(1000)');assert.match(html,/Pending confirmation/);assert.match(html,/Direct GNS \/ effective supply/);assert.match(html,/2%/);assert.match(html,/Separate from the protocol asset estimate and POL totals/);assert.match(html,/basescan.org\/address\/0x1b10bb/);assert.match(html,/Uniswap LP NFTs/);
assert.equal(run('treasuryGnsLiquidity(fixture).total'),null);
ctx.fixture.aggregates.provisional_treasury.tokens[0].amount='0';ctx.fixture.aggregates.provisional_treasury.tokens[0].usd='0';ctx.fixture.aggregates.provisional_treasury.direct_erc20_usd='0';assert.equal(run('provisionalTreasuryEvidence().subtotal'),0);
ctx.fixture.aggregates.provisional_treasury.tokens[0].amount=null;assert.equal(run('provisionalTreasuryEvidence().subtotal'),null);assert.equal(run('provisionalTreasuryEvidence().gns'),null);
ctx.fixture.aggregates.provisional_treasury.tokens[0].amount='0';ctx.fixture.aggregates.provisional_treasury.tokens.push({...ctx.fixture.aggregates.provisional_treasury.tokens[0]});assert.equal(run('provisionalTreasuryEvidence().gns'),null);ctx.fixture.aggregates.provisional_treasury.tokens.pop();
ctx.fixture.aggregates.provisional_treasury.block_hash='0x'+'a'.repeat(64);assert.equal(run('provisionalTreasuryEvidence().count'),null);assert.match(run('provisionalTreasurySummary(1000)'),/Awaiting same-block observation/);
ctx.fixture.aggregates.provisional_treasury.block_hash=block_hash;ctx.fixture.wallet_tokens.push({chain:'base',wallet});assert.equal(run('provisionalTreasuryEvidence().subtotal'),null);assert.match(run('provisionalTreasurySummary(1000)'),/Already listed in another account/);ctx.fixture.wallet_tokens=[];
delete ctx.fixture.aggregates.provisional_treasury;assert.match(run('provisionalTreasurySummary(1000)'),/Pending confirmation/);assert.equal(run('provisionalTreasuryEvidence().subtotal'),null);
console.log('Provisional Base treasury: pending label, pinned balances, exact asset identity, legitimate zero, missing/duplicate evidence, stale pin and accounting isolation passed.');
// Same-pin provisional LP principal stays out of confirmed asset and POL calculations.
const candidate={schema:1,chain:'base',address:wallet,attribution:'pending_confirmation',block,block_hash,tokens:[{token:gns,amount:'20',usd:'10'},{token:usdc,amount:'0',usd:'0'}],direct_erc20_usd:'10',lp_manager:'0x03a520b32c04bf3beef7beb72e919cf822ed34f1',lp_nft_count:'4',native_balance:'0'};
const lp={complete:true,observed:4,matched:2,funded:1,gns:'500',usdc:'75.25',usd:'325.25'};
ctx.fixture.aggregates.provisional_treasury={...candidate,lp_principal:{...lp}};
assert.equal(run('provisionalTreasuryEvidence().lp.gns'),'500');
assert.equal(run('provisionalTreasuryEvidence().lp.usdc'),'75.25');
assert.equal(run('provisionalTreasuryEvidence().lp.usd'),'325.25');
assert.equal(run('provisionalTreasuryEvidence().subtotal'),10);
assert.equal(run('treasuryGnsLiquidity(fixture).total'),null);
let lpHtml=run('provisionalTreasurySummary(1000)');
assert.match(lpHtml,/GNS\/USDC LP principal/);assert.match(lpHtml,/1 funded \/ 2 matched NFTs/);assert.match(lpHtml,/75.25/);assert.match(lpHtml,/Full-decrease simulation/);
for(const bad of [{complete:false},{observed:3},{observed:21},{matched:5},{funded:3},{funded:0},{gns:null},{gns:'-1'},{usdc:'1e309'}]){
  ctx.fixture.aggregates.provisional_treasury.lp_principal={...lp,...bad};assert.equal(run('provisionalTreasuryEvidence().lp'),null);assert.match(run('provisionalTreasurySummary(1000)'),/LP principal: unavailable/);
}
ctx.fixture.aggregates.provisional_treasury.lp_principal={...lp,usd:null};
assert.equal(run('provisionalTreasuryEvidence().lp.usd'),null);assert.equal(run('provisionalTreasuryEvidence().lp.gns'),'500');
ctx.fixture.aggregates.provisional_treasury.lp_principal={...lp,usd:'0'};assert.equal(run('provisionalTreasuryEvidence().lp.usd'),null);
ctx.fixture.aggregates.provisional_treasury.lp_principal={...lp,funded:0,gns:'0',usdc:'0',usd:'0'};assert.equal(run('provisionalTreasuryEvidence().lp.usd'),'0');
ctx.fixture.aggregates.provisional_treasury.block_hash='0x'+'a'.repeat(64);assert.equal(run('provisionalTreasuryEvidence().lp'),null);
ctx.fixture.aggregates.provisional_treasury.block_hash=block_hash;
ctx.fixture.dex_positions=[{chain:'base',owner:wallet}];assert.equal(run('provisionalTreasuryEvidence().lp'),null);assert.match(run('provisionalTreasurySummary(1000)'),/Already listed in another account/);ctx.fixture.dex_positions=[];
console.log('Provisional LP principal: same-pin completeness, native and USD values, zero versus missing, overlap, and unchanged confirmed totals passed.');
const pool='0x'+'3'.repeat(40), side={total_gns:1000,total_quote:200,identified_gns:250,identified_quote:50};
const depth={schema:1,status:'complete',combined_gns:'520',funded_pools:1,matched_pools:1,pools:[{address:pool,buy:side,sell:side}]};
ctx.fixture.aggregates.provisional_treasury={...candidate,lp_principal:{...lp},depth};
assert.equal(run('provisionalTreasuryEvidence().combinedGns'),'520');
assert.equal(run('provisionalTreasuryEvidence().depth.matched'),1);
assert.match(run('provisionalTreasurySummary(1000)'),/52%/);assert.match(run('provisionalTreasurySummary(1000)'),/25%/);
assert.match(run('provisionalTreasurySummary(1000)'),/before fees/);
for(const bad of [{combined_gns:'521'},{combined_gns:null}]){
  ctx.fixture.aggregates.provisional_treasury.depth={...depth,...bad};assert.equal(run('provisionalTreasuryEvidence().combinedGns'),null);
}
for(const bad of [{matched_pools:0},{pools:[{address:pool,buy:side,sell:{...side,identified_gns:1001}}]},{funded_pools:2},{pools:[{address:'invalid',buy:side,sell:side}]}]){
  ctx.fixture.aggregates.provisional_treasury.depth={...depth,...bad};assert.equal(run('provisionalTreasuryEvidence().depth'),null);
}
ctx.fixture.aggregates.provisional_treasury.depth={...depth,status:'partial',matched_pools:0,pools:[{address:pool,buy:side,sell:null}]};
assert.equal(run('provisionalTreasuryEvidence().depth.rows[0].sell'),null);
assert.match(run('provisionalTreasurySummary(1000)'),/0 \/ 1 funded pools/);
ctx.fixture.aggregates.provisional_treasury.block_hash='0x'+'c'.repeat(64);assert.equal(run('provisionalTreasuryEvidence().combinedGns'),null);assert.equal(run('provisionalTreasuryEvidence().depth'),null);
console.log('Provisional depth: combined exposure, per-side bounds, pool coverage, missing values, and stale pin passed.');
ctx.fixture.observed_at='2026-12-15T10:00:00Z';
ctx.fixture.aggregates.provisional_treasury_history={schema:1,chain:'base',address:wallet,attribution:'pending_confirmation',days:[{day:'2026-12-14',observed_at:'2026-12-14T10:00:00Z',block,block_hash,direct_gns:'4',direct_usdc:'2',lp_gns:'500',lp_usdc:'75.25',lp_usd:'325.25',nft_count:4,funded_count:1},{day:'2026-12-15',observed_at:'2026-12-15T10:00:00Z',block,block_hash,direct_gns:'5',lp_gns:null,lp_usdc:null,nft_count:5,funded_count:null}]};
assert.match(run('provisionalTreasuryHistory()'),/Provisional treasury history/);
// Use expanded content so chart data and observed values are tested rather than only the summary label.
run(`uiPrefs.set("assets/provisional-history",true)`);
assert.match(run('provisionalTreasuryHistory()'),/504/);
assert.match(run('provisionalTreasuryHistory()'),/Missing days and incomplete observations are not zero/);
ctx.fixture.aggregates.provisional_treasury_history.days[0].block_hash='bad';assert.doesNotMatch(run('provisionalTreasuryHistory()'),/504/);
ctx.fixture.aggregates.provisional_treasury_history.days.push({...ctx.fixture.aggregates.provisional_treasury_history.days[1]});assert.doesNotMatch(run('provisionalTreasuryHistory()'),/5 \/ 5/);
// Fee stock bounds require matching NFT inventory and exact integer arithmetic.
const pos={id:'7',pool,liquidity_raw:'100',legs:[{token:usdc,stored_raw:'3000000',collectible_raw:'5000000',fee_lower_raw:'2000000',fee_upper_raw:'5000000'},{token:gns,stored_raw:'0',collectible_raw:'1000000000000000000',fee_lower_raw:'1000000000000000000',fee_upper_raw:'1000000000000000000'}]};
ctx.pos=pos;
assert.equal(run('provisionalPositionRows([pos],1,1)[0].legs[0].lower'),2_000_000n);
assert.equal(run('provisionalPositionRows([pos,pos],2,2)'),null);
assert.equal(run('provisionalPositionRows([pos],1,0)'),null);
assert.equal(run('provisionalPositionRows([{...pos,liquidity_raw:"0"}],1,0)[0].legs[0].lower'),null);
assert.equal(run('provisionalPositionRows([{...pos,legs:[{...pos.legs[0],fee_lower_raw:"3"},pos.legs[1]]}],1,1)[0].legs[0].lower'),null);
ctx.fixture.aggregates.provisional_treasury={...candidate,lp_principal:{...lp,matched:1},lp_positions:[pos]};
run('uiPrefs.set("assets/provisional-fees",true)');
assert.match(run('provisionalTreasurySummary(1000)'),/currently collectible fees, not historical fee income/);
assert.match(run('provisionalTreasurySummary(1000)'),/2 USDC/);
assert.equal(run('provisionalPositionChanges([{block:1,positions:[{id:"7",pool:pos.pool,liquidity:"100"}]},{block:2,positions:[{id:"7",pool:pos.pool,liquidity:"200"},{id:"8",pool:pos.pool,liquidity:"100"}]}])[1].changed'),1);
assert.equal(run('provisionalPositionChanges([{block:1,positions:[]},{block:2,positions:null}])[1].appeared'),null);
assert.equal(run('provisionalPositionChanges([{block:2,positions:[]},{block:1,positions:[]}])[1].appeared'),null);
console.log('Provisional NFT fee bounds and inventory comparisons passed.');
const kinds=['IncreaseLiquidity','DecreaseLiquidity','Collect','Transfer'];
const totals=Object.fromEntries(kinds.map(k=>[k,{count:k==='Collect'?1:0,gns:k==='Transfer'?null:k==='Collect'?'0.000000000000000001':'0',usdc:k==='Transfer'?null:k==='Collect'?'2':'0'}]));
const events={schema:1,chain:'base',address:wallet,manager:candidate.lp_manager,attribution:'pending_confirmation',block,block_hash,status:'observed',rows:[{id:'7',pool,status:'observed',start:1,end:10,end_hash:block_hash,lag_blocks:0,totals}],recent_events:[{id:'7',kind:'Collect',block:10,block_hash,log_index:0,tx_hash:'0x'+'a'.repeat(64),gns_raw:'1',usdc_raw:'2000000',recipient:wallet}],omitted_events:0};
ctx.fixture.aggregates.provisional_treasury_events=structuredClone(events);
run('uiPrefs.set("assets/provisional-events",true)');
assert.equal(run('provisionalEventEvidence(provisionalTreasuryEvidence()).events.length'),1);
assert.match(run('provisionalTreasurySummary(1000)'),/Collect event amounts may include removed principal/);
assert.match(run('provisionalTreasurySummary(1000)'),/basescan.org\/tx\/0xaaaa/);
for(const bad of [{block_hash:'0x'+'c'.repeat(64)},{rows:[{...events.rows[0],end:11}]},{rows:[{...events.rows[0],totals:{...totals,Collect:{count:0,gns:'0',usdc:'0'}}}]},{recent_events:[...events.recent_events,...events.recent_events]},{recent_events:[{...events.recent_events[0],recipient:'<script>'}]}]){
  ctx.fixture.aggregates.provisional_treasury_events={...structuredClone(events),...bad};assert.equal(run('provisionalEventEvidence(provisionalTreasuryEvidence())'),null);
}
ctx.fixture.aggregates.provisional_treasury_events={...events,status:'unavailable',rows:[{id:'7',pool,status:'conflict'}],recent_events:[]};
assert.match(run('provisionalTreasurySummary(1000)'),/conflict/);
console.log('Provisional NFT event history: pin, coverage, native precision, duplicate and conflict safeguards passed.');

ctx.boundRow={...events.rows[0],totals:{...totals,Transfer:{count:1,gns:null,usdc:null}},collection_fee_bounds:{mint_block:1,status:'mint_to_pin_event_bounds',gns:{lower:'0.000000000000000001',upper:'0.000000000000000001'},usdc:{lower:'2',upper:'2'}}};
assert.equal(run('provisionalCollectionBounds(boundRow).usdc.lower'),'2');
ctx.boundRow.collection_fee_bounds.gns.lower='0';assert.equal(run('provisionalCollectionBounds(boundRow)'),null);
ctx.boundRow.collection_fee_bounds.gns.lower='0.000000000000000001';ctx.boundRow.lag_blocks=1;assert.equal(run('provisionalCollectionBounds(boundRow)'),null);
console.log('Mint-to-pin fee bounds: exact arithmetic and current coverage passed.');
