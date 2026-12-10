const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('usd(0)'),'$0');assert.equal(run('usd(null)'),'—');assert.equal(run('usd(-0.00048)'),'−$0.00048');assert.equal(run('usd(1e-12)'),'$1.00e-12');assert.equal(run('usd(1234.567)'),'$1,234.57');
assert.equal(run('fmt(-0)'),'0');assert.equal(run('fmt(2.123456,4)'),'2.1235');assert.equal(run('fmt(2.123456,2)'),'2.12');
const sort=s=>{ctx.raw=s;return run('sortValue({childNodes:[{nodeType:3,textContent:raw}],querySelector(){return null;}})');};
for(const [label,n] of [['1.00e-12',1e-12],['−$1.00e-12',-1e-12],['2.4e-9 GNS',2.4e-9],['1.23K',1230],['0',0]]){assert.equal(sort(label).type,0);assert.equal(sort(label).value,n);}
assert.equal(sort('—'),null);assert.equal(sort('invalid').type,1); // unknown text is not numeric
const html=run('dollarKpi("Fee bound","1234.567890123")');assert.match(html,/title="1234\.567890123 USD"/);assert.match(html,/>\$1\.23K</);assert.doesNotMatch(html,/&lt;span/);assert.match(run('dollarKpi("Fee bound",null)'),/>—</);
assert.doesNotMatch(src,/kpi\('[^']+',vaultDollar\(/);
console.log('Financial formatters: small USD amounts, zero, scientific notation sorting and plain-text dollar KPIs passed.');
