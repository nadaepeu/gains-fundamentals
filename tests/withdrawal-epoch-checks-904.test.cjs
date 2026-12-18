const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#sources/performance'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
run(`var evidence904={current_epoch:7,redemption_checked_keys:2,redemption_failed_keys:1,
epoch_state_checks:[{unlock_epoch:'7',checked:3,failed:0,positive:3},{unlock_epoch:'8',checked:0,failed:1,positive:0}],
current_redemption_checks:{zero_limit:1,reduced_limit:1,checked_limit_shares:'0.25'}};
var row904={live:{recentWithdrawals:evidence904}};
var queue904={checked:3,failed:1,rows:[{epoch:7,sharesRaw:'3'}]};
var read904=()=>withdrawalEpochChecks(row904,queue904)`);
assert.equal(run('read904().limits.checked_limit_shares'),'0.25');
assert.match(run('withdrawalEpochChecksPanel(row904,queue904)'),/Read failed/);
run("evidence904.current_redemption_checks.checked_limit_shares='3.01'");
assert.equal(run('read904().limits'),null);
run("evidence904.epoch_state_checks[1].failed=0");
assert.equal(run('read904()'),null);
