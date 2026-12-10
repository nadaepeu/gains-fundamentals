const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx), row=(day,identified,key='a')=>({day,observed_at:day+'T12:00:00Z',dex:{identified_usd:identified,total_usd:400,matched:1,priced:2,candidates:3,coverage_key:key.repeat(64)},vault:{identified_usd:50,total_usd:200,matched:1,priced:1,candidates:1,coverage_key:'c'.repeat(64)}});
ctx.fixture={observed_at:'2026-12-10T12:00:00Z',aggregates:{ownership_history:{schema:1,days:[row('2026-12-07',4,'b'),row('2026-12-08',80),row('2026-12-09',100),row('2026-12-10',120),row('2026-12-11',200)]}}};
run('data=fixture');let html=run('overviewOwnershipHistory("7d")');assert.match(html,/Identified POL \(%\)/);assert.match(html,/Treasury vault claims \(USD\)/);assert.match(html,/3 daily observations/);assert.match(html,/30%/);assert.doesNotMatch(html,/2026-12-11/);
run('fixture.aggregates.ownership_history.days[3].dex.identified_usd=null');html=run('overviewOwnershipHistory("7d")');assert.doesNotMatch(html,/30%/);
run('delete fixture.aggregates.ownership_history');assert.match(run('overviewOwnershipHistory("7d")'),/No retained ownership observations/);
console.log('Ownership history: comparable coverage, missing latest, future dates and legacy compatibility passed.');
