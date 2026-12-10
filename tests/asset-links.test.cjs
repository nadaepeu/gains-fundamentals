const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),usd='0xfafddbb3fc7688494971a79cc65dca3ef82079e7',vault='0x46344456f130e9dcdea7f98cdb0e02fb9f4ab72d',oper='0x467fa8933ec756a52b84bdcdd538b581450ba91f',treasury='0x'+'1'.repeat(40),other='0x'+'2'.repeat(40),utc='2026-12-10T12:00:00Z',block_hash='0x'+'a'.repeat(64),block=10;
ctx.fixture={observed_at:utc,chains:[{chain:'megaeth',configured_treasury:treasury,block,block_hash,utc}],vaults:[{chain:'megaeth',contract:vault,asset:usd,vault:'gUSDm',block,block_hash,block_utc:utc,lp_claims:100,share_supply:80,price_usd:2,price_timestamp:Date.parse(utc)/1000,asset_decimals:18}],wallet_tokens:[],vault_holdings:[{chain:'megaeth',contract:vault,wallet:treasury,shares:40,underlying:50}],aggregates:{operating_wallet:{address:oper,chains:[{chain:'megaeth',address:oper,block,collected:true,tokens:[{token:usd,symbol:'USDm',amount:3,usd:3},{token:other,symbol:'DAI',amount:4,usd:4}]}]}}};
run('data=fixture;selectedChain="all"');
const html=run('operatingWalletPanel()');for(const [token,symbol] of [[usd,'USDm'],[other,'DAI']]){assert.ok(html.includes('https://mega.etherscan.io/address/'+token));assert.ok(html.includes('data-address="'+token+'"'));assert.ok(html.includes(symbol+' ↗'));}
assert.match(html,/Protocol-owned \(maintainer confirmation, 2026-12-10\)/);
assert.equal(run('maintainerOwnedUsdm("base",USDM_CONTRACT,OPERATING_ADDRESS)'),false);
assert.equal(run('maintainerOwnedUsdm("megaeth",fixture.aggregates.operating_wallet.chains[0].tokens[1].token,OPERATING_ADDRESS)'),false);
assert.equal(run('overviewVaultOwnership().usdmClaim'),100);
assert.match(run('overviewOwnershipPanel()'),/protocol claim/);
run('fixture.vault_holdings[0].wallet=fixture.aggregates.operating_wallet.address');assert.equal(run('overviewVaultOwnership().usdmClaim'),null);
assert.doesNotMatch(run('assetContractCell("unknown",USDM_CONTRACT,"USDm")'),/href=|copy-wallet-address/);
assert.doesNotMatch(src,/function compactContracts\(/);assert.doesNotMatch(src,/compactContracts\(/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2]));run('data=validate(snapshot)');assert.ok(run('overviewVaultOwnership().usdmClaim')>0);console.log('Snapshot gUSDm claim USD:',run('overviewVaultOwnership().usdmClaim'));}
console.log('Asset explorer links, direct copy buttons, exact-chain USDm ownership and claim isolation passed.');
