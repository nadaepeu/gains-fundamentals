const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'app.js'),'utf8'),loads=[];
const publication=require('../scripts/public-data.cjs').openPublication(root);
const fixtureClock=Date.parse(JSON.parse(fs.readFileSync(path.join(root,'metrics.json'),'utf8')).observed_at)+3600000;
class FixedDate extends Date {constructor(...args){super(...(args.length?args:[fixtureClock]));}static now(){return fixtureClock;}}
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){}});return nodes.get(id)};
const ctx=vm.createContext({console,Date:FixedDate,TextEncoder,AbortSignal,URL,crypto:webcrypto,document:{addEventListener(){},getElementById:get},window:{addEventListener(){}},location:{hash:'#news'},fetch:async url=>{const name=url.split('?')[0];loads.push(name);return {ok:true,text:async()=>publication.logical(name).toString('utf8')};}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"treasury_lp_history"},"treasury/liquidity",{})'),false,'POL history must be loaded on the POL tab even when the baseline lacks history');
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"pol_depth"},"treasury/liquidity",{})'),false,'POL depth attribution must load on its own tab');
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"pol_depth"},"overview",{})'),true,'POL depth is deferred on overview');
 for(const profile of ['distribution','distribution/all','distribution/lending','sources'])assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'external_perp_markets'},${JSON.stringify(profile)}, {})`),false,profile);
 for(const profile of ['overview','distribution/cex','distribution/staking','trading'])assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'external_perp_markets'},${JSON.stringify(profile)}, {})`),true,profile);

 for(const profile of ['distribution/all','distribution/cex','distribution/staking','distribution/hourly','distribution/vault','distribution/capital-migration','distribution/delisting-cex'])assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'dex_swap_history'},${JSON.stringify(profile)}, {})`),true,profile);
 for(const profile of ['distribution/dex','distribution/comparison','distribution/delisting','distribution/delisting-dex','sources'])assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'dex_swap_history'},${JSON.stringify(profile)}, {})`),false,profile);
 // Trading overview can reuse verified summaries, but evidence tabs cannot.
 const settlementField={scope:'aggregates',key:'trader_pnl_periods',overview_v1:{schema:1,calendar_periods:{},daily_history:{schema:1,rows:[]}}};
 ctx.settlementField=settlementField;
 assert.equal(run('profileProjection(settlementField,"trading/overview")'),true);
 assert.equal(run('profileProjection(settlementField,"trading/settlements")'),false);
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"trader_pnl_periods"},"trading/overview",{})'),false,'legacy publications must load full settlement evidence');
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"daily_pair_volume"},"trading/financials",{})'),false);
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"daily_pair_volume"},"trading/overview",{})'),true);
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"position_risk"},"trading/positions",{})'),false);
 for(const profile of ['trading/settlements','trading/history','trading/financials'])assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'position_risk'},${JSON.stringify(profile)}, {})`),true);
 ctx.exposureCore={chains:[{chain:'base'}],aggregates:{gns_distribution:{trader_staking:[{chain:'base',open_pnl_estimate:{exposure_coverage:{schema:1}}}]}}};
 for(const profile of ['trading/overview','trading/coverage']){
   assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'position_risk'},${JSON.stringify(profile)}, exposureCore)`),true);
   assert.equal(run(`mayDeferMetrics({scope:'aggregates',key:'position_risk'},${JSON.stringify(profile)}, {})`),false);
 }
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"position_risk"},"trading/open-pnl",exposureCore)'),false);

 // Protocol-only financial projections never replace peer comparison inputs.
 ctx.gainsFinancialField={scope:'root',key:'financials',overview_v1:[{protocol:'gains-network'}]};
 for(const profile of ['trading/overview','trading/financials','trading/history','trading/coverage','trading/positions','trading/open-pnl','trading/settlements','treasury/liquidity','distribution/staking','distribution/hourly']){
   assert.equal(run(`profileProjection(gainsFinancialField,${JSON.stringify(profile)})`),true,profile);
   assert.equal(run(`mayDeferMetrics({scope:'root',key:'financials'},${JSON.stringify(profile)}, {})`),false,'legacy '+profile);
 }
 for(const profile of ['markets','sources','sources/markets','distribution/comparison'])assert.equal(run(`profileProjection(gainsFinancialField,${JSON.stringify(profile)})`),false,profile);
 // A deferred but not materialized projection must trigger hydration.
 run('overviewMetricsOnly=true;acceptedDeferredFields=[settlementField];acceptedProjectionFields.clear()');
 assert.equal(run('routeMetricsReady("trading/overview")'),false);
 run('acceptedProjectionFields.add("aggregates:trader_pnl_periods")');
 assert.equal(run('routeMetricsReady("trading/overview")'),true);
 assert.equal(run('routeMetricsReady("trading/settlements")'),false);
 assert.equal(run('routeMetricsReady("sources")'),false);
 run('overviewMetricsOnly=false;acceptedDeferredFields=[];acceptedProjectionFields.clear()');
 const raw=await run('readCompleteMetrics(false,"news")'),partial=JSON.parse(raw),spec=partial.aggregates._publication_parts;
 assert.ok(spec.fields.length>0);assert.ok(!spec.fields.some(f=>f.key==='news'));assert.ok(spec.fields.some(f=>f.key==='position_risk'));
 for(const f of spec.fields)for(const p of f.parts)assert.ok(!loads.includes(p.file),p.file);
 const newsCached=new Set(run('[...verifiedMetricsParts.keys()]'));ctx.raw=raw;run('acceptMetrics(raw,true,"news");autoRefresh=false');
 assert.equal(run('routeMetricsReady("news")'),true);assert.equal(run('routeMetricsReady("treasury")'),false);
 assert.equal(run('routeMetricsReady("trading")'),false);assert.equal(run('routeNeedsArchive("news")'),true);
 // The route guard must not paint missing required fields as absent data.
 run('location.hash="#trading";render()');assert.match(get('notice').textContent,/Loading required metrics/);
 run('showUpdate=()=>{};render=()=>{if(!routeMetricsReady(currentRoute()))throw Error("Partial render")};loadPublishedGovernance=async()=>false;loadDailyGovernance=async()=>false;checkUpdates=async()=>{}');
 loads.length=0;await run('load(false,false,"trading")');assert.equal(run('routeMetricsReady("trading")'),true);assert.equal(run('autoRefresh'),false);assert.ok(!loads.includes('metrics.json'),'pinned navigation must not fetch a newer core');
 const allParts=JSON.parse(run('acceptedMetricsCore')).aggregates._publication_parts.fields.flatMap(f=>f.parts);
 assert.ok(!allParts.some(p=>newsCached.has(p.sha256+':'+p.bytes)&&loads.includes(p.file)),'resident verified content must not refetch');
 const fullExpected=await require('./metrics-fixture.cjs').readMetricsFixture(root);
 assert.equal(await run('ensureFullMetrics()'),true);assert.equal(run('overviewMetricsOnly'),false);assert.deepEqual(JSON.parse(run('loadedMetricsText')),fullExpected);
 // Compare rendered HTML for every view on each selective route. Sources loads everything.
 ctx.full=fullExpected;ctx.archive=JSON.parse(publication.logical('governance_daily.json').toString('utf8'));run('dailyGovernance=archive;data=validate(JSON.parse(JSON.stringify(full)))');
 const fullData=run('data');ctx.fullData=fullData;
 for(const route of run('pages')){
   if(route==='sources')continue;
   ctx.route=route;const routeRaw=await run('readCompleteMetrics(true,route)');ctx.routeData=JSON.parse(routeRaw);delete ctx.routeData.aggregates._publication_parts;
   run('routeData=validate(routeData);overviewMetricsOnly=false');
   for(const view of run('viewState(route)?.[1]||[""]')){
     ctx.view=view;run('selectedChain="all";setViewState(route,view);data=fullData');const a=run('renderPage(route)');
     run('data=routeData');assert.equal(run('renderPage(route)'),a,route+'/'+view);
   }
 }
 // Narrow tab profiles must match the complete renderer, including help/health evidence.
 for(const profile of run('Object.keys(TAB_REQUIRED_FIELDS)')){
   const [route,view]=profile.split('/');ctx.route=route;ctx.view=view;
   const tabRaw=await run(`readCompleteMetrics(true,${JSON.stringify(profile)})`);ctx.tabData=JSON.parse(tabRaw);delete ctx.tabData.aggregates._publication_parts;
   run('tabData=validate(tabData);selectedChain="all";setViewState(route,view);data=fullData;overviewMetricsOnly=false');const expected=run('renderPage(route)');
   run('data=tabData');assert.equal(run('renderPage(route)'),expected,profile);
   run('selectedChain="arbitrum";data=fullData');const chainExpected=run('renderPage(route)');run('data=tabData');assert.equal(run('renderPage(route)'),chainExpected,profile+'/arbitrum');
 }
 // The POL tab needs only the validated current inventory projection, not the full distribution history.
 assert.equal(run('profileProjection({scope:"aggregates",key:"gns_distribution",overview_v1:{dex_principal_inventory:{}}},"treasury/liquidity")'),true);
 assert.equal(run('profileProjection({scope:"aggregates",key:"gns_distribution",overview_v1:{}},"treasury/liquidity")'),false);
 assert.equal(run('profileProjection({scope:"aggregates",key:"gns_distribution",overview_v1:{dex_principal_inventory:{}}},"distribution/dex")'),false);
 // Historical coverage must retain its evidence and not hydrate unrelated research.
 for(const key of ['gns_distribution','legacy_nfts','vault_coverage_history','vault_hourly_coverage','supply_boundary_history','treasury_composition_history','treasury_lp_history','dex_liquidity_history','dex_event_history','dex_swap_history'])assert.equal(run(`mayDeferMetrics({scope:"aggregates",key:${JSON.stringify(key)}},"sources/history",full)`),false,key);
 for(const key of ['delisting_watch','position_risk','daily_pair_volume','pol_depth','expanded_pol_history','news'])assert.equal(run(`mayDeferMetrics({scope:"aggregates",key:${JSON.stringify(key)}},"sources/history",full)`),true,key);
 assert.equal(run('profileProjection(settlementField,"sources/history")'),true);
 // Lightweight Sources tabs must not require unrelated governance archives.
 for(const view of ['collection','methods','wallets','markets']){ctx.view=view;run('setViewState("sources",view)');assert.equal(run('routeNeedsArchive("sources")'),false);}
 for(const view of ['history','monitoring','governance']){ctx.view=view;run('setViewState("sources",view)');assert.equal(run('routeNeedsArchive("sources")'),true);}
 // The browser-only lazy renderer must not run a closed evidence callback.
 run('data=fullData;selectedChain="all";uiPrefs.clear();let researchCalls=0;let testResearch=()=>{researchCalls++;return "<p>Evidence</p>"};lazyResearchActive=true');
 assert.match(run('researchDetails("test/key","Evidence",testResearch)'),/data-lazy-research="test\/key"/);
 assert.equal(run('researchCalls'),0);
 assert.equal(run('lazyResearchBodies.get("test/key").body()'),'<p>Evidence</p>');assert.equal(run('researchCalls'),1);
 run('uiPrefs.set("test/key",true)');assert.match(run('researchDetails("test/key","Evidence",testResearch)'),/<p>Evidence<\/p>/);assert.equal(run('researchCalls'),2);
 run('uiPrefs.clear();lazyResearchBodies.clear();lazyResearchActive=false');const eager=run('overview()');
 const lazy=run('lazyResearchActive=true;overview()');assert.ok(lazy.length<eager.length);assert.match(lazy,/data-lazy-research="overview\/financial-detail"/);assert.equal(run('lazyResearchBodies.get("overview/financial-detail").snapshot===data'),true);
 // Overview keeps high-level health visible and all secondary evidence available on demand.
 assert.ok(lazy.indexOf('Protocol balance sheet &amp; market')<lazy.indexOf('Protocol financials'));
 assert.match(lazy,/Vault risk watch/);assert.match(lazy,/Recent trader realized P&amp;L history/);assert.equal((eager.match(/Recent trader realized P&amp;L history/g)||[]).length,1);assert.match(lazy,/Trading volume · 24h/);assert.match(lazy,/Open positions &amp; trading diagnostics/);assert.doesNotMatch(lazy,/overview-shortcuts/);
 assert.match(lazy,/data-delisting-open="1"/);
 for(const key of ['trading-summary','financial-history','ownership-evidence','vault-detail','trading-detail','holdings-detail','wallet-directory','financial-detail']){
   const k='overview/'+key;ctx.detailKey=k;
   assert.ok(lazy.includes('data-lazy-research="'+k+'"'),k);
   const html=run('lazyResearchBodies.get(detailKey).body()');assert.ok(html.length>0,k);
   run('uiPrefs.set(detailKey,true)');assert.ok(!run('overview()').includes('data-lazy-research="'+k+'"'),k);
   run('uiPrefs.delete(detailKey)');
 }
 console.log('Overview initial markup: '+Buffer.byteLength(lazy)+' bytes; fully rendered evidence: '+Buffer.byteLength(eager)+' bytes.');
 run('lazyResearchActive=false;lazyResearchBodies.clear()');
 // Current publisher provides compact Overview projections. Validate every
 // reporting period, both holdings units, and on-demand hydration from a page
 // that deferred (rather than projected) a required field.
 const originalCore=JSON.parse(fs.readFileSync(path.join(root,'metrics.json'),'utf8'));
 const projections=originalCore.aggregates?._publication_parts?.fields?.filter(f=>Object.hasOwn(f,'overview_v1'))||[];
 if(projections.length){
   ctx.projectedRaw=await run('readCompleteMetrics(true,"overview")');
   run('acceptMetrics(projectedRaw,true,"overview")');
   assert.equal(run('routeMetricsReady("overview")'),true);
   assert.ok(run('acceptedProjectionFields.size')>0);
   assert.equal(run('routeMetricsReady("sources")'),false);
   assert.deepEqual(JSON.parse(run('JSON.stringify(data.financials.map(r=>r.protocol))')),['gains-network']);
   ctx.projectedData=run('data');
   for(const p of ['1d','7d','30d','365d','all'])for(const unit of ['gns','usd']){
     ctx.p=p;ctx.unit=unit;
     run('valuationPeriod=p;distributionHistoryUnit=unit;data=fullData');
     const expected=run('overview()');
     run('data=projectedData');assert.equal(run('overview()'),expected,p+'/'+unit);
     const expectedHealth=run('data=fullData;JSON.stringify(pageHealthRows("overview",Date.parse(data.observed_at)))');
     run('data=projectedData');assert.equal(run('JSON.stringify(pageHealthRows("overview",Date.parse(data.observed_at)))'),expectedHealth);
   }
   ctx.newsRaw=await run('readCompleteMetrics(true,"news")');run('acceptMetrics(newsRaw,true,"news")');
   assert.equal(run('routeMetricsReady("overview")'),false,'a deferred field is not an accepted projection');
   run('location.hash="#overview"');await run('load(false,false,"overview")');
   assert.equal(run('routeMetricsReady("overview")'),true);
   assert.equal(await run('ensureFullMetrics()'),true);
   assert.deepEqual(JSON.parse(run('loadedMetricsText')),fullExpected);
 }
 // Future aggregate fields remain eager; absent published alias registry keeps timelock aliases eager.
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"future_field"},"news",full)'),false);
 assert.equal(run('mayDeferMetrics({scope:"aggregates",key:"timelocks"},"news",{aggregates:{}})'),false);
 assert.equal(run('mayDeferMetrics({scope:"root",key:"financials"},"news",full)'),false);
 console.log('Route metrics: selective fetches, pinned navigation, complete JSON export, all selective page/tab render parity and unknown-field guards passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
