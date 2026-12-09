const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#vaults'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
ctx.row={chain:'arbitrum',vault:'gGNS',live:{withdraw:'2',epoch:{epoch:7,start_timestamp:1796800000,requests_start_seconds:100,observed_requests:0,nominal_next_timestamp:1796900000}},group:{utc:'2026-12-09T00:00:00Z'}};
const run=s=>vm.runInContext(s,ctx);
assert.equal(run('vaultWithdrawalTiming(row).target'),9);
assert.equal(run('vaultWithdrawalTiming(row).phase'),'No feed requests observed');
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Pending LP capital[\s\S]*?Full queue not indexed/);
ctx.row.live.withdraw=null;assert.equal(run('vaultWithdrawalTiming(row).target'),null);
ctx.row.live.epoch.epoch=true;assert.equal(run('vaultWithdrawalTiming(row).epoch'),null);
ctx.row.live.epoch.observed_requests=null;assert.equal(run('vaultWithdrawalTiming(row).phase'),'Unknown');
console.log('Withdrawal timing, conditional unlock and unavailable queue tests passed.');

assert.ok(src.includes('vaultWithdrawalTimingPanel(liveVaultRows([ggnsVault]))'));
ctx.row.live.epoch={epoch:0,observed_requests:0};ctx.row.live.withdraw='0';assert.equal(run('vaultWithdrawalTiming(row).target'),0);
ctx.row.live.withdraw='-1';assert.equal(run('vaultWithdrawalTiming(row).target'),null);
ctx.row.group.block=20;ctx.row.live.epoch={epoch:7};ctx.row.live.recentWithdrawals={status:'partial_recent_candidates',current_epoch:7,to_block:20,from_block:0,rows:[{unlock_epoch:'9',shares:'4',collateral:'3'}],checked_keys:1,failed_keys:0};
assert.equal(run('recentWithdrawalSummary(row).collateral'),3);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Discovered collateral/);
ctx.row.live.recentWithdrawals.rows=[];assert.equal(run('recentWithdrawalSummary(row).collateral'),null);
ctx.row.live.recentWithdrawals.rows=[{unlock_epoch:'9',shares:'4',collateral:null}];assert.equal(run('recentWithdrawalSummary(row).collateral'),null);

ctx.row.live.recentWithdrawals.rows=[{unlock_epoch:'7',shares:'4',collateral:'3'},{unlock_epoch:'9',shares:'2',collateral:'1'}];
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Current unlock epoch; redemption not verified/);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Future unlock epoch/);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/width:50%/);
ctx.row.live.recentWithdrawals.to_block=19;assert.equal(run('recentWithdrawalSummary(row)'),null);

ctx.row.group.block=20;ctx.row.live.recentWithdrawals.to_block=20;
ctx.row.live.epoch={epoch:7,start_timestamp:1796800000,nominal_next_timestamp:1796900000};
ctx.row.live.recentWithdrawals.retained_candidate_count=5;
ctx.row.live.recentWithdrawals.recent_scan_ok=false;
assert.equal(run('withdrawalEpochEstimate(row,9)'),1797000000);
assert.equal(run('withdrawalEpochEstimate(row,7)'),null);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Estimated unlock/);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/5 retained candidate keys/);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Recent event scan failed/);
ctx.row.live.epoch.nominal_next_timestamp=1796799999;
assert.equal(run('withdrawalEpochEstimate(row,9)'),null);

ctx.row.lp_claims='20';
assert.equal(run('discoveredWithdrawalShare(row,recentWithdrawalSummary(row))'),20);
assert.match(run('vaultWithdrawalTimingPanel([row])'),/Discovered share of LP claims/);
ctx.row.lp_claims='3';assert.equal(run('discoveredWithdrawalShare(row,recentWithdrawalSummary(row))'),null);
ctx.row.lp_claims='0';assert.equal(run('discoveredWithdrawalShare(row,recentWithdrawalSummary(row))'),null);
