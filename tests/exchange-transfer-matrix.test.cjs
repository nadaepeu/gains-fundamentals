const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)};
 const pin={chain:'base',block:123,block_hash:'0x'+'b'.repeat(64),token:'0x'+'1'.repeat(40)},row=(i,venue)=>({...pin,address:'0x'+String(i).repeat(40),venue,category:'dex',status:'balance_read',balance_gns:'2'});
 const d={discovery:[{chain:'base',fresh:true}],rows:[row(2,'Uniswap'),row(3,'uniswap-v3-base'),row(4,'uniswap_v3_polygon_pos'),row(5,'Uniswap v4 unfamiliar')]};
 const g=participantWalletGroups(d,{chains:[pin]},'dex','base');check(g.length===2&&g[0].name==='Uniswap'&&g[0].rows.length===3&&g[0].raw===6000000000000000000n,'explicit aliases grouped with unchanged distinct pools');
 check(g[0].rows[1].venue==='uniswap-v3-base'&&participantVenue({category:'cex',venue:'uniswap-v3-base'})==='uniswap-v3-base','original label and category isolation');
 const now=Date.parse('2026-12-15T13:00:00Z'),matrix={schema:1,days:30,status:'observed_partial',from_utc:new Date(now-30*86400000).toISOString(),to_utc:new Date(now).toISOString(),coverage:[{chain:'arbitrum',reconciled_windows:3}],rejected_events:0,rows:[{chain:'arbitrum',sender:'Bitvavo',recipient:'Binance',raw_amount:'12000000000000000001',events:1},{chain:'arbitrum',sender:'Binance',recipient:'Binance',raw_amount:'4000000000000000000',events:2}]};
 // Render deferred content explicitly using the same researchDetails registry.
 lazyResearchActive=false;
 let html=exchangeTransferMatrixPanel(matrix,'arbitrum',now);check(html.includes('Same-exchange wallet movements')&&html.includes('Bitvavo')&&html.includes('12.000000000000000001')&&html.includes('not confirmed zero'),'native precision and separated same-venue');
 check(!exchangeTransferMatrixPanel(matrix,'base',now).includes('Bitvavo</td>'),'network filter');
 check(!exchangeTransferMatrixPanel(matrix,'arbitrum',now-1).includes('12.000000000000000001'),'future evidence');
 check(!exchangeTransferMatrixPanel({...matrix,rows:[...matrix.rows,matrix.rows[0]]},'arbitrum',now).includes('12.000000000000000001'),'duplicate rejection');
 check(exchangeTransferMatrixPanel({...matrix,status:'archive_limit'},'all',now).includes('totals withheld'),'bounded unavailable');
})()`,ctx);console.log('Exchange matrix and DEX venue aliases passed.');
