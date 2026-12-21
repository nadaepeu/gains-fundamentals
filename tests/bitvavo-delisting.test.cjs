const {localStamp}=require("./local-time-fixture.cjs");
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{
const snapshot=process.env.METRICS_FIXTURE?JSON.parse(fs.readFileSync(process.env.METRICS_FIXTURE,'utf8')):await readMetricsFixture();
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'},snapshot});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);run('data=validate(JSON.parse(JSON.stringify(snapshot)))');
const actual=run(`delistingWatch()`);assert.match(actual,/Bitvavo GNS\/EUR/);assert.ok(actual.includes(localStamp("2026-12-14T13:00:00Z")));assert.match(actual,/2026-12-21/);assert.match(actual,/Binance GNS\/USDT/);
const cexRoute=run(`(()=>{const old=distributionView;try{distributionView='delisting-cex';return delistingWatch()}finally{distributionView=old}})()`);
for(const venue of ['Bitvavo','Binance']){assert.ok(cexRoute.includes(venue+' transfer windows'));assert.ok(cexRoute.includes(venue+' execution estimates'));assert.ok(cexRoute.includes(venue+' · since announcement'));}
assert.doesNotMatch(cexRoute,/const baseline=panel|const flows=panel|return flows\+timeline/);
const lazy=run(`(()=>{lazyResearchActive=true;try{return delistingWatch()}finally{lazyResearchActive=false}})()`);
assert.match(lazy,/data-lazy-research="delisting\/bitvavo\/watch"/);assert.match(lazy,/data-lazy-research="delisting\/binance\/watch"/);assert.match(lazy,/Bitvavo on-chain GNS movements/);assert.match(lazy,/Binance on-chain GNS movements/);assert.match(lazy,/Delisting trends · Bitvavo/);assert.match(lazy,/Delisting trends · Binance/);assert.doesNotMatch(lazy,/Bitvavo transfer windows/);assert.doesNotMatch(lazy,/Binance transfer windows/);assert.match(lazy,/Bitvavo midpoint \(EUR\)/);assert.match(lazy,/Binance midpoint \(USDT\)/);
assert.ok(lazy.indexOf('Bitvavo GNS/EUR')<lazy.indexOf('Bitvavo on-chain GNS movements'));
assert.match(lazy,/data-lazy-research="delisting\/impact-report"/);assert.match(lazy,/data-lazy-research="delisting\/custody-history"/);
assert.doesNotMatch(lazy,/Historical sell capacity · matched universe/);assert.match(actual,/Historical sell capacity · matched universe/);
assert.ok(run('delistingBanner()').includes(localStamp('2026-12-14T13:00:00Z')));
// The published snapshot rotates. Pin both the plotted and expired cases.
ctx.trendSnapshot=(bitvavoAt)=>({
  observed_at:'2026-12-21T16:00:00Z',
  history:[{observed_at:bitvavoAt,books:[
    {venue:'Bitvavo',quote_currency:'EUR',status:'observed',midpoint:'0.17'}
  ]}],
  books:[
    {venue:'Bitvavo',quote_currency:'EUR',status:'unavailable'},
    {venue:'Binance',quote_currency:'USDT',status:'observed',midpoint:'0.14',sell_quote:'278.86'}
  ]
});
const trends=(bitvavoAt)=>{
  ctx.trendWatch=ctx.trendSnapshot(bitvavoAt);
  return run(`(()=>{
    const oldData=data, oldLazy=lazyResearchActive;
    try {
      data={...data,observed_at:trendWatch.observed_at,aggregates:{...a(),delisting_watch:trendWatch}};
      lazyResearchActive=true;
      return delistingWatch();
    } finally {data=oldData;lazyResearchActive=oldLazy;}
  })()`);
};
const bitvavoSvg=/<svg[^>]*aria-label="Bitvavo midpoint \(EUR\) hourly observations"/;
const retained=trends('2026-12-14T16:00:00Z');
const expired=trends('2026-12-14T15:00:00Z');
assert.match(retained,bitvavoSvg);
assert.doesNotMatch(expired,bitvavoSvg);
const expiredMidpoint=expired.split('<h2>Bitvavo midpoint (EUR)</h2>')[1].split('</section>')[0];
assert.match(expiredMidpoint,/<p class="empty chart-empty">No hourly observations yet\.<\/p>/);
for(const html of [retained,expired]){
  assert.match(html,/<svg[^>]*aria-label="Binance midpoint \(USDT\) hourly observations"/);
  assert.match(html,/<svg[^>]*aria-label="Binance bid depth \(USDT\) hourly observations"/);
}
assert.doesNotMatch(lazy,/Daily market history/);
const fixture=run(`(()=>{const w=a().delisting_watch,d=a().gns_distribution;try{a().delisting_watch={observed_at:data.observed_at,books:[{venue:'Bitvavo',quote_currency:'EUR',status:'observed',midpoint:'0.17757',sell_quote:'0',buy_quote:'0',spread_pct:'7.3',execution_quotes:[{status:'quoted',side:'buy',quote_target:1000,gns:'5000',average_price:'0.2'},{status:'insufficient_returned_depth',side:'sell',quote_target:5000,gns:'999999999'}]},{venue:'Binance',quote_currency:'USDT',status:'observed',midpoint:'999999999'}],ticker_rows:[{venue:'Bitvavo',quote_currency:'EUR',status:'observed',volume_quote:'1234'},{venue:'Binance',quote_currency:'USDT',status:'observed',volume_quote:'999999999'}],bitvavo:{spot_market_status:{status:'observed',trading_status:'cancelOnly'}},bitvavo_windows:[{chain:'arbitrum',status:'reconciled',net_gns:'-10'}]};a().gns_distribution={custody_cohorts:[{id:'venue:cex:bitvavo',complete_configured:true,coverage_key:'test',gns:'246113.11',read_count:1,expected_count:1}]};const bit=delistingVenueWatch('Bitvavo');return bit.market+bit.trends+bit.details();}finally{a().delisting_watch=w;a().gns_distribution=d}})()`);
assert.match(fixture,/0\.17757[0]? EUR/);assert.match(fixture,/1,234 EUR/);assert.match(fixture,/0 EUR/);assert.match(fixture,/cancelOnly/);assert.match(fixture,/246,113\.11/);assert.match(fixture,/Target EUR/);assert.match(fixture,/Average EUR\/GNS/);assert.match(fixture,/attribution partial/);assert.doesNotMatch(fixture,/999,999,999/);assert.doesNotMatch(fixture,/Target USDT/);
console.log('Bitvavo deadline fallback, EUR identity, observed zero, partial fill, wallet attribution, visible trends and lazy details passed.');
console.log(`Delisting markup: eager ${Buffer.byteLength(actual)} bytes; deferred ${Buffer.byteLength(lazy)} bytes.`);
})().catch(e=>{console.error(e);process.exitCode=1;});
