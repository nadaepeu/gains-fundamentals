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
// Legacy URL default values disappear; explicit nondefault state survives.
run('restoreViewHash("#distribution/dex?pool=arbitrum%2F0x1111111111111111111111111111111111111111&zoom=100x&aggregateZoom=25&detail=80&series=active&sort=value-desc")');assert.equal(run('shareViewHash()'),'#distribution/dex?pool=arbitrum%2F0x1111111111111111111111111111111111111111&zoom=100x&detail=80');
ctx.window.history={state:{keep:1},replaceState(state,title,url){assert.deepEqual(state,{keep:1});ctx.location.href=url;ctx.location.hash=new URL(url).hash;}};
ctx.location.href='https://example.test/gains-fundamentals/index.html?update=3.42-1796827192356&keep=1#distribution/dex?zoom=100x';assert.equal(run('cleanDashboardLocation()'),true);assert.equal(ctx.location.href,'https://example.test/gains-fundamentals/?keep=1#distribution/dex?zoom=100x');assert.equal(run('cleanDashboardLocation()'),false);
ctx.location.href='https://example.test/gains-fundamentals/index.html?update=99.99-123#distribution/dex';assert.equal(run('cleanDashboardLocation()'),false);assert.match(ctx.location.href,/update=99.99/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all";distributionView="dex"');const results=run('[.15,.20,.25,.50].map(t=>({t,...dexTargetDepthSummary(dexPoolProfiles(),t,t<.162?"sell":"buy")}))');console.log(JSON.stringify(results.map(({t,g,usd,modeled,total,already})=>({t,g,usd,modeled,total,already}))));const html=run('dexTargetDepthPanel()');assert.match(html,/Modeled cumulative depth/);assert.match(html,/Not executable quotes/);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}
console.log('Target depth integrals, coverage exclusions, deduplication and clean update links passed.');
