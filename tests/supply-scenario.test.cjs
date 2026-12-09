const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({});
vm.runInContext(src.slice(src.indexOf('function redactIpText('),src.indexOf('const fmt='))+src.slice(src.indexOf('function historicalLegacyScenario('),src.indexOf('const supplyGap=')),ctx);
for(const [row,want] of [[{effective_supply:100,legacy_gns_equivalent:20},120],[{effective_supply:100,legacy_gns_equivalent:null},null],[{effective_supply:100,legacy_gns_equivalent:0},100],[{effective_supply:100,legacy_gns_equivalent:-1},null]]) {ctx.row=row;assert.equal(vm.runInContext('historicalLegacyScenario(row)',ctx),want);}
console.log('Legacy supply scenario tests passed');
