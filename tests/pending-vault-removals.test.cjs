const {localStamp}=require("./local-time-fixture.cjs");
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#vaults'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const address=x=>'0x'+x.repeat(40), word=x=>BigInt(x).toString(16).padStart(64,'0'), addrWord=x=>x.slice(2).padStart(64,'0');
const v={chain:'arbitrum',vault:'gDAI',contract:'https://arbiscan.io/address/'+address('a'),asset:address('d'),asset_symbol:'DAI',asset_decimals:18,share_decimals:6,oc_units:'10000',oc_basis:'validated_reward_inclusive_capital',accounting:{status:'formula_matched'}};
const op={id:'0x'+'b'.repeat(64),index:1,target:address('a'),selector:'0xe66a6e3b',calldata:'0xe66a6e3b'+word(1500n*10n**18n)+addrWord(address('c')),requested_raw:String(1500n*10n**18n),requested_unit:'collateral',requested_receiver:address('c'),status:'waiting',ready_at:1797098669,transaction:'0x'+'d'.repeat(64)};
function set(ops,vs=[v]){ctx.snapshot={observed_at:'2026-12-09T10:17:00Z',vaults:vs,chains:[{chain:'arbitrum'}],aggregates:{timelocks:{arbitrum:{controllers:[{address:address('e'),operations:ops}],vault_queue_coverage:[{address:address('a'),indexed_controller_history_complete:false,indirect_routes_verified:false,active_asset_calls:1}]}}}};run('data=snapshot;selectedChain="all"');}
set([op,op]);assert.equal(run('pendingVaultRequests().rows.length'),1);assert.equal(run('pendingVaultRequests().rows[0].amount'),'1500');let html=run('pendingVaultRemovalPanel()');for(const text of ['1.5K DAI','15%','Waiting for delay',localStamp(op.ready_at*1000),'Ordinary LP withdrawal requests','Not indexed','0/1 with complete','https://arbiscan.io/tx/'])assert.ok(html.includes(text),text);
set([op,{...op,status:'executed'}]);assert.equal(run('pendingVaultRequests().rows.length'),0);assert.equal(run('pendingVaultRequests().conflicts'),1);
set([{...op,status:'executed'}]);assert.equal(run('pendingVaultRequests().rows.length'),0);
set([{...op,requested_raw:'1'}]);assert.equal(run('pendingVaultRequests().rows[0].amount'),null);assert.match(run('pendingVaultRemovalPanel()'),/amount\(s\) unavailable/);
set([{...op,calldata:op.calldata+'00'}]);assert.equal(run('pendingVaultRequests().rows[0].amount'),null);
set([{...op,calldata:'0xe66a6e3b'+word(1)+word(1n<<160n),requested_raw:'1',requested_receiver:null}]);assert.equal(run('pendingVaultRequests().rows[0].amount'),null);
set([{...op,selector:'0xba087652',calldata:'0xba087652'+word(1234567)+addrWord(address('c'))+addrWord(address('f')),requested_unit:'shares',requested_raw:'1234567'}]);assert.equal(run('pendingVaultRequests().rows[0].amount'),'1.234567');assert.match(run('pendingVaultRemovalPanel()'),/Scheduled LP redemption/);assert.doesNotMatch(run('pendingVaultRemovalPanel()'),/Known requested asset removals/);
set([op,{...op,index:2}]);assert.match(run('pendingVaultRemovalPanel()'),/3K DAI/);assert.match(run('pendingVaultRemovalPanel()'),/30%/);
run('selectedChain="base"');assert.equal(run('pendingVaultRequests().rows.length'),0);
set([op]);assert.doesNotMatch(run('vaults("overview")'),/<h2>Pending withdrawals &amp; fund removals<\/h2>/);assert.match(run('vaults("governance")'),/Pending withdrawals &amp; fund removals/);
run('data.aggregates={};');assert.match(run('pendingVaultRemovalPanel()'),/Queue evidence unavailable/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all"');const r=run('pendingVaultRequests()');assert.equal(r.rows.filter(x=>x.kind==='Asset removal').length,2);assert.equal(r.rows.reduce((n,x)=>n+Number(x.amount),0),9000);html=run('pendingVaultRemovalPanel()');for(const text of ['9K DAI','7.5K DAI','1.5K DAI','76.46%','18.3%','0/10 with complete'])assert.ok(html.includes(text),text);console.log('Uploaded snapshot: two pending DAI removals, 9000 DAI total; 0/10 complete vault indexes.');}
console.log('Pending vault removal ABI, status, deduplication, units, coverage and layout tests passed.');

set([op]);assert.match(run("pendingVaultRemovalPanel()"),/#vaults\/locks/);
