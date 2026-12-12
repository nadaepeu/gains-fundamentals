const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/history'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const [owner,token,quote,manager,pool]=['a','b','c','d','e'].map(c=>'0x'+c.repeat(40));
const chains=['arbitrum','base','megaeth','polygon'].map(chain=>({chain,configured_treasury:owner,token,block:123,dex_managers:[{manager,count:chain==='arbitrum'?1:0,complete:true}]}));
const registry=[token,quote].map((t,i)=>({chain:'arbitrum',owner,manager,pool,id:'1',token:t,symbol:i?'USDC':'GNS',native_gns:!i,key:['arbitrum',owner,manager,'1',pool,t].join('/')}));
const row=(day,q,v)=>({day,observed_at:day+'T07:00:00Z',assets:Object.fromEntries(registry.map(r=>[r.key,{principal:q,principal_usd:v,collectible:'0',collectible_usd:'0'}]))});
ctx.fixture={observed_at:'2026-12-11T07:00:00Z',chains,dex_positions:[{chain:'arbitrum',owner,manager,pool,id:'1',block:123,tokens:[{token},{token:quote}]}],aggregates:{treasury_lp_history:{schema:1,observed_at:'2026-12-11T07:00:00Z',registry,managers:chains.map(c=>[c.chain,owner,manager].join('/')),rows:[row('2026-12-10','10','20'),row('2026-12-11','20','60')]}}};
assert.equal(run('let h=treasuryLpRows(fixture);h.rows.length'),2);
assert.equal(run('treasuryCompositionValue(h.rows[1],h.registry,"principal_usd")'),120);
assert.equal(run('JSON.stringify(treasuryValueEffects(h.rows[0],h.rows[1],h.registry,"principal","principal_usd"))'),JSON.stringify({price:30,quantity:50,unattributed:0,total:80,matched:2,expected:2}));
ctx.zero=row('2026-12-09','0','0');assert.equal(run('treasuryValueEffects(zero,h.rows[1],h.registry,"principal","principal_usd").unattributed'),120);
ctx.bad=row('2026-12-09','1',null);assert.equal(run('treasuryValueEffects(bad,h.rows[1],h.registry,"principal","principal_usd")'),null);
assert.equal(run('treasuryLpRows({...fixture,chains:fixture.chains.slice(1)})'),null);
assert.equal(run('treasuryLpRows({...fixture,dex_positions:[...fixture.dex_positions,...fixture.dex_positions]})'),null);
assert.match(run('data=fixture;treasuryLpHistoryPanel("30d")'),/Historical DAO liquidity positions/);
assert.match(run('treasuryEffectsPanel(null,h)'),/Treasury valuation changes/);
if(process.argv[2]&&process.argv[3]){ctx.real=JSON.parse(fs.readFileSync(process.argv[2]));ctx.real.aggregates.treasury_lp_history=JSON.parse(fs.readFileSync(process.argv[3]));assert.equal(run('treasuryLpRows(real).registry.length'),16);assert.ok(Math.abs(run('let realLp=treasuryLpRows(real);treasuryCompositionValue(realLp.rows.at(-1),realLp.registry,"principal_usd")')-51152.16573498278)<1e-6);console.log('Real snapshot LP registry and principal total matched.');}
console.log('LP inventory, valuation attribution, missing marks and scope checks passed.');

// Use exact native USDC identity and preserve distinct GNS and quote balances.
const q='0xaf88d065e77c8cc2239327c5edb3a432268e5831',oldKey=registry[1].key,newKey=oldKey.replace(quote,q);
registry[1].token=q;registry[1].key=newKey;ctx.fixture.dex_positions[0].tokens[1].token=q;
const h0=ctx.fixture.aggregates.treasury_lp_history;
for(const r of h0.rows){r.assets[newKey]=r.assets[oldKey];delete r.assets[oldKey];}
const mk=(hour,g,u)=>({hour,observed_at:hour,assets:{[registry[0].key]:{principal:g,collectible:'0',principal_usd:'20'},[newKey]:{principal:u,collectible:'0',principal_usd:u}}});
h0.hourly_rows=[mk('2026-12-11T05:00:00Z','123.000000000000000001','20.000001'),mk('2026-12-11T06:00:00Z','0','30'),mk('2026-12-11T08:00:00Z','1','1')];
assert.equal(run('treasuryLpRows(fixture).hourlyRows.length'),2);
assert.equal(run('polPrincipalHistorySeries({registry:treasuryLpRows(fixture).registry,rows:treasuryLpRows(fixture).hourlyRows}).rows[0].gns'),'123.000000000000000001');
assert.equal(run('polUsdcHistorySeries({registry:treasuryLpRows(fixture).registry,rows:treasuryLpRows(fixture).hourlyRows}).rows[1].oneSided'),'30.000000');
let html=run('data=fixture;polInventoryHistoryPanel("7d","all")');assert.match(html,/2 hourly observations/);assert.match(html,/GNS in native USDC pairs/);assert.match(html,/123\.000000000000000001/);assert.match(html,/USDC-only LP principal/);
h0.hourly_rows.push(mk('2026-12-11T06:00:00Z','9','30'));assert.equal(run('treasuryLpRows(fixture).hourlyRows.length'),1);
assert.match(run('polInventoryHistoryPanel("30d","all")'),/2 daily observations/);
console.log('Native GNS and USDC hourly comparison, exact amounts, future and conflicting marks passed.');
