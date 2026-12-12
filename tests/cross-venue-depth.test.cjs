const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},start=Date.UTC(2026,11,12,9),end=start+60000,stamp=new Date(start).toISOString();
 const book={venue:'Bitvavo',pair:'GNS/EUR',quote_currency:'EUR',status:'observed',observed_at:stamp,midpoint:1,depth_bands:{'1':{buy_gns:'0',buy_quote:'0',buy_band_covered:true,sell_gns:'2',sell_quote:'2',sell_band_covered:false},'2':{buy_gns:'3',buy_quote:'3',buy_band_covered:true,sell_gns:'4',sell_quote:'4',sell_band_covered:true}}};
 const pool={chain:'arbitrum',address:'0x'+'1'.repeat(40),venue:'Trader Joe',pair:'GNS/WETH',profile_kind:'constant_product',status:'observed_reserves',window_only:false,block:123,block_hash:'hash',timestamp:start/1000,quote_price_usd:2,quote_price_timestamp:start/1000,total_reserve_gns:100,total_reserve_quote:400};
 const rows=crossVenueDepthRows([book],[pool],start,end),s=crossVenueDepthSummary(rows);
 check(s.length===5&&s[0].CEXbuy.gns===0&&s[0].CEXbuy.count===1,'zero is known');check(s[0].CEXsell.limited===1,'bounded side');check(s[2].CEXbuy.gns===null,'missing band');check(s[0].CEXbuy.usd===null,'no assumed EUR/USD');check(s[0].DEXbuy.usd>0,'DEX quote marks');
 check(crossVenueDepthSummary(crossVenueDepthRows([book,book],[pool,pool],start,end))[0].CEXbuy.gns===null,'duplicate not added');
 check(crossVenueDepthSummary(crossVenueDepthRows([{...book,observed_at:new Date(start-3600001).toISOString()}],[{...pool,timestamp:(end+1000)/1000}],start,end))[0].DEXbuy.gns===null,'stale/future pool');
 check(crossVenueDepthSummary(crossVenueDepthRows([{...book,observed_at:new Date(end+1).toISOString()}],[],start,end))[0].CEXbuy.gns===null,'future book');
 const html=crossVenueDepthChart(s,'buy');check(html.includes('CEX versus DEX')&&html.includes('Unavailable')===false&&html.includes('>—<'),'grouped bars and missing');check(!/NaN|Infinity|>undefined</.test(html),'safe markup');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all"');let s=run('crossVenueDepthSummary(crossVenueDepthRows(a().gns_distribution.exchange_depth.rows,dexPoolProfiles(),Date.parse(data.observed_at),Date.parse(data.completed_at)))');console.log(JSON.stringify(s));const html=run('crossVenueDepthPanel(a().gns_distribution.exchange_depth.rows,dexPoolProfiles())');assert.match(html,/CEX vs DEX liquidity depth/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Cross-venue comparison: all five bands, observed zero, partial books, stale/future evidence, duplicate exclusion and native currency separation passed.');
