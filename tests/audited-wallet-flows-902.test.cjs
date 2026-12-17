const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`walletKnownToken=()=> 'USDC';
var address902='0x'+'b'.repeat(40);
var row902={token:address902,decimals:6,opening_raw:'100',closing_raw:'101',inflow_raw:'5',outflow_raw:'4',both_directions_scanned:true};
var scan902={chain:'arbitrum',wallet:address902,role:'treasury',blocks:[2,3],block_times:[1765900000,1765900010],
    incoming_complete:true,outgoing_complete:true,balance_reconciliation:[row902]};
var last902={...scan902,blocks:[4,5],block_times:[1765900010,1765900020],balance_reconciliation:[
    {...row902,opening_raw:'101',closing_raw:'104',inflow_raw:'5',outflow_raw:'2'}]};
var flow902=()=>treasuryWalletFlowIntervals({intervals:[scan902,last902]},'all',()=>true)[0]`);
assert.equal(run('flow902().received'),10n);
assert.equal(run('flow902().count'),2);
run('scan902.outgoing_complete=false');
assert.equal(run('flow902().count'),1);
run('last902.balance_reconciliation[0].closing_raw="105"');
assert.equal(run('flow902().status'),'Balance difference');
run('last902.outgoing_complete=false');
assert.equal(run('flow902().status'),'Partial scan');
