const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`var wallet901='0x'+'1'.repeat(40), token901='0x'+'2'.repeat(40), exchange901='0x'+'3'.repeat(40), hash901='0x'+'a'.repeat(64);
var visible901={wallet:wallet901,network:'base',valid:true,r:{block:10,timestamp:1000,block_hash:hash901},assets:[['GNS',token901,'5','liquid']]};
var window901={token:token901,from_hash:hash901,to_hash:hash901,opening:'5000000000000000000',closing:'5000000000000000000',
    from_block:1,to_block:10,start:100,end:1000,events:[
    {block:10,timestamp:999,index:0,tx:hash901,block_hash:hash901,sender:wallet901,receiver:exchange901,raw:'3000000000000000000'},
    {block:10,timestamp:999,index:1,tx:hash901,block_hash:hash901,sender:exchange901,receiver:wallet901,raw:'3000000000000000000'},
    {block:10,timestamp:999,index:2,tx:hash901,block_hash:hash901,sender:wallet901,receiver:wallet901,raw:'9000000000000000000'}]}`);
const totals=run("JSON.stringify(teamTransferTotals(teamTransferWindow(window901,visible901,true),()=>({category:'cex'})))");
assert.deepEqual(JSON.parse(totals),['3.000000000000000000','3.000000000000000000','0','3.000000000000000000']);
run("window901.events[1].raw='2999999999999999999'");
assert.equal(run('teamTransferWindow(window901,visible901,true)'),null);
