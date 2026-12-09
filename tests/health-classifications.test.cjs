const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
for(const [row,classification,attention] of [
 [{coverage:'available',freshness:'Fresh'},'available',false],
 [{coverage:'available',coverage_status:'alternative_source',freshness:'Fresh'},'alternative_source',false],
 [{coverage:'available',coverage_status:'alternative_source',freshness:'Unknown'},'alternative_source',true],
 [{coverage:'available',coverage_status:'alternative_source',freshness:'Stale'},'alternative_source',true],
 [{coverage:'available',coverage_status:'policy_excluded',freshness:'unknown'},'policy_excluded',false],
 [{coverage:'available',coverage_status:'scope_mismatch',freshness:'unknown'},'scope_mismatch',false],
 [{coverage:'partial',coverage_status:'alternative_source',freshness:'Fresh'},'partial',true],
 [{coverage:'missing',coverage_status:'policy_excluded',freshness:'Fresh'},'missing',true],
 [{coverage:'available',coverage_status:'unrecognized',freshness:'Fresh'},'available',false],
 [{coverage:'unknown',freshness:'Fresh'},'unknown',true],
 [{coverage:'available',freshness:'provider_stale'},'available',true],
 [{coverage:'available',freshness:'clock_mismatch'},'available',true],
 [{coverage:'available',freshness:'unknown'},'available',true]
]){ctx.row=row;assert.equal(run('healthCoverage(row)'),classification);assert.equal(run('healthNeedsAttention(row)'),attention);}
assert.equal(run("healthNeedsAttention({coverage:'available',freshness:'fresh',attention_required:true},true)"),true);
assert.equal(run("healthNeedsAttention({coverage:'available',freshness:'stale',attention_required:false},true)"),true);
ctx.row={coverage:'available',coverage_status:'alternative_source',freshness:'unknown',dataset:'Gains',field_coverage:{volume_7d:{status:'alternative_source',source:'https://example.com/data',reason:'api_plan_required'},holder_revenue_7d:{status:'policy_excluded'},'<script>':{status:'missing',source:'javascript:alert(1)'}},valuation_status:{fees:'scope_mismatch'}};
const html=run('healthRowsTable([row],true)');for(const text of ['Alternative source','Policy excluded','Scope mismatch','Unknown','7D volume','Field coverage','https://example.com/data','&lt;script&gt;'])assert.ok(html.includes(text),text);
assert.doesNotMatch(html,/<script>|javascript:alert/);
run(`data={observed_at:'2026-12-09T10:00:00Z',chains:[{chain:'arbitrum'}],aggregates:{granular_volume:{chains:[{chain:'arbitrum',status:'unsupported_schema',activity:{status:'count_reconciled',activity_records:12}}]}}}`);
const native=run('nativeVolumeCoverage()');assert.match(native,/72h activity counts/);assert.match(native,/12 · Reconciled/);assert.match(native,/Explicit USD notional/);
const report=process.argv[2];if(report){ctx.snapshot=JSON.parse(fs.readFileSync(report,'utf8'));run('data=validate(snapshot)');const q=ctx.snapshot.aggregates.quality_report;assert.equal(run('a().quality_report.rows.filter(r=>healthNeedsAttention(r,true)).length'),q.attention_count);assert.equal(run('a().quality_report.rows.filter(r=>healthCoverage(r)==="alternative_source").length'),q.coverage_status_counts.alternative_source);const p=run('publicationQualityPanel()');assert.match(p,/alternative source/);console.log('Uploaded snapshot:',q.source_count,'checks,',q.attention_count,'require attention,',q.coverage_status_counts.alternative_source,'alternative sources.');}
console.log('Health classifications, legacy compatibility, freshness, field details, count/volume distinction passed.');
