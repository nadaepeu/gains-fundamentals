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
assert.match(run('data=operatingFixture;treasuryGnsLiquidityPanel()'),/Identified wallet &amp; LP GNS total|Identified wallet & LP GNS total/);
assert.doesNotMatch(run('treasuryGnsLiquidityPanel()'),/excluded from treasury total|Excludes operating wallet/);
