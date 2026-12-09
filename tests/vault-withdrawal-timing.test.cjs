const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#vaults'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
ctx.row={chain:'arbitrum',vault:'gGNS',live:{withdraw:'2',epoch:{epoch:7,start_timestamp:1796800000,requests_start_seconds:100,observed_requests:0,nominal_next_timestamp:1796900000}},group:{utc:'2026-12-09T00:00:00Z'}};
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('vaultWithdrawalTiming(row).target'),9);
assert.equal(run('vaultWithdrawalTiming(row).phase'),'No feed requests observed');
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Pending LP capital[\s\S]*?Not indexed/);
ctx.row.live.withdraw=null;assert.equal(run('vaultWithdrawalTiming(row).target'),null);
ctx.row.live.epoch.epoch=true;assert.equal(run('vaultWithdrawalTiming(row).epoch'),null);
ctx.row.live.epoch.observed_requests=null;assert.equal(run('vaultWithdrawalTiming(row).phase'),'Unknown');
console.log('Withdrawal timing, conditional unlock and unavailable queue tests passed.');

assert.ok(src.includes('vaultWithdrawalTimingPanel(liveVaultRows([ggnsVault]))'));
ctx.row.live.epoch={epoch:0,observed_requests:0};ctx.row.live.withdraw='0';assert.equal(run('vaultWithdrawalTiming(row).target'),0);
ctx.row.live.withdraw='-1';assert.equal(run('vaultWithdrawalTiming(row).target'),null);
