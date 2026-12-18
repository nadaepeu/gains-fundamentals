const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`var pair905={day:'2026-12-17',left:'arbitrum',right:'base',metrics:{rpc_ms:[{n:12,mean:80},{n:12,mean:30}]},
filtered_metrics:{rpc_ms:[{n:11,mean:20},{n:11,mean:30}]}};
var net905={through:'2026-12-18T07:00:00Z',spike_filter:'daily-upper-mad-v1',matched_daily:[pair905]};
var point905=()=>networkMatchedDays(net905,'arbitrum','base','rpc_ms','mean',7).at(-1)`);
assert.equal(run('point905().left'),20);
assert.equal(run('point905().removed'),1);
run('delete net905.spike_filter');
assert.equal(run('point905().left'),80);
