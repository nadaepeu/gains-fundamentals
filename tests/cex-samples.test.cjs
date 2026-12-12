const fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/delisting'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
const check=(v,m)=>{if(!v)throw Error(m)};
const to=Date.parse('2026-12-12T00:00:00Z'),from=to-86400000;
const r={venue:'Binance',quote_currency:'USDT',observed_slots:250,attempted_slots:260,spread_pct:{median:'0.3',samples:250},bands:{2:{sell_gns:{median:'0',samples:216},sell_quote:{median:'10',samples:216}}}};
const w={from:new Date(from).toISOString(),to:new Date(to).toISOString(),expected_slots:288,venues:[r]};
let x=cexSampleWindow(w,to);check(x.rows.length===1,'valid window');check(cexSampleMetric(x.rows[0],r.bands[2].sell_gns).value===0,'real zero');
check(cexSampleMetric(r,{median:null,samples:1}).value===null,'missing');check(cexSampleMetric(r,{median:'1',samples:251}).value===null,'impossible count');
check(cexSampleWindow(w,to-1)===null,'future');check(cexSampleWindow({...w,venues:[r,r]},to).rows.length===0,'conflict');
check(cexSamplePanel({cex_samples:{schema:1,step_seconds:300,latest_24h:w,daily:[w]}},to).includes('216/288'),'sample coverage displayed');
check(cexSamplePanel({},to).includes('No independent samples'),'legacy data');
})()`,ctx);
console.log('Independent CEX sample window, exact coverage, zero, conflict, future and legacy behavior passed.');
