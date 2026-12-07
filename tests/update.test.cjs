const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
// Use the checked-in payload shape, but control the clock and update timestamps.
const clock=Date.parse('2026-01-15T12:00:00Z');
class TestDate extends Date { constructor(...args){super(...(args.length?args:[clock]));} static now(){return clock;} }
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{
const snapshot={...await readMetricsFixture(),observed_at:new Date(clock-7200000).toISOString(),collector_version:'0.5.88'};
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){}});return nodes.get(id)};
const location={href:'https://example.test/gains-fundamentals/?old=1#vaults',hash:'#vaults',assign(v){this.destination=v}};
const ctx=vm.createContext({console,URL,TextEncoder,crypto:require("node:crypto").webcrypto,Date:TestDate,document:{addEventListener(){},getElementById:get,hidden:false},window:{addEventListener(){}},location,snapshot});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('newerVersion("2.79","2.9")'),true);assert.equal(run('newerVersion("2.09","2.09")'),false);assert.equal(run('newerVersion("invalid")'),false);
run(`pendingCode=true;advertisedVersion='2.80';freshText=async f=>f==='index.html'?'<link href="style.css?v=2.79"><script defer src="app.js?v=2.79"></script>':"const DASHBOARD_VERSION='2.80'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);assert.match(get('refreshWarning').textContent,/deployment not ready/);assert.equal(get('refresh').disabled,false);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=2.80"><script defer src="app.js?v=2.80"></script>':f.startsWith('style.css')?'/* Dashboard version: 2.80 */':"const DASHBOARD_VERSION='2.79'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=2.80"><script defer src="app.js?v=2.80"></script>':f.startsWith('style.css')?'/* Dashboard version: 2.79 */':"const DASHBOARD_VERSION='2.80'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=2.80"><script defer src="app.js?v=2.80"></script>':f.startsWith('style.css')?'/* Dashboard version: 2.80 */':"const DASHBOARD_VERSION='2.80'"`);
await run('installDashboardUpdate()');assert.match(location.destination,/\/gains-fundamentals\/index\.html\?update=2\.80-\d+#vaults$/);
run(`data=validate(snapshot);loadedMetricsText=JSON.stringify(snapshot);autoRefresh=true;local=false;pendingCode=true;let nextSnapshot={...snapshot,collector_version:'0.5.93',observed_at:new Date(Date.parse(snapshot.observed_at)+3600000).toISOString()};freshText=async f=>f==='version.json'?'{"dashboard_version":"2.80"}':JSON.stringify(nextSnapshot);readPublicationManifest=async()=>{};loadPublishedGovernance=async()=>false;loadDailyGovernance=async()=>false;renderPreservingView=()=>{}`);
await run('checkUpdates()');run('updateStatus()');assert.match(get('status').textContent,/Published snapshot · Data fresh/);assert.match(get('status').title,/not proof/);assert.equal(run('data.collector_version'),'0.5.93');assert.equal(run('data.observed_at'),new Date(clock-3600000).toISOString());assert.equal(run('pendingCode'),true);assert.equal(run('pendingData'),false);
run(`let futureSnapshot={...snapshot,observed_at:new Date(Date.now()+3600000).toISOString()};freshText=async f=>f==='version.json'?'{}':JSON.stringify(futureSnapshot)`);
await run('checkUpdates()');assert.equal(run('data.collector_version'),'0.5.93');assert.match(get('refreshWarning').textContent,/Metrics check failed/);assert.throws(()=>run('acceptMetrics(JSON.stringify(futureSnapshot))'),/Future-dated/);
run(`pendingCode=false;render=()=>{};checkUpdates=async()=>{};notice=()=>{};freshText=async()=>loadedMetricsText`);
await run('load(true)');assert.equal(get('updateStatus').textContent,'Latest published data already loaded.');assert.equal(get('refresh').disabled,false);
const partText=JSON.stringify(JSON.stringify({values:[0,1,"é"]}));
const part={file:'metrics-part-0001.json',bytes:Buffer.byteLength(partText),sha256:require('node:crypto').createHash('sha256').update(partText).digest('hex')};
ctx.partText=partText;ctx.core={...snapshot,aggregates:{_publication_parts:{schema:1,fields:[{scope:'aggregates',key:'test_history',parts:[part]}]}}};
run(`freshText=async f=>f==='metrics.json'?JSON.stringify(core):partText`);
assert.deepEqual(JSON.parse(await run('readCompleteMetrics()')).aggregates,{test_history:{values:[0,1,"é"]}});
assert.equal(run(`rawObjectText(rawObjectFields('{"amount":900719925474099312345,"nested":{"a":[1,2]},"s":"x"}'))`),'{"amount":900719925474099312345,"nested":{"a":[1,2]},"s":"x"}');
run(`freshText=async f=>f==='metrics.json'?JSON.stringify(core):partText.replace('1','2')`);
await assert.rejects(run('readCompleteMetrics()'),/checksum mismatch/);
assert.throws(()=>run('validate(core)'),/incomplete/);
console.log('Deployment preflight, stale HTML/code rejection, route preservation, independent data updates and manual refresh feedback passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
