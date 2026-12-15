const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},deposit='0x29984d1f9055cafb02dcdd53c54b727902e44975',token='0x18c11fd286c5ec11c3b683caa813b77f5163a122',sender='0xb0a3a2b60e969afd26561429aa4c1444c57e4411',bin='0xb38e8c17e38363af6ebdcb3dae12e0243582891d';
 const d={rows:[{chain:'arbitrum',category:'cex',venue:'Binance',address:deposit,token,status:'balance_read',balance_gns:'0'},{chain:'arbitrum',category:'cex',venue:'Binance',address:bin,token,status:'balance_read',balance_gns:'100'}]};
 const tx='0x'+'1'.repeat(64),e={route:'bitvavo_to_deposit',tx,log_index:0,block:101,sender,recipient:deposit,raw_amount:'118058293000000000000000',observed_at:'2026-12-15T11:00:00Z'},r={schema:1,chain:'arbitrum',token,deposit,start_utc:'2026-12-08T00:00:00Z',status:'observed_partial',archive_windows:2,fallback_windows:1,rejected_events:0,rows:[{route:'bitvavo_to_deposit',gns:'118058.293',events:1},{route:'deposit_to_binance',gns:'117000',events:1}],events:[e]};
 let html=bitvavoBinanceRoutePanel({bitvavo_binance_route:r},d);check(html.includes('118,058.293')&&html.includes('117,000')&&html.includes('Deposits are not sales')&&html.includes('Never add the two legs'),'separate route subtotals');check(html.includes('Arbitrum · identified address')&&html.includes('https://arbiscan.io/address/'+deposit),'pinned balance and link');
 html=bitvavoBinanceRoutePanel({bitvavo_binance_route:{...r,status:'no_matching_retained_logs',rows:[]}},d);check(html.includes('transfer not ruled out')&&!html.includes('118,058.293'),'absence not a zero flow');
 check(bitvavoBinanceRoutePanel({bitvavo_binance_route:{...r,token:'0x'+'0'.repeat(40)}},d)==='','wrong token rejected');
 check(bitvavoBinanceRoutePanel({},d)==='','legacy snapshot compatibility');
})()`,ctx);console.log('Bitvavo Binance route presentation passed.');
