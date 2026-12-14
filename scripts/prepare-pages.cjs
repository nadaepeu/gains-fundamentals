// Build a verified compact-only site; reconstruct raw JSON only for offline fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {openPublication,readSafe}=require('./public-data.cjs');
const root=path.join(__dirname,'..');
const STATIC=['index.html','app.js','style.css','version.json','gains-logo.webp','.nojekyll','public-data-worker.js'];
function materialize(root,dest,{staticAssets=false,compactOnly=false}={}){
 const p=openPublication(root);p.verify();
 if(compactOnly)assert.ok(p.manifest.transport_v1,"Compact transport required for Pages deployment");
 fs.mkdirSync(dest,{recursive:true});
 const put=(name,raw)=>{const target=path.join(dest,name);if(fs.existsSync(target)){assert.ok(fs.lstatSync(target).isFile()&&!fs.lstatSync(target).isSymbolicLink(),'Unsafe destination');assert.ok(fs.readFileSync(target).equals(raw),'Refusing to overwrite differing file: '+name);return;}fs.writeFileSync(target,raw,{flag:'wx'});};
 for(const name of Object.keys(p.manifest.files))if(!compactOnly||name==='metrics.json')put(name,p.logical(name));
 put('publication.json',readSafe(root,'publication.json'));
 if(path.resolve(root)!==path.resolve(dest))for(const name of p.chunks)put(name,readSafe(root,name));
 if(staticAssets)for(const name of STATIC)put(name,readSafe(root,name));
 const logical=Object.values(p.manifest.files).reduce((n,m)=>n+m.bytes,0), compressed=[...p.chunks].reduce((n,name)=>n+fs.statSync(path.join(root,name)).size,0);
 console.log(`Verified ${Object.keys(p.manifest.files).length} logical files (${logical} bytes), ${p.chunks.size} unique compressed chunks (${compressed} bytes).`);
}
if(require.main===module){
 if(process.argv[2]==='--materialize'){materialize(root,root);}
 else {const dest=path.resolve(process.argv[2]||path.join(root,'_site'));assert.notEqual(dest,path.resolve(root));if(fs.existsSync(dest))assert.equal(fs.readdirSync(dest).length,0,'Use an empty staging directory');materialize(root,dest,{staticAssets:true,compactOnly:true});}
}
module.exports={materialize};
