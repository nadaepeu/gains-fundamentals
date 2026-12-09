const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),a='0x'+'1'.repeat(40),g='0x'+'2'.repeat(40),q='0x'+'3'.repeat(40);
const r={chain:'base',address:a,token:g,pool_tokens:[g,q],category:'dex',venue:'unsupported',status:'balance_read',block:123,block_hash:'hash',timestamp:1000,balance_gns:'100'};
const c={chain:'base',address:a,gns_token:g,quote_token:q,quote_currency:'WETH',block:123,block_hash:'hash',timestamp:1000,status:'balance_read',contract_balance_quote:'2',quote_price_usd:'1500',quote_price_timestamp:1000};
ctx.r=r;ctx.c=c;run('data={chains:[{chain:"base",block:123,block_hash:"hash"}],aggregates:{gns_distribution:{rows:[r],dex_custody:{rows:[c]}}}};selectedChain="all"');
let x=run('dexCustodyCoverage(dexPoolProfiles(),{reference:.2,pools:[]})');assert.equal(x.quoteReads,1);assert.equal(x.known,3020);assert.equal(x.assets[0].symbol,'WETH');assert.equal(x.excludedCount,1);assert.equal(x.rows[0].quoteSource,'Independent custody');
for(const change of [{block:124},{block_hash:'other'},{quote_token:g},{gns_token:q},{timestamp:999},{contract_balance_quote:'-1'},{status:'balance_unavailable'}]){ctx.change=change;run('data.aggregates.gns_distribution.dex_custody.rows=[{...c,...change}]');x=run('dexCustodyCoverage(dexPoolProfiles(),{reference:.2,pools:[]})');assert.equal(x.quoteReads,0);assert.equal(x.known,20);}
run('data.aggregates.gns_distribution.dex_custody.rows=[{...c,quote_price_timestamp:999999}]');x=run('dexCustodyCoverage(dexPoolProfiles(),{reference:.2,pools:[]})');assert.equal(x.quoteReads,1);assert.equal(x.quoteUsd,null);assert.equal(x.known,20);assert.equal(x.unpricedQuoteReads,1);
run('data.aggregates.gns_distribution.dex_custody.rows=[c,c]');x=run('dexCustodyCoverage(dexPoolProfiles(),{reference:.2,pools:[]})');assert.equal(x.quoteReads,1);assert.equal(x.known,3020);
console.log('Independent custody: same pin, verified token membership, no double count, missing marks and older profile compatibility.');
