#!/usr/bin/env python3
"""Exercise the bounded decompression worker in a real Chromium JS engine offline."""
import base64
import gzip
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def main():
    raw = ('{"amount":"123456789012345678901234567890","label":"α😀"}\n'*1000).encode()
    packed = gzip.compress(raw, mtime=0)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
        try:
            page = browser.new_page()
            result = page.evaluate('''async ({source,packed,raw,size})=>{
                const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'})),w=new Worker(url);
                try {
                    const req=(id,bytes)=>new Promise((resolve,reject)=>{
                        const timer=setTimeout(()=>reject(Error('worker timeout')),10000);
                        w.onmessage=({data})=>{clearTimeout(timer);resolve(data);};
                        w.onerror=()=>{clearTimeout(timer);reject(Error('worker error'));};
                        const data=Uint8Array.from(atob(packed),c=>c.charCodeAt(0));w.postMessage({id,packed:data,bytes},[data.buffer]);
                    });
                    const ok=await req(1,size),bad=await req(2,size-1);
                    const equal=ok.raw instanceof Uint8Array&&ok.raw.length===size&&ok.raw.every((v,i)=>v===raw.charCodeAt(i));
                    return equal&&ok.id===1&&bad.id===2&&bad.error===true;
                } finally {w.terminate();URL.revokeObjectURL(url);}
            }''', {'source':(ROOT/'public-data-worker.js').read_text(), 'packed':base64.b64encode(packed).decode(), 'raw':raw.decode('latin1'), 'size':len(raw)})
            assert result, 'Worker must preserve all bytes and reject oversized output'
            print('Chromium gzip worker: exact Unicode/large-number bytes and decompression bounds passed.')
        finally:
            browser.close()

if __name__ == '__main__':
    main()
