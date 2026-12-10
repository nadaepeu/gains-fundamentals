#!/usr/bin/env python3
"""Check real dashboard layout and mobile navigation using isolated Chromium.
Uses checked-in publication (or --metrics full JSON), no HTTP or RPC requests.
Requires playwright and a Chromium installation (CHROMIUM_PATH optional).
"""
import argparse
import base64
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WIDTHS = (320, 390, 768, 1440)
ROUTES = ('overview', 'treasury', 'treasury/swaps', 'treasury/transactions', 'supply', 'distribution', 'vaults', 'vaults/locks', 'trading', 'trading/open-pnl', 'trading/settlements', 'trading/positions', 'history', 'markets', 'news', 'timelocks', 'timelocks/contests', 'sources')

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--metrics', type=Path, default=ROOT/'metrics.json')
    ap.add_argument('--screenshots', type=Path)
    args = ap.parse_args()
    snapshot = json.loads(args.metrics.read_text())
    spec = snapshot['aggregates'].pop('_publication_parts', None)
    if spec:
        for field in spec['fields']:
            value = json.loads(''.join(json.loads((args.metrics.parent/p['file']).read_text()) for p in field['parts']))
            (snapshot if field['scope']=='root' else snapshot['aggregates'])[field['key']] = value
    html = re.sub(r'<script\b[^>]*>.*?</script>', '', (ROOT/'index.html').read_text(), flags=re.S)
    html = re.sub(r'<link\b[^>]*>', '', html)
    html = html.replace('src="gains-logo.webp"', 'src="data:image/webp;base64,'+base64.b64encode((ROOT/'gains-logo.webp').read_bytes()).decode()+'"')
    css = (ROOT/'style.css').read_text()
    code = (ROOT/'app.js').read_text()
    assert 'restoreViewHash();showUpdate();load();' in code
    code = code.replace('restoreViewHash();showUpdate();load();', 'restoreViewHash();showUpdate();')
    result = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            for width in WIDTHS:
                page = browser.new_page(viewport={'width': width, 'height': 844 if width<1000 else 900})
                errors=[]
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.set_content(html, wait_until='domcontentloaded')
                page.add_style_tag(content=css)
                page.add_script_tag(content=code)
                page.evaluate('raw=>{data=validate(JSON.parse(raw));local=true;render();}',json.dumps(snapshot))
                for route in ROUTES:
                    page.evaluate('async route=>{location.hash=route;await new Promise(r=>setTimeout(r,30));restoreViewHash();render();}',route)
                    measure = page.evaluate('''() => ({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,heading:document.querySelector('#content h1')?.textContent, activeTab:[...document.querySelectorAll('.dashboard-tabs,.market-tabs')].filter(el=>el.scrollWidth>el.clientWidth).every(el=>{const b=el.querySelector('button[aria-pressed=true]');if(!b)return true;const x=b.getBoundingClientRect(),y=el.getBoundingClientRect();return x.left>=y.left-1&&x.right<=y.right+1;})})''')
                    result.append({'width':width,'route':route,**measure})
                page.evaluate('async()=>{location.hash="overview";await new Promise(r=>setTimeout(r,30));restoreViewHash();render();window.scrollTo(0,0);}')
                if width<=900:
                    y=page.locator('#content').bounding_box()['y']
                    page.locator('#navToggle').click()
                    assert page.locator('#nav').is_visible()
                    assert abs(page.locator('#content').bounding_box()['y']-y)<.1
                    page.locator('#navToggle').press('Escape')
                    assert not page.locator('#nav').is_visible()
                    page.locator('#navToggle').click()
                    page.locator('#nav a[href="#trading"]').click()
                    assert not page.locator('#nav').is_visible()
                    page.wait_for_function('location.hash==="#trading"')
                    page.evaluate('async()=>{location.hash="overview";await new Promise(r=>setTimeout(r,30));restoreViewHash();render();window.scrollTo(0,0);}')
                    if args.screenshots and width==390:
                        args.screenshots.mkdir(parents=True,exist_ok=True)
                        page.evaluate('setTheme("dark")')
                        page.screenshot(path=str(args.screenshots/'mobile-dark.png'))
                        page.evaluate('setTheme("light")')
                        page.screenshot(path=str(args.screenshots/'mobile-light.png'))
                        page.locator('#navToggle').click()
                        page.screenshot(path=str(args.screenshots/'mobile-menu.png'))
                        page.locator('#navToggle').press('Escape')
                elif args.screenshots and width==1440:
                    args.screenshots.mkdir(parents=True,exist_ok=True)
                    page.evaluate('setTheme("light")')
                    page.screenshot(path=str(args.screenshots/'desktop-light.png'))
                assert not errors,errors
                page.close()
        finally: browser.close()
    print(json.dumps(result,indent=2))
    failures=[r for r in result if r['scrollWidth']>r['width']+1 or not r['activeTab'] or not r['heading']]
    assert not failures,failures

if __name__=='__main__': main()
