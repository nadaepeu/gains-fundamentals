const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8'),ctx=vm.createContext({console,URL,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#treasury/activity'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx),addr=n=>'0x'+String(n).repeat(40),tx='0x'+'a'.repeat(64),ts=1796688000;
const [safe,vault,diamond,token,other]=[1,2,3,4,5].map(addr),day=new Date(ts*1000).toISOString().slice(0,10);
ctx.fixture={chains:[{chain:'base',configured_treasury:safe,diamond,token}],vaults:[{chain:'base',vault:'gGNS',contract:vault,asset:token}],wallet_tokens:[],aggregates:{}};
const event=(from,to,idx,more={})=>({kind:'transfer',chain:'base',from,to,token,raw:'1000000',decimals:6,transaction:tx,log_index:idx,timestamp:ts,day,...more});
ctx.report={daily:[],intervals:[],events:[event(vault,other,1,{wallet:vault,role:'protocol_contract',source_label:'Vault: gGNS'}),event(vault,safe,2,{wallet:safe,role:'treasury'}),event(vault,safe,2,{wallet:vault,role:'protocol_contract'}),event(safe,other,3,{wallet:safe,role:'treasury'}),event(diamond,addr(0),4),event(other,safe,5),event(safe,safe,6),event(safe,other,7),event(safe,other,7,{raw:'999'}),event(safe,other,8,{day:'2026-01-01'}),event(safe,other,9,{kind:'claim'})]};
run('data=fixture;selectedChain="all"');
assert.equal(run('protocolFlowRows(report).length'),5);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Outflow").length'),1);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Within tracked addresses").length'),1);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Mint / burn / sink").length'),1);
assert.equal(run('protocolFlowRows(report,"polygon").length'),0);
assert.match(run('protocolFlowPanel(report,protocolFlowRows(report))'),/External collateral flows/);
assert.match(run('dailyGovernance=report;dailyMovementPanel("treasury")'),/External collateral flows/);
assert.doesNotMatch(run('dailyMovementPanel("staking")'),/External collateral flows/);
assert.equal(run('protocolFlowRows(report).filter(r=>r.scope==="Inflow").length'),1);
assert.equal(run('String(protocolFlowSummary(report,protocolFlowRows(report)).groups[0].inRaw)'), '1000000');
assert.equal(run('String(protocolFlowSummary(report,protocolFlowRows(report)).groups[0].outRaw)'), '1000000');
console.log('Protocol outflows: mirrored log deduplication, conflicts, self transfers, burns, scope, UTC and route integration passed.');
// Drill-down must use exactly the same chain/contract/period rows as the summary.
ctx.report.daily=[{day,chain:'base',token,price_usd:2}];
const secondDay=new Date((ts+86400)*1000).toISOString().slice(0,10),token2=addr(8);
ctx.fixture.wallet_tokens=[{chain:'base',token:token2,symbol:'GNS'}]; // same ticker, different contract
ctx.report.events.push(event(other,safe,10,{token:token2}),event(other,safe,11,{timestamp:ts+86400,day:secondDay}),event(other,safe,12,{chain:'arbitrum'}));
ctx.report.events.push(...Array.from({length:205},(_,i)=>event(other,safe,100+i,{raw:'123456789012345678901',decimals:18}))); // exact native precision
run('data=fixture;selectedChain="base";dailyMovementGroup="day";protocolFlowPanel(report,protocolFlowRows(report))');
ctx.key=JSON.stringify(['base',token,null]);ctx.periodKey=JSON.stringify(['base',token,day]);
assert.equal(run('protocolFlowDrills.get(key).rows.length'),208);
assert.equal(run('protocolFlowDrillRows(protocolFlowDrills.get(key),"Inflow",3).rows.length'),7);
assert.equal(run('protocolFlowDrillRows(protocolFlowDrills.get(key),"Outflow",1).matching.length'),1);
assert.equal(run('protocolFlowDrills.get(periodKey).rows.length'),207);
assert.equal(run('protocolFlowDrills.get(key).rows.every(r=>r.chain==="base"&&r.token===JSON.parse(key)[1])'),true);
assert.equal(run('protocolFlowDrills.get(key).rows.reduce((n,r)=>n+(r.scope==="Inflow"?BigInt(r.raw):0n),0n)===protocolFlowDrills.get(key).group.inRaw'),true);
assert.match(run('protocolFlowDrillTable(protocolFlowDrills.get(key),protocolFlowDrillRows(protocolFlowDrills.get(key)).rows)'),/123\.456789012345678901 GNS/);
assert.match(run('protocolFlowDrillTable(protocolFlowDrills.get(key),protocolFlowDrillRows(protocolFlowDrills.get(key)).rows)'),/https:\/\/basescan\.org\/tx\/0x[a-f0-9]{64}/);
run('dailyGovernance=report;dailyMovementDay='+JSON.stringify(secondDay)+';dailyMovementPanel("treasury")');
assert.equal(run('protocolFlowDrills.get(key).rows.length'),1);
assert.equal(run('protocolFlowDrills.get(key).activePeriod'),secondDay);
run('dailyMovementFrom='+JSON.stringify(day)+';dailyMovementTo='+JSON.stringify(day)+';dailyMovementPanel("treasury")');
assert.equal(run('protocolFlowDrills.get(key).rows.length'),207);
assert.equal(run('protocolFlowDrills.get(key).activePeriod'),'all'); // stale active period falls back to all
console.log('Asset drill-down: exact identity, 200+ logs, pagination, direction, precision, explorer links and active date range passed.');
// Important selects material transactions by gross matching USD (including multi-log transactions),
// plus recent retained transfers. Today always means the actual UTC date, not the latest archive day.
const today='2026-12-10',oldDay='2026-12-08',recentDay='2026-12-09';
const txId=i=>'0x'+i.toString(16).padStart(64,'0');
ctx.materialDrill={symbol:'USDC',rows:[...Array.from({length:15},(_,i)=>({transaction:txId(i+1),timestamp:Date.parse(oldDay)/1000+i,day:oldDay,scope:'Outflow',log_index:0,value:100+i})),{transaction:txId(100),timestamp:Date.parse(oldDay)/1000,day:oldDay,scope:'Outflow',log_index:1,value:49000},{transaction:txId(100),timestamp:Date.parse(oldDay)/1000,day:oldDay,scope:'Outflow',log_index:2,value:1000},{transaction:txId(101),timestamp:Date.parse(recentDay)/1000,day:recentDay,scope:'Inflow',log_index:0,value:1},{transaction:txId(102),timestamp:Date.parse(today)/1000,day:today,scope:'Inflow',log_index:0,value:null}],value:r=>r.value};
ctx.today=today;
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"important",today).rows[0].transaction'),txId(100));
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"important",today).matching.filter(r=>r.transaction==="'+txId(100)+'").length'),2);
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"important",today).matching.some(r=>r.day===today&&r.value===null)'),true);
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"important",today).matching.length'),12);
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"today",today).matching.length'),1);
assert.equal(run('protocolFlowDrillRows(materialDrill,"Outflow",1,"today",today).matching.length'),0);
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"today","2026-12-11").matching.length'),0);
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"important","2026-12-11").recentDay'),today);
assert.equal(run('protocolFlowDrillRows(materialDrill,"all",1,"all",today).matching.length'),19);
assert.match(run('flowAssetCell({chain:"base",token:fixture.chains[0].token})'),/class="flow-asset-contract"/);
assert.match(run('flowAssetCell({chain:"base",token:fixture.chains[0].token})'),new RegExp('https://basescan.org/address/'+token));
assert.match(run('flowAssetCell({chain:"base",token:fixture.chains[0].token})'),/GNS · 0x444444…4444/);
const previousAssets=ctx.fixture.wallet_tokens;ctx.fixture.wallet_tokens=[];
const compactAsset=run('flowAssetCell({chain:"base",token:fixture.chains[0].token})');
assert.match(compactAsset,/>GNS ↗<\/a>/);
assert.ok(!compactAsset.includes(token.slice(0,8)+'…'+token.slice(-4)));
assert.ok(compactAsset.includes('title="'+token+'"'));
assert.equal((compactAsset.match(/class="copy-wallet-address"/g)||[]).length,1);
ctx.fixture.wallet_tokens=previousAssets;
assert.match(run('flowAssetContract({chain:"base",token:fixture.chains[0].token},true)'),new RegExp('data-address="'+token+'"'));
assert.match(fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8'),/id="flowDrillMode"><option value="important" selected>/);
console.log('Important asset transactions: material multi-log ranking, today UTC, latest retained day, direction, all view and exact contract links passed.');
// External collateral excludes known protocol custody, direct wallet interactions with LP pools
// and fully reconciled wallet swaps, and separates unresolved transaction legs from unclassified transfers.
const pool=addr(6),manager=addr(7),stake=addr(9),spam=addr('a'),counter=addr('b'),router=addr('c');
ctx.fixture2={chains:[{chain:'arbitrum',configured_treasury:safe,diamond,token}],vaults:[{chain:'arbitrum',vault:'gUSDC',contract:vault,asset:counter}],dex_positions:[{chain:'arbitrum',pool,manager,tokens:[{token,symbol:'GNS'},{token:counter,symbol:'USDC'}]}],wallet_tokens:[],aggregates:{address_aliases:{rows:[{chain:'arbitrum',address:stake,category:'staking',attribution:'configured'}]}}};
const arb=(from,to,idx,more={})=>({...event(from,to,idx,{chain:'arbitrum',token:counter,transaction:txId(idx+1000),...more})});
const swapTx=txId(999),mismatchTx=txId(998);
const swap=(transaction)=>({day,chain:'arbitrum',wallet:safe,transaction,incoming:[{token,units:'100',raw:'100000000'}],outgoing:[{token:counter,units:'20',raw:'20000000'}],router_verification:{status:'verified_router_exchange',router:'0x111111125421ca6dc452d289314280a0f8842a65',wallet:safe,net_raw:{[token]:'100000000',[counter]:'-20000000'}}});
ctx.report2={daily:[],intervals:[],wallet_exchange_candidates:[swap(swapTx),swap(mismatchTx)],events:[arb(safe,pool,1),arb(pool,safe,2),arb(safe,vault,3),arb(safe,stake,4),arb(safe,other,5,{raw:'50000000000'}),arb(safe,other,6,{token:spam}),arb(safe,manager,7),arb(vault,other,8),arb(safe,router,9,{transaction:swapTx,raw:'20000000'}),arb(router,safe,10,{transaction:swapTx,token,raw:'100000000'}),arb(safe,router,11,{transaction:mismatchTx,raw:'20000000'}),arb(router,safe,12,{transaction:mismatchTx,token,raw:'100000000'}),arb(safe,other,13,{transaction:mismatchTx,raw:'1000000'}),arb(other,pool,14)]};
run('data=fixture2;selectedChain="all";dailyMovementFrom="";dailyMovementTo="";dailyMovementDay="all";dailyGovernance=report2');
assert.equal(run('protocolFlowRows(report2).filter(r=>r.scope==="LP pool interaction").length'),2);
assert.equal(run('protocolFlowRows(report2).filter(r=>r.scope==="Protocol custody interaction").length'),1);
assert.equal(run('protocolFlowRows(report2).filter(r=>r.scope==="Verified wallet exchange").length'),2);
assert.equal(run('protocolFlowRows(report2).filter(r=>r.scope==="Within tracked addresses").length'),1);
assert.equal(run('protocolFlowRows(report2).find(r=>r.log_index===5).scope'),'Outflow');
assert.equal(run('protocolFlowRows(report2).find(r=>r.log_index===7).scope'),'Outflow'); // shared manager not assumed owned
assert.equal(run('protocolFlowRows(report2).find(r=>r.log_index===8).scope'),'Contract counterparty transfer'); // not treasury cash flow
assert.equal(run('protocolFlowRows(report2).filter(r=>r.transaction==="'+mismatchTx+'"&&r.scope==="Unresolved wallet exchange").length'),3);
assert.equal(run('protocolFlowSummary(report2,protocolFlowRows(report2)).verified.some(r=>r.transaction==="'+mismatchTx+'")'),false);
assert.match(run('protocolFlowPanel(report2,protocolFlowRows(report2),"all",true)'),/Unresolved exchange flows \(3 logs\)/);
assert.equal(run('walletLedgerSelection(protocolFlowRows(report2),"Unresolved wallet exchange").filtered.length'),3);
assert.equal(run('protocolFlowRows(report2).some(r=>r.log_index===14)'),false); // pool itself isn't a tracked wallet
assert.equal(run('walletLedgerSelection(protocolFlowRows(report2)).supported.length'),12);
assert.equal(run('walletLedgerSelection(protocolFlowRows(report2),"all","all","wallets").filtered.length'),11);
assert.equal(run('walletLedgerSelection(protocolFlowRows(report2),"LP pool interaction").filtered.length'),2);
const ext=run('dailyMovementPanel("treasury","external")'),ledger=run('dailyMovementPanel("treasury","ledger")');
assert.doesNotMatch(ext,new RegExp(spam));assert.doesNotMatch(ledger,new RegExp(spam));assert.doesNotMatch(ext,/Supported-token transaction ledger|Protocol GNS buys/);assert.match(ledger,/Supported-token transaction ledger/);
assert.match(ext,/flow-preserve-links/);assert.match(ledger,/flow-preserve-links/);assert.match(ledger,new RegExp('https://arbiscan.io/address/'+counter));
assert.equal(run('viewState("treasury")[1].includes("transactions")'),true);
console.log('External collateral classification: LP pool, configured custody, verified exchange, unrelated legs, shared manager, exact asset whitelist, ledger and separate route passed.');
// A shared position manager is excluded only with matching liquidity receipt evidence.
const lpTx=txId(1100);
ctx.report2.events.push(arb(safe,manager,100,{transaction:lpTx}));
ctx.report2.wallet_exchange_candidates.push({chain:'arbitrum',wallet:safe,transaction:lpTx,swap_events:[{emitter:manager,category:'liquidity',receipt_block_hash:txId(1111)}]});
assert.equal(run('protocolFlowRows(report2).find(r=>r.log_index===100).scope'),'LP pool interaction');
assert.equal(run('protocolFlowRows(report2).find(r=>r.log_index===7).scope'),'Outflow');
console.log('Shared manager exclusion requires matching liquidity receipt evidence.');
const oneTx=txId(1112),spamTx=txId(1113),noProofTx=txId(1114);
ctx.reviewFixture={daily:[],events:[arb(safe,router,301,{transaction:oneTx}),arb(safe,other,302,{transaction:spamTx}),arb(safe,other,303,{transaction:noProofTx})],wallet_exchange_candidates:[{chain:'arbitrum',wallet:safe,transaction:oneTx,day,outgoing:[{token:counter,raw:'1000000',units:'1'}],incoming:[],swap_events:[{category:'swap'}]},{chain:'arbitrum',wallet:safe,transaction:spamTx,day,outgoing:[{token:counter,raw:'1000000',units:'1'}],incoming:[{token:spam,raw:'1'}]},{chain:'arbitrum',wallet:safe,transaction:noProofTx,day,outgoing:[{token:counter,raw:'1000000',units:'1'}],incoming:[]}]};
assert.equal(run('protocolFlowRows(reviewFixture).find(r=>r.log_index===301).scope'),'Unresolved wallet exchange');
assert.equal(run('protocolFlowRows(reviewFixture).find(r=>r.log_index===302).scope'),'Outflow');
assert.equal(run('protocolFlowRows(reviewFixture).find(r=>r.log_index===303).scope'),'Outflow');
assert.equal(run('supportedWalletExchanges(reviewFixture.wallet_exchange_candidates).filter(r=>r.verified).length'),0);
assert.equal(run('protocolFlowSummary(reviewFixture,protocolFlowRows(reviewFixture)).verified.length'),2);
console.log('One-sided receipt evidence, spam counter rejection, and unresolved exchange separation passed.');

// Both directions involving a Diamond or vault are audit evidence, not wallet capital flows.
ctx.report2.events.push(arb(diamond,other,101),arb(other,diamond,102),arb(other,vault,103),arb(diamond,safe,104),arb(safe,diamond,105));
assert.equal(run('protocolFlowRows(report2).filter(r=>[101,102,103].includes(r.log_index)&&r.scope==="Contract counterparty transfer").length'),3);
assert.equal(run('protocolFlowRows(report2).filter(r=>[104,105].includes(r.log_index)&&r.scope==="Within tracked addresses").length'),2);
assert.equal(run('protocolFlowSummary(report2,protocolFlowRows(report2)).verified.some(r=>[8,101,102,103,104,105].includes(r.log_index))'),false);
assert.equal(run('walletLedgerSelection(protocolFlowRows(report2),"Contract counterparty transfer").filtered.length'),4);
assert.doesNotMatch(run('protocolFlowPanel(report2,protocolFlowRows(report2))'),/External flows by custody type|Vault \/ Diamond \/ other tracked contract/);
console.log('Treasury wallet perimeter excludes both directions of Diamond/vault counterparty activity; audit ledger preserves evidence.');

// Keep configured GNS visible without manufacturing zero external flows; include all supported swaps.
const dai=addr('d'),stableTx=txId(1200),candidateTx=txId(1201),otherDay='2026-12-10';
ctx.fixture2.wallet_tokens.push({chain:'arbitrum',token:dai,symbol:'DAI'});
const stableSwap={...swap(stableTx),day:otherDay,incoming:[{token:dai,units:'100',raw:'100000000'}],router_verification:{...swap(stableTx).router_verification,net_raw:{[dai]:'100000000',[counter]:'-20000000'}}};
ctx.report2.wallet_exchange_candidates.push(stableSwap,{...stableSwap}, {...stableSwap,transaction:candidateTx,router_verification:null}, {...stableSwap,transaction:txId(1202),incoming:[{token:spam,raw:'1',units:'1'}]});
ctx.report2.events.push(arb(safe,router,201,{transaction:stableTx,raw:'20000000',day:otherDay,timestamp:Date.parse(otherDay)/1000}),arb(router,safe,202,{transaction:stableTx,token:dai,raw:'100000000',day:otherDay,timestamp:Date.parse(otherDay)/1000}));
assert.equal(run('supportedWalletExchanges(report2.wallet_exchange_candidates).filter(r=>r.transaction==="'+stableTx+'"&&r.verified).length'),1);
assert.equal(run('protocolFlowRows(report2).filter(r=>r.transaction==="'+stableTx+'"&&r.scope==="Verified wallet exchange").length'),2);
assert.equal(run('protocolFlowSummary(report2,protocolFlowRows(report2)).verified.some(r=>r.transaction==="'+stableTx+'")'),false);
assert.equal(run('supportedWalletExchanges(report2.wallet_exchange_candidates).find(r=>r.transaction==="'+candidateTx+'").verified'),false);
const noGns=run('protocolFlowPanel(report2,[])');
assert.match(noGns,/GNS ↗/);assert.match(noGns,/None retained/);assert.equal(run('protocolFlowSummary(report2,[]).groups.length'),0);
const costs=run('dailyMovementFrom="'+otherDay+'";dailyMovementTo="'+otherDay+'";dailyMovementGroup="day";dailyMovementPanel("treasury","external")');
assert.match(costs,/Operational costs/);assert.match(costs,/Observed operational wallet flows/);assert.doesNotMatch(costs,/Wallet swaps &amp; exchange evidence|Verified wallet exchange flows/);
const swapsHtml=run('treasuryView="swaps";treasury()');
// Amount formatter returns safe HTML, not plain text. Both exchange renderers must preserve it.
for(const html of [swapsHtml,run('supportedWalletSwapsPanel(report2.wallet_exchange_candidates)')]){
    assert.match(html,/<span class="vault-amount" data-sort-number="20" title="20">20<\/span>/);
    assert.match(html,/<span class="vault-amount" data-sort-number="100" title="100">100<\/span>/);
    assert.doesNotMatch(html,/&lt;span class=&quot;vault-amount|&lt;span class="vault-amount/);
}

assert.match(swapsHtml,/All wallet swaps/);assert.match(swapsHtml,/1 verified swaps/);assert.match(swapsHtml,/Unverified exchange candidate/);assert.match(swapsHtml,new RegExp(stableTx));assert.doesNotMatch(swapsHtml,new RegExp(swapTx));assert.doesNotMatch(swapsHtml,new RegExp(spam));
assert.equal(run('JSON.stringify(viewState("treasury")[1])'),'["balances","history","liquidity","fees","activity","previous-team","swaps","transactions"]');
assert.equal(run('supportedWalletExchanges([{...report2.wallet_exchange_candidates.find(r=>r.transaction==="'+stableTx+'")},{...report2.wallet_exchange_candidates.find(r=>r.transaction==="'+stableTx+'"),outgoing:[{token:"'+counter+'",raw:"1",units:"1"}]}]).length'),0);
run('dailyMovementFrom="";dailyMovementTo="";swapHistoryMode="all";swapHistoryArchive={candidates:mergeSwapArchiveCandidates([report2,report2]),loaded:["2026-12"],missing:["2026-11"],observedAt:"2026-12-10T00:00:00Z"}');
assert.match(run('treasurySwapsPage()'),/Missing months: 2026-11/);
assert.equal(run('treasurySwapSelection(swapHistoryArchive.candidates,"Buy").shown.length'),2);
assert.equal(run('treasurySwapSelection(swapHistoryArchive.candidates,"Sell").shown.length'),0);
assert.match(run('treasurySwapsPage()'),/Observed GNS bought/);
assert.equal(run('treasurySwapSelection(swapHistoryArchive.candidates).rows.length'),run('treasurySwapSelection(report2.wallet_exchange_candidates).rows.length'));
// Average prices are weighted by GNS size, not the arithmetic mean of transaction prices.
ctx.rateTrades=[
    {chain:'arbitrum',transaction:txId(3000),day,side:'Buy',gns:'100',counter:{token:counter,units:'20'}},
    {chain:'arbitrum',transaction:txId(3001),day,side:'Buy',gns:'300',counter:{token:counter,units:'90'}},
    {chain:'arbitrum',transaction:txId(3002),day,side:'Sell',gns:'50',counter:{token:counter,units:'17.5'}}
];
assert.equal(run('protocolGnsExecutionRates(rateTrades).rows.map(r=>protocolGnsExecutionRate(r.counter,r.gns)).join()'),'0.275,0.35');
assert.match(run('protocolGnsTradeHistoryPanel(rateTrades,true)'),/Average entry price[\s\S]*?0\.275[\s\S]*?Average exit price[\s\S]*?0\.35/);
ctx.markRows=[{day,chain:'arbitrum',token:counter,price_usd:2},{day,chain:'arbitrum',token:dai,price_usd:3},{day,chain:'base',token:counter,price_usd:20}];
assert.equal(run('protocolGnsMarkedFlows(rateTrades,protocolGnsDayMarks(markRows)).Buy.usd'),220);
assert.equal(run('protocolGnsMarkedFlows(rateTrades,protocolGnsDayMarks(markRows)).Sell.usd'),35);
assert.equal(run('protocolGnsMarkedFlows(rateTrades,protocolGnsDayMarks([])).Buy.priced'),0);
assert.equal(run('protocolGnsMarkedFlows(rateTrades,protocolGnsDayMarks([{...markRows[0],price_usd:true}])).Buy.priced'),0);
assert.equal(run('protocolGnsMarkedFlows(rateTrades,protocolGnsDayMarks([...markRows,{...markRows[0],price_usd:3},markRows[0]])).Buy.priced'),0);
assert.equal(run('protocolGnsMarkedFlows(rateTrades,protocolGnsDayMarks([{...markRows[0],day:"2026-01-01"}])).Buy.priced'),0);
assert.equal(run('protocolGnsMarkedFlows([...rateTrades,rateTrades[0]],protocolGnsDayMarks(markRows)).Buy.usd'),180);
assert.match(run('protocolGnsMarkedFlowPanel(rateTrades,protocolGnsDayMarks(markRows))'),/GNS purchase cost[\s\S]*?220[\s\S]*?2 \/ 2 trades priced/);
console.log('Historical quote valuation: exact day/chain/asset, conflicting marks, duplicate exclusion and coverage passed.');

assert.match(run('protocolGnsExecutionRatePanel(rateTrades.slice(0,2))'),/No verified sells observed/);
ctx.mixedRates=[...ctx.rateTrades,{...ctx.rateTrades[0],transaction:txId(3003),counter:{token:dai,units:'30'}}];
assert.match(run('protocolGnsExecutionRatePanel(mixedRates)'),/Multiple counter contracts/);
assert.equal(run('protocolGnsExecutionRates(mixedRates).rows.length'),3);
ctx.missingRate=[...ctx.rateTrades,{...ctx.rateTrades[0],transaction:txId(3004),counter:{token:counter,units:null}}];
assert.match(run('protocolGnsExecutionRatePanel(missingRate)'),/Incomplete counter evidence/);
assert.equal(run('protocolGnsExecutionRates([...rateTrades,rateTrades[0]]).excluded'),2);
assert.equal(run('protocolGnsExecutionRate(1n,10n**18n)'),'<0.0000000001');
assert.match(run('treasurySwapsPage()'),/Average entry price[\s\S]*?0\.2[\s\S]*?Average exit price/);
console.log('Weighted GNS entry/exit prices, exact quote contracts, missing sells, partial evidence and duplicate exclusion passed.');
assert.doesNotMatch(run('dailyMovementPanel("treasury","ledger")'),/All wallet swaps|Protocol GNS buys &amp; sells/);
console.log('Swaps route, cost separation, all-history overlap deduplication, missing months, exact contract and buy/sell filters passed.');
// All-history is opt-in. The loader must not alter the operational archive, and reports missing months.
(async()=>{
    const recent={schema:1,archive_months:['2026-11','2026-12','2026-12','bad'],wallet_exchange_candidates:ctx.report2.wallet_exchange_candidates,daily:ctx.markRows};
    const month={schema:1,archive_month:'2026-12',wallet_exchange_candidates:recent.wallet_exchange_candidates,daily:[{...ctx.markRows[0],price_usd:3}]};
    ctx.recentMock=recent;ctx.monthMock=month;
    run(`treasuryView='activity';const oldArchive=dailyGovernance;let swapFetches=[];freshText=async(file,useCache)=>{swapFetches.push([file,useCache]);if(file==='governance_daily.json')return JSON.stringify(recentMock);if(file==='governance-2026-12.json')return JSON.stringify(monthMock);throw Error('Missing');}`);
    await run('loadSwapHistory()');
    assert.equal(run('dailyGovernance===oldArchive'),true);
    assert.deepEqual(JSON.parse(run('JSON.stringify(swapFetches)')),[['publication.json',null],['governance_daily.json',true],['governance-2026-11.json',true],['governance-2026-12.json',true]]);
    assert.equal(run('swapHistoryArchive.missing.join()'),'2026-11');
    assert.equal(run('swapHistoryArchive.loaded.join()'),'2026-12');
    assert.equal(run('swapHistoryArchive.marks.get(JSON.stringify([markRows[0].day,markRows[0].chain,markRows[0].token]))'),null);
    assert.equal(run('swapHistoryBusy'),false);
    ctx.manySwaps=Array.from({length:205},(_,i)=>({...swap(txId(2000+i))}));
    assert.equal(run('treasurySwapSelection(manySwaps,"Buy","2").items.length'),100);
    assert.equal(run('treasurySwapSelection(manySwaps,"Buy","3").items.length'),5);
    console.log('On-demand historical archive loading, archive isolation, missing month handling and swap pagination passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
// Buy prices: rolling calendar periods, size weighting, native range and partial USD marks.
ctx.buyEnd=day+'T12:00:00Z';
ctx.periodTrades=[...ctx.rateTrades,{...ctx.rateTrades[0],transaction:txId(4000),day:new Date(Date.parse(day)-5*86400000).toISOString().slice(0,10)},{...ctx.rateTrades[0],transaction:txId(4001),day:new Date(Date.parse(day)-20*86400000).toISOString().slice(0,10)},{...ctx.rateTrades[0],transaction:txId(4002),day:new Date(Date.parse(day)-40*86400000).toISOString().slice(0,10)},{...ctx.rateTrades[0],transaction:txId(4003),day:new Date(Date.parse(day)+86400000).toISOString().slice(0,10)}];
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,protocolGnsDayMarks(markRows),buyEnd).periods.map(r=>r.count).join()'),'2,3,4,5');
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,protocolGnsDayMarks(markRows),buyEnd).periods[0].average'),.55);
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,protocolGnsDayMarks(markRows),buyEnd).periods[0].min'),.4);
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,protocolGnsDayMarks(markRows),buyEnd).periods[0].max'),.6);
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,protocolGnsDayMarks(markRows),buyEnd).periods[1].priced'),2);
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,protocolGnsDayMarks(markRows),buyEnd).periods[1].average'),.55);
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,new Map(),buyEnd).periods[0].average'),null);
assert.equal(run('protocolGnsBuyPricePeriods(periodTrades,new Map(),buyEnd).periods[0].native.length'),1);
assert.equal(run('protocolGnsBuyPricePeriods([...rateTrades,rateTrades[0]],protocolGnsDayMarks(markRows),buyEnd).periods[0].count'),1);
assert.equal(run('protocolGnsBuyPricePeriods(rateTrades.filter(r=>r.side==="Sell"),new Map(),buyEnd).periods[0].min'),null);
assert.match(run('treasurySwapsPage()'),/GNS purchase price ranges/);
console.log('Purchase price periods: weighted average, native range, future exclusion, partial pricing and duplicate protection passed.');
