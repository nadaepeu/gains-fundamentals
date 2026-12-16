const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},stamp='2026-12-16T09:00:00Z',t=Date.parse(stamp)/1000;
 data={observed_at:stamp,completed_at:'2026-12-16T09:07:00Z',aggregates:{},chains:[]};spotOverviewBand='5';selectedChain='polygon';
 const pool=(chain,id,scale=1)=>({chain,address:'0x'+id.repeat(40),venue:'DEX',pair:'GNS/USDC',profile_kind:'constant_product',status:'observed_reserves',window_only:false,block:123,block_hash:'0x'+'2'.repeat(64),timestamp:t,quote_price_usd:1,quote_price_timestamp:t,total_reserve_gns:1000*scale,total_reserve_quote:200*scale});
 const arb=pool('arbitrum','1'),base=pool('base','1',2),other=pool('polygon','2',100),stale={...pool('base','3'),timestamp:t-7200},duplicate=pool('arbitrum','4');
 const rows=crossVenueDepthRows([], [arb,base,other,stale,duplicate,duplicate],Date.parse(stamp),Date.parse(data.completed_at));
 const summary=dexNetworkDepthSummary(rows),r=summary.find(x=>x.band===5),html=dexNetworkDepthPanel(rows);
 check(summary.length===5,'five bands');
 for(const side of ['buy','sell']){const a=r['Arbitrum'+side],b=r['Base'+side];check(a.count===1&&a.total===2&&b.count===1&&b.total===2,'network coverage, duplicate and stale excluded');check(Math.abs(b.gns/a.gns-2)<1e-8,'same address different chains; other chain excluded');check(Math.abs(a.gns-dexStandardDepth(arb,5,side).g)<1e-8,'reuses validated model');}
 check(html.includes('Arbitrum vs Base DEX liquidity depth')&&html.includes('Arbitrum buy depth · +5%')&&html.includes('Base sell depth · −5%'),'selected band and both sides');
 check(html.includes('aria-label="Buy GNS · ask depth, Arbitrum versus Base"')&&html.includes('aria-label="Sell GNS · bid depth, Arbitrum versus Base"'),'network chart labels');
 check(!/NaN|Infinity|>undefined</.test(html),'safe render');
 check(html.includes('Arbitrum vs Base · DEX only'),'visible scope');
 const histPool=(p,t,g)=>({...p,kind:'constant_product',gns_token:'0x'+'a'.repeat(40),quote_token:'0x'+'b'.repeat(40),timestamp:t,depth:{5:{buy:{gns:g,quote_usd:g},sell:{gns:g*2,quote_usd:g*2}}}});
 const days=[0,1,2].map((i)=>{const time=t-(2-i)*86400;return {day:new Date(time*1000).toISOString().slice(0,10),observed_at:new Date(time*1000).toISOString(),pools:[histPool(arb,time,10+i),...(i===1?[]:[histPool(base,time,20+i)]),histPool(other,time,999)]};});
 const hist=dexNetworkHistoricalDepth(days,5,Date.parse(data.completed_at));
 check(hist[0].keys.arbitrum.length===1&&hist[0].keys.base.length===1,'matched network cohorts');
 check(hist[0].history[1].arbitrum===null&&hist[0].history[1].base===null,'missing network breaks pair');
 check(hist[0].history[2].base===22&&hist[1].history[2].arbitrum===24,'correct historical sides');
 const missing=dexNetworkDepthSummary(crossVenueDepthRows([], [arb],Date.parse(stamp),Date.parse(data.completed_at))).find(x=>x.band===2);check(missing.Basebuy.gns===null&&missing.Basesell.gns===null,'missing not zero');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all";spotOverviewBand="2"');console.log(JSON.stringify(run('dexNetworkDepthSummary(spotOverviewRows())')));console.log(JSON.stringify(run('dexNetworkHistoricalDepth(venueHistoryWindow(dexHistoryDays(),Date.parse(data.observed_at),venueHistoryPeriod),2,Date.parse(data.completed_at))')));const html=run('gnsSpotComparisonPage()');assert.match(html,/Arbitrum vs Base DEX liquidity depth/);assert.match(html,/Buy GNS · ask depth, Arbitrum versus Base/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Arbitrum/Base buy and sell depth, coverage and shared chart scales passed.');
