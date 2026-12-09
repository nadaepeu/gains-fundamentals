// Read-only audit: never print matched IP addresses or endpoint URLs.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..'),src=fs.readFileSync(path.join(root,'src/01-core.js'),'utf8');
const ctx=vm.createContext({URL});vm.runInContext(src.slice(src.indexOf('function redactIpText('),src.indexOf('const $=')),ctx);
const {redactIpText,privateSourceLink}=ctx;
function count(value){if(typeof value==='string')return Number(redactIpText(value)!==value||(/https?:\/\//i.test(value)&&privateSourceLink(value)));if(Array.isArray(value))return value.reduce((n,v)=>n+count(v),0);if(value&&typeof value==='object')return Object.entries(value).reduce((n,[k,v])=>n+count(k)+count(v),0);return 0;}
(async()=>{
 const paths=process.argv.slice(2);if(!paths.length)paths.push(...fs.readdirSync(root).filter(n=>/^(?:metrics(?:-part-\d{4})?|governance_(?:audit|daily)|governance-\d{4}-(?:0[1-9]|1[0-2]))\.json$/.test(n)).map(n=>path.join(root,n)));
 let hits=0;for(let i=0;i<paths.length;i++){const value=JSON.parse(fs.readFileSync(paths[i],'utf8')),n=count(value);hits+=n;if(n)console.error(`Export ${i+1}: ${n} IP-like string(s) found; values suppressed.`);}
 if(process.argv.length===2){const complete=await require('../tests/metrics-fixture.cjs').readMetricsFixture(root),n=count(complete);hits+=n;if(n)console.error(`Reassembled metrics: ${n} IP-like string(s) found; values suppressed.`);}
 if(hits){console.error('Privacy audit failed. Inspect and sanitize the source locally before publishing.');process.exitCode=1;}else console.log(`Privacy audit: no IP-like strings detected in ${paths.length} inspected exports${process.argv.length===2?' or reassembled metrics':''}.`);
})().catch(()=>{console.error('Privacy audit could not read or reassemble exports.');process.exitCode=1;});
