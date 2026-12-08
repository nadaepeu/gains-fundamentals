const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto,createHash}=require('node:crypto');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,TextEncoder,AbortSignal,URL,crypto:webcrypto,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
 const payload=JSON.stringify('{"large_integer":900719925474099312345}');
 const part={file:'metrics-part-0001.json',bytes:Buffer.byteLength(payload),sha256:createHash('sha256').update(payload).digest('hex')};
 const core={schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'test_history',parts:[part]}]}}};
 const requests=[];ctx.core=core;ctx.fetchFile=async file=>{requests.push(file);return file==='metrics.json'?JSON.stringify(ctx.core):payload};
 run('freshText=fetchFile');
 const full=await run('readCompleteMetrics()');assert.match(full,/900719925474099312345/);assert.equal(requests.length,2);
 requests.length=0;assert.equal(await run('readCompleteMetrics(true)'),full);assert.deepEqual(requests,['metrics.json']);
 // A new core, same digest, even at a different filename: no network request for the verified part.
 core.observed_at='2026-12-08T17:00:00Z';part.file='metrics-part-0002.json';requests.length=0;
 assert.match(await run('readCompleteMetrics(true)'),/900719925474099312345/);assert.deepEqual(requests,['metrics.json']);
 // Manual refresh bypasses the parts cache and continues rejecting corrupt bytes.
 ctx.fetchFile=async file=>file==='metrics.json'?JSON.stringify(core):payload.replace('345','346');run('freshText=fetchFile');
 await assert.rejects(run('readCompleteMetrics(false)'),/checksum mismatch/);
 // New core with changed expected digest must not use a cached piece.
 part.sha256='f'.repeat(64);await assert.rejects(run('readCompleteMetrics(true)'),/checksum mismatch/);
 const address='0x'+'1'.repeat(40);ctx.fixture={aggregates:{address_aliases:{rows:[{chain:'base',address,alias:'Example vault',category:'vault'}]}},chains:[]};
 run('data=fixture');assert.equal(run('aliasFor("base",fixture.aggregates.address_aliases.rows[0].address).alias'),'Example vault');
 assert.ok(run('aliasRows()===aliasRows()'));
 assert.match(run('aliasButton(aliasRows()[0])'),/data-wallet-chain="base"/);assert.doesNotMatch(run('aliasButton(aliasRows()[0])'),/data-details=/);
 assert.match(run('aliasDetails(aliasRows()[0])'),/Example vault/);
 run('data={...fixture,aggregates:{address_aliases:{rows:[{...aliasRows()[0],alias:"Updated vault"}]}}}');
 assert.equal(run('aliasRows()[0].alias'),'Updated vault');assert.match(run('aliasDetails(aliasRows()[0])'),/Updated vault/);
 // Verify actual publication fetches and checksum work (not a wall-clock assertion).
 let digests=0;const loads=[];ctx.testCrypto={subtle:{digest(...args){digests++;return webcrypto.subtle.digest(...args)}}};
 ctx.testFetch=async url=>{const name=url.split('?')[0];loads.push(name);return {ok:true,text:async()=>fs.readFileSync(path.join(__dirname,'..',name),'utf8')}};
 // Reuse the production implementation in a separate context because freshText was mocked above.
 const actual=vm.createContext({console,TextEncoder,AbortSignal,URL,crypto:ctx.testCrypto,fetch:ctx.testFetch,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
 vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),actual);
 await vm.runInContext('readCompleteMetrics()',actual);assert.equal(digests,loads.length,'one hash per fetched metrics file');
 loads.length=0;digests=0;await vm.runInContext('readPublicationManifest().then(()=>readCompleteMetrics(true))',actual);
 assert.deepEqual(loads,['publication.json']);assert.equal(digests,0);
 console.log('Performance: verified fragment cache, checksum rejection, lazy wallet details, snapshot invalidation and manifest reuse passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
