const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/history'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),at='2026-12-11T07:00:00Z';
const row={kind:'dex_swaps',chain:'arbitrum',unit:'pool_blocks',members:2,scope_id:'a'.repeat(64),windows:{'7d':{covered:0,requested:40},'30d':{covered:21,requested:200}},history_30d:[{day:'2026-12-10',observed_at:'2026-12-10T07:00:00Z',covered:10,requested:200},{day:'2026-12-11',observed_at:at,covered:21,requested:200}]};
ctx.sample={observed_at:at,aggregates:{specialized_scan_coverage:{schema:1,observed_at:at,rows:[row]}},history:{chains:{arbitrum:{independent_supply_history:{windows:{'365d':{covered_blocks:10,requested_blocks:50}}},independent_claim_history:{windows:{all:{covered_blocks:30,requested_blocks:30}}}}}}};
run('data=sample');assert.equal(run('specializedCoverageRows(data)[0].values["7d"].pct'),0);assert.equal(run('specializedCoverageRows(data)[0].values["30d"].pct'),10.5);assert.equal(run('specializedCoverageRows(data)[0].history.length'),2);
assert.equal(run('historicalCompletionRows(data).find(r=>r.name==="Arbitrum · Independent supply").values["365d"].pct'),20);
assert.match(run('historicalCompletionPanel()'),/pool-blocks/);assert.match(run('specializedCoverageTrends(data)'),/moving 30-day target/);
run('sample.aggregates.specialized_scan_coverage.rows[0].history_30d.push(sample.aggregates.specialized_scan_coverage.rows[0].history_30d[0])');assert.equal(run('specializedCoverageRows(data)[0].history.length'),1);
run('sample.aggregates.specialized_scan_coverage.rows[0].windows["30d"].covered=201');assert.equal(run('specializedCoverageRows(data)[0].values["30d"]'),null);
run('sample.aggregates.specialized_scan_coverage.rows.push(sample.aggregates.specialized_scan_coverage.rows[0])');assert.equal(run('specializedCoverageRows(data).length'),0);
run('sample.aggregates.specialized_scan_coverage.observed_at="2026-12-10T07:00:00Z"');assert.equal(run('specializedCoverageRows(data).length'),0);
if(process.env.METRICS_FIXTURE){ctx.fixture=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=fixture');assert.equal(run('historicalCompletionRows(data).find(r=>r.name==="Arbitrum · Independent supply").values["365d"].covered'),36515685);assert.match(run('historicalCompletionPanel()'),/Independent event indexing/);}
console.log('Specialized coverage: valid denominators, missing vs zero, scope and duplicate guards, chart history and independent-index replay passed.');
