const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),treasury='0x'+'1'.repeat(40),op='0x467fa8933ec756a52b84bdcdd538b581450ba91f',ape='0x34f4911911a0883856e8d15e99fda2d8e0fdbf60',wape='0x48b62137edfa95a428d35c09e44256a739f6b557';
ctx.fixture={chains:['arbitrum','base','polygon','megaeth'].map(chain=>({chain,configured_treasury:'https://example.invalid/address/'+treasury})),aggregates:{operating_wallet:{address:op,chains:['arbitrum','base','polygon','megaeth'].map(chain=>({chain,address:op,collected:true}))}}};
run('data=fixture');assert.equal(run('protocolWalletDirectoryRows().length'),10);
assert.equal(run('protocolWalletGroups().length'),4);assert.equal(run('protocolWalletGroups()[0].networks.length'),4);
const html=run('protocolWalletDirectory()');assert.equal((html.match(/class="copy-wallet-address"/g)||[]).length,4);assert.equal((html.match(/class="protocol-wallet-network-link"/g)||[]).length,10);assert.match(html,/Protocol wallets/);assert.doesNotMatch(html,/Confirmed role|Balance observed; role unverified|Configured treasury/);assert.equal(run('protocolWalletDirectoryRows().find(r=>r.chain==="arbitrum"&&r.roles.includes("Operating wallet")).evidence[0]'),"Confirmed role");assert.match(html,/Provisional attribution/);assert.match(html,/Pending confirmation/);assert.match(html,/0x1b10bb2958a3dfeca6f16919dba47f5bf4a2e2ea/);assert.match(html,new RegExp('https://apescan.io/address/'+ape));assert.match(html,new RegExp('data-address="'+treasury+'"'));assert.match(html,new RegExp('https://basescan.org/address/'+op));assert.match(html,/#sources\/wallets/);
ctx.fixture.chains.push(ctx.fixture.chains[0]);ctx.fixture.aggregates.operating_wallet.chains.push({chain:'base',address:treasury,collected:true});assert.equal(run('protocolWalletDirectoryRows().length'),10);
ctx.fixture.chains.push({chain:'invalid',configured_treasury:treasury});assert.equal(run('protocolWalletDirectoryRows().length'),10);
ctx.fixture.chains[0].configured_treasury=op;const overlap=run('protocolWalletDirectoryRows().find(r=>r.chain==="arbitrum"&&r.address===fixture.aggregates.operating_wallet.address)');assert.equal(overlap.roles.length,2);
const pin={inventory_status:'fresh_complete',block:123,block_hash:'0x'+'1'.repeat(64),token:'0xe31c676d8235437597581b44c1c4f8a30e90b38a',timestamp:1796904000};
ctx.au={apechain:pin,valuation:{price_usd:0.2,price_timestamp:pin.timestamp},ape_safe:{...pin,address:ape,status:'safe_interface_observed',threshold:1,owners:[treasury],native_ape:'0',wrapped_ape:{token:wape,decimals:18,amount:'12.34'}}};
assert.equal(run('apeGnsMarked(au,au.apechain.token,"10")'),'$2');assert.equal(run('apeGnsMarked(au,au.ape_safe.wrapped_ape.token,"10")'),'—');assert.equal(run('apeGnsMarked(au,au.apechain.token,null)'),'—');assert.match(run('apeSafeDetails(au)'),/12\.34/);assert.match(run('apeSafeDetails(au)'),/Wrapped APE/);
ctx.au.valuation.price_timestamp=pin.timestamp-7201;assert.equal(run('apeGnsMarked(au,au.apechain.token,"10")'),'—');ctx.au.ape_safe.block=122;assert.doesNotMatch(run('apeSafeDetails(au)'),/12\.34/);ctx.au.ape_safe.block=123;ctx.au.ape_safe.wrapped_ape.decimals=6;assert.doesNotMatch(run('apeSafeDetails(au)'),/12\.34/);
assert.match(src,/researchDetails\('overview\/wallet-directory','Protocol wallets & registry',\(\)=>protocolWalletDirectory\(\)\)/);
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2]));run('data=validate(snapshot)');assert.equal(run('protocolWalletDirectoryRows().length'),10);assert.match(run('protocolWalletDirectory()'),/0xc07eed/);console.log('Uploaded snapshot: 10 network-specific wallet entries.');}
console.log('Overview wallet directory, direct explorer and copy controls, deduplication, provisional roles, WAPE and time-aligned GNS marks passed.');

// The production rendering pipeline must not turn these links into alias buttons.
const links=Array.from(html.matchAll(/<a class="protocol-wallet-network-link" href="([^"]+)"[^>]*>([^<]+)<\/a>/g));
assert.equal(links.length,10);assert.ok(links.every(m=>!m[2].includes('↗')));
assert.ok(links.some(m=>m[1]==='https://arbiscan.io/address/'+op&&m[2]==='Arbitrum'));
ctx.directLink={href:'https://arbiscan.io/address/'+op,classList:{contains:c=>c==='protocol-wallet-network-link'},closest:()=>null,outerHTML:'unchanged'};
ctx.normalLink={...ctx.directLink,classList:{contains:()=>false}};
ctx.root={querySelectorAll:()=>[ctx.directLink,ctx.normalLink]};
run('applyWalletAliases(root)');assert.equal(ctx.directLink.outerHTML,'unchanged');assert.match(ctx.normalLink.outerHTML,/wallet-alias/);
