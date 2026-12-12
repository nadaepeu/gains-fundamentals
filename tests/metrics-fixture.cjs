// Exercise the real browser reconstruction code against local publication files.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {webcrypto} = require('node:crypto');
async function readMetricsFixture(dir = path.join(__dirname, '..')) {
  const publication=require('../scripts/public-data.cjs').openPublication(dir);
  const src = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
  const ctx = vm.createContext({console, TextEncoder, crypto: webcrypto,
    document:{addEventListener(){}}, window:{addEventListener(){}},
    location:{hash:'#overview'}, readFile:name => publication.logical(name).toString('utf8')});
  vm.runInContext(src.slice(0, src.indexOf("$('update').onclick=")),ctx);
  return JSON.parse(await vm.runInContext('freshText=async name=>readFile(name);readCompleteMetrics()',ctx));
}
module.exports = {readMetricsFixture};
