'use strict';
// Bounded streaming decompression off the UI thread. The caller verifies both
// compressed and reconstructed SHA-256 identities, including worker responses.
self.onmessage=async({data:{id,packed,bytes}})=>{
 try{
  if(!Number.isSafeInteger(bytes)||bytes<1||bytes>1000000||!(packed instanceof Uint8Array)||packed.length>1001024)throw Error('Invalid chunk bounds');
  const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const out=new Uint8Array(bytes);let offset=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;if(offset+value.length>bytes)throw Error('Chunk exceeds output limit');out.set(value,offset);offset+=value.length;}}finally{await reader.cancel().catch(()=>{});}
  if(offset!==bytes)throw Error('Chunk size mismatch');self.postMessage({id,raw:out},[out.buffer]);
 }catch{self.postMessage({id,error:true});}
};
