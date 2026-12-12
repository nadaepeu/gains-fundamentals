const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto,createHash}=require('node:crypto');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'app.js'),'utf8');
const code=src.slice(0,src.indexOf("$('update').onclick="));
const hash=raw=>createHash('sha256').update(raw).digest('hex'),meta=raw=>({sha256:hash(raw),bytes:Buffer.byteLength(raw)});
// Shared fake CacheStorage models independent page sessions, without retaining JS maps.
const disk=new Map();let rejectStorage=false;
const cache={async keys(){return [...disk.keys()].map(url=>({url}));},async match(key){return disk.has(key)?new Response(disk.get(key)):undefined;},async put(key,r){disk.set(key,await r.text());},async delete(key){return disk.delete(typeof key==='string'?key:key.url);}};
const caches={async open(){if(rejectStorage)throw Error('Storage disabled');return cache;}};
let files={},loads=[];
const ctx=()=>vm.createContext({console,TextEncoder,AbortSignal,URL,Response,crypto:webcrypto,caches,setTimeout,clearTimeout,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview',href:'https://example.test/gains/'},fetch:async url=>{const name=url.split('?')[0];loads.push(name);if(!Object.hasOwn(files,name))throw Error('Missing fixture '+name);return {ok:true,text:async()=>files[name]};}});
function page(){const c=ctx();vm.runInContext(code,c);return s=>vm.runInContext(s,c);}
const manifest=()=>{files['publication.json']=JSON.stringify({schema:1,files:Object.fromEntries(Object.entries(files).filter(([n])=>n!=='publication.json').map(([n,raw])=>[n,meta(raw)]))});};
function fixture(value,file='metrics-part-0001.json'){
 const raw=JSON.stringify('{"large_integer":'+value+'}');const part={file,...meta(raw)};
 files={'metrics.json':JSON.stringify({schema:1,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'test_history',parts:[part]}]}}}),[file]:raw,'governance_daily.json':'{"schema":1,"daily":[]}', 'version.json':'{"dashboard_version":"4.42"}'};manifest();return part;
}
(async()=>{
 let part=fixture('900719925474099312345');let run=page();
 const full=await run('readPublicationManifest().then(()=>readCompleteMetrics(true))');assert.match(full,/900719925474099312345/);assert.deepEqual(loads,['publication.json','metrics.json',part.file]);await run("diskWrites");assert.equal(disk.size,2);
 await run("freshText('governance_daily.json',true)");await run("diskWrites");assert.equal(disk.size,3);
 loads=[];run=page();assert.equal(await run('readPublicationManifest().then(()=>readCompleteMetrics(true))'),full);assert.deepEqual(loads,['publication.json']);await run("freshText('governance_daily.json',true)");assert.deepEqual(loads,['publication.json']);
 // Mutable filenames can change; verified immutable content is reusable.
 part=fixture('900719925474099312345','metrics-part-0002.json');loads=[];run=page();assert.equal(await run('readPublicationManifest().then(()=>readCompleteMetrics(true))'),full);assert.deepEqual(loads,['publication.json','metrics.json']);await run('diskWrites');
 // Corrupt same-size disk bytes: hash, evict, fetch again, repair.
 const key=run(`diskKey('${part.sha256}',${part.bytes})`);disk.set(key,files[part.file].replace('345','346'));loads=[];run=page();assert.equal(await run('readPublicationManifest().then(()=>readCompleteMetrics(true))'),full);assert.deepEqual(loads,['publication.json',part.file]);await run("diskWrites");assert.equal(disk.get(key),files[part.file]);
 // Changed publication must fetch new bytes, not use old cached data.
 part=fixture('900719925474099312999');loads=[];run=page();assert.match(await run('readPublicationManifest().then(()=>readCompleteMetrics(true))'),/312999/);assert.deepEqual(loads,['publication.json','metrics.json',part.file]);await run('diskWrites');
 // Explicit manual refresh bypasses disk and memory; bad network bytes reject.
 loads=[];await run('readCompleteMetrics(false)');assert.deepEqual(loads,['metrics.json',part.file]);files[part.file]=files[part.file].replace('999','998');await assert.rejects(run('readCompleteMetrics(false)'),/checksum mismatch/);
 // No persistent code/version/manifest or unmanifested public files.
 fixture('900719925474099312999');await run("diskWrites");let count=disk.size;await run("freshText('version.json',true)");assert.equal(disk.size,count);
 // Missing manifest cannot authorize old core content from disk.
 delete files['publication.json'];loads=[];run=page();await run('readPublicationManifest().then(()=>readCompleteMetrics(true))');assert.ok(loads.includes('metrics.json'));await run('diskWrites');
 // Storage denied: data still works with normal network validation.
 rejectStorage=true;fixture('900719925474099312999');loads=[];run=page();assert.match(await run('readPublicationManifest().then(()=>readCompleteMetrics(true))'),/312999/);assert.deepEqual(loads,['publication.json','metrics.json',part.file]);await run("diskWrites");rejectStorage=false;
 // FIFO eviction: cap by count and total declared verified bytes.
 disk.clear();run=page();const limit=run('PUBLIC_DISK_ENTRIES');assert.equal(limit,512);for(let i=0;i<limit;i++){const raw=String(i),m=meta(raw);disk.set(run(`diskKey('${m.sha256}',${m.bytes})`),raw);}
 let raw='new item',m=meta(raw);await run(`storeDiskPublic('${m.sha256}',${m.bytes},${JSON.stringify(raw)})`);assert.equal(disk.size,limit);assert.ok(!disk.has(run(`diskKey('${hash('0')}',1)`)));
 disk.clear();for(let i=0;i<3;i++){const h=hash(String(i));disk.set(run(`diskKey('${h}',8000000)`),'dummy');}await run(`storeDiskPublic('${m.sha256}',${m.bytes},${JSON.stringify(raw)})`);assert.equal(disk.size,3);assert.ok(!disk.has(run(`diskKey('${hash('0')}',8000000)`)));
 // Slow storage must not block verified data assembly; queue is bounded and duplicate writes coalesce.
 disk.clear();fixture('900719925474099312777');loads=[];run=page();
 const originalPut=cache.put;let release;const gate=new Promise(resolve=>{release=resolve;});
 cache.put=async (...args)=>{await gate;return originalPut(...args);};
 let watchdog;try{
  const assembled=await Promise.race([run('readPublicationManifest().then(()=>readCompleteMetrics(true))'),new Promise((_,reject)=>{watchdog=setTimeout(()=>reject(Error('Disk write blocked verified metrics')),500);})]);
  assert.match(assembled,/312777/);assert.equal(disk.size,0);assert.equal(run('diskPending.size'),2);
  run('void storeDiskPublic("'+meta(files['metrics.json']).sha256+'",'+meta(files['metrics.json']).bytes+','+JSON.stringify(files['metrics.json'])+')');assert.equal(run('diskPending.size'),2);
  run('void storeDiskPublic("'+ 'a'.repeat(64)+'",12000000,"dummy");void storeDiskPublic("'+'b'.repeat(64)+'",12000000,"dummy")');
  assert.ok(run('diskPendingBytes<=PUBLIC_DISK_LIMIT'));assert.equal(run('diskPending.size'),3);
 }finally{clearTimeout(watchdog);release();await run('diskWrites');cache.put=originalPut;}
 assert.equal(run('diskPending.size'),0);assert.equal(run('diskPendingBytes'),0);
 console.log('Persistent public cache: independent sessions, manifest identity, changed filenames, corruption, manual refresh, missing manifest, storage denial and eviction passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
