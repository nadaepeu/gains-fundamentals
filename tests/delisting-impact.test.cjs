const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/delisting'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
const check=(v,m)=>{if(!v)throw Error(m)};
const t=Date.parse('2026-12-06T23:00:00Z'),h=3600000,addr=i=>'0x'+String(i).repeat(40),hash='0x'+'a'.repeat(64);
const pool=(i,n,ts)=>({chain:'arbitrum',address:addr(i),gns_token:addr(8),quote_token:addr(9),kind:'constant_product',block:1,block_hash:hash,timestamp:ts/1000,depth:{2:{sell:{gns:n,quote_usd:n}}}});
const m=(ts,ps)=>({observed_at:new Date(ts).toISOString(),pools:ps.map(([i,n])=>pool(i,n,ts))});
let r=delistingImpactDex([m(t,[[1,10],[2,50]]),m(t+h,[[1,20]]),m(t+2*h,[[2,100]]),m(t+3*h,[[1,30],[2,150]])],[0,1,3]).find(r=>r.band===2);
check(r.keys.length===1&&r.rows[0].fixed===10&&r.rows[1].fixed===20&&r.rows[3].fixed===30,'same three endpoints');check(r.rows[2].fixed===null&&r.rows[2].full===100,'gap versus full');check(r.rows[3].full===180,'full universe distinct');
r=delistingImpactDex([undefined,m(t+h,[[1,20]])]).find(r=>r.band===2);check(r.keys.length===0&&r.rows[1].full===20,'no replacement baseline');
const native=m(t,[[1,10]]);native.pools[0].depth={};native.pools[0].native_depth={2:{sell:{gns:10,quote:3}}};r=delistingImpactDex([native,m(t+h,[[1,20]])]).find(r=>r.band===2);check(r.rows[0].fixed===10&&r.rows[1].fixed===20,'native depth without USD mark');
const mark=(ts,q,g,covered=true)=>({observed_at:new Date(ts).toISOString(),books:[{venue:'Binance',quote_currency:'USDT',status:'observed',observed_at:new Date(ts+1000).toISOString(),sell_band_covered:covered,sell_quote:q,sell_gns:g}]});
let med=delistingImpactMedian([mark(t,10,null),mark(t+h,0,0),mark(t+2*h,100,100,false),mark(t+3*h,30,30),mark(t+4*h,99,99)],t,t+4*h,'Binance','USDT');check(med.quote===10&&med.quoteHours===3&&med.gns===15&&med.gnsHours===2,'median native coverage, zero, cutoff and bounded exclusion');
med=delistingImpactMedian([mark(t,10,10),mark(t,20,20)],t,t+h,'Binance','USDT');check(med.quote===null,'conflicting observations');
data={observed_at:'2026-12-12T12:00:00Z',aggregates:{delisting_watch:{}}};check(delistingImpactReport().includes('Pre-announcement DEX baseline evidence missing'),'explicit missing evidence');
})()`,ctx);
console.log('Delisting impact fixed and full universe, exact baseline gaps, native medians and duplicate guards passed.');
