const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib');
const {overlay}=require('../scripts/overlay-publication.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function fixture(dir,date){
 const raw=Buffer.from(JSON.stringify({schema:1,observed_at:date})),packed=zlib.gzipSync(raw),file='public-chunk-'+hash(packed)+'.gz',meta={bytes:raw.length,sha256:hash(raw)};
 fs.writeFileSync(path.join(dir,'metrics.json'),raw);fs.writeFileSync(path.join(dir,file),packed);fs.writeFileSync(path.join(dir,'publication.json'),JSON.stringify({schema:1,files:{'metrics.json':meta},transport_v1:{'metrics.json':[{...meta,file,gzip_bytes:packed.length}]}}));return file;
}
test('overlay preserves source and rejects stale, corrupt or surplus data before changes',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gf-overlay-'));try{
 const root=path.join(dir,'main'),source=path.join(dir,'data');fs.mkdirSync(root);fs.mkdirSync(source);
 const old=fixture(root,'2026-12-13T00:00:00Z'),fresh=fixture(source,'2026-12-14T00:00:00Z');fs.writeFileSync(path.join(root,'app.js'),'source');fs.writeFileSync(path.join(source,'app.js'),'not source');
 fs.writeFileSync(path.join(source,'metrics-part-0001.json'),'{}');assert.throws(()=>overlay(root,source),/Unexpected/);assert.ok(fs.existsSync(path.join(root,old)));fs.unlinkSync(path.join(source,'metrics-part-0001.json'));
 overlay(root,source);assert.equal(fs.readFileSync(path.join(root,'app.js'),'utf8'),'source');assert.ok(!fs.existsSync(path.join(root,old)));assert.ok(fs.existsSync(path.join(root,fresh)));
 fs.rmSync(source,{recursive:true});fs.mkdirSync(source);const stale=fixture(source,'2026-12-12T00:00:00Z');assert.throws(()=>overlay(root,source),/predates/);fs.writeFileSync(path.join(source,stale),'bad');assert.throws(()=>overlay(root,source),/Byte count/);assert.ok(fs.existsSync(path.join(root,fresh)));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
