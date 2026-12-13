const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require('node:path').join(__dirname,'../app.js'),'utf8');
const ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);

assert.equal(run(`mobileSectionLabel(" Vault health ")`),"Sections · Vault health");assert.equal(run(`mobileSectionLabel("")`),"Sections");

assert.match(fs.readFileSync(require("node:path").join(__dirname,"../style.css"),"utf8"),/scrollbar-color:var\(--muted\) var\(--bg\)/);

assert.equal(run(`compactChartAxis(1234567,usd)`),"$1.23M");assert.equal(run(`compactChartAxis(-1234567,usd)`),"−$1.23M");assert.equal(run(`compactChartAxis(12,usd)`),"$12");

assert.equal(run(`compactQuantityValue("12,345.678 POL","Collateral balance")`),"12.35K POL");assert.equal(run(`compactQuantityValue("12,345.678 WBTC","Price")`),null);

assert.match(run(`metricHelpDefinition("Observed buckets", "")`),/does not establish complete event recovery/);assert.match(run(`metricHelpDefinition("Change (pp)", "")`),/percentage points/);

assert.deepEqual(JSON.parse(run(`recordRenderTiming("overview",10);recordRenderTiming("vaults",20);JSON.stringify(renderTimingSummary())`)),{count:2,last:20,median:15});

assert.equal(run(`diskCacheDiagnostics().hits`),0);assert.equal(run(`diskCacheDiagnostics().pending`,),0);

assert.equal(run(`shouldRenderArchiveChange("vaults","overview")`),true);assert.equal(run(`shouldRenderArchiveChange("overview","overview")`),false);

assert.equal(run(`localTimestamp("2026-12-12")`),"2026-12-12");assert.equal(run(`localTimestamp("invalid")`),"—");assert.equal(run(`localTimestamp("2026-12-12T12:00:00Z")`),run(`localTimestamp(1797076800000)`));

assert.equal(run(`reviewedEarningsCell({},"7d").multiple`),null);assert.equal(run(`reviewedEarningsCell({market_cap_basis:"x",valuation_scope_eligible:true,earnings_coverage:{"1d":{expected_days:1,operator_reviewed_days:1,operator_reviewed_net_earnings_usd:10,market_cap_usd:3650,market_cap_basis:"x",operator_reviewed_status:"estimate_available",operator_reviewed_p_e:1}}},"1d").multiple`),1);

assert.equal(run(`reviewedPeHistoryRows([{day:"2026-12-10",market_cap_basis:"x",market_cap_usd:3650,periods:{"1d":{reviewed_days:1,net_earnings_usd:10,p_e_estimate:1}}}],"1d","2026-12-12","x").length`),1);assert.equal(run(`reviewedPeHistoryRows([],"1d","2026-12-12","x").length`),0);

assert.equal(run(`reconciliationGapDates([],"2026-12-01","2026-12-12")`),"None");assert.equal(run(`reconciliationGapDates(undefined,"2026-12-01","2026-12-12")`),"—");

assert.equal(run(`reconciliationGapDates(["2026-12-05","2026-12-05","2026-12-99"],"2026-12-01","2026-12-12Z")`),"2026-12-05");

assert.equal(run(`siloDailyHistory([],"2026-12-12").length`),0);

assert.ok(run(`distribution.toString().indexOf("depthPanel()+researchDetails")>=0`));

assert.match(run(`historicalCoverageDashboard.toString()`),/sources\/history-recovery/);

assert.match(run(`distribution.toString()`),/cex\/custody/);

assert.match(run(`historicalVenueDepthPanel.toString()`),/\(\)=>summaries\(buy\)\+charts\(buy\)/);

assert.equal(run(`pairedVenueCoverage([{band:2,side:"sell",keys:{CEX:["a"],DEX:["b"]},history:[{CEX:0,DEX:0},{CEX:null,DEX:1}]}])[0].paired`),1);

assert.match(run(`spotOverviewCard("DEX",{band:2,DEXbuy:{gns:0,count:1,total:2},DEXsell:{gns:null,count:0,total:2}})`),/1\/2 pools observed/);

assert.match(run(`gnsSpotMarketsOverview.toString()`),/spotOverviewBand/);

assert.match(run(`spotOverviewComparison({band:2,CEXbuy:{quotes:{EUR:10}},CEXsell:{quotes:{}},DEXbuy:{usd:null,priced:0,count:0},DEXsell:{usd:0,priced:1,count:1}})`),/EUR/);

assert.match(run(`gnsSpotMarketsOverview.toString()`),/go\('comparison'/);
assert.match(run(`gnsSpotComparisonPage.toString()`),/crossVenueDepthPanel\(books,profiles,'Four core chains',false\)/);
assert.match(run(`crossVenueDepthPanel.toString()`),/historicalVenueDepthPanel/);
assert.equal(run(`distributionTabs.some(([key,label])=>key==='comparison'&&label==='CEX vs DEX')`),true);

assert.match(run(`gnsSpotMarketsOverview.toString()`),/g.utilization_pct/);

assert.deepEqual(JSON.parse(run(`JSON.stringify(spotOverviewVolume("CEX",{},{ticker_rows:[{venue:"X",quote_currency:"EUR",status:"observed",volume_quote:0},{venue:"Y",quote_currency:"USDT",status:"observed",volume_quote:20}]}))`)).groups.map(r=>[r.currency,r.value]),[["EUR",0],["USDT",20]]);

assert.deepEqual(JSON.parse(run(`JSON.stringify(venueHistoryWindow([{day:"2026-12-05"},{day:"2026-12-06"},{day:"2026-12-12"}],Date.parse("2026-12-12T12:00Z"),"7").map(r=>r.day))`)),["2026-12-06","2026-12-12"]);

assert.equal(run(`spotObservedShare(null,10)`),null);assert.equal(run(`spotObservedShare(0,10)`),0);assert.equal(run(`spotObservedShare(0,0)`),null);assert.equal(run(`spotObservedShare(10,30)`),25);

assert.deepEqual(JSON.parse(run(`JSON.stringify(historicalObservedShare([{history:[{CEX:10,DEX:30},{CEX:null,DEX:20},{CEX:0,DEX:0}]}])[0].history.map(r=>r.cexShare))`)),[25,null,null]);

assert.match(run(`dexMarketPage.toString()`),/price,four,true/);assert.match(run(`dexMarketPage.toString()`),/Pool custody by network/);

assert.equal(run(`fundNewsToday([{timestamp:1797076800},{timestamp:1796990400}],1797080400000,"2026-12-12T13:00:00Z").length`),1);

assert.equal(run(`fundNewsToday([{timestamp:1797076800}],1797080400000,"2026-12-12T11:00:00Z").length`),0);

assert.equal(run(`fundNewsMerge([{chain:"base",transaction:"0x"+"a".repeat(64),log_index:1,raw:"2"}],[{chain:"base",transaction:"0x"+"a".repeat(64),log_index:1,raw:"2",receipt:true}]).length`),1);

assert.equal(run(`fundNewsMerge([{chain:"base",transaction:"0x"+"a".repeat(64),log_index:1,raw:"2"}],[{chain:"base",transaction:"0x"+"a".repeat(64),log_index:1,raw:"3"}]).length`),0);

assert.match(run(`news.toString()`),/newsView==='funds'/);

assert.equal(run(`fundNewsToday([{timestamp:1796990400}],1797080400000,"2026-12-12T13:00:00Z","2026-12-11").length`),1);

assert.equal(run(`fundNewsTotals([{chain:"base",token:"x",decimals:6,raw:"100000000000000000000",source:"DAO treasury",recipient:"Operating wallet"}]).map(r=>[r.in.toString(),r.out.toString()]).join(";")`),"0,100000000000000000000;100000000000000000000,0");

assert.match(run(`fundNewsClaimRows.toString()`),/governance_claim/);

assert.equal(run(`fundNewsExecutedRows([["base",{controllers:[{address:"x",operations:[{id:"y",status:"executed"}]}]}]]).length`),0);

assert.match(run(`fundNewsSupplyRows.toString()`),/walletKnownToken/);

assert.equal(run(`fundNewsMerge([{chain:"base",transaction:"x",log_index:1}],[]).length`),0);

assert.match(run(`dailyFundNewsPanel.toString()`),/dateRows.*fundNewsExecutedRows/);

assert.equal(run(`fundNewsReceiptRecipient({to:"0x"+"a".repeat(40),role:"treasury"})`),"DAO treasury");

assert.match(run(`dailyFundNewsPanel.toString()`),/Availability does not imply full-day coverage/);

assert.equal(run(`ROUTE_REQUIRED_FIELDS.news.includes("timelocks")`),true);

assert.match(run(`spotOverviewVolumeText("CEX",{},{ticker_rows:[{venue:"X",quote_currency:"USDT",status:"observed",volume_quote:486031}]})`),/486\.03K USDT/);assert.doesNotMatch(run(`spotOverviewVolumeText("DEX",{},{dex_volume_pools:[{chain:"base",address:"0x"+"a".repeat(40),reported_volume_24h_usd:196280}]})`),/&lt;span|vault-amount/);

assert.match(run(`spotCoverageLine([{type:"CEX",label:"Binance",depth:(b,s)=>s==="buy"?{g:0}:null},{type:"CEX",label:"MEXC",depth:()=>null}],"CEX",2)`),/Buy: Binance · Sell: None · Neither side: MEXC/);

assert.equal(run(`spotDexCoverage([{type:"DEX",source:{chain:"base",venue:"X"},depth:(b,s)=>s==="sell"?{g:0}:null}],2)[0].sell`),1);

assert.match(run(`spotVenueContributions([{type:"CEX",label:"Example",source:{quote_currency:"EUR"},fresh:true,depth:()=>({g:0,q:0,status:"Returned band"})}],"CEX",2)`),/0 EUR/);

assert.equal(run(`(()=>{const r={chain:"base",transaction:"0x"+"a".repeat(64),timestamp:10};return fundNewsTimelineRows([r],[r],[],[],[])[0].kinds.size})()`),2);assert.equal(run(`(()=>{const r={chain:"base",transaction:"0x"+"a".repeat(64),timestamp:10};return fundNewsTimelineRows([r],[{...r,timestamp:11}],[],[],[]).length})()`),0);

assert.equal(run(`fundNewsMovementFilter([{chain:"base",source:"DAO treasury"},{chain:"arbitrum",recipient:"Operating wallet"}],"base","DAO treasury").length`),1);

assert.equal(run(`fundNewsMovementFilter([{chain:"base",token:"x",scope:"Outflow"},{chain:"base",token:"y",scope:"Outflow"}],"all","all","base/x","Outflow").length`),1);

assert.equal(run(`fundNewsPeriodRows([{timestamp:1797076800},{timestamp:1796990400},{timestamp:1796200000}],"2026-12-12",7,1797080400000,"2026-12-12T13:00:00Z").length`),2);

assert.equal(run(`fundNewsTimelineRows([{chain:"base",transaction:"0x"+"a".repeat(64),timestamp:10}],[],[],[],[])[0].movements.length`),1);

assert.match(run(`fundNewsFilterSummary([1,2,3],[1])`),/Showing 1 of 3 retained movements/);

assert.equal(run(`fundNewsUsd({timestamp:1797033600,raw:"1500000",decimals:6,usd_estimate:"3.000000",usd_mark:{basis:"same_utc_day_snapshot_not_transaction_time",price_timestamp:1797033600,price_usd:"2"}})`),3);assert.equal(run(`fundNewsUsd({usd_estimate:"3"})`),null);

assert.equal(run(`fundNewsDepletion({log_index:2,vault_depletion_evidence:{log_index:1,basis:"Receipt-matched vault depletion event; OC purpose unverified"}})`),true);assert.equal(run(`fundNewsDepletion({vault:{}})`),false);

assert.equal(run(`fundNewsExternalRows([{source:"DAO treasury",recipient:"Operating wallet"},{source:"DAO treasury",recipient:"Vault: gUSDC"}]).length`),1);

assert.match(run(`fundNewsValuationCoverage([{},{}])`),/0\/2 retained movements valued; 2 unpriced/);

assert.match(run(`fundNewsMovementHeadline({source:"DAO treasury",recipient:"Operating wallet",raw:"100",decimals:0})`),/DAO treasury → Operating wallet/);

assert.match(run(`(()=>{const old=data;try{data={aggregates:{}};return capitalMigrationPanel()}finally{data=old}})()`),/Missing evidence is not zero migration/);assert.ok(run(`distributionTabs.some(x=>x[0]==="capital-migration")`));

assert.equal(run(`capitalMigrationSummary({status:"local_case_summary"})`),null);assert.equal(run(`capitalMigrationSummary({status:"local_case_summary",chain:"base",pool:migrationCasePool,wallet:migrationCaseWallet,confirmed_ceiling:20,transfer_rows:0,unavailable_receipts:0,bridge_candidates:0,pool_event_rows:0,factory_windows:0,verified_cex_deployed_raw:null},19)`),null);assert.equal(run(`capitalMigrationSummary({status:"local_case_summary",chain:"base",pool:migrationCasePool,wallet:migrationCaseWallet,confirmed_ceiling:20,transfer_rows:0,unavailable_receipts:0,bridge_candidates:0,pool_event_rows:0,factory_windows:0,verified_cex_deployed_raw:null},20).transfer_rows`),0);

assert.match(run(`capitalMigrationCase()`),/6884690/);assert.match(run(`capitalMigrationCase()`),/ownership and funding origin unverified/);

assert.match(run(`capitalMigrationStages()`),/Investigation stages, not confirmed links/);

assert.match(run(`capitalMigrationLeads()`),/Reported transaction leads/);assert.match(run(`capitalMigrationLeads()`),/0x647ced45/);

assert.deepEqual(Array.from(run(`migrationFundingRows({})`)),[]);assert.equal(run(`migrationAsset(migrationBaseUsdc)[1]`),6);assert.equal(run(`migrationRaw("0")`),true);assert.equal(run(`migrationRaw("-1")`),false);

assert.equal(run(`migrationDecimal("1E-8")`),true);assert.equal(run(`migrationDecimal("Infinity")`),false);assert.equal(run(`migrationPositionRows({}).length`),0);

assert.equal(run(`migrationPoolCohort({timestamp:Date.parse("2026-12-08T00:00:00Z")/1000})`),"Announcement date · order unknown");assert.equal(run(`migrationPoolRows({}).length`),0);

assert.equal(run(`migrationNewsRows({}).length`),0);

assert.equal(run(`migrationCoveragePanel({})`),"");

assert.equal(run(`migrationCohortDepth({pools:1,depth:{"2":{buy:{gns:0,observed:1,expected:1}}}},"2","buy").gns`),0);assert.equal(run(`migrationCohortDepth({pools:1,depth:{"2":{buy:{gns:0,observed:0,expected:1}}}},"2","buy")`),null);assert.equal(run(`migrationCohortDays({days:[{observed_at:"2999-01-01",cohorts:{}}]}).length`),0);

assert.equal(run(`migrationCamelotPanel({})`),"");assert.equal(run(`migrationCohortSeries([{day:"2026-12-10",cohorts:{}}],"all_observed","2","buy")[0].value`),null);

assert.equal(run(`migrationGroupKeys([{concentration:{chain:{base:{},arbitrum:{}}}}],"chain").join(",")`),"arbitrum,base");assert.equal(run(`migrationGroupPanel({},"chain")`),"");

assert.equal(run(`migrationGroupKeys([{concentration:{venue:{Uniswap:{},Camelot:{}}}}],"venue").join(",")`),"Camelot,Uniswap");

assert.equal(run(`migrationInventoryChanges({latest_inventory_changes:[{chain:"base",pool:migrationCasePool,before_gns:100,after_gns:120,relative_change:0.2}]}).length`),1);assert.equal(run(`migrationInventoryChanges({latest_inventory_changes:[{chain:"base",pool:migrationCasePool,before_gns:100,after_gns:120,relative_change:0.5}]}).length`),0);

assert.doesNotMatch(run(`(()=>{const old=data;try{data={aggregates:{gns_distribution:{trader_stake_history:{rows:[{day:"2026-12-12",complete_gns:443.01775700530584,chains:[]}]}}}};return traderStakeHistoryPanel();}finally{data=old;}})()`),/&lt;span class=&quot;vault-amount/);assert.match(run(`tokenKpi("Latest complete observation",443.01775700530584)`),/443\.02/);

assert.doesNotMatch(run(`tokenKpi("Supply residual",0)`),/&lt;span/);assert.match(run(`tokenKpi("Supply residual",0)`),/>0<\/div>/);

assert.equal(run(`spotOverviewVolume("DEX",{},{dex_volume_pools:[{chain:"base",address:"0x"+"a".repeat(40),reported_volume_24h_usd:10},{chain:"polygon",address:"0x"+"b".repeat(40),reported_volume_24h_usd:20}]},"base").groups[0].value`),10);

assert.match(run(`spotMarketKpis("CEX",{band:2,CEXbuy:{gns:10,count:1,total:2},CEXsell:{gns:20,count:1,total:2}})`),/Reported 24h volume[\s\S]*GNS buy capacity[\s\S]*GNS sell capacity/);

assert.match(run(`spotMarketKpis("DEX",{band:2,DEXbuy:{gns:10,count:1,total:2},DEXsell:{gns:20,count:1,total:2}})`),/Reported 24h volume[\s\S]*GNS buy capacity[\s\S]*GNS sell capacity/);

assert.equal(run(`migrationMatched({before_gns:0,after_gns:5,delta_gns:5,matched_pools:1,before_pools:1,after_pools:2}).delta_gns`),5);assert.equal(run(`migrationMatched({before_gns:0,after_gns:5,delta_gns:9,matched_pools:1,before_pools:1,after_pools:2})`),null);

assert.equal(run(`migrationPoolShareRows({pool_shares:[{band:"2",side:"buy",observed:1,expected:2,total_gns:5,shares:[{chain:"base",pool:migrationCasePool,gns:5,share_pct:100}]}]},"2","buy").length`),1);assert.equal(run(`migrationPoolShareRows({},"2","buy").length`),0);

assert.equal(run(`migrationGroupShare({},"chain","base","2","buy")`),null);assert.equal(run(`(()=>{const g={pools:1,depth:{"2":{buy:{gns:5,observed:1,expected:1,share_pct:100}}}};return migrationGroupShare({cohorts:{all_observed:g},concentration:{chain:{base:g}}},"chain","base","2","buy")})()`),100);

assert.equal(run(`migrationSignificantRows({significant_lp_events:{threshold_gns:10000,rows:[{chain:"base",pool:migrationCasePool,day:"2026-12-12",action:"add",gns:"10000",events:1}]}},Date.parse("2026-12-12T12:00:00Z")).length`),1);

assert.equal(run(`migrationMatched({matched_books:1,before_gns:5,after_gns:0,delta_gns:-5},"matched_books").delta_gns`),-5);assert.equal(run(`migrationCexBaselinePanel({})`),"");

assert.match(run(`distributionView="capital-migration";delistingTabs()`),/data-distribution-view="delisting-dex"/);assert.equal(run(`activeNavHash("distribution")`),"#distribution");

assert.ok(run(`viewState("news")[1].includes("liquidity")`));

assert.equal(run(`migrationFixedRows({},"2","buy").length`),0);assert.equal(run(`migrationHhi({},"2","buy")`),null);assert.equal(run(`migrationFixedRows({fixed_cohort:{status:"available",days:["2026-12-10T00:00:00Z","2026-12-11T00:00:00Z"],candidate_counts:[1,1],depth:{"2":{buy:{matched_pools:1,gns:[0,5]}}}}},"2","buy",Date.parse("2026-12-12")).length`),2);

assert.match(run(`migrationSynchronizedPanel({})`),/No eligible synchronized/);

assert.match(run(`gnsSpotComparisonPage.toString()`),/selectedVenueHistoryPanel\(\)/);
assert.match(run(`selectedVenueHistoryPanel.toString()`),/historicalObservedShare/);

assert.match(run(`gnsSpotComparisonPage.toString()`),/fixedSellComparisonPanel\(d\)/);
assert.match(run(`gnsSpotComparisonPage.toString()`),/comparison\/fixed-pool-history/);
assert.match(run(`gnsSpotComparisonPage.toString()`),/delistingImpactReport\(\)/);
