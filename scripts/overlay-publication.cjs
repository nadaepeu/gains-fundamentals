// Overlay only verified compact data from the dedicated publication checkout.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {openPublication,readSafe,logicalPattern,chunkPattern}=require('./public-data.cjs');
const dataName=n=>n==='publication.json'||logicalPattern.test(n)||chunkPattern.test(n);
function overlay(root,source){
 assert.notEqual(path.resolve(root),path.resolve(source),'Separate publication checkout required');
 const p=openPublication(source);assert.ok(p.manifest.transport_v1,'Compact publication required');p.verify();
 const core=readSafe(source,'metrics.json');assert.ok(core.equals(p.logical('metrics.json')),'Core mismatch');
 const current=JSON.parse(readSafe(root,'metrics.json')),next=JSON.parse(core);
 const a=Date.parse(current.observed_at),b=Date.parse(next.observed_at);
 assert.ok(Number.isFinite(a)&&Number.isFinite(b)&&b>=a,'Publication branch predates source metrics');
 const names=new Set(['metrics.json','publication.json',...p.chunks]);
 const bytes=new Map([...names].map(n=>[n,readSafe(source,n)]));
 // The publication branch must contain exactly the compact public data set.
 assert.deepEqual(fs.readdirSync(source).filter(dataName).sort(),[...names].sort(),'Unexpected publication data files');
 const old=fs.readdirSync(root).filter(dataName);
 for(const n of old)assert.ok(fs.lstatSync(path.join(root,n)).isFile()&&!fs.lstatSync(path.join(root,n)).isSymbolicLink(),'Unsafe source data destination');
 for(const n of old)if(!names.has(n))fs.unlinkSync(path.join(root,n));
 for(const [n,raw] of bytes)fs.writeFileSync(path.join(root,n),raw);
 console.log(`Selected compact publication ${next.observed_at}: ${names.size} physical files.`);
}
if(require.main===module)overlay(path.join(__dirname,'..'),path.resolve(process.argv[2]));
module.exports={overlay,dataName};
