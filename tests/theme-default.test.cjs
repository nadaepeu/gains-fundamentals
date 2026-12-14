const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/06-ui-runtime.js'),'utf8');
const block=src.slice(src.indexOf('const themeNames='),src.indexOf("$('upload').onchange="));
function start(store,blocked=false){
 const classes=new Set(['dark']),button={setAttribute(){}},style={};
 const context=vm.createContext({document:{documentElement:{style},body:{classList:{add:x=>classes.add(x),remove:(...xs)=>xs.forEach(x=>classes.delete(x))}}},$:()=>button,localStorage:{getItem:k=>{if(blocked)throw Error('blocked');return store[k]},setItem:(k,v)=>{if(blocked)throw Error('blocked');store[k]=v}}});
 vm.runInContext(block,context);return {classes,button,style};
}
assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/content="dark light"/);
assert.match(fs.readFileSync(path.join(root,'index.html'),'utf8'),/<body class="dark">/);
assert.match(fs.readFileSync(path.join(root,'style.css'),'utf8'),/:root\{color-scheme:dark;/);
const store={'gf-theme-v2':'synthwave'};let x=start(store);assert.equal(x.button.textContent,'Dark');assert.deepEqual([...x.classes],['dark']);assert.equal(x.style.colorScheme,'dark');x.button.onclick();assert.equal(x.button.textContent,'Light');assert.equal(x.style.colorScheme,'light');assert.equal(start(store).button.textContent,'Light');x.button.onclick();assert.equal(start(store).button.textContent,'Synthwave');assert.equal(start({'gf-theme-v3':'invalid'}).button.textContent,'Dark');assert.equal(start({},true).button.textContent,'Dark');
console.log('Dark default, legacy migration, explicit preference and blocked storage passed');
