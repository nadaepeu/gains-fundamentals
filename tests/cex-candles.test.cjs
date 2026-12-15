const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},anchor='2026-12-14T01:00:00Z';
 const d=(day,gns,quote)=>({day:'2026-12-'+day,gns,quote});
 const m=(venue,currency,days)=>({venue,pair:'GNS/'+currency,quote_currency:currency,days,status:'available'});
 const w={observed_at:anchor,ticker_rows:[],dex_volume_pools:[],cex_candle_history:{schema:1,markets:[m('Binance','USDT',[d('10',12,4),d('11',0,0),d('12',10,3),d('12',15,3),d('14',99,99)]),m('Bitvavo','EUR',[d('13',3,null),d('12',4,9)]),m('Gate','USDT',[d('13',null,1)]),m('MEXC','USDT',[]),m('MEXC','USDT',[])]}};
 const rows=cexCandleRows(w,anchor,7),b=rows.find(r=>r.venue==='Binance'),v=rows.find(r=>r.venue==='Bitvavo'),g=rows.find(r=>r.venue==='Gate');
 check(rows.length===3&&b.history.length===7&&b.history.find(d=>d.day.endsWith('11')).gns===0,'Unique venue and observed zero');
 check(b.history.find(d=>d.day.endsWith('12')).gns===null&&b.history.at(-1).gns===null,'Conflicting duplicate and missing day');
 check(v.history.at(-1).gns===3&&v.history.at(-1).quote===null&&v.history.at(-2).gns===null&&g.history.at(-1).quote===1,'Separate native units');
 data={observed_at:anchor,aggregates:{}};cexCandleMarket='Bitvavo';const html=spotVolumeHistoryPanel(w);
 check(html.includes('Completed-day CEX candles')&&html.includes('Bitvavo · daily GNS turnover')&&!html.includes('Bitvavo · daily quote turnover'),'Historical candles without current tickers');
})()`,ctx);
console.log('Completed daily CEX candles: native units, missing/zero days, conflicts, historical-only market passed.');
