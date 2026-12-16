const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/comparison'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext(`(()=>{
 const t=Date.parse('2026-12-16T09:00:00Z')/1000,active=10000,spot=2,step=25;
 const bin=(id,g=0,q=0)=>({bin_id:id,gns:g,quote:q,price_quote_per_gns:spot*(1+step/10000)**(id-active)});
 const p={chain:'arbitrum',address:'0x'+'1'.repeat(40),profile_kind:'liquidity_book',status:'observed_window',reserve_status:'observed',full_range_status:'discovery_unavailable',window_only:true,block:123,block_hash:'0x'+'2'.repeat(64),timestamp:t,spot_quote_per_gns:spot,active_bin:active,bin_step_bps:step,total_reserve_gns:98,total_reserve_quote:0,window_lower_bin:active-32,window_upper_bin:active+32,bins:Array.from({length:65},(_,i)=>bin(active-32+i)),sparse_bins_outside_window:[bin(active+107,60)]};
 const d=(p,w,s)=>dexRelativeBoundedDepth(crossVenueDepthRows([], [p],t*1000,t*1000)[0],w,s),check=(v,m)=>{if(!v)throw Error(m)};
 check(d(p,2,'buy').g===0&&d(p,2,'buy').status==='Verified zero inside bin band','complete local empty band');
 check(d(p,25,'buy').g===null,'uncovered wide buy stays missing');
 check(d(p,25,'sell').g===0&&d(p,25,'sell').status==='Verified zero output reserves','verified no quote reserves');
 const wider={...p,window_lower_bin:active-116,window_upper_bin:active+116,bins:Array.from({length:233},(_,i)=>bin(active-116+i,i===223?60:0)),sparse_bins_outside_window:[]};
 check(d(wider,25,'buy').g===0,'wide observed empty target');
 const positive={...p,sparse_bins_outside_window:[bin(active+40,5),bin(active+107,60)]};
 check(d(positive,25,'buy').g===5&&d(positive,25,'buy').status==='Partial observed bin lower bound','positive partial');
 check(d({...p,bins:p.bins.filter(b=>b.bin_id!==active+1)},2,'buy').g===null,'hole in local window');
 check(d({...p,sparse_bins_outside_window:[bin(active+107,100)]},2,'buy').g===null,'excess reserve');
 check(d({...p,sparse_bins_outside_window:[bin(active+107,60),bin(active+107,1)]},2,'buy').g===null,'duplicate bin');
 check(d({...p,sparse_bins_outside_window:[{...bin(active+107,60),price_quote_per_gns:10}]},2,'buy').g===null,'wrong price sequence');
 check(d({...p,timestamp:t-7200},2,'buy').g===null,'stale');
 check(dexTargetDepth(p,spot*1.02,'buy',{nativeQuote:true}).g===null,'strict unchanged');
})()`,ctx);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));console.log(JSON.stringify(vm.runInContext(`data=validate(snapshot);selectedChain='all';const r=spotOverviewRows().find(r=>r.source.address==='0x6362592e1d84d7bc356c5d81fa0cdc116b9b419b');VENUE_DEPTH_BANDS.map(w=>[w,dexRelativeBoundedDepth(r,w,'buy'),dexRelativeBoundedDepth(r,w,'sell')])`,ctx)));}
console.log('Pinned bounded LB depth, zero reserves, missing windows, invalid evidence and strict compatibility passed.');
