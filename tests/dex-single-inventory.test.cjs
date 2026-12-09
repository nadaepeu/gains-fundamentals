const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
ctx.bins=[{lo:.1,hi:.2,gns:0,quote:25},{lo:.2,hi:.4,gns:100,quote:0}];ctx.range={min:.1,max:.4,log:false};
let html=run('dexSingleInventoryChart(bins,range,.2,2,"WETH",String)');
assert.match(html,/GNS tokens/);assert.match(html,/WETH units/);assert.match(html,/GNS: 100 \(\$40\)/);assert.match(html,/WETH: 25 \(\$50\)/);assert.match(html,/Total known value: \$50/);assert.match(html,/>100</);assert.match(html,/>25</);assert.equal((html.match(/data-dex-bin=/g)||[]).length,2);assert.doesNotMatch(html,/<title>|NaN|Infinity|GNS equivalent/);
assert.match(html,/Visible GNS inventory/);assert.match(html,/Visible WETH inventory/);
html=run('dexSingleInventoryChart(bins,range,.2,null,"WETH",String)');assert.match(html,/USD unavailable/);assert.match(html,/GNS: 100 \(Unavailable\)/);assert.match(html,/WETH: 25 \(Unavailable\)/);assert.doesNotMatch(html,/\$0|NaN|Infinity/);
assert.match(run('dexSingleInventoryChart([{lo:.1,hi:.2,gns:null,quote:0}],range,.2,2,"WETH",String)'),/No validated/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all"');const profiles=run('dexPoolProfiles().filter(p=>p.status==="observed_window")');let n=0;for(const p of profiles){ctx.key=p.chain+'/'+p.address;for(const mode of ['25','100x','full'])for(const series of ['active','inventory']){ctx.mode=mode;ctx.series=series;html=run('poolLiquidityChoice=key;poolLiquidityZoom=mode;poolLiquidityMetric=series;dexPoolLiquidity()');assert.doesNotMatch(html,/NaN|Infinity|>undefined</);if(p.profile_kind==='concentrated_ticks'){assert.match(html,/GNS tokens/);assert.match(html,/Individual pool token inventory/);if(series==='active')assert.match(html,/Pool-wide active liquidity/);else assert.doesNotMatch(html,/aria-label="Pool-wide active liquidity/);}n++;}}console.log(n+' pool/range/series replay combinations passed.');}
console.log('Single-pool native quantities, USD scales and missing marks passed.');
