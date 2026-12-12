const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
// Use the checked-in payload shape, but control the clock and update timestamps.
const clock=Date.parse('2026-01-15T12:00:00Z');
class TestDate extends Date { constructor(...args){super(...(args.length?args:[clock]));} static now(){return clock;} }
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{
const snapshot={...await readMetricsFixture(),observed_at:new Date(clock-7200000).toISOString(),collector_version:'0.5.88'};
const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){}});return nodes.get(id)};
const location={href:'https://example.test/gains-fundamentals/?old=1#vaults',hash:'#vaults',replace(v){this.destination=v}};
const ctx=vm.createContext({console,URL,TextEncoder,crypto:require("node:crypto").webcrypto,Date:TestDate,document:{addEventListener(){},getElementById:get,hidden:false},window:{addEventListener(){}},location,snapshot});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run('const realAuditLoad=loadPublishedGovernance,realArchiveLoad=loadDailyGovernance;');
const current=require('../version.json').dashboard_version,next=current.split('.')[0]+'.'+(Number(current.split('.')[1])+1);
assert.equal(run('newerVersion("2.84","2.9")'),true);assert.equal(run('newerVersion("2.09","2.09")'),false);assert.equal(run('newerVersion("invalid")'),false);
run(`pendingCode=true;advertisedVersion='${next}';freshText=async f=>f==='index.html'?'<link href="style.css?v=${current}"><script defer src="app.js?v=${current}"></script>':"const DASHBOARD_VERSION='${next}'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);assert.match(get('refreshWarning').textContent,/deployment not ready/);assert.equal(get('refresh').disabled,false);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=${next}"><script defer src="app.js?v=${next}"></script>':f.startsWith('style.css')?'/* Dashboard version: ${next} */':"const DASHBOARD_VERSION='${current}'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=${next}"><script defer src="app.js?v=${next}"></script>':f.startsWith('style.css')?'/* Dashboard version: ${current} */':"const DASHBOARD_VERSION='${next}'"`);
await run('installDashboardUpdate()');assert.equal(location.destination,undefined);
run(`freshText=async f=>f==='index.html'?'<link href="style.css?v=${next}"><script defer src="app.js?v=${next}"></script>':f.startsWith('style.css')?'/* Dashboard version: ${next} */':"const DASHBOARD_VERSION='${next}'"`);
await run('installDashboardUpdate()');assert.ok(location.destination.includes('/gains-fundamentals/index.html?update='+next+'-')&&location.destination.endsWith('#vaults'));
run(`data=validate(snapshot);loadedMetricsText=JSON.stringify(snapshot);autoRefresh=true;local=false;pendingCode=true;let nextSnapshot={...snapshot,collector_version:'0.5.93',observed_at:new Date(Date.parse(snapshot.observed_at)+3600000).toISOString()};freshText=async f=>f==='version.json'?'{"dashboard_version":"${next}"}':JSON.stringify(nextSnapshot);readPublicationManifest=async()=>{};loadPublishedGovernance=async()=>false;loadDailyGovernance=async()=>false;renderPreservingView=()=>{}`);
await run('checkUpdates()');run('updateStatus()');assert.match(get('status').textContent,/Published snapshot · Data fresh/);assert.match(get('status').title,/not proof/);assert.equal(run('data.collector_version'),'0.5.93');assert.equal(run('data.observed_at'),new Date(clock-3600000).toISOString());assert.equal(run('pendingCode'),true);assert.equal(run('pendingData'),false);
run(`let futureSnapshot={...snapshot,observed_at:new Date(Date.now()+3600000).toISOString()};freshText=async f=>f==='version.json'?'{}':JSON.stringify(futureSnapshot)`);
await run('checkUpdates()');assert.equal(run('data.collector_version'),'0.5.93');assert.match(get('refreshWarning').textContent,/Metrics check failed/);assert.throws(()=>run('acceptMetrics(JSON.stringify(futureSnapshot))'),/Future-dated/);
run(`pendingCode=false;render=()=>{};checkUpdates=async()=>{};notice=()=>{};freshText=async()=>loadedMetricsText`);
await run('load(true)');assert.equal(get('updateStatus').textContent,'Latest published data already loaded.');assert.equal(get('refresh').disabled,false);
// Update messages stay outside the header; dismissing a pending release keeps its action.
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'../style.css'),'utf8');
assert.doesNotMatch(html.match(/<header class="top">.*?<\/header>/s)[0],/id="(?:update|updateStatus|refreshWarning|notice)"/);
assert.match(html,/<aside id="updateToast"[^>]*hidden>/);assert.match(css,/\.update-toast\{position:fixed/);
run('pendingCode=true;advertisedVersion="99.99";showUpdate()');assert.equal(get('updateToast').hidden,false);assert.equal(get('update').hidden,false);
run('dismissUpdateToast();showUpdate()');assert.match(get('updateToast').className,/is-collapsed/);assert.equal(get('update').hidden,false);assert.equal(get('updateDismiss').hidden,true);
run('advertisedVersion="99.100";showUpdate()');assert.doesNotMatch(get('updateToast').className,/is-collapsed/);
run('pendingCode=false;pendingData=false;refreshFeedback="Updated";showUpdate();dismissUpdateToast()');assert.equal(get('updateToast').hidden,true);
run('refreshFeedback="";showUpdate();refreshFeedback="Updated";showUpdate()');assert.equal(get('updateToast').hidden,false);
run('refreshFeedback="";loading=true;showUpdate()');assert.equal(get('refresh').textContent,'Refresh');assert.equal(get('refresh').disabled,true);
run('loading=false;showUpdate()');
// A normal load populates audit and archive without manual actions, even when automatic refresh is paused.
run(`autoRefresh=false;location.hash='#treasury/fees';treasuryView='fees';governanceReport=null;dailyGovernance=null;governanceOrigin='';loadPublishedGovernance=realAuditLoad;loadDailyGovernance=realArchiveLoad;let auditFetches=[];freshText=async f=>{if(f==='governance_audit.json'||f==='governance_daily.json'){auditFetches.push([f,loading]);if(f==='governance_audit.json')return JSON.stringify({before_utc:new Date(Date.now()-7200000).toISOString(),after_utc:new Date(Date.now()-3600000).toISOString(),chains:{base:{pending_changes:[],claims:[],treasury_outflows:[],errors:[],claim_scan_complete:true}}});return JSON.stringify({schema:1,daily:[],events:[],intervals:[]});}return loadedMetricsText;};`);
await run('load(true)');assert.equal(run('governanceOrigin'),'published');assert.equal(run('dailyGovernance.schema'),1);assert.deepEqual(JSON.parse(run('JSON.stringify(auditFetches)')).sort(),[['governance_audit.json',true],['governance_daily.json',true]]);assert.equal(run('loading'),false);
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
