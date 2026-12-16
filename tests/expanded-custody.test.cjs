const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const stamp='2026-12-15T12:00:00Z',block_hash='0x'+'a'.repeat(64),safe='0x'+'1'.repeat(40),other='0x'+'2'.repeat(40),gns='0xfb1aaba03c31ea98a3eec7591808acb1947ee7ac',usdc='0x833589fcd6edb6e08f4c7c32d4f71b54bda02913';
const roles=JSON.parse(run(`JSON.stringify(Object.entries(confirmedWalletRoles).map(([address,[role,category]])=>({address,role,category,attribution:category==='unknown'?'unknown':'team_confirmed_role'})))`));
const chains=['arbitrum','base','megaeth','polygon'].map(chain=>({chain,block:10,block_hash,configured_treasury:safe,token:chain==='base'?gns:other}));
const accounts=[],lp=[];
for(const p of chains){
  for(const a of [{address:safe,role:'DAO Safe'},...roles.filter(r=>r.category!=='unknown'&&(r.category!=='liquidity'||p.chain==='base'))]){
    const tokens=[{token:p.token,symbol:'GNS',amount:'2',usd:'4',native_gns:true}];
    if(p.chain==='base')tokens.push({token:usdc,symbol:'USDC',amount:'1',usd:'1',native_gns:false});
    accounts.push({chain:p.chain,block:10,block_hash,address:a.address,role:a.role,tokens,priced_usd:'9999',complete:true});
  }
  lp.push({chain:p.chain,block:10,block_hash,role:'DAO Safe',gns:'0',usd:'0'});
  if(p.chain==='base')lp.push({chain:p.chain,block:10,block_hash,role:'Protocol-owned liquidity wallet',gns:'3',usd:'7'});
}
const custody={schema:1,observed_at:stamp,expected_accounts:17,expected_lp_groups:5,accounts,lp,issues:[],complete:true,custody_priced_usd:'9999'};
ctx.fixture={observed_at:stamp,chains,aggregates:{wallet_role_confirmation:{schema:1,confirmed_at:'2026-12-15T13:09:00+02:00',rows:roles},confirmed_custody:custody,supply:[{asset:'GNS',sum_effective_chain_supply:'1000'}]}};
run('data=fixture');assert.equal(run('expandedCustodyEvidence().direct'),73);assert.equal(run('expandedCustodyEvidence().combined'),80);assert.equal(run('expandedCustodyEvidence().gns'),37);assert.equal(run('expandedCustodyEvidence().complete'),true);
assert.match(run('expandedCustodyPanel()'),/Do not add to the gross-assets headline/);assert.match(run('expandedPolPrincipalPanel()'),/Combined identified principal/);
// Combined principal is the POL headline, not an additional amount above Safe-only data.
lp[0].gns='2';lp[0].usd='5';
assert.equal(run('combinedPolPrincipal().e.principal'),12);
assert.equal(run('combinedPolPrincipal().gns'),5);
const polHtml=run("lazyResearchActive=true;lazyResearchBodies.clear();treasuryView='liquidity';treasury()");
assert.equal((polHtml.match(/<h2>POL health<\/h2>/g)||[]).length,1);
assert.match(polHtml,/Combined identified principal/);
assert.match(polHtml,/data-lazy-research="treasury\/safe-only-inventory"/);
assert.doesNotMatch(polHtml,/Safe-only POL health|Expanded identified POL principal/);
assert.match(polHtml,/Combined depth attribution unavailable/);
assert.match(run('overviewOwnershipPanel()'),/Configured Safe \+ Base liquidity wallet/);
assert.match(run('overviewOwnershipPanel()'),/Safe-only POL \/ DEX/);
const safeReference=run("lazyResearchActive=false;lazyResearchBodies.get('treasury/safe-only-inventory').body()");
assert.match(safeReference,/<h2>Safe-only POL health<\/h2>/);
assert.match(safeReference,/Safe-only POL contribution to market depth/);
const savedCustody=ctx.fixture.aggregates.confirmed_custody;
delete ctx.fixture.aggregates.confirmed_custody;
assert.match(run("lazyResearchActive=true;treasury()"),/Combined principal unavailable/);
assert.match(run('overviewOwnershipPanel()'),/combined principal unavailable/);
ctx.fixture.aggregates.confirmed_custody=savedCustody;
lp[0].gns='0';lp[0].usd='0';
const base=lp.pop();assert.equal(run('combinedPolPrincipal().gns'),null);
assert.match(run('expandedPolPrincipalPanel()'),/Priced LP principal subtotal/);lp.push(base);
run('lazyResearchActive=false');
accounts[0].tokens[0].usd=null;assert.equal(run('expandedCustodyEvidence().complete'),false);assert.equal(run('expandedCustodyEvidence().combined'),76);assert.equal(run('expandedCustodyEvidence().gns'),37);accounts[0].tokens[0].usd='4';
accounts.push(accounts[0]);assert.equal(run('expandedCustodyEvidence()'),null);accounts.pop();
const unknown=roles.find(r=>r.category==='unknown');const orig=accounts[0].address;accounts[0].address=unknown.address;assert.equal(run('expandedCustodyEvidence()'),null);accounts[0].address=orig;
const h=lp[0].block_hash;lp[0].block_hash='0x'+'b'.repeat(64);assert.equal(run('expandedCustodyEvidence()'),null);lp[0].block_hash=h;
const old=accounts.pop();assert.equal(run('expandedCustodyEvidence().complete'),false);assert.equal(run('expandedCustodyEvidence().gns'),null);accounts.push(old);
ctx.fixture.observed_at='2026-12-15T10:00:00Z';assert.equal(run('expandedCustodyEvidence()'),null);
ctx.fixture.observed_at=stamp;
const components={direct_erc20:'73',lp_principal:'7',lp_collectibles:'5',pending_governance:'20',standard_vault_oc:'48',gusdm_claim:'40'};
const basis='a'.repeat(64),policy='expanded_configured_gross_v1';
const expanded={schema:1,policy,basis,observed_at:stamp,components,complete:true,custody_complete:true,gross_usd:'9999'};
ctx.fixture.aggregates.expanded_protocol_assets=expanded;
assert.equal(run('expandedAssetEvidence().gross'),193);
assert.equal(run('expandedAssetEvidence().subtotal'),193);
assert.match(run('expandedGrossAssetsPanel()'),/Expanded configured scope/);
// The production fixture may predate expanded assets: exercise both layouts explicitly.
const rendered=run('lazyResearchActive=false;protocolAssetsPanel()');
assert.equal((rendered.match(/<h2>Protocol assets &amp; GNS exposure<\/h2>/g)||[]).length,1);
assert.equal((rendered.match(/Estimated total protocol assets|Priced protocol asset subtotal/g)||[]).length,1);
assert.match(rendered,/<h2>Previous-scope asset and GNS breakdown<\/h2>/);
assert.match(rendered,/Previous-scope (?:estimated assets|priced subtotal)/);
assert.match(rendered,/Previous asset scope \(reference only; do not add\)/);
const treasuryHtml=run("treasuryView='balances';treasury()");
assert.equal((treasuryHtml.match(/<h2>Protocol assets &amp; GNS exposure<\/h2>/g)||[]).length,1);
assert.equal((treasuryHtml.match(/Estimated total protocol assets|Priced protocol asset subtotal/g)||[]).length,1);
assert.match(treasuryHtml,/<h2>Previous-scope asset and GNS breakdown<\/h2>/);
const deferred=run('lazyResearchActive=true;lazyResearchBodies.clear();protocolAssetsPanel()');
assert.match(deferred,/data-lazy-research="treasury\/legacy-asset-scope"/);
assert.doesNotMatch(deferred,/Previous-scope asset and GNS breakdown/);
const reference=run("lazyResearchActive=false;lazyResearchBodies.get('treasury/legacy-asset-scope').body()");
assert.match(reference,/Previous-scope asset and GNS breakdown/);
assert.doesNotMatch(reference,/Protocol assets &amp; GNS exposure|Estimated total protocol assets|Priced protocol asset subtotal/);
delete ctx.fixture.aggregates.expanded_protocol_assets;
assert.match(run('protocolAssetsPanel()'),/<h2>Protocol assets &amp; GNS exposure<\/h2>/);
assert.doesNotMatch(run('protocolAssetsPanel()'),/Previous-scope asset and GNS breakdown/);
ctx.fixture.aggregates.expanded_protocol_assets=expanded;
components.lp_collectibles=null;assert.equal(run('expandedAssetEvidence().gross'),null);assert.equal(run('expandedAssetEvidence().subtotal'),188);
const incomplete=run('protocolAssetsPanel()');
assert.equal((incomplete.match(/Priced protocol asset subtotal/g)||[]).length,1);
assert.doesNotMatch(incomplete,/Estimated total protocol assets/);
components.lp_collectibles='5';
components.direct_erc20='999';assert.equal(run('expandedAssetEvidence()'),null);components.direct_erc20='73';
expanded.custody_complete=false;assert.equal(run('expandedAssetEvidence().gross'),null);expanded.custody_complete=true;
const oldStamp='2026-12-15T12:00:00Z',now='2026-12-17T12:00:00Z';
ctx.fixture.observed_at=now;custody.observed_at=now;expanded.observed_at=now;
ctx.fixture.aggregates.expanded_asset_history={schema:1,policy,days:[{day:'2026-12-15',observed_at:oldStamp,basis,components,complete:true,custody_complete:true},{day:'2026-12-16',observed_at:'2026-12-16T12:00:00Z',basis:'b'.repeat(64),components,complete:true,custody_complete:true}]};
assert.deepEqual(JSON.parse(run('JSON.stringify(expandedAssetHistoryRows().map(r=>r.gross))')),[193,null,193]);
console.log('Expanded custody: scoped role, pin, missing prices, duplicate and recomputed subtotals passed.');

// Complete manager inventory plus same-pin Base group, exact six-decimal sum.
const manager='0x'+'3'.repeat(40),pool='0x'+'4'.repeat(40),wallet=roles.find(r=>r.category==='liquidity').address;
for(const c of chains)c.dex_managers=[{manager,complete:true,count:c.chain==='base'?1:0}];
ctx.fixture.summary={nfts:1};
ctx.fixture.dex_positions=[{chain:'base',owner:safe,manager,id:'1',block:10,pool,tokens:[{token:gns,principal:'2',collectible:'0'},{token:usdc,principal:'5.000001',collectible:'1.000002'}]}];
ctx.fixture.aggregates.provisional_treasury={schema:1,chain:'base',address:wallet,attribution:'pending_confirmation',block:10,block_hash,lp_manager:'0x03a520b32c04bf3beef7beb72e919cf822ed34f1',lp_nft_count:'1',lp_principal:{complete:true,observed:1,matched:1,funded:1,gns:'3',usdc:'7.000003',usd:'7'},lp_positions:[{id:'2',pool,liquidity_raw:'10',legs:[{token:usdc,stored_raw:'0',collectible_raw:'2000003',fee_lower_raw:'2000003',fee_upper_raw:'2000003'},{token:gns,stored_raw:'0',collectible_raw:'0',fee_lower_raw:'0',fee_upper_raw:'0'}]}]};
assert.equal(run('combinedPolTokenInventory().native'),12000004n);
assert.equal(run('combinedPolTokenInventory().collectible'),3000005n);
assert.equal(run('combinedPolTokenInventory().gnsCollectible'),0n);
assert.equal(run('combinedPolTokenInventory().bridged'),0n);
ctx.fixture.dex_positions[0].tokens[1].principal=null;assert.equal(run('combinedPolTokenInventory().native'),null);ctx.fixture.dex_positions[0].tokens[1].principal='5.000001';
ctx.fixture.aggregates.provisional_treasury.lp_principal.gns='4';assert.equal(run('combinedPolTokenInventory().native'),null);ctx.fixture.aggregates.provisional_treasury.lp_principal.gns='3';
ctx.fixture.aggregates.provisional_treasury.lp_positions[0].legs[0].collectible_raw=null;assert.equal(run('combinedPolTokenInventory().collectible'),null);assert.equal(run('combinedPolTokenInventory().native'),12000004n);
chains[0].dex_managers[0].complete=false;assert.equal(run('combinedPolTokenInventory().native'),null);
console.log('Combined POL USDC: exact sums, separate collectibles, unknown evidence and manager coverage passed.');

// The two retained archives must agree on exact publication time and NFT cohort.
chains[0].dex_managers[0].complete=true;
ctx.fixture.aggregates.provisional_treasury.lp_positions[0].legs[0].collectible_raw='2000003';
ctx.h={registry:[{chain:'base',owner:safe,manager,id:'1',pool,key:'g',token:gns,native_gns:true},{chain:'base',owner:safe,manager,id:'1',pool,key:'u',token:usdc,native_gns:false}],rows:[{day:'2026-12-15',observed_at:stamp,assets:{g:{principal:'2.000000000000000001',collectible:'1'},u:{principal:'5.000001',collectible:'2'}}}]};
const bh={day:'2026-12-15',observed_at:stamp,block:10,block_hash,nft_count:1,funded_count:1,matched_count:1,lp_gns:'3',lp_usdc:'7.000003',positions:structuredClone(ctx.fixture.aggregates.provisional_treasury.lp_positions)};
ctx.fixture.aggregates.provisional_treasury_history={schema:1,chain:'base',address:wallet,attribution:'pending_confirmation',days:[bh]};
assert.deepEqual(JSON.parse(run('JSON.stringify(combinedPolInventoryHistoryRows(fixture,"30d",h))')),[{day:'2026-12-15',gns:'5.000000000000000001',native:'12.000004',bridged:'0.000000',gnsCollectible:'1.000000000000000000',nativeCollectible:'4.000003',bridgedCollectible:'0.000000',principalUsd:null,observed_at:stamp,matched:true}]);
bh.observed_at='2026-12-15T12:01:00Z';assert.equal(run('combinedPolInventoryHistoryRows(fixture,"30d",h)[0].gns'),null);bh.observed_at=stamp;
bh.positions[0].id='7';assert.equal(run('combinedPolInventoryHistoryRows(fixture,"30d",h)[0].native'),null);bh.positions[0].id='2';
ctx.h.rows[0].assets.u.principal=null;assert.equal(run('combinedPolInventoryHistoryRows(fixture,"30d",h)[0].native'),null);ctx.h.rows[0].assets.u.principal='5.000001';
bh.observed_at=ctx.h.rows[0].observed_at='2026-12-15T10:00:00Z';assert.equal(run('combinedPolInventoryHistoryRows(fixture,"30d",h).length'),0);
console.log('Combined POL history: exact timestamps, fixed NFT cohort, missing values and dated confirmation passed.');
// Monitor v0.7.544 supplies matching hourly archives. Exact observation time
// and fixed NFT identities remain required; mismatches cannot imply zero.
const hourStamp='2026-12-15T12:00:00.000Z';
ctx.h.hourlyRows=[{...ctx.h.rows[0],day:hourStamp,observed_at:stamp}];
ctx.fixture.aggregates.provisional_treasury_history.hourly_rows=[{...bh,hour:hourStamp,observed_at:stamp}];
assert.equal(run('combinedPolInventoryHistoryRows(fixture,"7d",h,true)[0].native'),'12.000004');
ctx.fixture.aggregates.provisional_treasury_history.hourly_rows[0].observed_at='2026-12-15T12:00:01Z';
assert.equal(run('combinedPolInventoryHistoryRows(fixture,"7d",h,true)[0].matched'),false);
ctx.fixture.aggregates.provisional_treasury_history.hourly_rows[0].observed_at=stamp;
ctx.fixture.aggregates.provisional_treasury_history.hourly_rows[0].positions[0].id='7';
assert.equal(run('combinedPolInventoryHistoryRows(fixture,"7d",h,true)[0].matched'),false);
ctx.fixture.aggregates.provisional_treasury_history.hourly_rows[0].positions[0].id='2';


// Same-pin compact inventory: combine Base only for a unique validated pool.
const pin=chains.find(p=>p.chain==='base');pin.utc=now;
ctx.fixture.dex_positions[0].block_utc=now;
const model={chain:'base',address:pool,gns_token:gns,quote_token:usdc,kind:'concentrated_ticks',block:10,block_hash,timestamp:Date.parse(now)/1000,gns:10,quote:20,quote_usd:20};
ctx.fixture.aggregates.gns_distribution={dex_principal_inventory:{schema:1,observed_at:now,candidate_pools:2,pools:[model]}};
const current=ctx.fixture.aggregates.provisional_treasury;
assert.equal(run('basePolPoolPrincipal().gns'),3);
assert.equal(run('overviewDexOwnership(true).baseMatched'),true);
assert.equal(run('overviewDexOwnership(true).gnsOwnership.minimum'),50);
assert.equal(run('overviewDexOwnership(false).gnsOwnership.minimum'),20);
current.attribution='team_confirmed_role';assert.equal(run('overviewDexOwnership(true).baseMatched'),true);
model.timestamp--;assert.equal(run('overviewDexOwnership(true).baseMatched'),false);model.timestamp++;
model.quote=10;assert.equal(run('overviewDexOwnership(true).baseMatched'),false);model.quote=20;
ctx.fixture.aggregates.gns_distribution.dex_principal_inventory.pools.push({...model});assert.equal(run('overviewDexOwnership(true).baseMatched'),false);ctx.fixture.aggregates.gns_distribution.dex_principal_inventory.pools.pop();
current.lp_positions[0].pool='0x'+'9'.repeat(40);assert.equal(run('overviewDexOwnership(true).baseMatched'),false);current.lp_positions[0].pool=pool;
console.log('Combined POL ownership: exact pin, dated attribution, bounds, duplicate pool, legacy scope passed.');
