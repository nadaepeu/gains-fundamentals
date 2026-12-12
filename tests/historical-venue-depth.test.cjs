const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},addr=c=>'0x'+c.repeat(40),hash=c=>'0x'+c.repeat(64);
 const date=i=>'2026-12-'+i+'T09:00:01Z';
 const book=(i,v,venue='Binance',covered=true)=>({venue,pair:'GNS/USDT',quote_currency:'USDT',status:'observed',observed_at:date(i),buy_gns:v,sell_gns:v,buy_quote:v/5,sell_quote:v/5,buy_band_covered:covered,sell_band_covered:covered});
 const p=(i,id,v)=>({chain:'arbitrum',address:addr(id),gns_token:addr('2'),quote_token:addr('3'),kind:'concentrated_ticks',block:100,block_hash:hash('a'),timestamp:Date.parse(date(i))/1000,depth:{2:{sell:{gns:v,quote_usd:v/5},buy:{gns:v,quote_usd:v/5}}}});
 const days=[10,11,12].map(i=>({day:date(i).slice(0,10),observed_at:date(i),pools:[p(i,'1',100*i)]}));days[2].pools.push(p(12,'4',50000));
 const marks=[10,11,12].map(i=>({observed_at:date(i),books:[book(i,i*10)]}));marks[1].books=[book(11,110,'Binance',false)];marks[2].books.push(book(12,100000,'Gate'));
 let r=historicalVenueDepth(days,marks),s=r.series.find(x=>x.band===2&&x.side==='sell');check(s.keys.CEX.length===1&&s.keys.DEX.length===1,'fixed identities');check(s.history[0].CEX===100&&s.history[2].CEX===120&&s.history[2].DEX===1200,'endpoint totals');check(s.history[1].CEX===null,'bounded interior omitted');check(r.series.find(x=>x.band===1).keys.CEX.length===0,'no band inference');
 const older={...marks[0],books:[{...book(10,100),sell_gns:null,buy_gns:null}]};r=historicalVenueDepth(days,[older,...marks]);check(r.series.find(x=>x.band===2&&x.side==='sell').history[0].CEX===100,'same timestamp enrichment');
 r=historicalVenueDepth(days,[...marks,{...marks[0],books:[book(10,200)]}]);check(!r.series.find(x=>x.band===2&&x.side==='sell').history[0].CEX,'conflicting observations excluded');
 r=historicalVenueDepth(days,marks.map(x=>({...x,observed_at:x.observed_at.replace('09:','10:')})));check(r.inputs.length===0,'no day-only match');
 r=historicalVenueDepth(days,marks,'base');check(r.series.every(x=>!x.keys.DEX.length),'chain scope');
})()`);
console.log('Historical venue depth: exact collection identity, fixed cohorts, bounds, missing data and conflict guards passed.');
