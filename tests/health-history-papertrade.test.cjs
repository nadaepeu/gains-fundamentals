const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 const b=(v,name='Binance',covered=true)=>({venue:name,status:'observed',quote_currency:'USDT',pair:'GNS/USDT',bid:.995,ask:1.005,buy_gns:v,sell_gns:v,buy_quote:v,sell_quote:v,buy_band_covered:covered,sell_band_covered:covered});
 const p=(v,venue='camelot')=>({venue,depth:{2:{buy:{gns:v,quote_usd:v},sell:{gns:v,quote_usd:v}}}});
 const row=(day,books,pools)=>({day,books:new Map(books),pools:new Map(pools)});
 const inputs=[row('2026-12-10',[['a',b(10000)]],[['p',p(10000)]]),row('2026-12-11',[['a',b(20000,'Binance',false)]],[['p',p(20000)]]),row('2026-12-12',[['a',b(20000)],['x',b(10000,'Gate')]],[['p',p(20000)],['q',p(10000,'uniswap')]])];
 let h=historicalHealthComponents(inputs);check(h.keys.CEX.length===1&&h.keys.DEX.length===1,'fixed paired cohort');check(h.rows[0].raw.buy===20000&&h.rows[2].raw.sell===40000,'fixed sums');check(h.rows[0].scores[0]===40&&h.rows[2].scores[1]===80,'same rubric');check(h.rows[0].raw.diversification===.5,'brand diversification');check(h.rows[1].raw.buy===null,'bounded gap');check(h.rows[0].coveredWeight===70&&h.rows.every(r=>r.score===null),'no missing weight renormalization');
 const changed=row('2026-12-11',[['a',b(20000)]],[['p',p(20000,'different')]]);h=historicalHealthComponents([inputs[0],changed,inputs[2]]);check(h.rows[1].raw.sell===null,'brand conflict');
 h=historicalHealthComponents([row('2026-12-10',[],[['p',p(1)]])]);check(h.rows[0].raw.buy===null,'no class substitution');
 check(historicalHealthComponentsPanel(inputs,'all').includes('Historical composite'),'explicit unavailable composite');
 data={financials:[{protocol:'papertrade'},{protocol:'hyperliquid-perps'},{protocol:'qfex'}]};marketCohort='direct';check(marketRows().map(r=>r.protocol).join(',')==='papertrade,hyperliquid-perps','separate direct peer');
})()`,ctx);
console.log('Papertrade direct peer, historical health fixed cohort, missing evidence and unchanged rubric passed.');
