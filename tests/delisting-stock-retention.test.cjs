const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('delistingStockRetention({})'),'');
assert.equal(run('delistingStockRetention({hourly_stock_retention:{schema:1,hourly_rows:10,projected_rows:11}})'),'');
assert.match(run('delistingStockRetention({hourly_stock_retention:{schema:1,hourly_rows:179,projected_rows:148,status:"available"}})'),/148 of 179.*Archive verified.*not part of this public download/);
assert.match(run('delistingStockRetention({hourly_stock_retention:{schema:1,hourly_rows:179,projected_rows:148,status:"partial_archive_replay"}})'),/could not be restored/);
assert.match(run('delistingStockRetention({hourly_stock_retention:{schema:1,hourly_rows:179,projected_rows:0,status:"archive_unavailable"}})'),/new details retained/);
run(`(()=>{
 const t='2026-12-15T15:00:00Z', old={observed_at:'2026-12-13T04:00:00Z',books:[{venue:'Binance',status:'observed',quote_currency:'USDT',sell_quote:'15'}],ticker_rows:[],dex_volume_pools:[{chain:'base',address:'0x'+'1'.repeat(40),reported_volume_24h_usd:15}]},last={...old,observed_at:'2026-12-13T23:00:00Z',dex_volume_pools:[{...old.dex_volume_pools[0],reported_volume_24h_usd:20}]};
 const w={...last,observed_at:t,history:[old,last]}, {dex_volume_pools,...sparse}=old, p={...w,history:[{...sparse,stock_archive_sha256:'a'.repeat(64)},last]};
 if(JSON.stringify(individualSpotVolumeHistory(w,t))!==JSON.stringify(individualSpotVolumeHistory(p,t)))throw Error('Daily turnover changed');
 const books=x=>delistingMarks(x.history,true,t).map(r=>r.books);
 if(JSON.stringify(books(w))!==JSON.stringify(books(p)))throw Error('Hourly book observations changed');
})()`);
console.log('Delisting archive status, daily stock and hourly book compatibility passed.');
