const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-10,Math.abs(b)*1e-10),`${a} != ${b}`);
// Constant liquidity: GNS on [1,4], quote on [.25,1], L=200.
ctx.parts=[{lo:1,hi:4,side:'g',v:100,spot:1},{lo:.25,hi:1,side:'q',v:100,spot:1}];
let d=run('dexCumulativeAmounts(parts,4)');near(d.buy.g,100);near(d.buy.q,200);near(d.sell.g,0);
d=run('dexCumulativeAmounts(parts,.25)');near(d.sell.g,200);near(d.sell.q,100);near(d.buy.g,0);
d=run('dexCumulativeAmounts(parts,2.25)');near(d.buy.g,200/3);near(d.buy.q,100);
d=run('dexCumulativeAmounts(parts,.5625)');near(d.sell.g,200/3);near(d.sell.q,50);
d=run('dexCumulativeAmounts(parts,1)');near(d.buy.g+d.buy.q+d.sell.g+d.sell.q,0);
// Each pool uses its own spot, not the median. No target bin clearing.
ctx.lb=[{lo:1,hi:1,side:'g',v:20,spot:1,discrete:true},{lo:2,hi:2,side:'g',v:50,spot:1,discrete:true},{lo:3,hi:3,side:'q',v:60,spot:3,discrete:true},{lo:2,hi:2,side:'q',v:10,spot:3,discrete:true}];
d=run('dexCumulativeAmounts(lb,2)');near(d.buy.g,20);near(d.buy.q,20);near(d.sell.g,20);near(d.sell.q,60);
d=run('dexCumulativeAmounts(lb,2.1)');near(d.buy.g,70);near(d.buy.q,120);
assert.equal(run('dexCumulativeAmounts([{...parts[0],v:NaN}],2)'),null);
// No quote mark: native units remain available; USD is not zero-filled.
ctx.range={min:.25,max:4,log:true};let html=run('dexCumulativeChart(parts,range,1,null,"WETH",String)');assert.match(html,/Cumulative asks &amp; bids/);assert.match(html,/Buy GNS \/ asks/);assert.match(html,/Sell GNS \/ bids/);assert.match(html,/USD unavailable/);assert.match(html,/WETH units/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);
html=run('dexCumulativeChart(parts,range,1,1,"USD",String,true)');assert.match(html,/GNS equivalent/);assert.match(html,/each pool’s own spot/);assert.match(html,/not executable swap depth/);assert.ok((html.match(/data-dex-bin=/g)||[]).length>=25);
// Regression: exact normalized tick parts agree with the existing target-depth model.
ctx.pool={chain:'arbitrum',address:'0x'+'1'.repeat(40),block:1,block_hash:'pin',timestamp:1000,quote_token:'0x'+'2'.repeat(40),quote_currency:'USDC',quote_price_usd:2,quote_price_timestamp:1000,status:'observed_window',profile_kind:'concentrated_ticks',spot_quote_per_gns:1,window_only:false,full_range_status:'complete_tick_coverage',bands:[{lower_quote_per_gns:.25,upper_quote_per_gns:1,gns_in_band:0,quote_in_band:100,liquidity_raw:200},{lower_quote_per_gns:1,upper_quote_per_gns:4,gns_in_band:100,quote_in_band:0,liquidity_raw:200}]};
for(const side of ['buy','sell']){ctx.side=side;ctx.target=side==='buy'?4.5:1.125;d=run('dexCumulativeAmounts(dexInventoryAggregate([pool],"25").cumulativeParts,target)[side]');const exact=run('dexTargetDepth(pool,target,side)');assert.equal(exact.status,'Modeled');near(d.g,exact.g);near(d.q,exact.usd);}
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all"');for(const mode of ['10','25','wide','verywide','20x','50x','100x','full']){ctx.mode=mode;html=run('aggregateLiquidityZoom=mode;dexAggregateInventoryPanel()');assert.match(html,/Cumulative asks &amp; bids/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
const profiles=run('dexPoolProfiles().filter(p=>p.status==="observed_window"&&["concentrated_ticks","liquidity_book"].includes(p.profile_kind))');let n=0;for(const p of profiles){ctx.key=p.chain+'/'+p.address;for(const mode of ['25','100x','full']){ctx.mode=mode;html=run('poolLiquidityChoice=key;poolLiquidityZoom=mode;dexPoolLiquidity()');assert.doesNotMatch(html,/NaN|Infinity|>undefined</);if(html.includes('dex-cumulative-chart'))n++;}}assert.ok(n>0);console.log(`${n} archived pool/zoom combinations with cumulative charts passed.`);}
console.log('Cumulative tick integrals, bid/ask legs, discrete bins, per-pool spots and missing marks passed.');
