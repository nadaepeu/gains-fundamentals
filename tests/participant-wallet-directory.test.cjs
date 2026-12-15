const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},token='0x18c11fd286c5ec11c3b683caa813b77f5163a122',a='0x'+'1'.repeat(40),b='0x'+'2'.repeat(40),c='0x'+'3'.repeat(40),pin={chain:'arbitrum',block:123,block_hash:'0x'+'b'.repeat(64),token:'https://arbiscan.io/address/'+token},observed_at='2026-12-15T13:00:00Z';
 const row=(address,venue,balance_gns,extra={})=>({...pin,token,category:'cex',address,venue,name:venue+' '+address.slice(-4),balance_gns,status:'balance_read',...extra});
 const report={observed_at,chains:[pin]},d={discovery:[{chain:'arbitrum',fresh:true}],rows:[row(a,'Binance','12.000000000000000001'),row(b,'binance','0'),row(c,'Bitvavo','5',{block:120})]};
 let groups=participantWalletGroups(d,report,'cex'),bin=groups[0],wallet=bin.rows[0];check(groups.length===2&&bin.read===2&&bin.raw===12000000000000000001n,'group subtotal / valid zero');check(groups[1].read===0&&groups[1].rows[0].raw===null,'stale pin not measured');
 const hist=(day,time,venue,gns)=>({day,observed_at:day+'T'+time+'Z',wallets:{['arbitrum/'+a]:{venue,token,gns}}});
 d.history=[hist('2026-12-08','10:00:00','binance','10'),hist('2026-11-15','13:00:00','bitvavo','1'),hist('2026-12-15','13:00:00','binance','12.000000000000000001')];d.hourly_history=[hist('2026-12-14','13:05:00','binance','11')];
 const changes=participantWalletChanges(d,wallet,observed_at);check(changes[0]===1000000000000000001n&&changes[1]===2000000000000000001n&&changes[2]===null,'exact native delta / changed attribution');
 const html=participantWalletDirectory(d,report,'cex','all',0.2,100);check(html.includes('Binance · 2/2 read')&&html.includes('Zero balances (1)')&&html.includes('Individual wallet history')&&html.includes('24h Δ GNS')&&html.includes('12.000000000000000001'),'grouped directory with exact values');
 const conflict=participantWalletGroups({...d,rows:[...d.rows,row(a,'Bitvavo','12',{category:'dex'})]},report,'cex');check(conflict.find(g=>g.venue==='binance').read===1,'cross-category conflict');
 check(participantWalletSeries(d,wallet,observed_at,365).find(r=>r.day==='2026-11-15').gns===null,'changed history absent');
 d.hourly_history.push(hist('2026-12-14','13:06:00','binance','11'));check(participantWalletChanges(d,wallet,observed_at)[0]===null,'ambiguous baseline');
 const deposit='0x29984d1f9055cafb02dcdd53c54b727902e44975',bin123='0xf17719d0a31afce4d88d57c83c4b2265f6a6b4cd';d.rows.push(row(deposit,'Binance','0'),row(bin123,'Binance','100'));
 const route={schema:1,chain:'arbitrum',token,deposit,binance123:bin123,status:'observed_partial',rows:[{route:'deposit_to_binance',gns:'3',events:2},{route:'binance123_to_unclassified',gns:'4',events:1}],binance123_sweep:{gns:'2',events:1}};
 const routeHtml=bitvavoBinanceRoutePanel({bitvavo_binance_route:route},d);check(routeHtml.includes('Deposit → Binance 123 · subset')&&routeHtml.includes('Included in deposit to Binance above')&&routeHtml.includes('Outside the identified set does not establish'),'separate route stages');
})()`,ctx);console.log('Participant wallet grouping, exact changes, missing coverage and Binance 123 route passed.');
