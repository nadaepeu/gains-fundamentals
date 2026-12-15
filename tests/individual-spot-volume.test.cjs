const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},d=n=>'2026-12-'+String(n).padStart(2,'0')+'T12:00:00Z';
 const c=(venue,currency,value,status='observed')=>({venue,quote_currency:currency,volume_quote:value,status});
 const p=(n,value,chain='arbitrum')=>({chain,address:'0x'+String(n).repeat(40),venue:'DEX test',pair:'GNS/USDC',reported_volume_24h_usd:value});
 const w={observed_at:d(13),ticker_rows:[c('Gate','USDT',0),c('Gate','EUR',6)],dex_volume_pools:[p(1,10),p(1,7,'base')],liquidity_daily:[
 {observed_at:d(2),ticker_rows:[c('Bitvavo','EUR',100),c('Gate','USDT',30)],dex_volume_pools:[p(1,5),p(2,20)]},
 {observed_at:d(11),ticker_rows:[c('Gate','USDT',100)],dex_volume_pools:[p(1,90)]}],history:[
 {observed_at:'2026-12-11T13:00:00Z',ticker_rows:[c('Gate','USDT',99,'unavailable')],dex_volume_pools:[p(1,4),p(1,9),p(1,3,'base'),p(1,3,'base')]},
 {observed_at:d(12),ticker_rows:[c('Gate','USDT',10)],dex_volume_pools:[p(1,99,'ethereum')]},
 {observed_at:d(14),ticker_rows:[c('Gate','USDT',1000)],dex_volume_pools:[p(1,1000)]}]};
 const rows=individualSpotVolumeHistory(w,d(13),30),get=(type,currency,find)=>rows.find(r=>r.type===type&&r.currency===currency&&find(r));
 const gate=get('CEX','USDT',r=>r.label.includes('Gate')),retired=get('CEX','EUR',r=>r.label.includes('Bitvavo')),arb=get('DEX','USD',r=>r.chain==='arbitrum'&&r.address===p(1,0).address),base=get('DEX','USD',r=>r.chain==='base');
 check(gate.history.map(r=>r.value).join(',')==='30,,10,0','Archive and latest unavailable, observed zero');
 check(retired.history[0].value===100&&retired.history.at(-1).value===null,'Historical-only venue');
 check(arb.history.map(r=>r.value).join(',')==='5,,,10'&&base.history[1].value===3,'Conflicting duplicate, chain identity and identical duplicate');
 check(rows.length===6&&rows.every(r=>r.chain!=='ethereum'),'Native quote separation and core chain scope');
 check(spotVolumeHistory(w,d(13),30).find(r=>r.type==='CEX'&&r.currency==='USDT').history[0].value===30,'Aggregate archive regression');
 check(!individualSpotVolumeHistory(w,d(13),7).some(r=>r.label.includes('Bitvavo')),'Period limit');
 check(individualSpotVolumeHistory(w,d(12),30).length===0,'Future anchor rejected');
 data={observed_at:d(13)};spotVolumeMarket=retired.key;const html=spotVolumeHistoryPanel(w);
 check(html.includes('id="spotVolumeMarket"')&&html.includes('Bitvavo · GNS/EUR · rolling 24h turnover')&&!/NaN|Infinity|>undefined</.test(html),'Selected market rendering');
 const retiredOnly={observed_at:d(13),ticker_rows:[],dex_volume_pools:[],liquidity_daily:w.liquidity_daily};
 check(spotVolumeHistoryPanel(retiredOnly).includes('id="spotVolumeMarket"'),'Historical-only archive when current cohort absent');
})()`,ctx);
console.log('Individual historical spot turnover: archive, stale/missing, duplicate, retired market, quote units and pool identity passed.');
