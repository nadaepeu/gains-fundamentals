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
 const first=loads.slice();ctx.previewRaw=raw;run('acceptMetrics(previewRaw,true,true);autoRefresh=false');assert.equal(run('overviewMetricsOnly'),!!spec);const previewHtml=run('overview()');
 loads.length=0;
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
 if(spec){const deferred=spec.fields.flatMap(f=>f.parts.map(p=>p.file));assert.ok(deferred.every(f=>loads.includes(f)));assert.ok(!first.filter(f=>f.startsWith('metrics-part-')).some(f=>loads.includes(f)),'already verified fragments are not refetched');}
 const restored=await require('./metrics-fixture.cjs').readMetricsFixture(root);assert.deepEqual(full,restored);
 // Deferred descriptors are validated even when no deferred content is fetched.
 const bad={schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'timelocks',parts:[{file:'../bad.json',bytes:5,sha256:'a'.repeat(64)}]}]}}};ctx.bad=bad;run('freshText=async()=>JSON.stringify(bad)');await assert.rejects(run('readCompleteMetrics(false,true)'),/Invalid metrics part/);
 // A corrupt deferred fragment must not turn a partial snapshot into a full one.
 const payload=JSON.stringify('{"value":900719925474099312345}'),part={file:'metrics-part-0001.json',bytes:Buffer.byteLength(payload),sha256:createHash('sha256').update(payload).digest('hex')};ctx.core={schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'timelocks',parts:[part]}]}}};ctx.payload=payload;run('freshText=async f=>f===\'metrics.json\'?JSON.stringify(core):payload.replace(\'345\',\'346\')');assert.ok(JSON.parse(await run('readCompleteMetrics(false,true)')).aggregates._publication_parts);await assert.rejects(run('readCompleteMetrics(false,false)'),/checksum mismatch/);
 console.log('Lazy metrics: Overview equality, verified fragment reuse, full reconstruction, deferred descriptor validation and corruption rejection passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
