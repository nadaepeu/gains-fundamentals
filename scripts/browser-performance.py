#!/usr/bin/env python3
"""Measure Overview on desktop/mobile. HTTP mode measures actual local browser
navigation; --isolated measures parse/render and notification geometry only.
Requires playwright and Chromium; no external RPCs or paid services.
"""
import argparse
import json
import mimetypes
import os
import re
import statistics
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
VIEWPORTS = {'desktop': {'width': 1440, 'height': 900}, 'mobile': {'width': 390, 'height': 844}}


def geometry(page):
    return page.evaluate('''() => ({top:document.querySelector('#content').getBoundingClientRect().top,
        header:document.querySelector('.top').getBoundingClientRect().height,
        scrollWidth:document.documentElement.scrollWidth})''')


def notification_test(page):
    before = geometry(page)
    page.evaluate('pendingCode=true;advertisedVersion="99.99";showUpdate()')
    after = geometry(page)
    page.evaluate('codeUpdateWarning="Dashboard deployment not ready. Retry later; Refresh still loads published data.";showUpdate()')
    warning = geometry(page)
    page.evaluate('loading=true;showUpdate()')
    busy = geometry(page)
    page.evaluate('loading=false;showUpdate()')
    has_toast = page.locator('#updateToast').count() > 0
    if has_toast:
        box = page.locator('#updateToast').bounding_box()
        assert box['x'] >= 0 and box['x'] + box['width'] <= page.viewport_size['width'] + 1
        page.locator('#updateDismiss').click()
        assert page.locator('#update').is_visible()
        assert page.locator('#updateToast').evaluate("el=>el.classList.contains('is-collapsed')")
        assert all(abs(state['top'] - before['top']) < 0.1 for state in (after, warning, busy, geometry(page)))
    page.evaluate('pendingCode=false;advertisedVersion=null;codeUpdateWarning="";showUpdate()')
    return {'update_shift_px': after['top']-before['top'], 'warning_shift_px': warning['top']-before['top'],
            'busy_shift_px': busy['top']-before['top'], 'document_width_px': before['scrollWidth']}


def isolated(browser, assets, publication, viewport, runs):
    # Render the full real snapshot, not fabricated KPI HTML. Parse/render is
    # timed inside Chromium; Python-to-browser transport and stylesheet load are excluded.
    html = re.sub(r'<script\b[^>]*>.*?</script>', '', (assets/'index.html').read_text(), flags=re.S)
    html = re.sub(r'<link\b[^>]*>', '', html)
    css = (assets/'style.css').read_text()
    code = (assets/'app.js').read_text()
    end = 'restoreViewHash();showUpdate();load();'
    assert end in code
    code = code.replace(end, 'restoreViewHash();showUpdate();')
    # Resolve logical parts through the checksum-validating compact reader.
    # The publication directory can contain either raw JSON or gzip chunks.
    reader = assets / 'scripts' / 'public-data.cjs'
    core = json.loads(subprocess.check_output(['node', '-e', """
      const p=require(process.argv[1]).openPublication(process.argv[2]);
      const core=JSON.parse(p.logical('metrics.json'));
      const spec=core.aggregates._publication_parts;
      delete core.aggregates._publication_parts;
      if(spec)for(const field of spec.fields){
        const value=JSON.parse(field.parts.map(x=>JSON.parse(p.logical(x.file))).join(''));
        (field.scope==='root'?core:core.aggregates)[field.key]=value;
      }
      process.stdout.write(JSON.stringify(core));
    """, str(reader.resolve()), str(publication.resolve())]))
    raw = json.dumps(core, separators=(',', ':'), ensure_ascii=False)
    measurements = []
    for _ in range(runs):
        page = browser.new_page(viewport=viewport)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        try:
            page.set_content(html, wait_until='domcontentloaded')
            page.add_style_tag(content=css)
            page.add_script_tag(content=code)
            t = page.evaluate('''raw=>{const start=performance.now();data=validate(JSON.parse(raw));
                loadedMetricsText=raw;render();document.querySelector('#content').getBoundingClientRect();return performance.now()-start;}''', raw)
            assert page.locator('.overview-dashboard').count() == 1
            measurements.append({'parse_render_ms': round(t,2), **notification_test(page)})
            assert not errors, errors
        finally:
            page.close()
    return measurements


def http_benchmark(browser, assets, publication, viewport, runs):
    requests = []
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_): pass
        def do_GET(self):
            name = urlsplit(self.path).path.lstrip('/') or 'index.html'
            if '/' in name or name.startswith('.'):
                self.send_error(404); return
            root = publication if name == 'publication.json' or name.startswith(('metrics','governance','public-chunk-')) else assets
            file = root/name
            if not file.is_file():
                self.send_error(404); return
            content = file.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type',mimetypes.guess_type(name)[0] or 'application/octet-stream')
            self.send_header('Content-Length',str(len(content)))
            self.send_header('Cache-Control','no-store')
            self.end_headers(); self.wfile.write(content)
            requests.append((name,len(content)))
    server = ThreadingHTTPServer(('127.0.0.1',0),Handler)
    Thread(target=server.serve_forever,daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    result=[]
    try:
        for _ in range(runs):
            context=browser.new_context(viewport=viewport)
            context.route('**/*',lambda route: route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
            page=context.new_page(); errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            try:
                for visit in ('cold','repeat'):
                    offset=len(requests)
                    if visit == 'cold':
                        page.goto(origin+'/#overview',wait_until='domcontentloaded',timeout=30000)
                    else:
                        # Same URL with a hash can be a same-document navigation.
                        # Reload guarantees a fresh JS heap but retains CacheStorage.
                        page.reload(wait_until='domcontentloaded',timeout=30000)
                    time_origin=page.evaluate('performance.timeOrigin')
                    if visit == 'cold':
                        cold_origin=time_origin
                    else:
                        assert time_origin != cold_origin, 'Repeat visit did not reload the document'
                    page.wait_for_selector('.overview-dashboard',timeout=30000)
                    ready=page.evaluate('performance.now()')
                    page.wait_for_function('!loading && !checking',timeout=30000)
                    settled=page.evaluate('performance.now()')
                    page.evaluate('async()=>{await diskWrites;}')
                    persisted=page.evaluate('performance.now()')
                    sent=requests[offset:]
                    result.append({'visit':visit,'ready_ms':round(ready,2),'settled_ms':round(settled,2),
                        'cache_drained_ms':round(persisted,2),'requests':len(sent),'response_body_bytes':sum(n for _,n in sent),
                        'metrics_requests':sum(name.startswith('metrics') for name,_ in sent),
                        'metrics_bytes':sum(n for name,n in sent if name.startswith('metrics')),
                        'public_data_bytes':sum(n for name,n in sent if name=='publication.json' or name.startswith(('metrics','governance','public-chunk-'))),**notification_test(page)})
                    assert not errors,errors
            finally: context.close()
    finally: server.shutdown(); server.server_close()
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets-dir',type=Path,default=ROOT)
    parser.add_argument('--publication-dir',type=Path,default=ROOT)
    parser.add_argument('--runs',type=int,default=3)
    parser.add_argument('--isolated',action='store_true')
    args=parser.parse_args()
    if not 1<=args.runs<=20: parser.error('--runs must be 1–20')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            result={'mode':'isolated full-snapshot parse/render; no network or cache timings' if args.isolated else 'local HTTP cold/reload; no external calls or throttling; ready includes selector polling, cache_drained includes optional background persistence',
                    'browser':browser.version,'runs':args.runs,'dashboard_version':json.loads((args.assets_dir/'version.json').read_text())['dashboard_version'],'publication_sha256':__import__('hashlib').sha256((args.publication_dir/'publication.json').read_bytes()).hexdigest(),'viewports':{}}
            for name,viewport in VIEWPORTS.items():
                rows=(isolated if args.isolated else http_benchmark)(browser,args.assets_dir,args.publication_dir,viewport,args.runs)
                key='parse_render_ms' if args.isolated else 'ready_ms'
                medians=({'median_parse_render_ms':statistics.median(r[key] for r in rows)} if args.isolated else
                         {visit+'_median_'+metric:statistics.median(r[metric] for r in rows if r['visit']==visit) for visit in ('cold','repeat') for metric in ('ready_ms','settled_ms','cache_drained_ms','metrics_bytes','metrics_requests','public_data_bytes')})
                result['viewports'][name]={'viewport':viewport,'observations':rows,**medians}
            print(json.dumps(result,indent=2))
        finally: browser.close()

if __name__=='__main__': main()
