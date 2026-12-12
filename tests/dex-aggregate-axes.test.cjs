const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const labels=run('dexAggregateAxes(100,28,112,.2,false)');assert.match(labels,/\$20/);assert.match(labels,/>100/);assert.match(labels,/\$10/);assert.match(labels,/>50/);
const quote=run('dexAggregateAxes(20,166,250,.2,true)');assert.match(quote,/\$20/);assert.match(quote,/>100/);assert.doesNotMatch(run('dexAggregateAxes(0,28,112,.2,false)'),/NaN|Infinity/);
ctx.b={lo:.1,hi:.2,g:100,q:20,native:[{chain:'base',label:'USDC',amount:20,usd:20}]};
const detail=run('dexAggregateBinText(b,.2,v=>"$"+v)');assert.match(detail,/GNS: 100 \(\$20\)\nQuote collateral: \$20\nTotal known value: \$40\nBase · USDC: 20 \(\$20\)/);assert.doesNotMatch(run('dexBinHit(0,10,0,20,dexAggregateBinText(b,.2,String),false)'),/<title>/);
assert.match(run('dexBinHit(0,10,0,20,"normal")'),/<title>normal<\/title>/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all";aggregateLiquidityZoom="25"');for(const mode of ['10','25','wide','verywide','20x','50x','100x','full']){ctx.mode=mode;const html=run('aggregateLiquidityZoom=mode;dexAggregateInventoryPanel()');assert.match(html,/GNS tokens/);assert.match(html,/GNS equivalent/);assert.match(html,/Visible GNS inventory/);assert.match(html,/All priced-range quote inventory/);assert.match(html,/Quote assets by price allocation/);assert.match(html,/Total known value:/);assert.equal((html.split('Cumulative asks &amp; bids')[0].match(/data-dex-bin=/g)||[]).length,48);assert.doesNotMatch(html,/NaN|Infinity|>undefined</);}}
console.log('Aggregate USD/GNS axis conversions and multiline bin details passed.');
