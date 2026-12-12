const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#vaults'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr='0x'+'1'.repeat(40),asset='0x'+'2'.repeat(40),v={chain:'arbitrum',vault:'gDAI',contract:'https://arbiscan.io/address/'+addr,asset,share_decimals:18,asset_decimals:18},p={...v,chain:'polygon',contract:'https://polygonscan.com/address/'+addr};
ctx.snapshot={vaults:[v,p],aggregates:{address_aliases:{rows:[{chain:'arbitrum',address:addr,alias:'gDAI Vault'},{chain:'polygon',address:addr,alias:'gDAI Vault'}]}},observed_at:'2026-12-09T13:30:00Z'};
run('data=snapshot;selectedChain="all"');
for(const c of ['Arbitrum','Polygon']){const i=c==='Arbitrum'?0:1;assert.match(run(`vaultLink(data.vaults[${i}])`),new RegExp(c+' / gDAI ↗<'));assert.match(run(`aliasButton(aliasRows()[${i}])`),new RegExp(c+' / gDAI<'));}
assert.equal(run('aliasRows()[0].alias'),'gDAI Vault');
assert.equal(run('aliasDisplayName({chain:"base",address:aliasRows()[0].address,alias:"Other Vault"})'),'Other Vault');
// Mirror Element.closest(): normal links have no protected asset-contract ancestor.
ctx.fake={href:v.contract,outerHTML:'',closest:()=>null};run('applyWalletAliases({querySelectorAll:()=>[fake]})');assert.match(ctx.fake.outerHTML,/Arbitrum \/ gDAI</);assert.doesNotMatch(ctx.fake.outerHTML,/gDAI Vault/);
// Known vault addresses inside asset-contract cells must retain their explorer links.
ctx.protectedLink={href:v.contract,outerHTML:'<a>Asset contract</a>',closest:selector=>selector==='.flow-asset-contract'?{}:null};
run('applyWalletAliases({querySelectorAll:()=>[protectedLink]})');assert.equal(ctx.protectedLink.outerHTML,'<a>Asset contract</a>');
const key='arbitrum/'+addr+'/'+asset,mark=(hour,block,share)=>({block,block_hash:'0x'+block.toString(16).padStart(64,'0'),block_utc:hour,assets_per_share:share,share_decimals:18,asset_decimals:18}),entry=(h,m)=>({hour:h,vaults:{[key]:m}}),h=n=>`2026-12-09T${String(n).padStart(2,'0')}:00:00Z`;
ctx.rows=[entry(h(8),mark(h(8),8,1)),entry(h(9),mark(h(9),9,1.01)),entry(h(11),mark(h(11),11,1.02)),entry(h(12),{...mark(h(12),12,1.03),asset_decimals:6}),entry(h(13),mark('2026-12-09T12:59:00Z',13,1.04))];
let result=run('vaultHourlyShareSeries(data.vaults[0],"24h",rows,data.observed_at)');assert.equal(result.length,3);assert.equal(result[0].return_pct,null);assert.ok(Math.abs(result[1].return_pct-1)<1e-8);assert.equal(result[2].return_pct,null);
ctx.rows.push(entry(h(9),mark(h(9),10,1.015)));assert.equal(run('vaultHourlyShareSeries(data.vaults[0],"24h",rows,data.observed_at).length'),2);
assert.equal(run('vaultHourlyShareSeries(data.vaults[1],"24h",rows,data.observed_at).length'),0);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=validate(snapshot);selectedChain="all";vaultSharePeriod="7d-hourly"');let html=run('vaultShareHistoryPanel()');assert.match(html,/hourly share return/);let summary=run('data.vaults.map(v=>({network:v.chain,vault:v.vault,observations:vaultHourlyShareSeries(v,"7d-hourly").length,returns:vaultHourlyShareSeries(v,"7d-hourly").filter(r=>r.return_pct!==null).length}))');assert.ok(summary.every(r=>r.observations>0));console.log(JSON.stringify(summary));html=run('pendingVaultRemovalPanel()');assert.match(html,/Arbitrum \/ gDAI/);assert.match(html,/Polygon \/ gDAI/);}
console.log('Vault display identity, alias rendering, hourly gaps, conflicts and pin checks passed.');

assert.equal(run(`vaultYieldAvailability([],"7d").available`),0);assert.equal(run(`vaultYieldAvailability(data.vaults,"7d").unavailable`),run("data.vaults.length"));
