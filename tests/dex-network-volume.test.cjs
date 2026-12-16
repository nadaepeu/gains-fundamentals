const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},stamp='2026-12-16T09:00:00Z',address=id=>'0x'+id.repeat(40);
 const pool=(chain,id,v)=>({chain,address:address(id),venue:'DEX',pair:'GNS/USDC',reported_volume_24h_usd:v});
 const a1=pool('arbitrum','1',100),b1=pool('base','1',20),b2=pool('base','2',0),bad=pool('arbitrum','3',10),conflict={...bad,reported_volume_24h_usd:11},missing=pool('base','4',null),unknown=pool('polygon','5',null),noncore=pool('ethereum','6',5000);
 const w={observed_at:stamp,dex_volume_pools:[a1,a1,b1,b2,bad,conflict,missing,noncore],history:[{observed_at:'2026-12-15T09:00:00Z',dex_volume_pools:[a1,b1,b2,bad,missing]}]},d={rows:[{...unknown,category:'dex'},{...b1,category:'dex'}]};
 const rows=dexVolumePoolRows(d,w,stamp),g=dexVolumeChainRows(rows),base=g.find(r=>r.chain==='base');
 check(rows.length===6,'unique chain/pool identity, core only, registry-only');
 check(g[0].volume===100&&g[0].read===1&&g[0].expected===2,'conflicts excluded');
 check(base.volume===20&&base.read===2&&base.expected===3,'observed zero distinct from null');
 check(g.at(-1).volume===120&&g.at(-1).read===3&&g.at(-1).expected===6,'aggregate subtotal');
 check(g[2].volume===null&&g[3].volume===null,'unreported networks unknown');
 check(dexVolumePoolRows(d,w,'2026-12-16T08:59:59Z').every(r=>r.volume===null),'future report rejected');
 check(dexVolumePoolRows(d,w,stamp,'base').length===3,'scope follows selected network');
 check(rows.find(r=>r.address===address('3')).status==='Conflicting reports','conflict status');
 const h=dexVolumeNetworkHistory(w,stamp,7);check(h.find(r=>r.network==='arbitrum').history[0].value===110,'complete history');check(h.find(r=>r.network==='arbitrum').history[1].value===null,'conflicting latest gap');check(h.find(r=>r.network==='base').history.every(r=>r.value===null),'unavailable pool blocks complete cohort');check(!h.some(r=>r.network==='megaeth'),'no invented historical cohort');
 data={observed_at:stamp,aggregates:{},chains:[]};const html=dexVolumeByNetworkPanel(d,w),hist=dexVolumeNetworkHistoryPanel(w,stamp,7);check(html.includes('Volume by individual pool')&&html.includes('Aggregated · four core chains'),'visible scope and pool detail');check(hist.includes('Arbitrum · rolling 24h DEX volume (USD)'),'historical chain scope');check(!/NaN|Infinity|>undefined</.test(html+hist),'safe rendering');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all"');const g=JSON.parse(JSON.stringify(run('dexVolumeChainRows(dexVolumePoolRows(a().gns_distribution,a().delisting_watch,data.observed_at))')));console.log(JSON.stringify(g));assert.ok(g.at(-1).read>0);const html=run('gnsSpotComparisonPage()');assert.match(html,/DEX volume by chain and pool/);assert.match(html,/Historical DEX volume by network/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);run('selectedChain="base"');assert.match(run('dexMarketPage()'),/DEX volume by chain and pool · Base/);}
console.log('DEX volume by chain and pool, conflicting reports, zero vs missing, fixed reporting cohorts and scope passed.');
