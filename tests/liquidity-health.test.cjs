const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`(()=>{
 const check=(v,m)=>{if(!v)throw Error(m)},full={buy:50000,sell:50000,slippage:0,spread:0,protocol:25,diversification:.75};
 let h=gnsLiquidityHealthScore(full);check(h.score===100&&h.coveredWeight===100,'all targets');check(h.rows.map(r=>r.weight).join(',')==='25,25,20,15,10,5','exact weights');
 h=gnsLiquidityHealthScore({...full,buy:25000,sell:0,slippage:2.5,spread:1,protocol:12.5,diversification:.375});check(h.score===37.5,'weighted linear scoring');
 h=gnsLiquidityHealthScore({...full,spread:null});check(h.score===null&&h.coveredWeight===85,'missing no reweight');
 h=gnsLiquidityHealthScore({...full,buy:1e6,slippage:50,spread:20,protocol:100,diversification:1});check(h.score===65,'caps');
 h=gnsLiquidityHealthScore({...full,sell:-1,slippage:NaN,spread:'0'});check(h.score===null&&h.coveredWeight===40,'invalid input');
 data={chains:[],dex_positions:[]};const start=Date.UTC(2026,11,12,9),end=start+60000,stamp=new Date(start).toISOString();
 const book={venue:'X',pair:'GNS/USDT',quote_currency:'USDT',status:'observed',observed_at:stamp,midpoint:1,bid:.995,ask:1.005,buy_gns:'100',sell_gns:'50',buy_quote:'101',sell_quote:'49',buy_band_covered:true,sell_band_covered:false,execution_quotes:[{side:'buy',quote_target:1000,filled_quote:'1000',average_price:'1.01',status:'quoted'},{side:'sell',quote_target:1000,filled_quote:'1000',average_price:'.99',status:'quoted'}]};
 let rows=crossVenueDepthRows([book],[],start,end),raw=gnsLiquidityHealthInputs(rows,[],[]);check(raw.buy===100&&raw.sell===50&&Math.abs(raw.spread-1)<1e-8,'observed book inputs');check(raw.slippage===null&&raw.protocol===null&&raw.diversification===0,'missing classes and single group');check(gnsLiquidityHealthScore(raw).score===null,'partial composite withheld');
 raw=gnsLiquidityHealthInputs(crossVenueDepthRows([book,{...book,venue:'Y'}],[],start,end),[],[]);check(raw.diversification===.5,'two equal venue groups');
 raw=gnsLiquidityHealthInputs(crossVenueDepthRows([book,book],[],start,end),[],[]);check(raw.buy===null&&raw.spread===null,'duplicates excluded');
})()`);
if(process.env.METRICS_FIXTURE){ctx.snapshot=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8'));run('data=validate(snapshot);selectedChain="all"');let out=run('(()=>{const p=dexPoolProfiles(),r=crossVenueDepthRows(a().gns_distribution.exchange_depth.rows,p,Date.parse(data.observed_at),Date.parse(data.completed_at)),raw=gnsLiquidityHealthInputs(r,p,a().gns_distribution.dex_quotes.rows);return {raw,score:gnsLiquidityHealthScore(raw),html:gnsLiquidityHealthPanel(r,p,a().gns_distribution.dex_quotes.rows,"Four core chains")}})()');assert.ok(out.score.score>=0&&out.score.score<=100);assert.match(out.html,/GNS Liquidity Health Index/);assert.doesNotMatch(out.html,/NaN|Infinity|>undefined</);console.log(JSON.stringify({raw:out.raw,score:out.score.score}));}
console.log('Health index weights, caps, missing components, known zero, coverage, duplicate rejection and diversification passed.');
