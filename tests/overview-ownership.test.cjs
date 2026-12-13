const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr=c=>'0x'+c.repeat(40),A=addr('1'),G=addr('2'),Q=addr('3'),H='0x'+'4'.repeat(64),M=addr('5'),O=addr('6'),B=addr('7'),V=addr('8'),W=addr('9'),utc='2026-12-10T12:00:00+00:00',ts=Date.parse(utc)/1000;
const pin={chain:'arbitrum',block:123,block_hash:H,utc,token:G,configured_treasury:O};
const pool={chain:pin.chain,address:A,gns_token:G,quote_token:Q,kind:'concentrated_ticks',block:123,block_hash:H,timestamp:ts,gns:25,quote:100,quote_usd:200};
const vault={chain:pin.chain,contract:V,asset:Q,block:123,block_hash:H,block_utc:utc,lp_claims:'100',share_supply:'80',price_usd:2,price_timestamp:ts,asset_decimals:6,oc_usd:10000};
const holding={chain:pin.chain,contract:V,wallet:O,block:123,block_hash:H,shares:'20',underlying:'25'};
ctx.fixture={observed_at:utc,chains:[pin],dex_positions:[{chain:pin.chain,pool:A,manager:M,owner:O,id:'1',block:123,block_utc:utc,tokens:[{token:G,principal:5},{token:Q,principal:20}]}],vaults:[vault,{...vault,contract:W}],vault_holdings:[holding],aggregates:{supply_audit:{valuation:{price_usd:8,price_timestamp:ts}},gns_distribution:{dex_principal_inventory:{schema:1,observed_at:utc,candidate_pools:3,pools:[pool,{...pool,address:B,gns:10,quote:10,quote_usd:20}]}},vault_share_observations:{schema:1,observed_at:utc,rows:[holding,{...holding,contract:W,shares:'0',underlying:'0'}]}}};
run('data=fixture;selectedChain="base"');let d=run('overviewDexOwnership()');assert.equal(d.total,500);assert.equal(d.identified,80);assert.equal(d.share,16);assert.equal(d.matchedShare,20);assert.equal(d.matched,1);assert.equal(d.priced,2);assert.equal(d.candidates,3);
let v=run('overviewVaultOwnership()');assert.equal(v.total,400);assert.equal(v.identified,50);assert.equal(v.share,12.5);assert.equal(v.complete,true);assert.equal(v.matched,2);
assert.match(run('overviewOwnershipPanel()'),/Identified POL \/ DEX/);assert.match(run('overviewOwnershipPanel()'),/Treasury \/ vault claims/);
run('fixture.dex_positions[0].owner=fixture.vaults[0].contract');assert.equal(run('overviewDexOwnership().share'),null);run('fixture.dex_positions[0].owner=fixture.chains[0].configured_treasury');
run('fixture.aggregates.gns_distribution.dex_principal_inventory.pools.push(fixture.aggregates.gns_distribution.dex_principal_inventory.pools[0])');assert.equal(run('overviewDexOwnership().share'),null);run('fixture.aggregates.gns_distribution.dex_principal_inventory.pools.pop()');
run('fixture.aggregates.gns_distribution.dex_principal_inventory.pools[1].quote_usd=null');assert.equal(run('overviewDexOwnership().share'),20);assert.equal(run('overviewDexOwnership().priced'),1);
run('fixture.aggregates.supply_audit.valuation.price_timestamp=0');assert.equal(run('overviewDexOwnership().share'),null);run('fixture.aggregates.supply_audit.valuation.price_timestamp=Date.parse(fixture.observed_at)/1000');
run('fixture.aggregates.vault_share_observations.rows[1].shares=null');assert.equal(run('overviewVaultOwnership().complete'),false);assert.equal(run('overviewVaultOwnership().share'),12.5);
run('fixture.aggregates.vault_share_observations.rows[0].block=124');assert.equal(run('overviewVaultOwnership().share'),null);run('fixture.aggregates.vault_share_observations.rows[0].block=123');
run('fixture.aggregates.vault_share_observations.rows[0].underlying="26"');assert.equal(run('overviewVaultOwnership().share'),null);run('fixture.aggregates.vault_share_observations.rows[0].underlying="25"');
run('fixture.aggregates.vault_share_observations.rows.forEach(x=>{x.shares="0";x.underlying="0"})');assert.equal(run('overviewVaultOwnership().share'),0);assert.equal(run('overviewVaultOwnership().complete'),true);
run('delete fixture.aggregates.vault_share_observations;fixture.vault_holdings=[]');assert.equal(run('overviewVaultOwnership().share'),null);
assert.equal(run('overviewProjection({scope:"aggregates",key:"gns_distribution",overview_v1:{identified_holdings:{}}})'),false);
assert.equal(run('overviewProjection({scope:"aggregates",key:"gns_distribution",overview_v1:{dex_principal_inventory:{schema:1,pools:[]}}})'),true);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2]));run('data=validate(snapshot)');d=run('overviewDexOwnership()');v=run('overviewVaultOwnership()');assert.ok(d.identified>0&&d.share>0&&d.share<100);assert.ok(v.identified>0&&v.share>0&&v.share<100);console.log('Snapshot:',d,v);}
console.log('Overview ownership: weighted principal, global scope, pin/owner matching, duplicates, missing prices/claims, verified zero, legacy projection passed.');
if(process.argv[2]){
  const current=run('currentProtocolAssets()');
  assert.ok(current.base>0);
  assert.equal(current.vault,run("overviewVaultOwnership().usdmClaim"));
  assert.ok(current.vault>0);
  assert.equal(current.total,current.base+current.vault);
  assert.match(run('overview()'),/Protocol vault assets/);
  assert.match(run('protocolAssetsPanel()'),/Protocol vault assets/);
  assert.match(run('treasuryView="balances";treasury()'),/Protocol vault assets/);
  const previous=run('stockRows().at(-1).asset_components.conditional_assets_usd');
  assert.equal(previous,current.base);
  console.log('Current gross assets incl. confirmed vault claims:',current);
  run('data.vault_holdings=[];delete data.aggregates.vault_share_observations');
  const missing=run('currentProtocolAssets()');assert.equal(missing.vault,null);assert.equal(missing.total,missing.base);
}

// Overview and treasury use the same display subtotal, without rewriting strict totals.
if(process.env.PARTIAL_ASSET_SNAPSHOT){
  ctx.partialSnapshot=JSON.parse(fs.readFileSync(process.env.PARTIAL_ASSET_SNAPSHOT));
  run('data=validate(partialSnapshot)');
  assert.equal(run('currentProtocolAssets().total'),null);
  assert.ok(run('currentPricedAssets().combined')>0);
  assert.equal(run('currentPricedAssets().partial'),true);
  assert.match(run('overview()'),/Priced subtotal · incomplete valuation/);
  console.log('Actual partial snapshot:',run('currentPricedAssets()'));
}

if(process.env.PARTIAL_ASSET_SNAPSHOT){
  assert.equal(run('vaultCashTotal()'),null);
  assert.equal(run('vaultCashDisplay().covered'),9);
  assert.equal(run('vaultCashDisplay().total'),10);
  assert.ok(run('vaultCashDisplay().usd')>5000000);
  assert.match(run('overview()'),/Priced subtotal · 9\/10 vaults/);
  console.log('Actual vault subtotal:',run('vaultCashDisplay()'));
}
