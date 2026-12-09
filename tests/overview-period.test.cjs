const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{
const snapshot=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):await readMetricsFixture();
const src=fs.readFileSync('app.js','utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'},snapshot});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);run('data=validate(JSON.parse(JSON.stringify(snapshot)))');
const get=s=>JSON.parse(run(`JSON.stringify(${s})`));
const riskHtml=run('overviewVaultRisk()');
assert.match(riskHtml,/Vault risk watch/);
assert.match(riskHtml,/Current coverage · independent of reporting period/);
assert.doesNotMatch(riskHtml,/&lt;span class=/);
const now=Date.parse(snapshot.observed_at);
ctx.riskFixture=[{evolvingRatio:55.5,evolvingNet:-200,price:1,group:{utc:snapshot.observed_at}},{evolvingRatio:100,evolvingNet:0,price:1,group:{utc:snapshot.observed_at}},{evolvingRatio:104.999,evolvingNet:1,price:null,group:{utc:snapshot.observed_at}},{evolvingRatio:105,evolvingNet:5,price:1,group:{utc:snapshot.observed_at}},{evolvingRatio:null,evolvingNet:null,price:null},{evolvingRatio:0,evolvingNet:-10,price:1,group:{utc:new Date(now-10800000).toISOString()}}];
const risk=get(`overviewVaultRiskRows(riskFixture,${now})`);
assert.deepEqual(risk.map(r=>r.risk),['shortfall','shortfall','watch','watch','normal','unavailable']);
assert.equal(risk[0].stale,true);assert.equal(risk[1].coverageNet,-200);assert.equal(risk[2].coverageNet,0);assert.equal(risk[3].coverageNet,null);assert.equal(risk[5].collateralization_pct,null);
for(const [p,label] of [['1d','Day'],['7d','Week'],['30d','Month (30 days)'],['365d','Year (365 days)'],['all','All time']]){
  run(`valuationPeriod='${p}';yieldPeriod='30d';distributionPeriod='365d'`);
  const html=run('overview()'),f=get(`overviewFinancialPeriod(gains(),'${p}')`);
  for(const name of ['Trading volume','Trading fees','Protocol revenue','P / revenue','Protocol financials','Trading fees by chain','Vault reward increase'])assert.ok(html.includes(name+' · '+label),name+' '+p);
  assert.ok(html.includes('APY lookback: '+(p==='all'?'Since first observation':label)));
  assert.ok(html.includes(label+' change %'));
  assert.equal((html.match(/id="valuationPeriod"/g)||[]).length,1);
  assert.match(html,/class="overview-period-control"/);
  assert.match(html,/Updates:<\/strong> volume, fees, revenue/);
  assert.match(html,/Unchanged:<\/strong> current balances/);
  assert.match(html,/Current snapshot · independent of reporting period/);
  assert.ok(html.includes('Historical APY follows '+label));
  assert.ok(html.includes(riskHtml));assert.ok(html.indexOf('Vault risk watch')<html.indexOf('Trader P&amp;L · vault settlement proxy'));
  assert.ok(html.includes('Trader P&amp;L · vault settlement proxy · '+label));
  assert.match(html,/Fixed 30 completed UTC days · independent of reporting period|Historical trader settlement data unavailable/);
  assert.equal((html.match(/overview-selected-period/g)||[]).length,1);
  assert.doesNotMatch(html,/id="distributionPeriod"|id="yieldPeriod"/);
  assert.match(html,/Trading volume · 24h/);assert.match(html,/Current priced pending balances/);
  assert.ok(html.includes('All-period provider comparison (reference only)'));
  assert.ok(html.includes(run(`compact(overviewFinancialPeriod(gains(),'${p}').fees)`)));
  if(p!=='7d')assert.match(run(`overviewChainFees('${p}')`),/Only 7D chain data is published/);
  if(p==='all'){assert.equal(f.growth,null);assert.match(html,/chart shows retained history; lifetime change not established/);}
  assert.equal(run('yieldPeriod'),'30d');assert.equal(run('distributionPeriod'),'365d');
}
const synth=get(`overviewFinancialPeriod({fees_7d:100,fees_coverage_7d:6,revenue_7d:0,revenue_coverage_7d:7,revenue_previous_coverage_7d:6,revenue_growth_7d:99},'7d')`);
assert.equal(synth.fees,null);assert.equal(synth.revenue,0);assert.equal(synth.growth,null);
assert.equal(run(`overviewFinancialPeriod({holder_revenue_7d:500,holder_revenue_coverage_7d:7,market_data_coverage:{holder_revenue:{status:'policy_excluded'}}},'7d').holder`),null);
assert.match(run(`table(['Name','Amount'],[{label:'x',is_total:true},{name:'Total assets'},{chain:'Selected chain sum'}],r=>[esc(r.name||r.label||r.chain),'1'])`),/<tr class="total"><td[^>]*>x<\/td>[\s\S]*<tr><td[^>]*>Total assets<\/td>[\s\S]*<tr class="total"><td[^>]*>Selected chain sum/);
assert.equal(run(`aggregateRowLabel('Total assets')`),false);assert.equal(run(`aggregateRowLabel('Four-chain sum')`),true);assert.equal(run(`aggregateRowLabel('Known priced subtotal')`),true);assert.equal(run(`aggregateRowLabel('Pool subtotal data')`),false);
assert.match(fs.readFileSync('style.css','utf8'),/table tbody tr.total:hover>td/);
console.log('Overview all five reporting periods, APY selection, fixed-basis labels, missing coverage and aggregate styling passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
