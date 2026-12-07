const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
// Use the checked-in payload shape, but control the clock and update timestamps.
const clock=Date.parse('2026-01-15T12:00:00Z');
class TestDate extends Date { constructor(...args){super(...(args.length?args:[clock]));} static now(){return clock;} }
const snapshot={...JSON.parse(fs.readFileSync(path.join(__dirname,'../metrics.json'),'utf8')),observed_at:new Date(clock-7200000).toISOString(),collector_version:'0.5.88'};
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){}});return nodes.get(id)};
const location={href:'https://example.test/gains-fundamentals/?old=1#vaults',hash:'#vaults',assign(v){this.destination=v}};
const ctx=vm.createContext({console,URL,Date:TestDate,document:{addEventListener(){},getElementById:get,hidden:false},window:{addEventListener(){}},location,snapshot});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
assert.equal(run('newerVersion("2.12","2.9")'),true);assert.equal(run('newerVersion("2.09","2.09")'),false);assert.equal(run('newerVersion("invalid")'),false);
run(`pendingCode=true;advertisedVersion='2.13';freshText=async f=>f==='index.html'?'<link href="style.css?v=2.12"><script defer src="app.js?v=2.12"></script>':"const DASHBOARD_VERSION='2.13'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);assert.match(get('refreshWarning').textContent,/deployment not ready/);assert.equal(get('refresh').disabled,false);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=2.13"><script defer src="app.js?v=2.13"></script>':f.startsWith('style.css')?'/* Dashboard version: 2.13 */':"const DASHBOARD_VERSION='2.12'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=2.13"><script defer src="app.js?v=2.13"></script>':f.startsWith('style.css')?'/* Dashboard version: 2.12 */':"const DASHBOARD_VERSION='2.13'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=2.13"><script defer src="app.js?v=2.13"></script>':f.startsWith('style.css')?'/* Dashboard version: 2.13 */':"const DASHBOARD_VERSION='2.13'"`);
await run('installDashboardUpdate()');assert.match(location.destination,/\/gains-fundamentals\/index\.html\?update=2\.13-\d+#vaults$/);
run(`data=validate(snapshot);loadedMetricsText=JSON.stringify(snapshot);autoRefresh=true;local=false;pendingCode=true;let nextSnapshot={...snapshot,collector_version:'0.5.93',observed_at:new Date(Date.parse(snapshot.observed_at)+3600000).toISOString()};freshText=async f=>f==='version.json'?'{"dashboard_version":"2.13"}':JSON.stringify(nextSnapshot);readPublicationManifest=async()=>{};loadPublishedGovernance=async()=>false;loadDailyGovernance=async()=>false;renderPreservingView=()=>{}`);
await run('checkUpdates()');assert.equal(run('data.collector_version'),'0.5.93');assert.equal(run('data.observed_at'),new Date(clock-3600000).toISOString());assert.equal(run('pendingCode'),true);assert.equal(run('pendingData'),false);
run(`let futureSnapshot={...snapshot,observed_at:new Date(Date.now()+3600000).toISOString()};freshText=async f=>f==='version.json'?'{}':JSON.stringify(futureSnapshot)`);
await run('checkUpdates()');assert.equal(run('data.collector_version'),'0.5.93');assert.match(get('refreshWarning').textContent,/Metrics check failed/);assert.throws(()=>run('acceptMetrics(JSON.stringify(futureSnapshot))'),/Future-dated/);
run(`pendingCode=false;render=()=>{};checkUpdates=async()=>{};notice=()=>{};freshText=async()=>loadedMetricsText`);
await run('load(true)');assert.equal(get('updateStatus').textContent,'Latest published data already loaded.');assert.equal(get('refresh').disabled,false);
console.log('Deployment preflight, stale HTML/code rejection, route preservation, independent data updates and manual refresh feedback passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
