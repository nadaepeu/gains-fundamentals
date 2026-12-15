const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const code=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#timelocks'}});
vm.runInContext(code.slice(0,code.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('vaultTransferPreviewNote([{chain:"base",rows:[{}],omitted:19,retained_count:20}])'),'');
assert.match(run('vaultTransferPreviewNote([{chain:"base",rows:Array(100).fill({}),omitted:1253,retained_count:1353,public_preview:{schema:1,limit:100}}])'),/newest 100 of 1,353 indexed transfers.*daily aggregates and reconciliation are not restricted/);
assert.equal(run('vaultTransferPreviewNote([{chain:"base",rows:[{}],omitted:19,retained_count:21,public_preview:{schema:1,limit:100}}])'),'');
assert.equal(run('vaultTransferPreviewNote([{chain:"base",rows:[{}],omitted:19,retained_count:20,public_preview:{schema:1,limit:0}}])'),'');
console.log('Governance preview scope and legacy compatibility passed.');
