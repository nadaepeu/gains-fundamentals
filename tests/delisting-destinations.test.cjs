const fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)}, unit=10n**18n,now='2026-12-10T12:00:00Z';
 const dest=(n,cat='dex')=>({schema:1,recipient_count:1,categories:Object.keys(delistingDestinationLabels).map(category=>({category,gns:String(category===cat?n:0),events:category===cat?1:0}))});
 const r=(lo,hi,from,to,n,destinations)=>({chain:'arbitrum',from_block:lo,to_block:hi,from_utc:from,to_utc:to,status:'reconciled',scope_id:'same',address_count:1,inflow_gns:'0',outflow_gns:String(n),net_gns:String(-n),destinations});
 const a=r(1,2,'2026-12-08T02:00:00Z','2026-12-08T04:00:00Z',100,dest(100)),b=r(2,3,'2026-12-08T04:00:00Z','2026-12-08T05:00:00Z',5,dest(5)),c=r(3,4,'2026-12-09T01:00:00Z','2026-12-09T02:00:00Z',7,undefined),last=r(4,5,'2026-12-10T11:00:00Z',now,10,dest(10,'other_cex'));
 const dist={rows:[{category:'cex',venue:'Binance',chain:'arbitrum',status:'balance_read'}]},watch={observed_at:now,binance_windows:[last],history:[{observed_at:now,binance_windows:[a,b,c,last]}]};
 let ev=delistingVenueFlowEvidence(watch,dist,'Binance',now)[0];check(ev.since.outgoing===22n*unit,'whole post-cutoff windows only');check(ev.cumulative.map(x=>x.value).join(',')==='5,12,22','cumulative retains gaps');
 let totals=delistingDestinationTotals(ev.since.rows);check(totals.covered===15n*unit&&totals.total===22n*unit&&totals.windows===2&&totals.result.dex.raw===5n*unit,'legacy missing destination is not unidentified');
 let invalid={...last,destinations:dest(11)};check(delistingDestinationEvidence(delistingFlowWindow(invalid,Date.parse(now)))===null,'mismatched total rejected');
 let w={...watch,history:[{observed_at:now,binance_windows:[a,b,c,{...last,destinations:dest(10,'staking')}]}]};ev=delistingVenueFlowEvidence(w,dist,'Binance',now)[0];check(ev.since.outgoing===22n*unit&&delistingDestinationTotals(ev.since.rows).covered===5n*unit,'conflicting categories exclude classification not reconciled flows');
 let bit=delistingVenueFlowEvidence({observed_at:now,bitvavo_windows:[last],history:[{observed_at:now,bitvavo_windows:[a,b,c,last]}]},{rows:[{...dist.rows[0],venue:'Bitvavo'}]},'Bitvavo',now)[0];check(bit.since.outgoing===17n*unit,'Bitvavo conservative after-day cutoff');
 const panels=delistingOutflowPanel('Binance',watch,dist,now);check(panels.summary.includes('Gross GNS out · since cutoff')&&panels.history.includes('cumulative observed gross outflow')&&panels.destinations.includes('Outflow without destination evidence'),'new panel and charts');
})()`,ctx);console.log('Delisting cutoff, cumulative observed flows, destination conservation, unknown legacy and conflicting categories passed.');
