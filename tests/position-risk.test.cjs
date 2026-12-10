const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#trading'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const time='2026-12-09T10:00:00Z',stamp=Date.parse(time)/1000;
const row={pair:'BTC/USD',side:'long',collateral_usd:100,notional_usd:200,entry_price:'100',mark_price:'110',mark_timestamp:stamp,index_price:'110',index_timestamp:stamp,index_source:'wss://backend-pricing.eu.gains.trade/v4',gross_pnl_usd:20,liquidation_price:109,liquidation_status:'protocol_calculated',liquidation_timestamp:stamp,liquidation_source:'https://example.invalid/protocol'};
const rows=Array.from({length:102},(_,i)=>({...row,gross_pnl_usd:i-51}));rows[101]={...rows[101],gross_pnl_usd:null,mark_price:null,liquidation_status:'not_verified'};
const estimate={observed_at:time,top_gainers:[row],top_losers:[]};
const sample={chains:[{chain:'arbitrum'}],aggregates:{gns_distribution:{trader_staking:[{chain:'arbitrum',open_position_count:103,open_pnl_estimate:estimate}]},position_risk:{schema:1,chains:[{chain:'arbitrum',observed_rows:103,unique_rows:102,excluded_identity_rows:1,omitted_rows:0,observed_at:time,rows}]}}};
ctx.sample=sample;ctx.row=row;ctx.time=time;run('data=JSON.parse(JSON.stringify(sample))');
assert.equal(run('positionGrossPct(row)'),20);assert.equal(run('positionGrossPct({...row,collateral_usd:0})'),null);assert.equal(run('positionGrossPct({...row,gross_pnl_usd:null})'),null);
assert.ok(Math.abs(run('positionLiquidation(row,time).distance')-100/110)<1e-10);
assert.ok(run('positionLiquidation({...row,side:"short"},time).distance')<0);
assert.ok(run('positionLiquidation({...row,mark_price:80},time).distance')>0);
assert.equal(run('positionLiquidation({...row,index_price:null},time)'),null);
assert.equal(run('positionLiquidation({...row,index_timestamp:row.index_timestamp-61},time)'),null);
assert.equal(run('positionLiquidation({...row,index_source:"https://example.invalid"},time)'),null);
assert.equal(run('positionLiquidation({...row,liquidation_status:"not_verified"},time)'),null);
assert.equal(run('positionLiquidation({...row,liquidation_timestamp:row.liquidation_timestamp-901},time)'),null);
assert.equal(run('positionRiskData().rows.length'),102);assert.equal(run('positionRiskData().excluded'),1);
let html=run('positionRiskPanel()');assert.match(html,/Page 1\/2/);assert.match(html,/102 matching published rows/);assert.match(html,/Gross PnL %/);assert.match(html,/Distance to liq. %/);assert.match(html,/1 ambiguous identity rows excluded/);
html=run('positionRiskPage="2";positionRiskPanel()');assert.match(html,/Page 2\/2/);assert.match(html,/Not verified/);
html=run('positionRiskFilter="unknown";positionRiskPanel()');assert.match(html,/1 matching published rows/);assert.match(html,/Page 1\/1/);
html=run('positionRiskFilter="near";positionRiskPanel()');assert.match(html,/101 matching published rows/);
html=run('delete data.aggregates.position_risk;positionRiskFilter="all";positionRiskPanel()');assert.match(html,/Older snapshot or unavailable position inventory: ranked gainers\/losers only/);assert.match(html,/1 matching published rows/);
assert.equal(run('OVERVIEW_DEFERRED_FIELDS.has("position_risk")'),true);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=snapshot;positionRiskFilter="all";positionRiskPage="1"');const d=run('positionRiskData()');assert.ok(d.observed>0&&d.rows.length>0&&(d.rankedChains+d.fullChains)>0);assert.ok(d.rows.every(r=>r.liq===null));assert.match(run('positionRiskPanel()'),/Liquidation thresholds are not verified/);console.log('Uploaded snapshot:',JSON.stringify({returned:d.observed,publishedRows:d.rows.length,pricedRows:d.rows.filter(x=>x.roi!==null).length}));}
console.log('Position inventory, gross PnL percentages, directional distances, missing/stale prices, pagination, legacy fallback and deferred data passed.');

ctx.nativeRow={pair:'BTC/USD',side:'long',collateral_index:4,collateral_symbol:'gns',collateral_units:'620',leverage:'200',entry_price:'100',mark_price:'110',mark_timestamp:stamp,mark_kind:'gtrade_charts_mark',mark_source:'https://backend-pricing.eu.gains.trade/charts',collateral_usd:null,gross_pnl_usd:null};
assert.ok(Math.abs(run('positionNativePnl(nativeRow,time).units')-12400)<1e-8);
assert.ok(Math.abs(run('positionNativePnl({...nativeRow,side:"short"},time).units')+12400)<1e-8);
assert.equal(run('positionNativePnl({...nativeRow,mark_price:"100"},time).units'),0);
for(const override of [{mark_price:null},{entry_price:0},{leverage:null},{collateral_units:null},{collateral_index:null},{collateral_symbol:null},{mark_timestamp:stamp-61},{mark_timestamp:stamp+6},{mark_source:'https://example.invalid'},{collateral_usd:100,gross_pnl_usd:null},{collateral_usd:100,gross_pnl_usd:1}]){ctx.override=override;assert.equal(run('positionNativePnl({...nativeRow,...override},time)'),null);}
assert.ok(Math.abs(run('positionNativePnl({...nativeRow,collateral_usd:100,gross_pnl_usd:2000},time).units')-12400)<1e-8);
run('data=JSON.parse(JSON.stringify(sample));data.aggregates.position_risk.chains[0].rows[0]=nativeRow;positionRiskFilter="all";positionRiskAsset="all";positionRiskSide="all";positionRiskMarket="all";positionRiskPage="1";positionRiskOrder="size"');
assert.equal(run('positionRiskData().rows[0].nativePnl.symbol'),'GNS');
assert.match(run('positionRiskPanel()'),/positions-terminal/);assert.match(run('positionRiskPanel()'),/data-no-sort="true"[^>]*>Gross PnL \(asset\)/);
run('positionRiskAsset="GNS";positionRiskOrder="nativeGain"');html=run('positionRiskPanel()');assert.match(html,/1 matching published rows/);assert.match(html,/Highest asset PnL/);assert.match(html,/12.4K GNS/);assert.match(html,/Gross native PnL by collateral/);
run('positionRiskSide="short"');assert.match(run('positionRiskPanel()'),/0 matching published rows/);
if(process.argv[2]){run('data=snapshot;positionRiskAsset="all";positionRiskSide="all"');let actual=run('positionRiskData()');console.log('Native snapshot:',JSON.stringify({rows:actual.rows.length,usd:actual.rows.filter(r=>r.gross_pnl_usd!==null&&r.gross_pnl_usd!==undefined).length,native:actual.rows.filter(r=>r.nativePnl!==null).length,assets:[...new Set(actual.rows.filter(r=>r.nativePnl).map(r=>r.nativePnl.symbol))]}));}
console.log('Native PnL long/short, zero, stale/invalid input rejection, USD-independent calculation, consistency, collateral filter and native sort passed.');

// The mobile layout reuses the terminal rows and retains every value.
run('data=JSON.parse(JSON.stringify(sample));positionRiskAsset="all";positionRiskSide="all";positionRiskFilter="all";positionRiskPage="2";positionRiskPageSize="25";positionRiskTableView=true');
html=run('positionRiskPanel()');
assert.match(html,/mobile-position-table/);assert.match(html,/id="positionRiskTableView" type="checkbox" checked/);
assert.match(html,/Page 2\/5/);assert.match(html,/25 rows per page/);
assert.equal((html.match(/data-column="Market"/g)||[]).length,25);
assert.match(html,/data-column="#" class="">26</);assert.match(html,/data-column="#" class="">50</);
assert.match(html,/data-no-sort="true"[^>]*>Gross PnL \(asset\)/);
assert.match(html,/data-column="Price details"/);
run('positionRiskPage="999";positionRiskPageSize="50";positionRiskTableView=false');
html=run('positionRiskPanel()');assert.match(html,/Page 3\/3/);assert.equal((html.match(/data-column="Market"/g)||[]).length,2);
assert.match(html,/data-column="#" class="">102</);assert.doesNotMatch(html,/id="positionRiskTableView" type="checkbox" checked/);
run('positionRiskPage="1";positionRiskPageSize="invalid"');assert.match(run('positionRiskPanel()'),/100 rows per page/);
console.log('Mobile position layout, shared cells, selectable page size, final-page rank and table-view state passed.');
