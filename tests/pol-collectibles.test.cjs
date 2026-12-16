const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/liquidity'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const a={day:'2026-12-15',observed_at:'2026-12-15T23:00:00Z',matched:true,gnsCollectible:'100',nativeCollectible:'20'},b={day:'2026-12-16',observed_at:'2026-12-16T08:00:00Z',matched:true,gnsCollectible:'109',nativeCollectible:'17'};
ctx.rows=[a,b];const rate=()=>JSON.parse(run('JSON.stringify(polCollectibleRate(rows))'));
assert.equal(rate().gns,24);assert.equal(rate().usdc,-8);assert.equal(rate().hours,9);assert.equal(rate().intervals,1);
ctx.rows=[a,{...b,nativeCollectible:null}];assert.equal(rate().gns,null);assert.equal(rate().usdc,null);
ctx.rows=[a,{...b,matched:false}];assert.equal(rate().gns,null);
ctx.rows=[a,{...b,day:'2026-12-17',observed_at:'2026-12-17T08:00:00Z'}];assert.equal(rate().intervals,0);
ctx.rows=[a,b,{...b,day:'2026-12-17',observed_at:'2026-12-17T08:00:00Z',gnsCollectible:'133',nativeCollectible:'25'}];assert.equal(rate().gns,24);assert.equal(rate().usdc,5*24/33);assert.equal(rate().hours,33);
ctx.rows=[a,{...b,gnsCollectible:'100',nativeCollectible:'20'}];assert.equal(rate().gns,0);assert.equal(rate().usdc,0);
ctx.rows=[a];assert.equal(rate().gns,null);
console.log('POL collectible daily rate: actual elapsed time, signed movements, missing amounts, gaps, weighted intervals and zero verified.');
ctx.rows=[a,b];
const html=run(`combinedPolInventoryHistoryRows=()=>rows; combinedPolTokenInventory=()=>({gnsCollectible:1819538529850751598144n,collectible:269656388n,bridgedCollectible:0n}); polCollectiblesPanel({},'30d')`);
assert.match(html,/1,819\.54 GNS/);assert.match(html,/269\.66 USDC/);assert.match(html,/\+24 GNS\/day/);assert.match(html,/−8 USDC\/day/);assert.doesNotMatch(html,/&lt;span class=/);assert.match(html,/not gross fee accrual/);
// APR uses the same accepted token intervals, fixed USD marks, and endpoint
// principal weighted by elapsed time. Missing marks and capital are not zero.
ctx.marks={gns:2,usdc:1};
const ap=()=>JSON.parse(run('JSON.stringify(polCollectibleApr(rows,marks))'));
const p0={...a,principalUsd:'1000'},p1={...b,principalUsd:'2000'},p2={...b,day:'2026-12-17',observed_at:'2026-12-17T08:00:00Z',gnsCollectible:'133',nativeCollectible:'25',principalUsd:'4000'};
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
ctx.rows=[p0,p1];near(ap().dailyUsd,40);near(ap().avgPrincipal,1500);near(ap().apr,40*365/1500*100);assert.equal(ap().hours,9);
ctx.rows=[p0,p1,p2];near(ap().dailyUsd,71*24/33);near(ap().avgPrincipal,(1500*9+3000*24)/33);near(ap().apr,(71*24/33)*365/ap().avgPrincipal*100);
ctx.rows=[p0,p1,{...p2,principalUsd:null}];assert.equal(ap().intervals,1);near(ap().dailyUsd,40);near(ap().avgPrincipal,1500);
for(const bad of [null,0,-1,'',Infinity]){ctx.rows=[p0,{...p1,principalUsd:bad}];assert.equal(ap().apr,null);}
ctx.rows=[p0,{...p1,gnsCollectible:'99',nativeCollectible:'19'}];assert.ok(ap().apr<0);
ctx.rows=[p0,{...p1,gnsCollectible:'100',nativeCollectible:'20'}];assert.equal(ap().apr,0);
ctx.rows=[p0,p1];for(const bad of [null,0,-1,Infinity]){ctx.marks={gns:bad,usdc:1};assert.equal(ap().apr,null);}
ctx.marks={gns:2,usdc:1};ctx.rows=[p0,p1];
const aprHtml=run(`polCollectibleMarks=()=>marks; polCollectiblesPanel({},'30d')`);
assert.match(aprHtml,/Net collectible APR \(indicative\)/);assert.match(aprHtml,/973\.33%/);assert.match(aprHtml,/\$40/);assert.match(aprHtml,/short history/);assert.match(aprHtml,/Not a fee yield or total LP return/);
console.log('POL net collectible APR: weighted principal, signed and zero changes, missing prices/capital, coverage and short-history disclosure verified.');
