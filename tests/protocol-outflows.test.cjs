const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/activity'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr=n=>'0x'+String(n).repeat(40),tx='0x'+'a'.repeat(64),ts=1796688000;
const [safe,vault,diamond,token,other]=[1,2,3,4,5].map(addr),day=new Date(ts*1000).toISOString().slice(0,10);
ctx.fixture={chains:[{chain:'base',configured_treasury:safe,diamond,token}],vaults:[{chain:'base',vault:'gGNS',contract:vault,asset:token}],wallet_tokens:[],aggregates:{}};
const event=(from,to,idx,more={})=>({kind:'transfer',chain:'base',from,to,token,raw:'1000000',decimals:6,transaction:tx,log_index:idx,timestamp:ts,day,...more});
ctx.report={daily:[],intervals:[],events:[event(vault,other,1,{wallet:vault,role:'protocol_contract',source_label:'Vault: gGNS'}),event(vault,safe,2,{wallet:safe,role:'treasury'}),event(vault,safe,2,{wallet:vault,role:'protocol_contract'}),event(safe,other,3,{wallet:safe,role:'treasury'}),event(diamond,addr(0),4),event(other,safe,5),event(safe,safe,6),event(safe,other,7),event(safe,other,7,{raw:'999'}),event(safe,other,8,{day:'2026-01-01'}),event(safe,other,9,{kind:'claim'})]};
run('data=fixture;selectedChain="all"');
assert.equal(run('protocolFlowRows(report).length'),5);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Outflow").length'),2);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Within tracked addresses").length'),1);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Mint / burn / sink").length'),1);
assert.equal(run('protocolFlowRows(report,"polygon").length'),0);
assert.match(run('protocolFlowPanel(report,protocolFlowRows(report))'),/External asset flows/);
assert.match(run('dailyGovernance=report;dailyMovementPanel("treasury")'),/External asset flows/);
assert.doesNotMatch(run('dailyMovementPanel("staking")'),/External asset flows/);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Inflow").length'),1);
assert.equal(run('String(protocolFlowSummary(report,protocolFlowRows(report)).groups[0].inRaw)'), '1000000');
assert.equal(run('String(protocolFlowSummary(report,protocolFlowRows(report)).groups[0].outRaw)'), '2000000');
console.log('Protocol outflows: mirrored log deduplication, conflicts, self transfers, burns, scope, UTC and route integration passed.');
// Drill-down must use exactly the same chain/contract/period rows as the summary.
ctx.report.daily=[{day,chain:'base',token,price_usd:2}];
const secondDay=new Date((ts+86400)*1000).toISOString().slice(0,10),token2=addr(8);
ctx.fixture.wallet_tokens=[{chain:'base',token:token2,symbol:'GNS'}]; // same ticker, different contract
ctx.report.events.push(event(other,safe,10,{token:token2}),event(other,safe,11,{timestamp:ts+86400,day:secondDay}),event(other,safe,12,{chain:'arbitrum'}));
ctx.report.events.push(...Array.from({length:205},(_,i)=>event(other,safe,100+i,{raw:'123456789012345678901',decimals:18}))); // exact native precision
run('data=fixture;selectedChain="base";dailyMovementGroup="day";protocolFlowPanel(report,protocolFlowRows(report))');
ctx.key=JSON.stringify(['base',token,null]);ctx.periodKey=JSON.stringify(['base',token,day]);
assert.equal(run('protocolFlowDrills.get(key).rows.length'),209);
assert.equal(run('protocolFlowDrillRows(protocolFlowDrills.get(key),"Inflow",3).rows.length'),7);
assert.equal(run('protocolFlowDrillRows(protocolFlowDrills.get(key),"Outflow",1).matching.length'),2);
assert.equal(run('protocolFlowDrills.get(periodKey).rows.length'),208);
assert.equal(run('protocolFlowDrills.get(key).rows.every(r=>r.chain==="base"&&r.token===JSON.parse(key)[1])'),true);
assert.equal(run('protocolFlowDrills.get(key).rows.reduce((n,r)=>n+(r.scope==="Inflow"?BigInt(r.raw):0n),0n)===protocolFlowDrills.get(key).group.inRaw'),true);
assert.match(run('protocolFlowDrillTable(protocolFlowDrills.get(key),protocolFlowDrillRows(protocolFlowDrills.get(key)).rows)'),/123\.456789012345678901 GNS/);
assert.match(run('protocolFlowDrillTable(protocolFlowDrills.get(key),protocolFlowDrillRows(protocolFlowDrills.get(key)).rows)'),/https:\/\/basescan\.org\/tx\/0x[a-f0-9]{64}/);
run('dailyGovernance=report;dailyMovementDay='+JSON.stringify(secondDay)+';dailyMovementPanel("treasury")');
assert.equal(run('protocolFlowDrills.get(key).rows.length'),1);
assert.equal(run('protocolFlowDrills.get(key).activePeriod'),secondDay);
run('dailyMovementFrom='+JSON.stringify(day)+';dailyMovementTo='+JSON.stringify(day)+';dailyMovementPanel("treasury")');
assert.equal(run('protocolFlowDrills.get(key).rows.length'),208);
assert.equal(run('protocolFlowDrills.get(key).activePeriod'),'all'); // stale active period falls back to all
console.log('Asset drill-down: exact identity, 200+ logs, pagination, direction, precision, explorer links and active date range passed.');
