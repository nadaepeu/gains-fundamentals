const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('app.js','utf8'),ctx=vm.createContext({console,document:{addEventListener(){}},window:{addEventListener(){}},location:{hash:'#overview'}});
vm.runInContext(src.slice(0,src.indexOf("$('update').onclick=")),ctx);
const run=s=>vm.runInContext(s,ctx);
for(const v of ['null','undefined',"'—'","'N/A'"])assert.match(run(`kpi('Test',${v})`),/<small>Unavailable<\/small>/);
assert.match(run("kpi('Test','—','Incomplete coverage')"),/<small>Incomplete coverage<\/small>/);
assert.doesNotMatch(run("kpi('Test','$0')"),/Unavailable/);
assert.doesNotMatch(run("kpi('Test','0')"),/Unavailable/);
assert.match(run("kpi('Test','<img>')"),/&lt;img&gt;/);
console.log('Shared KPI availability tests passed');

assert.match(run("kpi('Test','N/A','', '', 5)"),/class="kpi kpi-unavailable"/);
assert.doesNotMatch(run("kpi('Test','N/A','', '', 5)"),/metric-good|>N\/A</);
assert.doesNotMatch(run("kpi('Test',0)"),/kpi-unavailable/);
