const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),near=(a,b)=>assert.ok(Math.abs(a-b)<Math.max(1e-10,Math.abs(b)*1e-10),`${a} != ${b}`);
// L=100, P=4, range [1,16]; quote = 100*(sqrt(4)-sqrt(1)); GNS = 100*(1/sqrt(4)-1/sqrt(16)).
ctx.pool={chain:'arbitrum',address:'0x'+'1'.repeat(40),profile_kind:'concentrated_ticks',status:'observed_window',window_only:false,full_range_status:'complete_tick_coverage',block:123,block_hash:'hash',timestamp:1000,quote_price_usd:2,quote_price_timestamp:1000,spot_quote_per_gns:4,bands:[{lower_quote_per_gns:1,upper_quote_per_gns:16,liquidity_raw:100,gns_in_band:25,quote_in_band:100}]};
let r=run('dexTargetDepth(pool,18,"buy")');assert.equal(r.status,'Modeled');near(r.g,100*(1/2-1/3));near(r.q,100);near(r.usd,200);
r=run('dexTargetDepth(pool,2,"sell")');assert.equal(r.status,'Modeled');near(r.g,50);near(r.q,100);near(r.usd,200);
assert.equal(run('dexTargetDepth(pool,8,"buy").status'),'Already at or beyond target');assert.equal(run('dexTargetDepth(pool,33,"buy").status'),'Target outside coverage');assert.equal(run('dexTargetDepth({...pool,window_only:true},18,"buy").g'),null);assert.equal(run('dexTargetDepth({...pool,quote_price_timestamp:9999},18,"buy").g'),null);
// Changed L above price 4, explicit spot boundary, and a zero-liquidity gap.
ctx.two={...ctx.pool,bands:[{lower_quote_per_gns:1,upper_quote_per_gns:4,liquidity_raw:100,gns_in_band:0,quote_in_band:100},{lower_quote_per_gns:4,upper_quote_per_gns:9,liquidity_raw:200,gns_in_band:200*(1/2-1/3),quote_in_band:0},{lower_quote_per_gns:9,upper_quote_per_gns:16,liquidity_raw:50,gns_in_band:50*(1/3-1/4),quote_in_band:0}]};
r=run('dexTargetDepth(two,32,"buy")');near(r.g,200*(1/2-1/3)+50*(1/3-1/4));near(r.q,250);
assert.equal(run('dexTargetDepth({...two,bands:[two.bands[0],{...two.bands[1],liquidity_raw:0,gns_in_band:0},two.bands[2]]},32,"buy").status'),'Zero-liquidity gap');
assert.equal(run('dexTargetDepth({...two,bands:[two.bands[0],two.bands[2]]},32,"buy").status'),'Invalid tick profile');
assert.equal(run('dexTargetDepthSummary([pool,pool],18,"buy").modeled'),1);assert.equal(run('dexTargetDepthSummary([{...pool,profile_kind:"liquidity_book"}],18,"buy").g'),null);
// Constant product x=100, y=400, quote USD=2, spot USD=8.
ctx.cp={...ctx.pool,address:'0x'+'5'.repeat(40),profile_kind:'constant_product',status:'observed_reserves',total_reserve_gns:100,total_reserve_quote:400,spot_quote_per_gns:null};
r=run('dexTargetDepth(cp,32,"buy")');assert.equal(r.status,'Modeled');near(r.g,50);near(r.q,400);near(r.usd,800);near((100-r.g)*(400+r.q),40000);
r=run('dexTargetDepth(cp,2,"sell")');assert.equal(r.status,'Modeled');near(r.g,100);near(r.q,200);near((100+r.g)*(400-r.q),40000);
assert.equal(run('dexTargetDepth(cp,8,"buy").status'),'Already at or beyond target');
for(const bad of ['{total_reserve_gns:0}','{total_reserve_quote:null}','{window_only:true}','{block_hash:null}','{quote_price_timestamp:9999}'])assert.equal(run(`dexTargetDepth({...cp,...${bad}},32,"buy").g`),null);
assert.equal(run('dexTargetDepthSummary([pool,cp,cp],18,"buy").modeled'),2);
// Liquidity Book fixed-price output reserves, including sparse bins and reversed ID orientation.
ctx.lb={...ctx.pool,address:'0x'+'6'.repeat(40),profile_kind:'liquidity_book',full_range_status:'reconciled',reserve_status:'observed',active_bin:100,total_reserve_gns:30,total_reserve_quote:50,bins:[{bin_id:100,price_quote_per_gns:4,gns:10,quote:20},{bin_id:99,price_quote_per_gns:5,gns:5,quote:0},{bin_id:101,price_quote_per_gns:3,gns:0,quote:12}],sparse_bins_outside_window:[{bin_id:97,price_quote_per_gns:7,gns:15,quote:0},{bin_id:103,price_quote_per_gns:2,gns:0,quote:18}]};
r=run('dexTargetDepth(lb,12,"buy")');assert.equal(r.status,'Modeled');near(r.g,15);near(r.q,65);near(r.usd,130);near(r.landingUsd,14);
r=run('dexTargetDepth(lb,5,"sell")');assert.equal(r.status,'Modeled');near(r.g,9);near(r.q,32);near(r.usd,64);near(r.landingUsd,4);
assert.equal(run('dexTargetDepth(lb,10,"buy").g'),10);assert.equal(run('dexTargetDepth(lb,15,"buy").g'),null);
assert.equal(run('dexTargetDepth(lb,8,"buy").status'),'Already at or beyond target');
for(const bad of ['{window_only:true}','{reserve_status:"unknown"}','{total_reserve_gns:31}','{active_bin:98}','{quote_price_timestamp:9999}','{block_hash:null}','{sparse_bins_outside_window:[lb.bins[0]]}'])assert.equal(run(`dexTargetDepth({...lb,...${bad}},12,"buy").g`),null);
assert.equal(run('dexTargetDepth({...lb,total_reserve_gns:20,bins:[{...lb.bins[0],gns:0},...lb.bins.slice(1)]},9,"buy").g'),null);
assert.equal(run('dexTargetDepthSummary([pool,cp,lb,lb],12,"buy").modeled'),3);
// Custody weighting uses only known nonnegative pool values and separates already-beyond pools.
ctx.coverRows=[{pool:ctx.pool,status:'Modeled'},{pool:{...ctx.pool,address:'0x'+'2'.repeat(40)},status:'Full tick profile required'},{pool:{...ctx.pool,address:'0x'+'3'.repeat(40)},status:'Already at or beyond target'},{pool:{...ctx.pool,address:'0x'+'4'.repeat(40)},status:'Full tick profile required'}];
ctx.custody={rows:[{key:'arbitrum/'+ctx.pool.address,v:60},{key:'arbitrum/0x'+'2'.repeat(40),v:30},{key:'arbitrum/0x'+'3'.repeat(40),v:10},{key:'arbitrum/0x'+'4'.repeat(40),v:null}]};
let c=run('dexTargetCustodyCoverage(coverRows,custody)');assert.equal(c.share,60);assert.equal(c.known,100);assert.equal(c.excluded,30);assert.equal(c.already,10);assert.equal(c.unknownPools,1);assert.equal(c.knownPools,3);assert.equal(run('dexTargetCustodyCoverage(coverRows,{rows:[]}).share'),null);
// Legacy URL default values disappear; explicit nondefault state survives.
run('restoreViewHash("#distribution/dex?pool=arbitrum%2F0x1111111111111111111111111111111111111111&zoom=100x&aggregateZoom=25&detail=80&series=active&sort=value-desc")');assert.equal(run('shareViewHash()'),'#distribution/dex?pool=arbitrum%2F0x1111111111111111111111111111111111111111&zoom=100x&detail=80');
ctx.window.history={state:{keep:1},replaceState(state,title,url){assert.deepEqual(state,{keep:1});ctx.location.href=url;ctx.location.hash=new URL(url).hash;}};
ctx.location.href='https://example.test/gains-fundamentals/index.html?update=3.42-1796827192356&keep=1#distribution/dex?zoom=100x';assert.equal(run('cleanDashboardLocation()'),true);assert.equal(ctx.location.href,'https://example.test/gains-fundamentals/?keep=1#distribution/dex?zoom=100x');assert.equal(run('cleanDashboardLocation()'),false);
ctx.location.href='https://example.test/gains-fundamentals/index.html?update=99.99-123#distribution/dex';assert.equal(run('cleanDashboardLocation()'),false);assert.match(ctx.location.href,/update=99.99/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all";distributionView="dex"');const results=run('[.15,.20,.25,.50].map(t=>({t,...dexTargetDepthSummary(dexPoolProfiles(),t,t<.162?"sell":"buy")}))');console.log(JSON.stringify(results.map(({t,g,usd,modeled,total,already})=>({t,g,usd,modeled,total,already}))));const html=run('dexTargetDepthPanel()');assert.match(html,/Modeled cumulative depth/);assert.match(html,/Not executable quotes/);assert.match(html,/Known custody covered/);assert.match(html,/Excluded pool custody/);const weighted=run('(()=>{const p=dexPoolProfiles(),r=dexInventoryAggregate(p,"25"),d=dexTargetDepthSummary(p,.2,"buy");return dexTargetCustodyCoverage(d.rows,dexCustodyCoverage(p,r));})()');console.log(JSON.stringify(weighted));assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Target depth integrals, coverage exclusions, deduplication and clean update links passed.');

ctx.chartRows=[{side:'buy',target:.2,usd:100,g:20,modeled:1,total:2},{side:'buy',target:.3,usd:null,g:null,modeled:0,total:2},{side:'sell',target:.1,usd:50,g:10,modeled:1,total:2}];
const depthChart=run('dexTargetDepthChart(chartRows,"buy","usd")');assert.match(depthChart,/Buy GNS/);assert.match(depthChart,/100/);assert.match(depthChart,/1\/2 pools/);assert.equal((depthChart.match(/<rect /g)||[]).length,1);assert.match(depthChart,/—/);assert.doesNotMatch(depthChart,/NaN|Infinity|Sell GNS/);assert.match(run('dexTargetDepthChart([],"sell","g")'),/No modeled observations/);

// SVG text and tooltip attributes must never receive HTML quantity wrappers.
ctx.largeDepth=[{side:'buy',target:.2,usd:123456,g:234567,modeled:1,total:1},{side:'sell',target:.1,usd:345678,g:456789,modeled:1,total:1}];
for(const side of ['buy','sell'])for(const key of ['usd','g']){const html=run(`dexTargetDepthChart(largeDepth,"${side}","${key}")`);assert.doesNotMatch(html,/&lt;\/?span|<\/?span|vault-amount|&quot;vault-amount/);assert.match(html,/<text x="92" y="39" text-anchor="end">\$?\d+(?:\.\d+)?K<\/text>/);assert.match(html,/data-point="[^"<>]*K · 1\/1 pools"/);}
console.log('Plain SVG depth labels and tooltips passed for all four charts.');

// Fixed fee evidence must match the complete pin, token pair, factory and profile.
ctx.fpool={...ctx.pool,venue:'Uniswap',gns_token:'0x'+'a'.repeat(40),quote_token:'0x'+'b'.repeat(40)};
ctx.fquote={chain:ctx.fpool.chain,address:ctx.fpool.address,venue:'Uniswap',gns_token:ctx.fpool.gns_token,quote_token:ctx.fpool.quote_token,block:123,block_hash:'hash',timestamp:1000,fee_pips:3000,status:'simulated',factory:'0x'+'c'.repeat(40),quoter:'0x'+'d'.repeat(40)};
const feeRun=(p,t,side,q)=>run(`dexTargetWithFee(${p},dexTargetDepth(${p},${t},'${side}'),${t},'${side}',${q})`);
let f=feeRun('fpool',18,'buy','[fquote]');assert.equal(f.status,'Fixed fee modeled');near(f.g,100*(1/2-1/3));near(f.q,100/.997);near(f.fee,f.q*.003);near(f.usd,f.q*2);
f=feeRun('fpool',2,'sell','[fquote]');near(f.g,50/.997);near(f.q,100);near(f.fee,f.g*.003);
for(const bad of ['{block:124}','{block_hash:"other"}','{timestamp:999}','{gns_token:"0x"+"e".repeat(40)}','{quote_token:null}','{fee_pips:null}','{fee_pips:1000000}','{fee_pips:1.5}','{status:"verification_unavailable"}','{factory:null}','{quoter:null}','{venue:"Camelot"}'])assert.equal(feeRun('fpool',18,'buy',`[{...fquote,...${bad}}]`).g,null);
assert.equal(feeRun('fpool',18,'buy','[fquote,fquote]').g,null);assert.equal(feeRun('fpool',18,'buy','[]').usd,null);
assert.equal(feeRun('{...fpool,venue:"Camelot"}',18,'buy','[{...fquote,venue:"Camelot"}]').usd,null);
const basePool='{...fpool,chain:"base",venue:"uniswap-v3-base"}',baseQuote='[{...fquote,chain:"base",venue:"uniswap-v3-base"}]';
assert.equal(feeRun(basePool,18,'buy',baseQuote).status,'Fixed fee modeled');
assert.equal(feeRun('{...fpool,venue:"uniswap-v3-base"}',18,'buy','[{...fquote,venue:"uniswap-v3-base"}]').usd,null);
assert.equal(feeRun('fpool',8,'buy','[fquote]').g,null);
f=feeRun('fpool',18,'buy','[{...fquote,fee_pips:0}]');near(f.q,100);assert.equal(f.fee,0);
// Joe V1 fees remain in the reserves; grossing up the frictionless input alone
// would overshoot the target. Check the actual post-trade ratio in both directions.
ctx.fcp={...ctx.cp,venue:'traderjoe',token:ctx.fpool.gns_token,quote_token:ctx.fpool.quote_token};
ctx.fcq={...ctx.fquote,address:ctx.cp.address,venue:'traderjoe',pool_version:'joe_v1',quote_method:'constant_product_reserve_math',reserve_status:'observed',total_reserve_gns:100,total_reserve_quote:400};
f=feeRun('fcp',32,'buy','[fcq]');assert.equal(f.status,'Fixed fee modeled');near(2*(400+f.q)/(100-f.g),32);near(f.g,100*f.q*.997/(400+f.q*.997));near(f.fee,f.q*.003);
f=feeRun('fcp',2,'sell','[fcq]');near(2*(400-f.q)/(100+f.g),2);near(f.q,400*f.g*.997/(100+f.g*.997));near(f.fee,f.g*.003);
assert.equal(feeRun('fcp',32,'buy','[{...fcq,total_reserve_gns:101}]').g,null);
assert.equal(feeRun('fcp',32,'buy','[{...fcq,fee_pips:500}]').g,null);
let fsu=run('dexTargetFeeSummary(dexTargetDepthSummary([fpool,fcp],18,"buy"),18,"buy",[fquote])');assert.equal(fsu.modeled,1);assert.equal(fsu.eligible,2);near(fsu.usd,200/.997);
if(process.argv[2]){const results=run('[.15,.20,.25,.50].map(t=>{const side=t<.192?"sell":"buy",d=dexTargetDepthSummary(dexPoolProfiles(),t,side),f=dexTargetFeeSummary(d,t,side);return {t,side,eligible:f.eligible,modeled:f.modeled,g:f.g,usd:f.usd}})');console.log('Fixed fee snapshot replay:',JSON.stringify(results));assert.ok(results.every(r=>r.modeled>0&&r.modeled<=r.eligible));run('dexCustomTarget="0.25"');const html=run('dexTargetDepthPanel()');assert.match(html,/Fee-inclusive target/);assert.match(html,/Input fee \(native\)/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Same-pin fixed fee evidence, input gross-up, reserve ratio and missing fee coverage passed.');
