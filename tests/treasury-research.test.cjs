const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/history'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const from='2026-12-13T15:50:23Z',to='2026-12-14T08:00:01Z';
const snap=(observed_at,original,omitted,adjusted)=>({observed_at,status:'valued',original_gross_assets_usd:original,omitted_inventory_usd:omitted,illustrative_gross_assets_usd:adjusted});
ctx.fixture={aggregates:{treasury_research:{schema:1,status:'local_evidence_review',correction:{status:'valued',from_observed_at:from,to_observed_at:to,snapshots:[snap(from,'100','20','120'),snap(to,'110','0','110')]}}}};
run('data=fixture');assert.match(run('treasuryCorrectionPanel()'),/Historical valuation adjustment/);assert.match(run('treasuryCorrectionPanel()'),/−\$10/);assert.match(run('treasuryCorrectionPanel()'),/Original historical series and current balances are unchanged/);
assert.equal(run('treasuryCorrectionRows().rows[0].adjusted'),120);
assert.equal(run('treasuryCorrectionRows({})'),null);
assert.equal(run('treasuryCorrectionRows({...fixture,aggregates:{treasury_research:{...fixture.aggregates.treasury_research,schema:2}}})'),null);
for(const v of [null,'',' ',false,{},'-1','200','Infinity']){ctx.bad=v;assert.equal(run(`(()=>{const c=fixture.aggregates.treasury_research.correction;return treasuryCorrectionRows({aggregates:{treasury_research:{schema:1,status:'local_evidence_review',correction:{...c,snapshots:[{...c.snapshots[0],omitted_inventory_usd:bad},c.snapshots[1]]}}}})})()`),null);}
if(process.env.TREASURY_RESEARCH){ctx.actual=JSON.parse(fs.readFileSync(process.env.TREASURY_RESEARCH));run('data={aggregates:{treasury_research:actual}}');assert.match(run('treasuryCorrectionPanel()'),/667,119.61/);assert.match(run('treasuryCorrectionPanel()'),/−\$5,238.68/);}
console.log('Historical valuation corrections: isolated, matching interval and missing evidence checks passed.');
