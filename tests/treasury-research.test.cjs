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
const addr=x=>'0x'+x.repeat(40),hash=x=>'0x'+x.repeat(64);
const p={chain:'megaeth',owner:addr('1'),manager:addr('2'),pool:addr('3'),id:'2618',status:'emptied',evidence:'historical_pool_probe',from_block:1,to_block:2,from_block_hash:hash('a'),to_block_hash:hash('b'),liquidity_before:'100',liquidity_after:'0'};
const f={chain:p.chain,owner:p.owner,pool:p.pool,token:addr('4'),status:'receipt_matched_pool_flow',decimals:18,inflow_units:'1.234567890123456789',outflow_units:'0',net_units:'1.234567890123456789',transactions:[hash('c')]};
ctx.r={status:'observed_configured_scope',from_observed_at:from,to_observed_at:to,positions:[p],coverage:[{chain:p.chain,before:'no_observed_managers',after:'no_observed_managers',probe_pools:1}],pool_wallet_flows:[f]};
run('data={chains:[{chain:"megaeth",token:r.pool_wallet_flows[0].token}],aggregates:{treasury_research:{schema:1,status:"local_evidence_review",reallocation:r}}}');
assert.equal(run('treasuryReallocationRows().positions.length'),1);assert.equal(run('treasuryReallocationRows(data,"base").positions.length'),0);
assert.match(run('treasuryReallocationPanel("all")'),/No observed managers/);assert.match(run('treasuryReallocationPanel("all")'),/1\.234567890123456789/);assert.match(run('treasuryReallocationPanel("all")'),/Unknown flows are not zero/);
assert.match(run('treasuryReallocationPanel("base")'),/No receipt-matched pool transfers/);
run('r.positions.push(r.positions[0])');assert.equal(run('treasuryReallocationRows()'),null);run('r.positions.pop()');
run('r.pool_wallet_flows.push(r.pool_wallet_flows[0])');assert.equal(run('treasuryReallocationRows()'),null);run('r.pool_wallet_flows.pop()');
run('r.positions[0].liquidity_after="1"');assert.equal(run('treasuryReallocationRows()'),null);run('r.positions[0].liquidity_after="0"');
run('r.pool_wallet_flows[0].status="wallet_evidence_unavailable"');assert.doesNotMatch(run('treasuryReallocationPanel("all")'),/1\.234567890123456789/);
if(process.env.TREASURY_RESEARCH){run('data={chains:[{chain:"megaeth",token:"0x551dfe38994ec53c9e7e18084d73893225eea3bf"}],vaults:[{chain:"megaeth",asset:"0xfafddbb3fc7688494971a79cc65dca3ef82079e7",asset_symbol:"USDm"}],aggregates:{treasury_research:actual}}');assert.equal(run('treasuryReallocationRows().positions.length'),10);assert.equal(run('treasuryReallocationRows(data,"megaeth").positions.length'),2);assert.equal(run('treasuryReallocationRows().flows.filter(f=>f.status==="receipt_matched_pool_flow").length'),2);assert.match(run('treasuryReallocationPanel("megaeth")'),/47691\.756564234550002159/);assert.match(run('treasuryReallocationPanel("megaeth")'),/5566\.864821565003152293/);}
console.log('Historical reallocation: scope, duplicate protection, unknown evidence, exact source units and actual research passed.');
// Interval selection stays shared across Treasury tabs and uses stable time keys.
const newer='2026-12-15T08:00:01Z';
const correction=ctx.fixture.aggregates.treasury_research.correction;
const oldEntry={from_observed_at:from,to_observed_at:to,correction,reallocation:structuredClone(ctx.r)};
const newEntry={from_observed_at:to,to_observed_at:newer,correction:null,reallocation:{...structuredClone(ctx.r),from_observed_at:to,to_observed_at:newer,positions:[],pool_wallet_flows:[]}};
ctx.multi={aggregates:{treasury_research:{schema:1,status:'local_evidence_review',correction,reallocation:ctx.r,requested_intervals:3,intervals:[oldEntry,newEntry]}}};
run('data=multi;treasuryResearchChoice=""');
assert.equal(run('treasuryResearchSelection().entry.to_observed_at'),newer);
assert.equal(run('treasuryCorrectionRows()'),null);
assert.match(run('treasuryCorrectionPanel()'),/No validated valuation adjustment/);
assert.match(run('treasuryCorrectionPanel()'),/Research interval/);
assert.match(run('treasuryCorrectionPanel()'),/1 requested research interval/);
assert.equal(run('treasuryReallocationRows().positions.length'),0);
run('treasuryResearchChoice=treasuryResearchEntries()[1].key');
assert.equal(run('treasuryCorrectionRows().rows[0].adjusted'),120);
assert.equal(run('treasuryReallocationRows().positions.length'),1);
assert.match(run('treasuryReallocationPanel("all")'),/Research interval/);
run('multi.aggregates.treasury_research.intervals.reverse()');
assert.equal(run('treasuryCorrectionRows().rows[0].adjusted'),120);
run('multi.aggregates.treasury_research.intervals.push(multi.aggregates.treasury_research.intervals[1])');
assert.equal(run('treasuryResearchEntries().length'),1);
assert.equal(run('treasuryResearchSelection().entry.to_observed_at'),newer);
run('multi.aggregates.treasury_research.intervals[0].reallocation.to_observed_at="2026-12-16T08:00:01Z"');
assert.equal(run('treasuryResearchEntries().length'),0);
assert.equal(run('treasuryResearch()'),null);
if(process.env.TREASURY_RESEARCH_MULTI){ctx.actualMulti=JSON.parse(fs.readFileSync(process.env.TREASURY_RESEARCH_MULTI));run('data={aggregates:{treasury_research:actualMulti}}');assert.equal(run('treasuryResearchEntries().length'),1);assert.match(run('treasuryCorrectionPanel()'),/667,119.61/);assert.equal(run('treasuryReallocationRows().positions.length'),10);}
console.log('Multiple research intervals: stable selection, legacy compatibility, missing/duplicate evidence and actual payload checks passed.');
