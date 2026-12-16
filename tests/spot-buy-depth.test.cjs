const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},stamp='2026-12-16T09:00:00Z',t=Date.parse(stamp)/1000;
 data={observed_at:stamp,completed_at:'2026-12-16T09:07:00Z',aggregates:{},chains:[]};spotOverviewBand='5';
 const book={venue:'X',pair:'GNS/EUR',quote_currency:'EUR',status:'observed',observed_at:stamp,depth_bands:Object.fromEntries(VENUE_DEPTH_BANDS.map(w=>[w,{buy_gns:w*10,buy_quote:w*2,buy_band_covered:true,sell_gns:w*20,sell_quote:w*4,sell_band_covered:false}]))};
 const pool={chain:'base',address:'0x'+'1'.repeat(40),venue:'DEX',pair:'GNS/USDC',profile_kind:'constant_product',status:'observed_reserves',window_only:false,block:123,block_hash:'0x'+'2'.repeat(64),timestamp:t,quote_price_usd:1,quote_price_timestamp:t,total_reserve_gns:1000,total_reserve_quote:200};
 const rows=crossVenueDepthRows([book],[pool],Date.parse(stamp),Date.parse(data.completed_at)),depth=crossVenueDepthSummary(rows).find(r=>r.band===5),html=crossVenueDepthPanel([book],[pool],'Four core chains',false);
 check(depth.CEXbuy.gns===50&&depth.CEXsell.gns===100,'distinct sides');
 check(html.includes('CEX buy depth · +5%')&&html.includes('DEX buy depth · +5%')&&html.includes('CEX sell depth · −5%'),'selected band');
 check(html.includes('aria-label="Buy GNS · ask depth, CEX versus DEX"')&&html.includes('aria-label="Sell GNS · bid depth, CEX versus DEX"'),'both shared charts');
 check(html.includes('DEX: Aggregated · four core chains; CEX: global books'),'aggregate scope shown');
 check(spotOverviewComparison(depth).includes('GNS buy depth +5%'),'explicit native quantity');
 check(crossVenueDepthSummary(crossVenueDepthRows([{...book,observed_at:'2026-12-15T00:00Z'}],[],Date.parse(stamp),Date.parse(data.completed_at))).find(r=>r.band===5).CEXbuy.gns===null,'stale book not zero');
 check(!/NaN|Infinity|>undefined</.test(html),'safe render');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all";spotOverviewBand="2"');console.log(JSON.stringify(run('spotOverviewDepth()')));const html=run('gnsSpotComparisonPage()');assert.match(html,/Buy GNS · ask depth, CEX versus DEX/);assert.match(html,/GNS buy depth \+2%/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Buy/sell shared-scale charts, selected band, native quantities and stale-book exclusion passed.');
