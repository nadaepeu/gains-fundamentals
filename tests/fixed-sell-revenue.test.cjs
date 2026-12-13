const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`data={observed_at:'2026-12-12T09:00:00Z',aggregates:{},financials:[]};var t=Date.parse(data.observed_at)/1000, ref={schema:1,price_usd:'0.2',timestamp:t,sizes:[1000,5000,10000,25000,50000].map(n=>({target_usd:n,gns:n*5})),quote_marks:{USDT:{usd:'0.99',timestamp:t}}};var book={status:'observed',venue:'Binance',pair:'GNS/USDT',quote_currency:'USDT',observed_at:data.observed_at,fixed_sell_quotes:ref.sizes.map((s,i)=>({...s,status:i?'insufficient_returned_depth':'quoted',filled_gns:i?'5':String(s.gns),quote_out:i?null:'990'}))};var pool={status:'simulated',chain:'base',venue:'Uniswap',pair:'GNS/USDC',address:'0x'+'1'.repeat(40),quote_token:'0x'+'2'.repeat(40),quote_currency:'USDC',block:1,block_hash:'0x'+'3'.repeat(64),timestamp:t,quote_price_usd:'0.98',quote_price_timestamp:t,fixed_sell_quotes:ref.sizes.map(s=>({...s,status:'simulated',quote_out:String(s.target_usd)}))};var d={exchange_depth:{sell_comparison_reference:ref,rows:[book]},dex_quotes:{sell_comparison_reference:ref,rows:[pool]}};`);
assert.equal(run('fixedSellComparison(d,data.observed_at).rows[0].cells[0].out'),980.1);
assert.equal(run('fixedSellComparison(d,data.observed_at).rows[0].cells[1].status'),'insufficient_returned_depth');
assert.equal(run('fixedSellComparison(d,data.observed_at).best[0].cells[0].out'),980);
assert.match(run('fixedSellComparisonPanel(d)'),/Not filled by returned book/);
assert.match(run('fixedSellComparisonPanel(d)'),/not a route/);
assert.equal(run('fixedSellComparison({...d,dex_quotes:{...d.dex_quotes,rows:[pool,pool]}},data.observed_at).best[0]'),null);
assert.equal(run('fixedSellComparison({...d,dex_quotes:{...d.dex_quotes,rows:[{...pool,quote_price_timestamp:t-3601}]}},data.observed_at).best[0]'),null);
assert.equal(run('fixedSellComparison({...d,dex_quotes:{...d.dex_quotes,sell_comparison_reference:{...ref,price_usd:"0.3"}}},data.observed_at)'),null);
run(`data.aggregates.independent_revenue={status:'observed_only',day_utc:'2026-12-11',reference_periods:{periods:{week:{status:'observed_proxy_only',protocol_revenue_complete:false,protocol_revenue_usd:null,calendar_days:7,from_utc:'2026-12-05',to_exclusive_utc:'2026-12-12',revenue_days_observed:7,fee_days_observed:7,revenue:'2174.24',fees:'2555.62',component_coverage:{expected_chain_days:28,components:{governance:{chain_days_with_amount:17,chain_days_complete_signatures:8},gns_otc:{chain_days_with_amount:17,chain_days_complete_signatures:8}}}}}}};var g={protocol:'gains-network',market_cap:3960000,valuation_scope_eligible:true,revenue_coverage_7d:4};`);
assert.equal(run('overviewOwnRevenue("7d").revenue'),2174.24);
assert.match(run('overviewOwnRevenuePanel("7d")'),/17\/28 chain-days/);
assert.match(run('overviewOwnRevenuePanel("7d")'),/Excluded from P \/ revenue/);
assert.equal(run('overviewRevenueMultiple(g,"7d")'),null);
assert.equal(run('overviewOwnRevenue("30d")'),null);
assert.equal(run('data.aggregates.independent_revenue.reference_periods.periods.week.to_exclusive_utc="2026-12-11";overviewOwnRevenue("7d")'),null);
assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"independent_revenue"},"overview",{})'),false,'legacy independent evidence must load');
if(process.env.METRICS_FIXTURE){ctx.fixture=JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE));console.log(JSON.stringify(run('data=validate(fixture);overviewOwnRevenue("7d")')));}
console.log('Equal-input sell execution, full fills, observed FX, duplicate exclusion, partial independent accounting and route coverage passed.');

assert.match(run('data.aggregates.independent_revenue.reference_periods.periods.week.to_exclusive_utc="2026-12-12";overviewOwnRevenuePanel("7d")'),/Why is accounting partial/);
assert.match(run('overviewOwnRevenuePanel("7d")'),/7\/7 calendar days/);
assert.match(run('overviewOwnRevenuePanel("7d")'),/Complete supported signatures/);
assert.equal(run('overviewOwnRevenue("7d").components.find(r=>r.key==="vault").v'),null);
