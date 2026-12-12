const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/history'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const wallet='0x'+'a'.repeat(40),token='0x'+'b'.repeat(40),chains=['arbitrum','base','megaeth','polygon'].map(chain=>({chain,configured_treasury:wallet,token})),registry=chains.map(c=>({chain:c.chain,wallet,token,key:[c.chain,wallet,token].join('/'),symbol:'GNS',native_gns:true}));
const row=(day,units,usd)=>({day,observed_at:day+'T07:00:00Z',assets:Object.fromEntries(registry.map(r=>[r.key,{units,usd}]))});
ctx.fixture={observed_at:'2026-12-11T07:00:00Z',chains,wallet_tokens:registry.map(r=>({chain:r.chain,wallet,token})),aggregates:{treasury_composition_history:{schema:1,observed_at:'2026-12-11T07:00:00Z',registry,rows:[row('2026-12-10','1.000000000000000001','2'),row('2026-12-11','2','3')]}}};
assert.equal(run('treasuryCompositionRows(fixture).rows.length'),2);
assert.equal(run('let h=treasuryCompositionRows(fixture);treasuryCompositionGns(h.rows[0],h.registry)'),'4.000000000000000004');
assert.equal(run('treasuryCompositionValue(h.rows[1],h.registry,"usd")'),12);
assert.equal(run('treasuryCompositionValue({...h.rows[1],assets:{}},h.registry,"usd")'),null);
assert.equal(run('treasuryCompositionGns({...h.rows[1],assets:{}},h.registry)'),null);
assert.equal(run('treasuryCompositionRows({...fixture,wallet_tokens:fixture.wallet_tokens.slice(1)})'),null);
assert.match(run('data=fixture;treasuryCompositionPanel("30d")'),/Historical DAO wallet composition/);
assert.match(run('treasuryCompositionPanel("30d")'),/Direct DAO GNS balance/);
// Reuse existing daily USD accounting with a valid priced buy, unpriced buy and sale.
run('data={...fixture,vaults:[{chain:"arbitrum",asset:"0xaf88d065e77c8cc2239327c5edb3a432268e5831",asset_symbol:"USDC"}]} ');
ctx.trades=[{chain:'arbitrum',transaction:'0x'+'1'.repeat(64),day:'2026-12-09',side:'Buy',gns:'10',counter:{token:'0xaf88d065e77c8cc2239327c5edb3a432268e5831',units:'2'}},{chain:'arbitrum',transaction:'0x'+'2'.repeat(64),day:'2026-12-10',side:'Buy',gns:'10',counter:{token:'0xaf88d065e77c8cc2239327c5edb3a432268e5831',units:'4'}},{chain:'arbitrum',transaction:'0x'+'3'.repeat(64),day:'2026-12-11',side:'Sell',gns:'10',counter:{token:'0xaf88d065e77c8cc2239327c5edb3a432268e5831',units:'3'}}];
assert.equal(run('let marks=new Map([[JSON.stringify(["2026-12-09","arbitrum",trades[0].counter.token]),1],[JSON.stringify(["2026-12-11","arbitrum",trades[0].counter.token]),1]]);let cumulative=protocolGnsCumulativeUsd(trades,marks);cumulative.at(-1).buy'),2);
assert.equal(run('cumulative.at(-1).buyCount'),2);assert.equal(run('cumulative.at(-1).buyPriced'),1);assert.equal(run('cumulative.at(-1).sell'),3);
assert.equal(run('protocolGnsCumulativeUsd([trades[0],trades[0]],marks).length'),0);
console.log('Treasury composition: matching registry, exact GNS, missing marks and cumulative priced subset passed.');

assert.equal(run(`treasuryMovementResidual({status:"comparable_identified_marks",change_usd:10,components:{a:4,b:5}},[["A","a"],["B","b"]])`),1);assert.equal(run(`treasuryMovementResidual({status:"comparable_identified_marks",change_usd:10,components:{a:4}},[["A","a"],["B","b"]])`),null);
