const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
ctx.fixture={intervals:[{blocks:[100,200],outgoing_complete:true,incoming_complete:true},{blocks:[150,250],outgoing_complete:true},{blocks:[300,350],incoming_complete:true},{blocks:[300,350],incoming_complete:true},{blocks:[350,350],outgoing_complete:true}].map(r=>({...r,chain:'arbitrum',wallet:'0x'+'1'.repeat(40),role:'operating',before_utc:'2026-12-06T00:00:00Z',after_utc:'2026-12-07T00:00:00Z'}))};
let row=run('selectedChain="all";operationalCoverageRows(fixture)[0]');assert.equal(row.span,251);assert.equal(row.recorded,202);assert.equal(row.out,152);assert.equal(row.both,101);assert.equal(row.gap,49);
assert.match(run('operationalCoveragePanel(fixture)'),/Operational-cost scan coverage/);assert.match(run('operationalCoveragePanel({intervals:[]})'),/coverage unknown/);assert.equal(run('selectedChain="base";operationalCoverageRows(fixture).length'),0);
console.log('Operational scan coverage: overlapping intervals, gaps, no evidence, chain scope passed.');

assert.match(run('selectedChain="all";operationalCoveragePanel(fixture)'),/Outgoing incomplete inside span/);
