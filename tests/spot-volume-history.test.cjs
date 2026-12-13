const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},d=n=>'2026-12-'+String(n).padStart(2,'0')+'T12:00:00Z';
 const c=(venue,currency,value,status='observed')=>({venue,quote_currency:currency,volume_quote:value,status});
 const p=(n,value,chain='arbitrum')=>({chain,address:'0x'+String(n).repeat(40),reported_volume_24h_usd:value});
 const w={observed_at:d(13),ticker_rows:[c('A','EUR','0'),c('B','USDT','10')],dex_volume_pools:[p(1,5),p(2,7),p(3,99,'ethereum')],history:[
 {observed_at:d(10),ticker_rows:[c('A','EUR',6),c('B','USDT',2)],dex_volume_pools:[p(1,3),p(2,4),p(4,100)]},
 {observed_at:d(11),ticker_rows:[c('A','EUR',3),c('A','EUR',4),c('B','USDT',8)],dex_volume_pools:[p(1,2),p(1,2)]},
 {observed_at:d(12),ticker_rows:[c('A','EUR',100,'unavailable')],dex_volume_pools:[]},
 {observed_at:d(14),ticker_rows:[c('A','EUR',1000)],dex_volume_pools:[p(1,1000),p(2,1000)]}
 ]};
 const result=spotVolumeHistory(w,d(13)),eur=result.find(x=>x.currency==='EUR'),usdt=result.find(x=>x.currency==='USDT'),dex=result.find(x=>x.type==='DEX');
 check(result.length===3&&eur.expected===1&&dex.expected===2,'Separate quote currencies, four-chain DEX');
 check(eur.history.map(x=>x.value).join(',')==='6,,,0','conflict, unavailable and observed zero');
 check(usdt.history[0].value===2&&usdt.history[2].value===null,'Missing native ticker');
 check(dex.history[0].value===7&&dex.history[1].value===null&&dex.history[1].subtotal===2&&dex.history[2].subtotal===null&&dex.history[3].value===12,'Fixed cohort, identical duplicate not added, missing is not zero');
 check(spotVolumeHistory(w,d(12)).length===0,'Future latest mark');
 check(spotVolumeHistory(w,d(13),2).every(r=>r.history.length===2),'Window bound');
 data={observed_at:d(13)};const html=spotVolumeHistoryPanel(w);
 check(html.includes('id="spotVolumePeriod"'),'Independent turnover period control');
 spotVolumePeriod='7';check(spotVolumeHistoryPanel(w).includes('last 7 calendar dates'),'Selected period label');
 check(html.includes('Historical CEX vs DEX turnover')&&html.includes('No combined USD market share')&&!/NaN|Infinity|>undefined</.test(html),'Render and provenance');
})()`,ctx);
console.log('Fixed-cohort rolling spot volume: currencies, scope, missing, zero, duplicates, partial, future and rendering passed.');
