const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {webcrypto}=require('node:crypto');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'app.js'),'utf8'),loads=[];
const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{setAttribute(){}});return nodes.get(id)};
const ctx=vm.createContext({console,TextEncoder,AbortSignal,URL,crypto:webcrypto,document:{addEventListener(){},getElementById:get},window:{addEventListener(){}},location:{hash:'#news'},fetch:async url=>{const name=url.split('?')[0];loads.push(name);return {ok:true,text:async()=>fs.readFileSync(path.join(root,name),'utf8')};}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
(async()=>{
 const raw=await run('readCompleteMetrics(false,"news")'),partial=JSON.parse(raw),spec=partial.aggregates._publication_parts;
 assert.ok(spec.fields.length>0);assert.ok(!spec.fields.some(f=>f.key==='news'));assert.ok(spec.fields.some(f=>f.key==='position_risk'));
 for(const f of spec.fields)for(const p of f.parts)assert.ok(!loads.includes(p.file),p.file);
 const newsLoads=loads.slice();ctx.raw=raw;run('acceptMetrics(raw,true,"news");autoRefresh=false');
 assert.equal(run('routeMetricsReady("news")'),true);assert.equal(run('routeMetricsReady("treasury")'),false);
 assert.equal(run('routeMetricsReady("trading")'),false);assert.equal(run('routeNeedsArchive("news")'),false);
 // The route guard must not paint missing required fields as absent data.
 run('location.hash="#treasury";render()');assert.match(get('notice').textContent,/Loading required metrics/);
 run('showUpdate=()=>{};render=()=>{if(!routeMetricsReady(currentRoute()))throw Error("Partial render")};loadPublishedGovernance=async()=>false;loadDailyGovernance=async()=>false;checkUpdates=async()=>{}');
 loads.length=0;await run('load(false,false,"treasury")');assert.equal(run('routeMetricsReady("treasury")'),true);assert.equal(run('autoRefresh'),false);assert.ok(!loads.includes('metrics.json'),'pinned navigation must not fetch a newer core');
 assert.ok(!newsLoads.filter(f=>f.startsWith('metrics-part-')).some(f=>loads.includes(f)),'already verified pieces must not refetch');
 const fullExpected=await require('./metrics-fixture.cjs').readMetricsFixture(root);
 assert.equal(await run('ensureFullMetrics()'),true);assert.equal(run('overviewMetricsOnly'),false);assert.deepEqual(JSON.parse(run('loadedMetricsText')),fullExpected);
 // Compare rendered HTML for every view on each selective route. Sources loads everything.
 ctx.full=fullExpected;ctx.archive=JSON.parse(fs.readFileSync(path.join(root,'governance_daily.json'),'utf8'));run('dailyGovernance=archive;data=validate(JSON.parse(JSON.stringify(full)))');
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
