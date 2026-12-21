const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/previous-team'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),hash=n=>'0x'+n.toString(16).padStart(64,'0');
ctx.fixture={observed_at:'2026-12-11T07:00:00Z',chains:[{chain:'polygon',block:100}],aggregates:{}};
run('data=fixture;selectedChain="all";restoreViewHash();');assert.equal(run('treasuryView'),'previous-team');assert.equal(run('metricsProfile("treasury")'),'treasury/previous-team');
let html=run('treasury()');assert.match(html,/Previous-team compensation disclosures/);assert.match(html,/\$99,000 \/ month/);assert.match(html,/\$14,750 \/ month/);assert.match(html,/\$40,000 advisory/);assert.match(html,/community comment/);assert.match(html,/No team-wide severance total or confirmed compensation paid is calculated/);assert.match(html,/No individual salary, severance or advisory total established/);assert.match(html,/make-gains-great-again\/226/);assert.match(html,/Previous team/);assert.match(html,/Historical development fund/);assert.match(run('compensationReviewPanel({verified:[],value:()=>null},"all")'),/1,000,000 GNS/);assert.match(html,/not yet available/);assert.match(html,/Previous team costs/);assert.match(html,/data-treasury-view="activity"/);assert.match(html,/data-treasury-view="previous-team" aria-pressed="true"/);assert.doesNotMatch(html,/Liquidity positions/);
const row=(block,n)=>({block,transaction:hash(n),block_hash:hash(block),timestamp:1600000000+block,development_dai_raw:'1000000000000000000',governance_dai_raw:'2000000000000000000'});
assert.match(html,/Watched trader wallets/);
assert.match(html,/Team affiliation unverified/);
for(const address of ['0x3da3B64E63b57Ed4926D4D9836cd08e0FFc830a0','0xC19286cDFd63461228d3A0e0328DFC1e210b0dA4']){
    const watch=run('watchedTraderWalletsPanel()');
    for(const host of ['arbiscan.io','basescan.org','polygonscan.com'])assert.ok(watch.includes('https://'+host+'/address/'+address));
    assert.ok(!run('teamWalletBalancesPanel()').includes(address));
}
assert.doesNotMatch(run('selectedChain="base";watchedTraderWalletsPanel()'),/arbiscan\.io|polygonscan\.com/);
run('selectedChain="all"');
ctx.fixture.aggregates.development_fee_claims={schema:1,chain:'polygon',storage:'0xaee4d11a16b2bc65edd6416fb626eb404a6d65bd',asset:'0x8f3cf7ad23cd3cadbd9735aff958023239c6a063',decimals:18,status:'observed',retained_candidates:2,scan_windows:4,rows:[row(10,1),row(11,2)]};
html=run('developmentFeeClaimsPanel()');assert.match(html,/2\.000000000000000000/);assert.match(html,/4\.000000000000000000/);assert.match(html,/Receipt evidence/);assert.match(html,/not revalidated/);assert.match(html,/polygonscan\.com\/tx\//);
ctx.fixture.aggregates.development_fee_claims.rows[1].transaction=hash(1);assert.match(run('developmentFeeClaimsPanel()'),/totals withheld/);
ctx.fixture.aggregates.development_fee_claims.rows=[];ctx.fixture.aggregates.development_fee_claims.retained_candidates=0;assert.match(run('developmentFeeClaimsPanel()'),/Missing evidence is not zero compensation/);
ctx.archive=JSON.parse(fs.readFileSync(path.join(__dirname,'../governance_daily.json'),'utf8'));run('dailyGovernance=archive;');html=run('treasury()');assert.match(html,/id="dailyMovementMonth"/);assert.match(html,/Recurring external payment candidates/);run('treasuryView="activity"');assert.doesNotMatch(run('treasury()'),/Team &amp; development compensation research/);
const developer='0x211999e5ee74af3e8dacbcd5c4e608cd7d8086fa',fund='0xad85e25576a4e4ae7423d9c0ee1eccf6c99a20d6';
const stranger='0x'+'6'.repeat(40),vault='0x'+'7'.repeat(40),asset='0x8f3cf7ad23cd3cadbd9735aff958023239c6a063';
const transfer={chain:'polygon',from:fund,to:developer,token:asset,decimals:18,transaction:hash(900),log_index:1,timestamp:Date.parse('2026-12-10T12:00:00Z')/1000,raw:'22000000000000000000',scope:'Outflow'};
ctx.fixture.vaults=[{chain:'polygon',contract:vault,vault:'gDAI'}];
ctx.flows=[transfer,{...transfer,from:vault,to:fund,transaction:hash(901)},{...transfer,to:stranger,transaction:hash(902)}];
ctx.funds={token:asset,coverage:{start:10,end:100},developer_transactions:[{transaction:transfer.transaction,log_index:1,block:50,timestamp:transfer.timestamp,sender:fund,receiver:developer,dai_raw:transfer.raw,internal:false}]};
assert.equal(run('developerWalletReceipts({},funds,flows).length'),1);
assert.match(run('developerWalletReceiptPanel(developerWalletReceipts({},funds,flows),funds)'),/Seb-associated wallet/);
assert.equal(run('developerWalletReceipts({archive_month:"2026-11"},funds,flows).length'),0);
assert.doesNotMatch(run('treasuryView="previous-team";treasury()'),/OC-funded previous-team compensation/);
// Keep old POL route hashes functional, and reuse exactly the Overview calculation.
ctx.location.hash='#treasury/liquidity';run('restoreViewHash()');assert.equal(run('treasuryView'),'liquidity');assert.equal(run('metricsProfile("treasury")'),'treasury/liquidity');
assert.ok(run('TAB_REQUIRED_FIELDS["treasury/liquidity"].includes("gns_distribution")'));
console.log('Previous team route, archive controls, disclosure availability, exact DAI monthly amounts, duplicate rejection and POL compatibility passed.');

assert.match(run('arbitrumDevelopmentResearchPanel()'),/Arbitrum development-fee coverage and amounts are unavailable/);
ctx.fixture.aggregates.development_fee_claims.coverage={status:'observed',start:10,end:100009,reviewed_blocks:1,requested_blocks:100000,next_gap:[11,100009]};
assert.match(run('developmentFeeClaimsPanel()'),/0\.0010%/);
assert.match(run('developmentFeeClaimsPanel()'),/Next gap/);
ctx.fixture.aggregates.development_fee_claims.coverage.reviewed_blocks=100001;
assert.match(run('developmentFeeClaimsPanel()'),/percentage withheld/);
ctx.fixture.aggregates.development_fee_claims.coverage={status:'archive_unavailable'};
assert.match(run('developmentFeeClaimsPanel()'),/archive unavailable/);

html=run('arbitrumDevelopmentResearchPanel()');assert.match(html,/31 Dec 2022/);assert.match(html,/1 Oct 2023/);assert.match(html,/72,083,792/);assert.match(html,/arbiscan\.io\/address\/0xcfa6ebd475d89db04cad5a756fff1cb2bc5be33c/);assert.match(html,/no payment total is inferred/);

// All 501 retained candidates are included in totals even with only 500 details.
const h=ctx.fixture.aggregates.development_fee_claims;
ctx.fixture.chains[0].block=1000;h.retained_candidates=501;
h.rows=Array.from({length:500},(_,i)=>row(i+2,i+2));
h.monthly_candidates=[{month:'2020-09',claims:501,development_dai_raw:'501000000000000000000',governance_dai_raw:'1002000000000000000000'}];
html=run('developmentFeeClaimsPanel()');assert.match(html,/501\.000000000000000000/);assert.match(html,/All retained candidates at snapshot pin/);assert.match(html,/monthly totals include all retained candidates/);
h.monthly_candidates[0].claims=500;assert.match(run('developmentFeeClaimsPanel()'),/totals withheld/);
h.monthly_candidates[0].claims=501;h.monthly_candidates[0].development_dai_raw='1';assert.match(run('developmentFeeClaimsPanel()'),/totals withheld/);
delete h.monthly_candidates;html=run('developmentFeeClaimsPanel()');assert.match(html,/Published candidates only/);assert.match(html,/totals cover those details only/);

// Arbitrum records are separately scoped and must match its own chain pin.
ctx.fixture.chains.push({chain:'arbitrum',block:100});
ctx.fixture.aggregates.arbitrum_development_fee_claims={schema:1,chain:'arbitrum',storage:'0xcfa6ebd475d89db04cad5a756fff1cb2bc5be33c',asset:'0xda10009cbd5d07dd0cecc66161fc93d7c9000da1',decimals:18,status:'observed',retained_candidates:1,scan_windows:1,rows:[row(10,1)],coverage:{status:'observed',start:10,end:100,reviewed_blocks:1,requested_blocks:91,next_gap:[11,100]}};
html=run('developmentFeeClaimsPanel("arbitrum")');assert.match(html,/Arbitrum legacy/);assert.match(html,/Stable proxy implementation/);assert.match(html,/1\.000000000000000000/);assert.match(html,/arbiscan\.io\/tx\//);assert.match(html,/Inclusive Arbitrum blocks/);assert.doesNotMatch(html,/polygonscan\.com\/tx\//);
assert.match(run('arbitrumDevelopmentResearchPanel()'),/receipt candidates are displayed separately/);
ctx.fixture.chains[1].block=9;assert.match(run('developmentFeeClaimsPanel("arbitrum")'),/totals withheld/);
ctx.fixture.chains[1].block=100;ctx.fixture.aggregates.arbitrum_development_fee_claims.chain='polygon';assert.match(run('developmentFeeClaimsPanel("arbitrum")'),/not yet available/);
console.log('Arbitrum candidate chain identity, native amounts, block pin and links passed.');
// Indexed discovery is explicitly separate from the RPC coverage and receipt amounts.
const arb=ctx.fixture.aggregates.arbitrum_development_fee_claims;arb.chain='arbitrum';
arb.indexed_discovery={schema:1,start:10,end:100,next_block:50,requests:3,hints:4,pending:3,reviewed:1};
html=run('developmentFeeClaimsPanel("arbitrum")');assert.match(html,/Indexed claim discovery/);assert.match(html,/43\.9560%/);assert.match(html,/not RPC coverage/);assert.match(html,/not matched payments/);assert.match(html,/1\.000000000000000000/);
arb.indexed_discovery.pending=5;assert.match(run('developmentFeeClaimsPanel("arbitrum")'),/Invalid indexed discovery evidence/);
arb.indexed_discovery.pending=3;arb.indexed_discovery.next_block=101;ctx.fixture.chains[1].block=99;assert.match(run('developmentFeeClaimsPanel("arbitrum")'),/exceeds snapshot pin/);
console.log('Indexed discovery scope, counters, pin and separation from fee receipts passed.');
ctx.fixture.chains[1].block=100;arb.indexed_discovery.next_block=50;
arb.indexed_discovery.outcomes={matched:1,reviewed_without_match:0,pending_unattempted:1,pending_retry:2,legacy_retry:1,failures:{rpc_unavailable:1}};
html=run('developmentFeeClaimsPanel("arbitrum")');assert.match(html,/Matched receipt candidates/);assert.match(html,/Reviewed without match/);assert.match(html,/RPC unavailable/);assert.match(html,/Older retry/);
arb.indexed_discovery.outcomes.failures={'<script>':1};html=run('developmentFeeClaimsPanel("arbitrum")');assert.match(html,/Invalid hint outcome evidence/);assert.doesNotMatch(html,/<script>/);
console.log('Indexed hint outcomes and sanitized retry reasons passed.');
// Reproduce the large native amounts in the production screenshot. KPI values
// must be plain display text, while the exact amount remains in a title.
for(const [network,record,raw,label] of [
    ['polygon',h,'73385570017070987361809','73.39K'],
    ['arbitrum',arb,'852052583966330114500000','852.05K']
]){
    delete record.monthly_candidates;delete record.indexed_discovery;
    record.rows=[{...row(10,1),development_dai_raw:raw,governance_dai_raw:'0'}];record.retained_candidates=1;
    html=run(`developmentFeeClaimsPanel('${network}')`);
    assert.doesNotMatch(html,/&lt;span class=&quot;vault-amount/);
    const values=[...html.matchAll(/<div class="label">(Development fund · observed DAI|Governance fund · observed DAI)<\/div><div title="([^"]+)" class="value[^>]*>([^<]+)<\/div>/g)];
    assert.equal(values.length,2);assert.equal(values[0][3],label);assert.equal(values[0][2],raw.slice(0,-18)+'.'+raw.slice(-18));
    assert.equal(values[1][3],'0');assert.equal(values[1][2],'0.000000000000000000');
    assert.match(html,new RegExp('class="vault-amount" data-sort-number="[^\"]+" title="'+values[0][2].replace('.','\\.')+' DAI">'+label.replace('.','\\.')+' DAI</span>'));
    record.rows=[];record.retained_candidates=0;html=run(`developmentFeeClaimsPanel('${network}')`);
    assert.match(html,/Development fund · observed DAI<\/div><div class="value"[^>]*>—<\/div>/);
}
html=run('apeMappingDetails({observed_gateway_balance_gns:"12345.678901234567890123"})');
assert.match(html,/title="12345\.678901234567890123" class="value[^>]*>12\.35K<\/div>/);
assert.doesNotMatch(html,/&lt;span class=&quot;vault-amount/);
console.log('Development and governance DAI KPI rendering, compact tables, exact tooltips, zero versus missing and gateway balance passed.');
// Cross-chain totals keep the development and governance legs separate, use
// exact native integers, and exclude invalid or absent network summaries.
h.rows=[{...row(10,1),development_dai_raw:'73385570017070987361809',governance_dai_raw:'1000000000000000000'}];h.retained_candidates=1;
arb.rows=[{...row(10,1),development_dai_raw:'852052583966330114500000',governance_dai_raw:'2000000000000000000'}];arb.retained_candidates=1;
html=run('developmentFeeCombinedPanel()');assert.match(html,/925438\.153983401101861809/);assert.match(html,/925\.44K/);assert.match(html,/3\.000000000000000000/);assert.match(html,/2 \/ 2 networks with retained receipt candidates/);
// Identical tx hash on different chains is not a duplicate.
arb.rows[0].block=101;html=run('developmentFeeCombinedPanel()');assert.match(html,/73385\.570017070987361809/);assert.doesNotMatch(html,/925438\.153983401101861809/);assert.match(html,/1 \/ 2 networks with retained receipt candidates/);assert.match(html,/Unavailable/);
h.rows=[];h.retained_candidates=0;html=run('developmentFeeCombinedPanel()');assert.match(html,/0 \/ 2 networks with retained receipt candidates/);assert.match(html,/Development DAI · observed subtotal<\/div><div class="value"[^>]*>—<\/div>/);
console.log('Combined native DAI claim subtotals: exact amounts, independent chain identity, invalid pins and missing evidence passed.');

h.coverage={status:"observed",start:10,end:100,reviewed_blocks:1,requested_blocks:91,next_gap:[11,100]};assert.match(run("developmentFeeClaimsPanel()"),/RPC block range details/);

arb.indexed_discovery={schema:1,start:10,end:100,next_block:50,requests:3,hints:4,pending:3,reviewed:1};assert.match(run("developmentFeeClaimsPanel(\"arbitrum\")"),/Hint review progress/);assert.match(run("developmentFeeClaimsPanel(\"arbitrum\")"),/25\.00%/);

assert.equal(run(`developmentReceiptMonths([{month:"2021-10"},{month:"2022-02"}]).expected`),5);assert.equal(run(`developmentReceiptMonths([]).expected`),0);

arb.rows[0].block=10;assert.match(run("developmentFeeClaimsPanel(\"arbitrum\")"),/Monthly receipt chart/);

assert.equal(run(`JSON.stringify(developmentReceiptGapRanges([{month:"2021-10"},{month:"2022-02"}]))`),JSON.stringify([{first:"2021-11",last:"2022-01",count:3}]));assert.equal(run(`developmentReceiptGapRanges([{month:"2021-12"},{month:"2022-01"}]).length`),0);
