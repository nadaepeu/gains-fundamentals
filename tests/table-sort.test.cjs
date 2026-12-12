const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/06-ui-runtime.js'), 'utf8');
const start = source.indexOf('const sortPrefs=');
const end = source.indexOf('const renderers=', start);
assert.ok(start >= 0 && end > start);
function cell(text) {
  return {textContent:text, childNodes:[{nodeType:3,textContent:text}], querySelector(){return null;}};
}
function row(id,text) {
  const classes = new Set();
  return {id,cells:[cell(text)],classList:{contains:v=>classes.has(v),add:v=>classes.add(v)},querySelector(){return null;}};
}
const rows = [row('low','2'),row('high','10'),row('tie','2'),row('unknown','—'),row('total','Total')];
const body = {rows:[...rows],append(r){if(r.fragment){for(const child of r.children)this.append(child);return;}this.rows.splice(this.rows.indexOf(r),1);this.rows.push(r);}};
const header = {textContent:'Amount',attrs:{},setAttribute(k,v){this.attrs[k]=v;},append(b){this.button=b;}};
const root = {querySelectorAll(){return [{tHead:{rows:[{cells:[header]}]},tBodies:[body]}];}};
const document = {createDocumentFragment(){return {fragment:true,children:[],append(r){this.children.push(r);}};},createElement(){return {setAttribute(){},addEventListener(_,fn){this.click=fn;}};}};
const ctx = vm.createContext({root,document});
vm.runInContext(source.slice(start,end),ctx);
vm.runInContext(`let reads=0; const realSortValue=sortValue; sortValue=(...args)=>{reads++;return realSortValue(...args);}; sortPrefs.set('test/table/0/Amount',{col:0,dir:1}); sortableTables(root,'test');`,ctx);
assert.deepEqual(body.rows.map(r=>r.id),['low','tie','high','unknown','total']);
assert.equal(vm.runInContext('reads',ctx),rows.length);
assert.equal(header.attrs['aria-sort'],'ascending');
// A new sort must recompute current cell values; no persistent cache may hide changes.
rows[0].cells[0]=cell('30');
header.button.click();
assert.deepEqual(body.rows.map(r=>r.id),['low','high','tie','unknown','total']);
assert.equal(header.attrs['aria-sort'],'descending');
console.log('Table sort: stable ties, missing values, total placement, fresh sort keys and one parse per row passed.');
