const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`var trade899={day:'2026-12-16',gns:'10',quote:'2',taker:{buy_gns:'0',sell_gns:'10',buy_quote:'0',sell_quote:'2'}};
var cex899={cex_candle_history:{schema:1,markets:[{venue:'Binance',pair:'GNS/USDT',quote_currency:'USDT',days:[trade899]}]}}`);
assert.match(run("cexCandleHistoryPanel(cex899,'2026-12-17T06:00:00Z',7)"),/1\/7 completed UTC days/);
run("trade899.taker.sell_gns='9.999999999999999999'");
assert.equal(run('cexTakerVolumes(trade899)'),null);
run(`var book899={venue:'Binance',quote_currency:'USDT',observed_slots:20,attempted_slots:30};
var depth899={daily:[
{from:'2026-12-15T00:00:00Z',to:'2026-12-16T00:00:00Z',expected_slots:288,venues:[book899]},
{from:'2026-12-16T00:00:00Z',to:'2026-12-17T00:00:00Z',expected_slots:288,venues:[book899],paired_depth_2pct:[{venue:'Binance',quote_currency:'USDT',side:'sell',median:'-10',samples:20}]}]};
var depthPanel899=()=>cexPairedDepthPanel(depth899,Date.parse('2026-12-17T06:00:00Z'))`);
assert.match(run('depthPanel899()'),/20\/288 · Partial/);
run('depth899.daily[1].paired_depth_2pct[0].samples=21');
assert.doesNotMatch(run('depthPanel899()'),/21\/288/);
