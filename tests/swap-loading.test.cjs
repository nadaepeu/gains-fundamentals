const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'app.js'),'utf8'),publication=require('../scripts/public-data.cjs').openPublication(root),loads=[];
const ctx=vm.createContext({console,TextEncoder,AbortSignal,URL,crypto:webcrypto,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/swaps'},fetch:async url=>{const file=url.split('?')[0];loads.push(file);return {ok:true,text:async()=>file==='publication.json'?JSON.stringify(publication.manifest):publication.logical(file).toString('utf8')};}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
 await run('readPublicationManifest()');
 run('restoreViewHash();render=()=>{};dailyGovernance={archive_month:"2026-01",events:[{sentinel:true}]};const operational=dailyGovernance;');
 assert.equal(run('routeNeedsArchive("treasury")'),false);
 assert.equal(run('routeNeedsSwaps("treasury")'),true);
 loads.length=0;assert.equal(await run('loadRecentSwapArchive()'),true);
 const parent=JSON.parse(publication.logical('governance_daily.json'));
 const wanted=(parent.archive_parts||[]).filter(p=>['daily','wallet_exchange_candidates'].includes(p.field));
 assert.deepEqual(loads,['governance_daily.json',...wanted.map(p=>p.file)]);
 assert.equal(run('dailyGovernance===operational'),true);
 assert.equal(run('recentSwapReport()===swapRecentArchive'),true);
 assert.equal(run('Object.hasOwn(swapRecentArchive,"events")'),false);
 const scoped=JSON.parse(run('JSON.stringify(swapRecentArchive)'));
 for(const field of ['daily','wallet_exchange_candidates']){
   const expected=(parent.archive_parts||[]).some(p=>p.field===field)?wanted.filter(p=>p.field===field).flatMap(p=>JSON.parse(publication.logical(p.file)).rows):parent[field];
   assert.deepEqual(scoped[field],expected);
 }
 // Verify that unchanged publications reuse checksum-verified data and that a
 // full operational archive is never overwritten by the narrow report.
 loads.length=0;assert.equal(await run('loadRecentSwapArchive(true)'),false);assert.deepEqual(loads,[]);
 const month=parent.archive_months?.find(m=>/^\d{4}-\d{2}$/.test(m));
 if(month){ctx.month=month;run('swapRecentMonth=month');loads.length=0;assert.equal(await run('loadRecentSwapArchive()'),true);
   const name=`governance-${month}.json`,mp=JSON.parse(publication.logical(name));
   assert.deepEqual(loads,[name,...(mp.archive_parts||[]).filter(p=>['daily','wallet_exchange_candidates'].includes(p.field)).map(p=>p.file)]);
   assert.equal(run('swapRecentArchive.archive_month'),month);
   assert.equal(run('dailyGovernance===operational'),true);
 }
 // An unsuccessful or superseded request cannot destroy accepted swap evidence.
 run('const saved=swapRecentArchive;const realRead=readGovernanceArchive;readGovernanceArchive=async()=>{throw Error("offline")};');
 await run('loadRecentSwapArchive()');assert.equal(run('swapRecentArchive===saved'),true);assert.match(run('swapRecentMessage'),/retained/);
 run('readGovernanceArchive=realRead;treasuryView="activity"');assert.equal(run('routeNeedsArchive("treasury")'),true);assert.equal(run('routeNeedsSwaps("treasury")'),false);
 run('treasuryView="swaps";swapHistoryMode="all"');assert.equal(run('routeNeedsSwaps("treasury")'),false);
 // No auto-application while auto-refresh is off.
 run('swapHistoryMode="recent";swapRecentMonth="recent";autoRefresh=false;');await run('loadRecentSwapArchive(true,true)');assert.equal(run('swapRecentArchive===saved'),true);
 console.log('Swap archive projection, exact data equivalence, cache reuse, monthly loading, route separation and failure retention passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
