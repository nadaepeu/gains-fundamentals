const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},stamp='2026-12-16T09:00:00Z',t=Date.parse(stamp)/1000;
 data={observed_at:stamp,completed_at:'2026-12-16T09:07:00Z',aggregates:{},chains:[]};
 const pool=(chain,id,spot)=>({chain,address:'0x'+id.repeat(40),venue:'DEX',pair:'GNS/USDC',profile_kind:'constant_product',status:'observed_reserves',window_only:false,block:123,block_hash:'0x'+'2'.repeat(64),timestamp:t,quote_price_usd:1,quote_price_timestamp:t,total_reserve_gns:1000,total_reserve_quote:1000*spot});
 const a=pool('arbitrum','1',1),b=pool('base','1',1.03),stale={...pool('base','2',1),timestamp:t-7200},duplicate=pool('base','3',1),rows=crossVenueDepthRows([], [a,b,stale,duplicate,duplicate],Date.parse(stamp),Date.parse(data.completed_at));
 const summary=dexCommonReferenceDepth(rows,1),two=summary.find(r=>r.band===2),five=summary.find(r=>r.band===5);
 check(two.buyTarget===1.02&&two.sellTarget===0.98,'identical absolute targets');
 check(two.Arbitrumbuy.count===1&&two.Basebuy.count===0&&two.Basebuy.already===1&&two.Basebuy.gns===null,'already at/beyond is separate');
 check(five.Basebuy.count===1&&five.Basebuy.total===3&&Math.abs(five.Basebuy.gns-dexTargetDepth(b,1.05,'buy').g)<1e-8,'same target and coverage exclusions');
 check(five.Basebuy.gns<five.Arbitrumbuy.gns,'different starting spot');
 const html=dexCommonReferencePanel(rows,{price_usd:1,price_timestamp:t});check(html.includes('Common-reference DEX depth')&&html.includes('Arbitrum vs Base')&&html.includes('already at/beyond target'),'visible scope and evidence');
 check(dexCommonReferencePanel(rows,{price_usd:1,price_timestamp:t-7200}).includes('reference USD mark is unavailable'),'stale reference');
 check(dexCommonReferencePanel(rows,{price_usd:1,price_timestamp:t+7200}).includes('reference USD mark is unavailable'),'future reference');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all"');console.log(JSON.stringify(run('dexCommonReferenceDepth(spotOverviewRows(),a().supply_audit.valuation.price_usd)')));assert.match(run('dexCommonReferencePanel(spotOverviewRows())'),/Common-reference DEX depth/);}
console.log('Common USD targets, distinct pool spots, stale/duplicate exclusions, already-crossed targets and reference freshness passed.');
