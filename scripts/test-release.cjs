// Run existing fixture-based tests on a temporary reconstructed checkout.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
const {materialize}=require('./prepare-pages.cjs');
const root=path.join(__dirname,'..'),temp=fs.mkdtempSync(path.join(os.tmpdir(),'gf-release-'));
try{
 materialize(root,temp,{staticAssets:true});
 for(const n of ['src','scripts','tests','.github'])fs.cpSync(path.join(root,n),path.join(temp,n),{recursive:true});
 for(const n of ['TODO.md','FRONTEND-TODO.md'])if(fs.existsSync(path.join(root,n)))fs.copyFileSync(path.join(root,n),path.join(temp,n));
 const tests=fs.readdirSync(path.join(temp,'tests')).filter(n=>n.endsWith('.test.cjs')).map(n=>path.join(temp,'tests',n));
 const result=spawnSync(process.execPath,['--test','--test-concurrency=4',...tests],{cwd:temp,stdio:'inherit'});
 if(result.error)throw result.error;process.exitCode=result.status??1;
}finally{fs.rmSync(temp,{recursive:true,force:true});}
