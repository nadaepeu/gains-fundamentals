const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#supply'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),at='2026-12-11T07:00:00+00:00',token='0x'+'1'.repeat(40),sink='0x'+'2'.repeat(40),names=['arbitrum','base','megaeth','polygon'];
const row={day:'2026-12-11',block:100,gross:'100.000000000000000001',effective:'90.000000000000000001',source:'shared_index'};
ctx.fixture={observed_at:at,chains:names.map(chain=>({chain,block:200,supply:{token,decimals:18,sinks:[{address:sink}]}})),aggregates:{supply_boundary_history:{schema:1,observed_at:at,chains:Object.fromEntries(names.map(n=>[n,{identity:{token,decimals:18,burn_sinks:[sink]},rows:[{...row}],conflicts:[]}])),rows:[{day:row.day,gross:'400.000000000000000004',effective:'360.000000000000000004'}]}}};
run('data=fixture');assert.equal(run('supplyCutoffRows(data,"total").length'),1);
assert.equal(run('historicalCompletionRows(data).find(x=>x.name==="Four-chain reconciled supply").values["7d"].covered'),1);
assert.match(run('supplyCutoffPanel()'),/Reconciled historical supply cutoffs/);
run('data.aggregates.supply_boundary_history.rows[0].effective="360.000000000000000005"');assert.equal(run('supplyCutoffRows(data,"total").length'),0);
run('data.aggregates.supply_boundary_history.rows[0].effective="360.000000000000000004";data.aggregates.supply_boundary_history.chains.base.conflicts=["2026-12-11"]');assert.equal(run('supplyCutoffRows(data,"total").length'),0);
run('data.aggregates.supply_boundary_history.chains.base.conflicts=[];data.aggregates.supply_boundary_history.chains.base.rows.push(data.aggregates.supply_boundary_history.chains.base.rows[0])');assert.equal(run('supplyCutoffRows(data,"base")'),null);
run('data.aggregates.supply_boundary_history.chains.base.rows.pop();data.chains[1].supply.decimals=6');assert.equal(run('supplyCutoffRows(data,"base")'),null);
run('data.chains[1].supply.decimals=18;data.aggregates.supply_boundary_history.observed_at="2026-12-10T07:00:00Z"');assert.equal(run('supplyCutoffRows(data,"total")'),null);
if(process.env.METRICS_FIXTURE){ctx.legacy=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=legacy');assert.equal(run('supplyCutoffRows(data,"total")'),null);assert.match(run('supplyCutoffPanel()'),/No matching cutoff report/);}
console.log('Supply cutoffs: common dates, exact sum, scope, conflicts, duplicates, coverage and old snapshot fallback passed.');
