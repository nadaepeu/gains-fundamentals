const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},near=(a,b)=>Math.abs(a-b)<1e-8;
 const t=Date.parse('2026-12-16T09:00:00Z')/1000;
 const p={chain:'base',address:'0x'+'1'.repeat(40),venue:'Uniswap',pair:'GNS/USDC',profile_kind:'concentrated_ticks',status:'observed_window',window_only:false,full_range_status:'complete_tick_coverage',block:123,block_hash:'0x'+'2'.repeat(64),timestamp:t,quote_price_usd:1,quote_price_timestamp:t,spot_quote_per_gns:4};
 const band=(lo,hi,l)=>({lower_quote_per_gns:lo,upper_quote_per_gns:hi,liquidity_raw:l,gns_in_band:hi>4?l*(1/Math.sqrt(Math.max(4,lo))-1/Math.sqrt(hi)):0,quote_in_band:lo<4?l*(Math.sqrt(Math.min(4,hi))-Math.sqrt(lo)):0});
 p.bands=[band(1,3,200),band(3,3.5,0),band(3.5,4.5,100),band(4.5,5,0),band(5,9,200)];
 const b=dexTargetDepth(p,5,'buy',{untilGap:true}),s=dexTargetDepth(p,3,'sell',{untilGap:true});
 check(b.status==='Until first gap'&&near(b.boundaryUsd,4.5)&&near(b.g,100*(1/2-1/Math.sqrt(4.5))),'buy stops at first gap');
 check(s.status==='Until first gap'&&near(s.boundaryUsd,3.5)&&near(s.q,100*(2-Math.sqrt(3.5))),'sell stops at nearest gap, not farthest');
 check(dexTargetDepth(p,5,'buy').g===null&&dexTargetDepth(p,3,'sell').g===null,'strict behavior unchanged');
 check(dexTargetDepth({...p,bands:[...p.bands.slice(0,2),band(3.5,4.5,0),...p.bands.slice(3)]},5,'buy',{untilGap:true}).g===null,'gap at spot not invented');
 check(dexTargetDepth({...p,quote_price_usd:null},5,'buy',{untilGap:true}).g===null,'no USD mark');
 const missing={...p,address:'0x'+'3'.repeat(40),quote_price_usd:null},stale={...p,address:'0x'+'4'.repeat(40),timestamp:t-7200};
 const rows=crossVenueDepthRows([], [p,missing,stale],t*1000,t*1000),e=dexDepthPoolEvidence(rows,25);
 check(e[0].buy.full===null&&e[0].buy.partial?.g>0&&e[0].sell.partial?.g>0,'gap diagnostic separate');
 check(e[1].buy.status==='Missing or stale quote USD mark'&&e[2].buy.status==='Stale or missing observation','explicit exclusions');
 check(crossVenueDepthSummary(rows).at(-1).DEXbuy.gns===null,'partial not included');
 const html=dexDepthPoolEvidencePanel(rows,25);check(html.includes('DEX depth by venue and pool')&&html.includes('Base')&&html.includes('Uniswap'),'venue subtotal');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all";spotOverviewBand="25"');console.log(JSON.stringify(run('dexDepthPoolEvidence(spotOverviewRows(),25).filter(r=>r.pool.chain==="base").map(r=>({pool:r.pool.address,venue:r.pool.venue,pair:r.pool.pair,buy:r.buy,sell:r.sell}))')));assert.match(run('gnsSpotComparisonPage()'),/DEX depth by venue and pool/);}
console.log('Strict depth, nearest-gap partial movement, and per-pool exclusion diagnostics passed.');
