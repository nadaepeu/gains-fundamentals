const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/activity'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr=n=>'0x'+String(n).repeat(40),tx=n=>'0x'+n.toString(16).padStart(64,'0');
const [safe,other,token,router,other2]=[1,2,3,4,5].map(addr);
ctx.fixture={chains:[{chain:'base',configured_treasury:safe,token}],wallet_tokens:[{chain:'base',token,symbol:'GNS'}],aggregates:{},observed_at:'2026-12-11T07:00:00Z'};
const row=(day,i,to=other,extra={})=>({chain:'base',token,from:safe,to,raw:'1000000',decimals:6,scope:'Outflow',day,timestamp:Date.parse(day)/1000,transaction:tx(i),log_index:0,...extra});
ctx.rows=[row('2026-10-10',1),row('2026-11-10',2),row('2026-11-10',2,other,{log_index:1}),row('2026-10-10',3,other2),row('2026-10-10',4,router),row('2026-11-10',5,router,{scope:'Verified wallet exchange'}),row('2026-11-10',6,other2,{raw:'0'})];
run('data=fixture;selectedChain="all";globalThis.summary={verified:rows,value:r=>r.day.startsWith("2026-10")?2:null}');
assert.equal(run('recurringPaymentGroups(summary).length'),1);
assert.equal(run('recurringPaymentGroups(summary)[0].transactions'),2);
assert.equal(run('recurringPaymentGroups(summary)[0].months.length'),2);
assert.equal(run('recurringPaymentGroups(summary)[0].units'),'3.000000');
const html=run('compensationReviewPanel(summary,"all")');
assert.match(html,/1,000,000 GNS/);assert.match(html,/16\.33%/);assert.match(html,/not personal take-home pay/);assert.match(html,/Monthly payment evidence \(2 rows\)/);assert.match(html,/partial/);assert.match(html,/No verified payment total for Seb/);
assert.equal(run('protocolFlowDrills.size'),3);assert.equal(run('[...protocolFlowDrills.values()].filter(r=>r.period==="2026-11")[0].rows.length'),2);
ctx.archive=JSON.parse(fs.readFileSync(require('node:path').join(__dirname,'../governance_daily.json'),'utf8'));
if(process.argv[2]){ctx.snapshot=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));run('data=snapshot;selectedChain="all"');console.log('Real archive recurrence:',run('JSON.stringify(recurringPaymentGroups(protocolFlowSummary(archive,protocolFlowRows(archive))).map(g=>({months:g.months.length,transactions:g.transactions,priced:g.priced})))'));console.log('Real snapshot day mint:',run('JSON.stringify({mint:mintStatWindow("1d").mint,burn:mintStatWindow("1d").burn,grossMint:mintStatWindow("1d").global?.gross_mint,grossBurn:mintStatWindow("1d").global?.gross_burn})'));assert.doesNotMatch(run('circulatingSupplyHistoryPanel("all")'),/&lt;span class=&quot;metric-change/);}
console.log('Compensation disclosures, recurrence, zero and exchange exclusions, exact totals and monthly drill-down passed.');
