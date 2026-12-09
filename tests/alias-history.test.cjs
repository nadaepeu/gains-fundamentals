const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
const address='0x'+'1'.repeat(40),t='2026-12-09T08:00:00Z',t2='2026-12-08T08:00:00Z';
const role={chain:'base',address,alias:'Owner <test>',first_observed:t2,observed_in_latest:true,source:'getter'};
const compact={encoding:'role-dictionary-v1',roles:[role],snapshots:[{observed_at:t,last_observed:t,role_ids:[0]},{observed_at:t2,role_ids:[]}]};
ctx.wallet={chain:'base',address};ctx.h={snapshot_count:2,timeline_compact:compact};
const legacy=[{observed_at:t,roles:[{...role,last_observed:t}]},{observed_at:t2,roles:[]}];
assert.deepEqual(JSON.parse(run('JSON.stringify(decodeAliasTimeline(h))')),legacy);
const markup=run('aliasRoleTimeline(wallet,h)');assert.match(markup,/Owner &lt;test&gt;/);assert.match(markup,/None observed/);
ctx.h={snapshot_count:2,timeline:legacy};assert.equal(run('aliasRoleTimeline(wallet,h)'),markup);
for(const bad of [{...compact,encoding:'unknown'},{...compact,snapshots:[{observed_at:t,role_ids:[2]}]},{...compact,snapshots:[{observed_at:t,role_ids:[-1]}]}]){
 ctx.h={timeline_compact:bad};assert.equal(run('decodeAliasTimeline(h)'),null);assert.match(run('aliasRoleTimeline(wallet,h)'),/unavailable/);assert.doesNotMatch(run('aliasRoleTimeline(wallet,h)'),/None observed/);
}
console.log('Alias history: compact/legacy parity, empty snapshot preservation, escaped role labels and invalid-reference rejection passed.');
