const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`var window900={from_utc:'2026-12-10T23:00:00Z',to_utc:'2026-12-17T06:00:00Z',rows:[
{chain:'base',vault:'gUSDC',pending_change:'1',claimed:'2',charged:'3',residual:'0.000000',status:'matched'},
{chain:'arbitrum',vault:'gUSDC',status:'uncovered'}]};
data={observed_at:window900.to_utc,aggregates:{independent_revenue:{governance_reconciliation_periods:{'7d':window900}}}}`);
assert.match(run("governanceAuditPanel('7d')"),/1\/2 matched/);
assert.match(run("governanceAuditPanel('7d')"),/2026-12-10 23:00/);
assert.equal(run("governancePeriodReconciliation('7d',{w:{from_utc:'2026-12-10T22:00:00Z'}})"),null);
run("window900.rows[0].residual='0.000001'");
assert.equal(run("governancePeriodReconciliation('7d')"),null);
