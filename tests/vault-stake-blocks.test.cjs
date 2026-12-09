const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#vaults'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
ctx.rows=[{chain:'arbitrum',vault:'gGNS',asset_symbol:'GNS',lp_claims:0,cash:12,price:2,live:{shareSupply:null,share:1},group:null}];
let html=vm.runInContext('vaultStakeBlocks(rows)',ctx);assert.match(html,/LP collateral claims[\s\S]*?0 GNS/);assert.match(html,/Physical collateral[\s\S]*?12 GNS/);assert.match(html,/Share-token supply[\s\S]*?—/);assert.match(html,/original deposited principal is not measured/);
ctx.rows[0].live.shareSupply=0;html=vm.runInContext('vaultStakeBlocks(rows)',ctx);assert.match(html,/Share-token supply[\s\S]*?0 gGNS/);
ctx.rows[0].lp_claims=null;html=vm.runInContext('vaultStakeBlocks(rows)',ctx);assert.match(html,/LP collateral claims[\s\S]*?—/);
console.log('Vault capital blocks distinguish zero, missing, cash and shares.');
