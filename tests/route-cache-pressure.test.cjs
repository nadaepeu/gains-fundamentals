const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto,createHash}=require('node:crypto'),{gzipSync}=require('node:zlib');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,TextEncoder,TextDecoder,AbortSignal,URL,Response,Blob,DecompressionStream,crypto:webcrypto,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#news'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const sha=b=>createHash('sha256').update(b).digest('hex');
const part=(i,value)=>{const text=JSON.stringify(JSON.stringify(value));return {file:'metrics-part-'+String(i).padStart(4,'0')+'.json',bytes:Buffer.byteLength(text),sha256:sha(text),text}};
const descriptor=p=>({file:p.file,bytes:p.bytes,sha256:p.sha256});
const core=parts=>JSON.stringify({schema:1,aggregates:{_publication_parts:{schema:1,fields:parts.map((p,i)=>({scope:'aggregates',key:'field_'+i,parts:[descriptor(p)]}))}}});
(async()=>{
 const resident=part(1,{resident:true}),alias=part(2,{alias:true}),secondAlias={...alias,file:'metrics-part-0003.json'};
 const missing=Array.from({length:12},(_,i)=>part(10+i,{missing:i}));
 const evicted=part(4,{evicted:true});
 const parts=[...missing,resident,alias,secondAlias,evicted];
 ctx.parts=parts;ctx.payloads=Object.fromEntries(parts.map(p=>[p.file,p.text]));ctx.loads=[];
 // Ensure the evicted fragment was once cached, while resident is the oldest
 // entry at reconstruction start. Several misses precede it in worker order.
 ctx.resident=resident;ctx.evicted=evicted;
 run(`rememberMetricsPart(evicted.sha256+':'+evicted.bytes,JSON.parse(evicted.text),evicted.bytes);
 rememberMetricsPart(resident.sha256+':'+resident.bytes,JSON.parse(resident.text),resident.bytes);
 for(let i=0;i<127;i++)rememberMetricsPart('filler:'+i,'x',1);
 freshText=async f=>{loads.push(f);return payloads[f]}`);
 assert.equal(run("verifiedMetricsParts.has(evicted.sha256+':'+evicted.bytes)"),false);
 assert.equal(run("verifiedMetricsParts.has(resident.sha256+':'+resident.bytes)"),true);
 ctx.raw=core(parts);
 const restored=JSON.parse(await run('readCompleteMetrics(true,false,raw)'));
 assert.equal(restored.aggregates.field_12.resident,true);
 assert.equal(restored.aggregates.field_13.alias,true);
 assert.equal(restored.aggregates.field_14.alias,true);
 assert.equal(restored.aggregates.field_15.evicted,true);
 assert.ok(!ctx.loads.includes(resident.file),'resident must survive competing worker eviction');
 assert.equal(ctx.loads.filter(f=>f===alias.file||f===secondAlias.file).length,1,'aliases share one fetch');
 assert.ok(ctx.loads.includes(evicted.file),'previously evicted entries may refetch');
 assert.ok(run('metricsPartCacheDiagnostics().residentHits')>0);
 assert.ok(run('metricsPartCacheDiagnostics().evictions')>0);
 assert.ok(run('verifiedMetricsParts.size<=METRICS_PART_CACHE_ENTRIES&&verifiedMetricsPartBytes<=METRICS_PART_CACHE_BYTES'));
 // Restore real freshText in a fresh VM; offer the same logical part filename in
 // two publications and ensure the pinned old catalog supplies the old chunk.
 const old=part(50,{generation:'old'}),next=part(50,{generation:'new'});
 function catalog(p){
   const zipped=gzipSync(p.text),file='public-chunk-'+sha(zipped)+'.gz';
   return {files:{[p.file]:{sha256:p.sha256,bytes:p.bytes}},transport:{[p.file]:[{file,sha256:p.sha256,bytes:p.bytes,gzip_bytes:zipped.length}]},file,zipped};
 }
 const a=catalog(old),b=catalog(next),requests=[],packed=new Map([[a.file,a.zipped],[b.file,b.zipped]]);
 const c=vm.createContext({console,TextEncoder,TextDecoder,AbortSignal,URL,Response,Blob,DecompressionStream,crypto:webcrypto,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#news'},oldCore:core([old]),oldCatalogFixture:a,newCatalogFixture:b,fetch:async url=>{
   const name=url.split('?')[0];requests.push(name);
   if(packed.has(name))return new Response(packed.get(name));
   if(name===next.file)return new Response(next.text);
   return new Response('',{status:404});
 }});
 vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),c);
 const r=s=>vm.runInContext(s,c);
 r('acceptedMetricsCore=oldCore;acceptedMetricsCatalog={files:oldCatalogFixture.files,transport:oldCatalogFixture.transport};publicationFiles=newCatalogFixture.files;publicationTransport=newCatalogFixture.transport');
 assert.equal(JSON.parse(await r('readCompleteMetrics(true,false,oldCore)')).aggregates.field_0.generation,'old');
 assert.deepEqual(requests,[a.file]);
 // Old physical chunk unavailable: the raw fallback contains next-generation
 // data and must be rejected, never mixed into an accepted old core.
 packed.delete(a.file);r('splitMetricsCache=null;verifiedMetricsParts.clear();verifiedMetricsPartBytes=0');
 await assert.rejects(r('readCompleteMetrics(true,false,oldCore)'),/checksum mismatch/);
 assert.ok(!requests.includes(b.file),'new catalog must not replace the pinned one');
 console.log('Bounded metric cache: resident reuse, legitimate eviction, alias coalescing, pinned transport and corruption rejection passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
