const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run("data={aggregates:{}};networkExperimentPeriod='7d'");
const smoke=fs.readFileSync('scripts/browser-smoke.py','utf8');
for(const [system,metric,stat,heading] of [
    ['hypercore','ws_gap_ms','mean','HyperCore · WS observed update interval · Daily Mean'],
    ['hypercore','ws_gap_ms','p95','HyperCore · WS observed update interval · Daily P95'],
    ['megaeth','mini_spacing_ms','mean','MegaETH · Mini-block source timestamp spacing · Daily Mean']]){
    const html=run(`networkExperimentChoice='${system}';networkExperimentMetric='${metric}';networkDailyStat='${stat}';networkExperimentPanel()`);
    assert.ok(html.includes('<h2>'+heading+'</h2>'));
    assert.ok(smoke.includes("name='"+heading+"', exact=True"));
}
run(`var pass897={name:'base',identity_recovery:{queue_budget:8,queue_selected:8,queue_processed:4,queue_resolved:3,queue_unresolved_attempted:1,rpc_attempts:8,revenue_rows_selected:90,revenue_rows_processed:60,revenue_rows_resolved:42,queue_elapsed_ms:60000}}`);
assert.match(run('feeIdentityRecovery([pass897])'),/mapping throughput/);
run('pass897.identity_recovery.revenue_rows_resolved=61');
assert.doesNotMatch(run('feeIdentityRecovery([pass897])'),/mapping throughput/);
