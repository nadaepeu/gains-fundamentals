const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto,createHash}=require('node:crypto');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const root=path.join(__dirname,'..'),loads=[];
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){}});return nodes.get(id)};
const ctx=vm.createContext({console,TextEncoder,AbortSignal,URL,crypto:webcrypto,document:{addEventListener(){},getElementById:get},window:{addEventListener(){}},location:{hash:'#overview'},fetch:async url=>{const name=url.split('?')[0];loads.push(name);return {ok:true,text:async()=>fs.readFileSync(path.join(root,name),'utf8')};}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
 const raw=await run('readCompleteMetrics(false,true)');const preview=JSON.parse(raw), spec=preview.aggregates._publication_parts;
 if(spec){assert.ok(spec.fields.length>0);assert.ok(spec.fields.every(f=>f.scope==='aggregates'&&run(`OVERVIEW_DEFERRED_FIELDS.has(${JSON.stringify(f.key)})`)));for(const f of spec.fields)for(const p of f.parts)assert.ok(!loads.includes(p.file),p.file);assert.throws(()=>run(`validate(${raw})`),/incomplete/);}
 ctx.previewRaw=raw;run('acceptMetrics(previewRaw,true,true);autoRefresh=false');assert.equal(run('overviewMetricsOnly'),!!spec);const previewHtml=run('overview()');
 loads.length=0;
 // The cache is content-addressed, not filename-addressed. A deferred part
 // may share verified bytes with an eager part or another deferred part.
 const cachedBefore=new Set(run('[...verifiedMetricsParts.keys()]'));
 let fullRaw;
 if(spec){
   // Navigation while auto refresh is paused must hydrate the accepted core,
   // not replace it with a newer publication. The real render guard blocks
   // detail pages until hydration succeeds.
   run('autoRefresh=false;location.hash="#treasury/transactions";restoreViewHash();render()');assert.match(get('notice').textContent,/Loading required metrics/);
   run(`let renderCalls=0;render=()=>{assertFull();renderCalls++};const assertFull=()=>{if(overviewMetricsOnly)throw Error('Partial detail render')};showUpdate=()=>{};loadPublishedGovernance=async()=>false;loadDailyGovernance=async()=>false;checkUpdates=async()=>{};const realFresh=freshText;freshText=async(...args)=>{if(args[0]==='metrics.json')throw Error('Unexpected core refresh');return realFresh(...args)}`);
   assert.equal(await run('ensureFullMetrics()'),true);assert.equal(run('renderCalls'),1);assert.equal(run('autoRefresh'),false);assert.equal(run('overviewCoreText'),null);fullRaw=run('loadedMetricsText');
 }else fullRaw=await run('readCompleteMetrics(true)');
 const full=JSON.parse(fullRaw);assert.ok(!full.aggregates._publication_parts);ctx.fullRaw=fullRaw;run('acceptMetrics(fullRaw,true)');assert.equal(run('overviewMetricsOnly'),false);
 run('location.hash="#overview"');assert.equal(run('overview()'),previewHtml,'deferred fields must not change Overview calculations or widgets');
 if(spec){
   const identity=p=>p.sha256+':'+p.bytes;
   const allParts=JSON.parse(run('acceptedMetricsCore')).aggregates._publication_parts.fields.flatMap(f=>f.parts);
   const fetched=new Set(allParts.filter(p=>loads.includes(p.file)).map(identity));
   for(const p of spec.fields.flatMap(f=>f.parts))assert.ok(cachedBefore.has(identity(p))||fetched.has(identity(p)),'Deferred content not fetched or already verified: '+p.file);
   // Reuse is guaranteed only when the entire unique working set fits the
   // bounded LRU. Larger publications may legitimately evict earlier parts.
   const unique=new Map(allParts.map(p=>[identity(p),p.bytes]));
   if(unique.size<=128&&[...unique.values()].reduce((a,b)=>a+b,0)<=24000000){
     assert.ok(!allParts.some(p=>cachedBefore.has(identity(p))&&loads.includes(p.file)),'already verified content is not refetched');
   }
 }
 const restored=await require('./metrics-fixture.cjs').readMetricsFixture(root);assert.deepEqual(full,restored);
 // Distinct filenames with identical verified content must hydrate without
 // fetching the deferred alias. This reproduces the publication-dependent CI failure.
 const shared=JSON.stringify('{"same":true}'),sharedHash=createHash('sha256').update(shared).digest('hex');
 const aliasPart=file=>({file,bytes:Buffer.byteLength(shared),sha256:sharedHash});
 ctx.aliasCore=JSON.stringify({schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'example_eager',parts:[aliasPart('metrics-part-9001.json')]},{scope:'aggregates',key:'timelocks',parts:[aliasPart('metrics-part-9002.json')]}]}}});
 ctx.shared=shared;ctx.aliasLoads=[];
 run('freshText=async f=>{aliasLoads.push(f);return f=== "metrics.json"?aliasCore:shared}');
 const aliasPreview=JSON.parse(await run('readCompleteMetrics(false,true)'));
 assert.equal(aliasPreview.aggregates.example_eager.same,true);assert.ok(aliasPreview.aggregates._publication_parts);assert.deepEqual(ctx.aliasLoads,['metrics.json','metrics-part-9001.json']);
 const aliasFull=JSON.parse(await run('readCompleteMetrics(true,false,aliasCore)'));
 assert.deepEqual(aliasFull.aggregates.example_eager,aliasFull.aggregates.timelocks);assert.ok(!aliasFull.aggregates._publication_parts);assert.deepEqual(ctx.aliasLoads,['metrics.json','metrics-part-9001.json']);
 // Deferred descriptors are validated even when no deferred content is fetched.
 const bad={schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'timelocks',parts:[{file:'../bad.json',bytes:5,sha256:'a'.repeat(64)}]}]}}};ctx.bad=bad;run('freshText=async()=>JSON.stringify(bad)');await assert.rejects(run('readCompleteMetrics(false,true)'),/Invalid metrics part/);
 // A corrupt deferred fragment must not turn a partial snapshot into a full one.
 const payload=JSON.stringify('{"value":900719925474099312345}'),part={file:'metrics-part-0001.json',bytes:Buffer.byteLength(payload),sha256:createHash('sha256').update(payload).digest('hex')};ctx.core={schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'timelocks',parts:[part]}]}}};ctx.payload=payload;run('freshText=async f=>f===\'metrics.json\'?JSON.stringify(core):payload.replace(\'345\',\'346\')');assert.ok(JSON.parse(await run('readCompleteMetrics(false,true)')).aggregates._publication_parts);await assert.rejects(run('readCompleteMetrics(false,false)'),/checksum mismatch/);
 // Superseded reconstructed snapshots must not remain in memory. Keep the
 // same-generation cache and independently verified fragments reusable.
 run('splitMetricsCache={core:"old",full:"old full"};overviewMetricsCache={core:"new",full:"new partial"};rememberMetricsPart("verified","piece",7);pruneMetricsReconstructionCaches("new")');
 assert.equal(run('splitMetricsCache'),null);
 assert.equal(run('overviewMetricsCache.full'),'new partial');
 assert.equal(run('verifiedMetricsParts.has("verified")'),true);
 run('splitMetricsCache={core:"new",full:"new full"};pruneMetricsReconstructionCaches("new")');
 assert.equal(run('splitMetricsCache.full'),'new full');
 run('pruneMetricsReconstructionCaches(null)');
 assert.equal(run('splitMetricsCache'),null);assert.equal(run('overviewMetricsCache'),null);
 assert.equal(run('verifiedMetricsParts.has("verified")'),true);
 console.log('Lazy metrics: Overview equality, verified fragment reuse, full reconstruction, deferred descriptor validation and corruption rejection passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
