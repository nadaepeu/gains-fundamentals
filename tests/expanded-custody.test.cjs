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
accounts[0].tokens[0].usd=null;assert.equal(run('expandedCustodyEvidence().complete'),false);assert.equal(run('expandedCustodyEvidence().combined'),76);assert.equal(run('expandedCustodyEvidence().gns'),37);accounts[0].tokens[0].usd='4';
accounts.push(accounts[0]);assert.equal(run('expandedCustodyEvidence()'),null);accounts.pop();
const unknown=roles.find(r=>r.category==='unknown');const orig=accounts[0].address;accounts[0].address=unknown.address;assert.equal(run('expandedCustodyEvidence()'),null);accounts[0].address=orig;
const h=lp[0].block_hash;lp[0].block_hash='0x'+'b'.repeat(64);assert.equal(run('expandedCustodyEvidence()'),null);lp[0].block_hash=h;
const old=accounts.pop();assert.equal(run('expandedCustodyEvidence().complete'),false);assert.equal(run('expandedCustodyEvidence().gns'),null);accounts.push(old);
ctx.fixture.observed_at='2026-12-15T10:00:00Z';assert.equal(run('expandedCustodyEvidence()'),null);
console.log('Expanded custody: scoped role, pin, missing prices, duplicate and recomputed subtotals passed.');
