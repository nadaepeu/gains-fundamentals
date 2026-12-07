const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const snapshot=JSON.parse(fs.readFileSync(path.join(__dirname,'../metrics.json'),'utf8'));
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'},snapshot});
// Page builders are pure HTML functions. Skip browser startup and RPC/network calls.
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
vm.runInContext('data=validate(snapshot)',ctx);
const run=s=>vm.runInContext(s,ctx), count=(s,r)=>(s.match(r)||[]).length;
for(const page of ['overview','treasury','supply','distribution','vaults','history','markets','news','sources']){
 const html=run(`renderers.${page}()`); assert.ok(html.includes('<h1>'),page);assert.ok(!html.includes('>undefined<'),page);
}
const supply=run('supplyPage()');assert.equal(count(supply,/id="custodyMetric"/g),1);assert.equal(count(supply,/id="custodyUnit"/g),1);assert.ok(!supply.includes('<h2>Arbitrum · Official stake history (GNS)</h2>'));assert.equal(count(run('stakingExchangeSupplyCharts()'),/class="panel chart-card"/g),1);
assert.ok(run('custodyUnit="pct";stakingExchangeSupplyCharts()').includes('history (% of supply)'));
for(const [mode,title] of [['mint','Aggregate event activity'],['governance','Governance operation history'],['vault','Vault collateral transfers'],['wallet','Treasury wallet activity']])assert.ok(run(`historyView='${mode}';history()`).includes(title),mode);
for(const [mode,title] of [['balances','Consolidated balances'],['activity','Treasury swaps, liquidity &amp; exchanges'],['liquidity','DEX positions'],['history','Protocol assets over time'],['fees','Governance fees by collateral']])assert.ok(run(`treasuryView='${mode}';treasury()`).includes(title),mode);
for(const [mode,title] of [['collection','Collection status'],['wallets','Known wallets &amp; contracts'],['governance','Controller interface &amp; roles'],['markets','Native volume reconciliation'],['methods','Methodology and qualifications']])assert.ok(run(`sourceView='${mode}';sources()`).includes(title),mode);
assert.ok(run('overviewCoverageMode="current";overviewVaultCoverage()').includes('data-overview-coverage="current" aria-pressed="true"'));
assert.ok(run('overviewCoverageMode="epoch";overviewVaultCoverage()').includes('data-overview-coverage="epoch" aria-pressed="true"'));
assert.equal(count(run('liveVaultPanel()'),/id="vaultHistoryChoice"/g),1);assert.equal(count(run('vaultCharts()'),/class="panel chart-card"/g),1);
assert.ok(!run('newsView="news";news()').includes('<h2>Governance operation history</h2>'));
console.log('All nine pages rendered; section tabs, chart selectors, coverage switching, and News history exclusion passed.');
