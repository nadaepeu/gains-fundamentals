const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
ctx.pools=[{chain:'base',windows:[{to_timestamp:99000}],scan_coverage:{'7d':{requested:100,covered:50}}},
 {chain:'base',windows:[{to_timestamp:100}],scan_coverage:{'7d':{requested:300,covered:30}}},
 {chain:'arbitrum',windows:[]}];
const health=()=>run('swapScanHealth(pools,100000)');
assert.equal(health()[0].coverage,20);
assert.equal(health()[0].recent,1);
assert.equal(health()[0].last,99000);
assert.equal(health()[1].last,null);
ctx.pools[0].scan_coverage['7d'].covered=101;
assert.equal(health()[0].coverage,null);
const html=run(`cexDepthEvidence([{type:'CEX',fresh:true,label:'Test',source:{status:'observed'},
 depth:(band,side)=>side==='buy'?{g:123,status:'Returned band'}:null}])`);
assert.match(html,/123/);
assert.match(html,/Sell · Missing/);
assert.match(html,/buy GNS \(asks\)/);
const tz=process.env.TZ;
try{
    process.env.TZ='Europe/Athens';
    const scan=run('data={observed_at:new Date(100000000).toISOString()};swapScanHealthTable(pools)');
    assert.match(scan,/1970-01-02 03:30/);
} finally {
    if(tz===undefined)delete process.env.TZ;else process.env.TZ=tz;
}
const selected=run(`cexDepthEvidence([{type:'CEX',fresh:true,label:'Test',source:{status:'observed'},
 depth:(band,side)=>({g:band*100+(side==='buy'?1:2),status:'Returned band'})}],5)`);
assert.match(selected,/\+5% buy GNS/);
assert.match(selected,/−5% sell GNS/);
assert.match(selected,/501/);
assert.match(selected,/502/);
assert.doesNotMatch(selected,/201|202/);
