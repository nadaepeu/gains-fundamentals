const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {readMetricsFixture}=require('./metrics-fixture.cjs');
(async()=>{const snapshot=await readMetricsFixture(),src=fs.readFileSync('app.js','utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#distribution/dex'},snapshot});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);const run=s=>vm.runInContext(s,ctx);run('data=validate(JSON.parse(JSON.stringify(snapshot)));lazyResearchActive=true;uiPrefs.clear();lazyResearchBodies.clear();distributionView="dex"');
for(const [view,active] of [['dex','all'],['vault','staking'],['capital-migration','delisting']]){const nav=run(`distributionDomainLinks('${view}')`);assert.equal((nav.match(/aria-current="true"/g)||[]).length,1);assert.ok(nav.includes(`href="#distribution/${active}" aria-current="true"`));}
const h=run('dexMarketPage()');assert.ok(h.indexOf('id="dex-depth"')<h.indexOf('id="dex-aggregate"'));for(const id of ['dex-history','dex-events','dex-turnover','dex-fees']){assert.ok(h.includes(`data-lazy-research="dex/workbench/${id}"`));assert.ok(run(`lazyResearchBodies.get('dex/workbench/${id}').body()`).length>0);}
if(h.includes('id="dexCustomTargetForm"')){assert.match(h,/data-lazy-research="dex\/preset-targets"/);assert.match(run(`lazyResearchBodies.get('dex/preset-targets').body()`),/Target USD/);}
console.log('DEX active domains, target ordering and deferred historical evidence passed');})().catch(e=>{console.error(e);process.exitCode=1;});
