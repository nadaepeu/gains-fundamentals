const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),a='0x'+'1'.repeat(40),b='0x'+'2'.repeat(40),m='0x'+'3'.repeat(40),q='0x'+'4'.repeat(40);
ctx.fixture={chains:[{chain:'base',token:a,configured_treasury:b,block:42}],wallet_tokens:[{chain:'base',wallet:b,token:a,amount:'100'}],dex_positions:[{chain:'base',manager:m,id:'1',owner:b,block:42,tokens:[{token:a,principal:'40',collectible:'10'},{token:q,principal:'1'}],price_range:{range_status:'in_range'}}],summary:{nfts:1}};
assert.equal(run('treasuryGnsLiquidity(fixture).total'),150);assert.equal(run('treasuryGnsLiquidity(fixture).share'),40/150*100);
assert.equal(run('treasuryGnsLiquidity(fixture).inRange'),40);
assert.equal(run('treasuryGnsLiquidity({...fixture,dex_positions:[{...fixture.dex_positions[0],owner:fixture.chains[0].token}]}).total'),null);
assert.equal(run('treasuryGnsLiquidity({...fixture,dex_positions:[{...fixture.dex_positions[0],block:41}]}).principal'),null);
assert.equal(run('treasuryGnsLiquidity({...fixture,dex_positions:[...fixture.dex_positions,...fixture.dex_positions]}).share'),null);
assert.equal(run('treasuryGnsLiquidity({...fixture,wallet_tokens:[]}).share'),null);
assert.equal(run('treasuryGnsLiquidity({...fixture,dex_positions:[],summary:{nfts:0}}).principal'),0);
assert.equal(run('treasuryGnsLiquidity({...fixture,dex_positions:[]}).principal'),null);
assert.equal(run('treasuryGnsLiquidity({...fixture,dex_positions:[{...fixture.dex_positions[0],tokens:[{...fixture.dex_positions[0].tokens[0],collectible:null},fixture.dex_positions[0].tokens[1]]}]}).total'),null);
assert.match(run('data=fixture;treasuryGnsLiquidityPanel()'),/GNS deployed in LPs/);
console.log('Treasury GNS: ownership, block, duplicates, coverage, zero and ratio checks passed.');
// Native LP inventory: keep different assets and networks on separate scales.
assert.equal(run('treasuryLpInventory(fixture).groups.length'),2);
assert.equal(run('treasuryLpInventory(fixture).groups[0].principal'),40);
assert.equal(run('treasuryLpInventory(fixture).groups[1].principal'),1);
assert.equal(run('treasuryLpInventory(fixture).groups[1].claimReads'),0);
assert.equal(run('treasuryLpInventory(fixture,"polygon").groups.length'),0);
assert.equal(run('treasuryLpInventory({...fixture,dex_positions:[...fixture.dex_positions,...fixture.dex_positions]}).groups.length'),0);
assert.equal(run('treasuryLpInventory({...fixture,dex_positions:[{...fixture.dex_positions[0],block:41}]}).groups.length'),0);
assert.equal(run('treasuryLpInventory({...fixture,dex_positions:[{...fixture.dex_positions[0],tokens:[fixture.dex_positions[0].tokens[0],{...fixture.dex_positions[0].tokens[1],principal:null}]}]}).groups[1].principalReads'),0);
assert.match(run('data=fixture;treasuryLpInventoryPanel()'),/Current underlying position amounts/);
assert.match(run('treasuryLpInventoryPanel()'),/40 GNS/);
assert.doesNotMatch(run('treasuryLpInventoryPanel()'),/&lt;span class=&quot;vault-amount/);
console.log('Treasury LP native inventory: grouped assets, chain filter, missing balances and ownership guards passed.');

assert.doesNotMatch(run('data=fixture;treasuryGnsLiquidityPanel()'),/&lt;span class=&quot;vault-amount/);
assert.match(run('treasuryGnsLiquidityPanel()'),/aria-label="LP principal 40 GNS"/);

ctx.operatingFixture={...ctx.fixture,aggregates:{operating_wallet:{address:q,chains:[{chain:'base',address:q,collected:true,block:42,tokens:[{token:a,amount:'12'}]}]}}};
assert.equal(run('operatingGnsEvidence(operatingFixture).units'),12);
assert.equal(run('operatingGnsEvidence({...operatingFixture,chains:[{...operatingFixture.chains[0],configured_treasury:operatingFixture.aggregates.operating_wallet.address}]}).units'),null);
assert.equal(run('operatingGnsEvidence({...operatingFixture,chains:[{...operatingFixture.chains[0],block:43}]}).units'),null);
assert.equal(run('treasuryGnsLiquidity(operatingFixture).total'),150);
assert.match(run('data=operatingFixture;treasuryGnsLiquidityPanel()'),/Operating wallet GNS/);

assert.equal(run('walletLpGnsTotal(treasuryGnsLiquidity(operatingFixture),operatingGnsEvidence(operatingFixture))'),162);
assert.equal(run('walletLpGnsTotal(treasuryGnsLiquidity(fixture),operatingGnsEvidence(fixture))'),null);
assert.equal(run('walletLpGnsTotal(treasuryGnsLiquidity(operatingFixture),{units:12,reads:1,expected:2})'),null);
assert.equal(run('walletLpGnsTotal(treasuryGnsLiquidity(operatingFixture),{units:0,reads:1,expected:1})'),150);
const totalFirst=run('data=operatingFixture;treasuryGnsLiquidityPanel()');
assert.match(totalFirst,/<div class="kpis"><div class="kpi"><div class="label">Total<\/div>/);
assert.match(totalFirst,/Identified GNS · Treasury \+ operating wallet \+ LP principal \+ collectibles/);
assert.doesNotMatch(totalFirst,/Identified wallet &amp; LP GNS total/);
assert.doesNotMatch(run('protocolAssetsPanel(false)'),/Protocol-owned GNS · Treasury liquidity/);
assert.doesNotMatch(run('protocolAssetsPanel()'),/Protocol-owned GNS · Treasury liquidity/);
assert.match(run('protocolAssetsPanel()'),/Protocol assets &amp; GNS exposure/);
assert.match(run('protocolAssetsPanel()'),/Exact quantities, LP allocation, coverage and assumptions/);
assert.doesNotMatch(run('protocolAssetsPanel()'),/class="fill accent"/);
assert.match(run('protocolAssetsPanel()'),/Of verified wallet &amp; LP GNS/);
assert.equal((run('protocolAssetsPanel()').match(/<section class="panel">/g)||[]).length,1);
assert.equal((run('protocolAssetsPanel()').match(/<details /g)||[]).length,1);
assert.ok(run('protocolAssetBars([["small",1],["missing",null],["large",20]],usd)').indexOf('large')<run('protocolAssetBars([["small",1],["missing",null],["large",20]],usd)').indexOf('small'));
assert.doesNotMatch(run('treasuryGnsLiquidityPanel()'),/excluded from treasury total|Excludes operating wallet/);
// Compact inventory retains separate USD marks and native quantities, and never treats unpriced nonzero amounts as zero.
ctx.pricedFixture={...ctx.fixture,dex_positions:[{...ctx.fixture.dex_positions[0],tokens:[{...ctx.fixture.dex_positions[0].tokens[0],principal_usd:8,collectible_usd:2},{...ctx.fixture.dex_positions[0].tokens[1],symbol:'USDC',principal_usd:null,collectible:'0'}]}]};
assert.equal(run('treasuryLpInventory(pricedFixture).groups[0].principalUsd'),8);
assert.equal(run('treasuryLpInventory(pricedFixture).groups[0].collectibleUsd'),2);
assert.equal(run('treasuryLpInventory(pricedFixture).groups[1].principalUsdReads'),0);
assert.equal(run('treasuryLpInventory(pricedFixture).groups[1].claimUsdReads'),1);
assert.equal(run('treasuryLpInventory(pricedFixture).groups[1].collectibleUsd'),0);
const compactInventory=run('data=pricedFixture;treasuryLpInventoryPanel()');
assert.match(compactInventory,/1\/2 asset observations valued · Priced subset/);
assert.match(compactInventory,/2\/2 asset observations valued/);
assert.match(compactInventory,/Principal USD/);
assert.match(compactInventory,/Collectible USD/);
assert.match(compactInventory,/data-address="0x1111111111111111111111111111111111111111"/);
assert.doesNotMatch(compactInventory,/class="barrow"|class="lp-inventory-asset"|&lt;span class=&quot;vault-amount/);
assert.equal((compactInventory.match(/<table>/g)||[]).length,1);
assert.match(run('data=pricedFixture;treasuryLpInventoryPanel("polygon")'),/No verified GNS LP positions/);
console.log('Compact LP inventory: separate native and USD values, zero versus missing marks, one table, asset links and subset coverage passed.');

// GNS ownership share uses native quantities, not USD composition or legacy supply.
assert.equal(run('protocolGnsSupplyShare(800000,20000000)'),4);
assert.equal(run('protocolGnsSupplyShare(0,20000000)'),0);
for(const pair of [[null,20000000],[100,null],[100,0],[-1,100],[101,100]]){ctx.shareInputs=pair;assert.equal(run('protocolGnsSupplyShare(shareInputs[0],shareInputs[1])'),null);}
assert.match(run('data=operatingFixture;protocolAssetsPanel()'),/Own GNS \/ effective supply/);
assert.match(run('protocolAssetsPanel()'),/GNS share of assets/);
console.log('Protocol GNS supply share: native basis, zero, missing and inconsistent denominators passed.');

// An unrelated missing token mark must not erase the native GNS balance.
ctx.partialFixture={...ctx.operatingFixture,aggregates:{operating_wallet:{...ctx.operatingFixture.aggregates.operating_wallet,chains:[{...ctx.operatingFixture.aggregates.operating_wallet.chains[0],tokens:[{token:a,amount:'12',usd:6,symbol:'GNS'},{token:m,amount:'3',usd:null,symbol:'BTCUSD'}]}]}}};
assert.equal(run('data=partialFixture;operatingSubtotal()'),null);
assert.equal(run('operatingPricedEvidence().usd'),6);
assert.equal(run('operatingPricedEvidence().complete'),false);
assert.equal(run('ownGnsComposition().op.units'),12);
assert.equal(run('ownGnsComposition().op.usd'),6);
assert.match(run('protocolAssetsPanel()'),/Priced subtotal · incomplete valuation/);
assert.match(run('protocolAssetsPanel()'),/BTCUSD/);
assert.equal(run('data.aggregates.operating_wallet.chains[0].block=43;operatingPricedEvidence().usd'),null);
assert.equal(run('ownGnsComposition().op.units'),null);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2]));run('data=validate(snapshot)');assert.ok(Math.abs(run('operatingPricedEvidence().usd')-112274.56980054913)<0.01);assert.ok(Math.abs(run('ownGnsComposition().combined.units')-808716)<100);console.log('Uploaded snapshot:',run('ownGnsComposition().combined'),run('operatingPricedEvidence()'));}
