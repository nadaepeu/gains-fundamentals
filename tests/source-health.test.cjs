const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src.slice(src.indexOf('function sourceAgeState('),src.indexOf('function sourceHealthWarning(')),ctx);
const now=Date.parse('2026-12-07T18:00:00Z');
for(const [mins,want] of [[0,'Fresh'],[89,'Fresh'],[90,'Delayed'],[180,'Stale'],[-6,'Clock mismatch']]) {ctx.stamp=new Date(now-mins*60000).toISOString();ctx.now=now;assert.equal(vm.runInContext('sourceAgeState(stamp,now)',ctx),want);}
assert.equal(vm.runInContext('sourceAgeState(null,now)',ctx),'Unknown');
console.log('Source freshness tests passed');
