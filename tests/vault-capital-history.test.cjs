const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#vaults'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const contract='0x'+'1'.repeat(40),asset='0x'+'2'.repeat(40),key='base/'+contract+'/'+asset,hash='0x'+'a'.repeat(64);
ctx.v={chain:'base',contract,asset,asset_decimals:6,asset_symbol:'USDC',vault:'gUSDC'};
const mark=(day,block,claims,cash,extras={})=>({block_utc:day+'T12:15:00Z',block,block_hash:hash,asset_decimals:6,lp_claims_units:claims,cash_units:cash,...extras});
const row=(day,m)=>({day,vaults:{[key]:m}});
ctx.history={daily:[row('2026-12-01',mark('2026-12-01',1,'10','20')),row('2026-12-03',mark('2026-12-03',3,'0','18')),row('2026-12-04',mark('2026-12-04',4,null,'22')),row('2026-12-05',mark('2026-12-05',5,'15','25',{asset_decimals:18})),row('2026-12-06',mark('2026-12-06',6,'17','25')),row('2026-12-06',mark('2026-12-06',6,'18','25')),row('2026-12-07',mark('2026-12-07',7,'19','25')),row('2026-12-08',mark('2026-12-08',8,'20','25'))]};
const run=s=>vm.runInContext(s,ctx), series=(period='7d')=>JSON.parse(run(`JSON.stringify(vaultCapitalSeries(v,'${period}',history,'2026-12-07T13:00:00Z'))`));
assert.deepEqual(series().map(r=>[r.day.slice(0,10),r.claims,r.cash]),[['2026-12-01',10,20],['2026-12-03',0,18],['2026-12-04',null,22],['2026-12-07',19,25]]);
Object.assign(ctx.v,{block_utc:'2026-12-07T12:15:00Z',block:7,block_hash:hash,lp_claims:'19',cash:null});
assert.equal(series().at(-1).cash,25); // Exact-pin enrichment preserves valid historical field.
ctx.v.lp_claims='99';assert.equal(series().at(-1).day.slice(0,10),'2026-12-04'); // Conflicting same pin excluded.
ctx.v.lp_claims='19';ctx.history.hourly=[{hour:'2026-12-07T12:00:00Z',vaults:{[key]:mark('2026-12-07',7,'19','25')}}];
assert.equal(series('24h').length,1);assert.equal(series('24h')[0].claims,19);
ctx.snapshot={observed_at:'2026-12-07T13:00:00Z',aggregates:{vault_coverage_history:ctx.history}};
// Validated capital history: use only the same pinned native amounts.
ctx.v.accounting={status:'formula_matched',capital_basis_units:'40'};
ctx.history.daily=[row('2026-12-01',mark('2026-12-01',1,'10','20',{reward_capital_basis_units:'40'})),row('2026-12-02',mark('2026-12-02',2,'10','0',{reward_capital_basis_units:'20'})),row('2026-12-03',mark('2026-12-03',3,'10','20',{reward_capital_basis_units:'0'})),row('2026-12-04',mark('2026-12-04',4,'10','20')),row('2026-12-05',mark('2026-12-05',5,'10','20',{reward_capital_basis_units:'40',asset_decimals:18})),row('2026-12-06',mark('2026-12-06',6,'10','20',{reward_capital_basis_units:'40'})),row('2026-12-06',mark('2026-12-06',6,'10','20',{reward_capital_basis_units:'50'})),row('2026-12-07',mark('2026-12-07',7,'19','25',{reward_capital_basis_units:'40'}))];
ctx.history.hourly=[{hour:'2026-12-07T12:00:00Z',vaults:{[key]:mark('2026-12-07',7,'19','25',{reward_capital_basis_units:'40'})}}];
ctx.snapshot.vaults=[ctx.v];run('data=snapshot');
const coverage=period=>JSON.parse(run(`JSON.stringify(currentCoverageSeries(v,'${period}','capital'))`));
assert.deepEqual(coverage('30d').map(r=>[r.day.slice(0,10),r.value]),[['2026-12-01',50],['2026-12-02',0],['2026-12-07',62.5]]);
assert.equal(series('30d').find(r=>r.day.startsWith('2026-12-03')).capital,null);
assert.equal(coverage('7d').length,1);assert.equal(coverage('24h')[0].value,62.5);
ctx.v.accounting.capital_basis_units='41';assert.equal(coverage('7d').length,0); // conflicting same-block capital
ctx.v.accounting={status:'formula_mismatch',capital_basis_units:'41'};assert.equal(coverage('7d')[0].value,62.5);
ctx.history.hourly=[];assert.equal(coverage('7d').length,0); // no legacy or mismatched formula substitute
ctx.v.accounting={status:'formula_matched',capital_basis_units:'40'};ctx.v.cash='25';assert.equal(coverage('7d')[0].value,62.5);
const paired=()=>JSON.parse(run(`JSON.stringify(vaultPairedCashCoverageSeries(v,'30d'))`));
assert.equal(paired()[0].gap,150);assert.equal(paired()[0].masked,true);assert.equal(paired()[1].gap,0);assert.equal(paired()[1].masked,false);
ctx.history.daily.push(row('2026-12-03',mark('2026-12-03',4,'40','20',{block_utc:'2026-12-03T13:15:00Z',reward_capital_basis_units:'10'})));
assert.equal(paired()[2].gap,-150);assert.equal(paired()[2].masked,false);
ctx.snapshot.vaults.push({...ctx.v});assert.equal(paired().length,0);ctx.snapshot.vaults.pop();
const pairHtml=run(`vaultPairedCashCoveragePanel(v,'30d')`);assert.match(pairHtml,/4 \/ 30 paired buckets/);assert.match(pairHtml,/percentage points/);assert.match(pairHtml,/Cash coverage basis difference/);
const html=run('data=snapshot;vaultCapitalPeriod="7d";vaultCapitalHistoryPanel([v],true)');
assert.match(html,/Staked vault capital history/);assert.match(html,/Staked collateral/);assert.match(html,/Physical backing history/);assert.match(html,/Validated reward-inclusive capital history/);assert.match(html,/USDC/);assert.doesNotMatch(html,/Logarithmic|100%/);
console.log('Native capital history: exact pin, missing vs zero, conflicts, future dates, hourly and daily, linear charts passed.');

assert.equal(run(`vaultCoverageComparison([{value:100},{value:102}],30).delta`),2);assert.equal(run(`vaultCoverageComparison([{value:100}],30).delta`),null);assert.equal(run(`vaultCoverageComparison([],30).observed`),0);
