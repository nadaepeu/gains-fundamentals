const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 const old={status:'observed',venue:'Bitvavo',quote_currency:'EUR',pair:'GNS/EUR',midpoint:1,buy_gns:'0',buy_quote:'0',buy_band_covered:true,sell_gns:'12',sell_quote:'11',sell_band_covered:false};
 check(cexStandardDepth(old,2,'buy').g===0,'observed zero');check(cexStandardDepth(old,1,'buy')===null,'no legacy extrapolation');check(cexStandardDepth(old,2,'sell').status==='Bounded','bounded book');
 const book={...old,depth_bands:Object.fromEntries(VENUE_DEPTH_BANDS.map(w=>[String(w),{buy_gns:w,buy_quote:w*2,buy_band_covered:true,sell_gns:w*3,sell_quote:w*2,sell_band_covered:false}]))};
 for(const w of VENUE_DEPTH_BANDS){check(cexStandardDepth(book,w,'buy').q===w*2,'band quote');check(cexStandardDepth(book,w,'sell').g===w*3,'band GNS');}
 check(cexStandardDepth({...book,status:'unavailable'},1,'buy')===null,'failed book');
 const p={chain:'arbitrum',address:'0x'+'1'.repeat(40),venue:'Trader Joe',pair:'GNS/WETH',profile_kind:'constant_product',status:'observed_reserves',window_only:false,block:123,block_hash:'hash',timestamp:1000,quote_price_usd:2,quote_price_timestamp:1000,total_reserve_gns:100,total_reserve_quote:400};
 for(const w of VENUE_DEPTH_BANDS){let b=dexStandardDepth(p,w,'buy'),s=dexStandardDepth(p,w,'sell');check(Math.abs(b.usd-800*(Math.sqrt(1+w/100)-1))<1e-8,'buy constant product');check(Math.abs(s.g-100*(1/Math.sqrt(1-w/100)-1))<1e-8,'sell constant product');}
 check(dexStandardDepth({...p,quote_price_timestamp:9000},1,'buy')===null,'stale quote');
 const html=standardDepthPanel([book],[p]);for(const w of VENUE_DEPTH_BANDS)check(html.includes('±'+w+'%'),'all columns');check(html.includes('EUR')&&html.includes('WETH')&&html.includes('DEX model')&&html.includes('Bounded'),'native currencies and methods');check(!/NaN|Infinity|>undefined</.test(html),'safe render');
 const t=h=>new Date(Date.UTC(2026,11,12,h)).toISOString(),now=t(12),row=(lo,hi,start,end)=>({chain:'arbitrum',from_block:lo,to_block:hi,from_utc:t(start),to_utc:t(end),scope_id:'same',address_count:1,status:'reconciled',inflow_gns:'0',outflow_gns:'10',net_gns:'-10'}),a=row(1,2,10,11),b=row(2,3,11,12),d={rows:[{category:'cex',venue:'Bitvavo',chain:'arbitrum',status:'balance_read'}]};
 const w={bitvavo_windows:[b],venue_flow_replay:{bitvavo_windows:[a,a]}};check(delistingVenueFlowEvidence(w,d,'Bitvavo',now)[0].periods[0].outgoing===20n*10n**18n,'replay counted once');check(delistingVenueFlowEvidence({...w,venue_flow_replay:{bitvavo_windows:[{...a,scope_id:'old'}]}},d,'Bitvavo',now)[0].periods[0].outgoing===10n*10n**18n,'replay incompatible scope excluded');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all"');let counts=run('VENUE_DEPTH_BANDS.map(w=>({band:w,pools:dexPoolProfiles().length,buy:dexPoolProfiles().filter(p=>dexStandardDepth(p,w,"buy")).length,sell:dexPoolProfiles().filter(p=>dexStandardDepth(p,w,"sell")).length}))');console.log(JSON.stringify(counts));let html=run('standardDepthPanel(a().delisting_watch.books,dexPoolProfiles())');assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Standard depth, legacy missing bands, bounded books, reserve math, venue replay deduplication and scope checks passed.');
