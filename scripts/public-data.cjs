// Reconstruct logical public JSON from either the original layout or compact chunks.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const logicalPattern=/^(metrics(?:-part-\d{4})?|governance_(?:audit|daily)|governance-\d{4}-(?:0[1-9]|1[0-2])|governance-(?:recent|\d{4}-(?:0[1-9]|1[0-2]))-part-\d{4}|delisting-(?:summary|baselines|cex-daily|dex-depth|execution-quotes|exchange-flows|lp-flows|pol|coverage|manifest))\.json$/;
const chunkPattern=/^public-chunk-([0-9a-f]{64})\.gz$/;
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
function checked(raw,meta,name){assert.ok(meta&&Number.isSafeInteger(meta.bytes)&&meta.bytes>0&&raw.length===meta.bytes,`Byte count: ${name}`);assert.equal(digest(raw),meta.sha256,`Checksum: ${name}`);return raw;}
function readSafe(root,name){const p=path.join(root,name);assert.ok(fs.lstatSync(p).isFile()&&!fs.lstatSync(p).isSymbolicLink(),`Unsafe file: ${name}`);return fs.readFileSync(p);}
function openPublication(root){
 const manifest=JSON.parse(readSafe(root,'publication.json'));
 assert.equal(manifest.schema,1);assert.ok(manifest.files?.['metrics.json']);
 const entries=Object.entries(manifest.files);assert.ok(entries.length<=2000,'Logical file limit');
 const transport=manifest.transport_v1??null;
 if(transport){assert.equal(typeof transport,'object');assert.deepEqual(Object.keys(transport).sort(),Object.keys(manifest.files).sort(),'Transport coverage');}
 const chunks=new Set(),memo=new Map();
 function logical(name){
  assert.match(name,logicalPattern);assert.ok(Object.hasOwn(manifest.files,name));
  const meta=manifest.files[name];assert.ok(Number.isSafeInteger(meta.bytes)&&meta.bytes>0&&meta.bytes<=(name==='governance_daily.json'||/^governance-\d{4}-(?:0[1-9]|1[0-2])\.json$/.test(name)?250_000_000:50_000_000),'Logical byte limit');
  if(!transport)return checked(readSafe(root,name),meta,name);
  const specs=transport[name];assert.ok(Array.isArray(specs)&&specs.length>0&&specs.length<=4096,'Chunk count');
  let total=0;const buffers=[];
  for(const spec of specs){
   const match=chunkPattern.exec(spec.file);assert.ok(match,'Invalid chunk filename');
   assert.ok(Number.isSafeInteger(spec.bytes)&&spec.bytes>0&&spec.bytes<=1_000_000&&Number.isSafeInteger(spec.gzip_bytes)&&spec.gzip_bytes>0&&spec.gzip_bytes<=1_001_024,'Chunk bounds');
   total+=spec.bytes;assert.ok(total<=meta.bytes,'Logical output limit');chunks.add(spec.file);
   const key=spec.file+':'+spec.sha256+':'+spec.bytes+':'+spec.gzip_bytes;
   let raw=memo.get(key);
   if(!raw){const packed=checked(readSafe(root,spec.file),{bytes:spec.gzip_bytes,sha256:match[1]},spec.file);raw=checked(zlib.gunzipSync(packed,{maxOutputLength:spec.bytes}),spec,spec.file);if(memo.size<256)memo.set(key,raw);}
   buffers.push(raw);
  }
  const raw=checked(Buffer.concat(buffers,total),meta,name);
  if(fs.existsSync(path.join(root,name)))assert.ok(readSafe(root,name).equals(raw),`Conflicting raw fallback: ${name}`);
  return raw;
 }
 function verify(){for(const [name] of entries)JSON.parse(logical(name));return {files:entries.length,chunks:chunks.size};}
 return {manifest,logical,verify,chunks};
}
module.exports={openPublication,logicalPattern,chunkPattern,readSafe};
