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
// Hourly intervals use actual elapsed time and never span missing slots.
const h0={...p0,day:'2026-12-16T07:00:00.000Z',observed_at:'2026-12-16T07:00:01Z'},h1={...p1,day:'2026-12-16T08:00:00.000Z',observed_at:'2026-12-16T08:00:02Z'};
ctx.rows=[h0,h1];const hr=JSON.parse(run('JSON.stringify(polCollectibleRate(rows,3600000))'));near(hr.hours,3601/3600);near(hr.gns,9*86400/3601);near(hr.usdc,-3*86400/3601);assert.equal(run('polCollectibleRate(rows).intervals'),0);
near(run('polCollectibleApr(rows,marks,3600000).avgPrincipal'),1500);
ctx.rows=[h0,{...h1,day:'2026-12-16T09:00:00Z',observed_at:'2026-12-16T09:00:02Z'}];assert.equal(run('polCollectibleRate(rows,3600000).intervals'),0);
ctx.rows=[{hour:'2026-12-16T07:00:00+00:00',observed_at:h0.observed_at,lp_usd:'1000'},{hour:'2026-12-16T08:00:00Z',observed_at:h1.observed_at,lp_usd:'2000'}];
assert.equal(run('polBaseHourlyRows({hourly_rows:rows},"2026-12-16T08:05:00Z","1d").length'),2);
ctx.rows.push({...ctx.rows[0],lp_usd:'9999'});assert.equal(run('polBaseHourlyRows({hourly_rows:rows},"2026-12-16T08:05:00Z","1d").length'),1);
ctx.rows.push({hour:'2026-12-16T07:00:00Z',observed_at:'2026-12-16T07:00:05Z',lp_usd:'1000'});assert.equal(run('polBaseHourlyRows({hourly_rows:rows},"2026-12-16T08:05:00Z","1d").length'),2);
ctx.rows.push({hour:'2026-12-16T09:00:00Z',observed_at:'2026-12-16T09:00:01Z'});assert.equal(run('polBaseHourlyRows({hourly_rows:rows},"2026-12-16T08:05:00Z","1d").length'),2);
ctx.positions=[{usd:'100',range_status:'in_range'},{usd:'200',range_status:'out_of_range'},{usd:'50',range_status:'unknown'}];assert.deepEqual(JSON.parse(run('JSON.stringify(basePolRangeCapital(positions,"350"))')),{inRange:100,outOfRange:200,unknown:50,empty:0,total:350});assert.equal(run('basePolRangeCapital(positions,"351")'),null);ctx.positions[0].usd=null;assert.equal(run('basePolRangeCapital(positions,"250")'),null);
console.log('Hourly net collectible APR, duplicate conflicts, missing hours and reconciled range capital passed.');
// Prefer the longer observed coverage, rather than a sparse recent hour.
ctx.daily=[p0,p1];ctx.hourly=[h0,h1];
let selected=run('treasuryLpRows=()=>null;combinedPolInventoryHistoryRows=(d,p,h,hour)=>hour?hourly:daily;polCollectiblesPanel({},"7d")');
assert.match(selected,/Daily fallback — insufficient comparable hourly coverage/);assert.match(selected,/Separate recent hourly evidence/);
ctx.daily=[];selected=run('polCollectiblesPanel({},"7d")');assert.match(selected,/Matched hourly observations/);assert.doesNotMatch(selected,/Daily fallback/);
console.log('Headline cadence selection preserves the longest comparable coverage without overlapping intervals.');
