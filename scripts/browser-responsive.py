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
ROUTES = ('overview', 'treasury', 'treasury/swaps', 'treasury/transactions', 'treasury/activity', 'supply', 'distribution', 'vaults', 'vaults/locks', 'trading', 'trading/open-pnl', 'trading/settlements', 'trading/positions', 'history', 'markets', 'news', 'timelocks', 'timelocks/contests', 'sources')

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--metrics', type=Path, default=ROOT/'metrics.json')
    ap.add_argument('--screenshots', type=Path)
    args = ap.parse_args()
    snapshot = json.loads(args.metrics.read_text())
    archive = json.loads((ROOT/'governance_daily.json').read_text())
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
                page.evaluate('([raw,archive])=>{data=validate(JSON.parse(raw));local=true;dailyGovernance=archive;render();}',[json.dumps(snapshot),archive])
                for route in ROUTES:
                    page.evaluate('async route=>{location.hash=route;await new Promise(r=>setTimeout(r,30));restoreViewHash();render();}',route)
                    measure = page.evaluate('''() => ({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,heading:document.querySelector('#content h1')?.textContent, activeTab:[...document.querySelectorAll('.dashboard-tabs,.market-tabs')].filter(el=>el.scrollWidth>el.clientWidth).every(el=>{const b=el.querySelector('button[aria-pressed=true]');if(!b)return true;const x=b.getBoundingClientRect(),y=el.getBoundingClientRect();return x.left>=y.left-1&&x.right<=y.right+1;})})''')
                    result.append({'width':width,'route':route,**measure})
                    if route in ('treasury/swaps','treasury/transactions'):
                        table=page.locator('.mobile-transaction-table').first
                        assert table.count(), route
                        row_count=table.locator('tbody tr').count()
                        assert row_count>0,route
                        links=sorted(table.locator('tbody a').evaluate_all('(links)=>links.map(a=>a.getAttribute("href"))'))
                        toggle=table.locator('.transaction-layout-choice input')
                        if width<=900:
                            assert toggle.is_visible() and not table.locator('thead').is_visible(),route
                            assert table.locator('tbody tr').first.evaluate('(r)=>getComputedStyle(r).display')=='grid'
                            toggle.check()
                            assert table.locator('thead').is_visible()
                            table.locator('thead button.sort-column').first.click()
                            assert table.locator('thead th').first.get_attribute('aria-sort') in ('ascending','descending')
                            toggle.uncheck()
                            assert not table.locator('thead').is_visible()
                            assert table.locator('tbody tr').count()==row_count
                            assert sorted(table.locator('tbody a').evaluate_all('(links)=>links.map(a=>a.getAttribute("href"))'))==links
                            if args.screenshots and width==390 and route=='treasury/swaps':
                                args.screenshots.mkdir(parents=True,exist_ok=True)
                                table.locator('tbody tr').first.screenshot(path=str(args.screenshots/'mobile-swap.png'))
                        else:
                            assert not toggle.is_visible() and table.locator('thead').is_visible()
                        result[-1]['transaction_layout_verified']=True
                    if route=='trading/positions':
                        table=page.locator('.mobile-position-table')
                        assert table.count()==1
                        row=table.locator('tbody tr').first
                        count=table.locator('tbody td[data-column="Market"]').count()
                        assert count>0
                        toggle=table.locator('#positionRiskTableView')
                        size=page.locator('#positionRiskPageSize')
                        assert size.input_value()==('25' if width<=900 else '100')
                        assert count<=int(size.input_value())
                        original=table.locator('tbody tr').evaluate_all('(rs)=>rs.map(r=>r.textContent)')
                        if width<=900:
                            assert toggle.is_visible() and not table.locator('thead').is_visible()
                            assert row.evaluate('(r)=>getComputedStyle(r).display')=='grid'
                            row.locator('details summary').click()
                            assert row.locator('details').get_attribute('open') is not None
                            assert row.evaluate('(r)=>r.scrollWidth<=r.clientWidth+1')
                            row.locator('details summary').click()
                            if args.screenshots and width==390:
                                args.screenshots.mkdir(parents=True,exist_ok=True)
                                row.screenshot(path=str(args.screenshots/'mobile-position.png'))
                            toggle.check()
                            assert table.locator('thead').is_visible()
                            assert table.locator('tbody tr').evaluate_all('(rs)=>rs.map(r=>r.textContent)')==original
                            table.locator('thead button.sort-column').first.click()
                            assert table.locator('thead th').first.get_attribute('aria-sort') in ('ascending','descending')
                            size.select_option('50')
                            assert toggle.is_checked() and table.locator('thead').is_visible()
                            assert table.locator('tbody td[data-column="Market"]').count()<=50
                            toggle.uncheck()
                            assert not table.locator('thead').is_visible()
                        else:
                            assert not toggle.is_visible() and table.locator('thead').is_visible()
                        result[-1]['position_layout_verified']=True
                    if route=='treasury/activity' and page.locator('.flow-drill-button').count():
                        page.locator('.flow-drill-button').first.click()
                        dialog=page.locator('#flowDrillDialog')
                        assert dialog.is_visible()
                        table=dialog.locator('.mobile-transaction-table')
                        assert table.count() and table.locator('tbody tr').count()
                        if width<=900:
                            assert not table.locator('thead').is_visible()
                            toggle=table.locator('.transaction-layout-choice input')
                            toggle.check()
                            assert table.locator('thead').is_visible()
                            toggle.uncheck()
                            assert not table.locator('thead').is_visible()
                            assert dialog.evaluate('(d)=>d.scrollWidth<=d.clientWidth+1')
                        else:
                            assert table.locator('thead').is_visible()
                        dialog.evaluate('(d)=>d.close()')
                        result[-1]['transfer_dialog_verified']=True
                page.evaluate('async()=>{location.hash="overview";await new Promise(r=>setTimeout(r,30));restoreViewHash();render();window.scrollTo(0,0);}')
                if width<=900:
                    assert page.locator('.period-scope-mobile').is_visible() and not page.locator('.period-scope-full').is_visible()
                    page.locator('.period-scope-mobile summary').click()
                    assert page.locator('.period-scope-mobile details').get_attribute('open') is not None
                    page.locator('.period-scope-mobile summary').click()
                    if args.screenshots and width==390:
                        args.screenshots.mkdir(parents=True,exist_ok=True)
                        page.locator('.vault-risk-grid').screenshot(path=str(args.screenshots/'mobile-risk.png'))
                        page.evaluate('window.scrollTo(0,0)')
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
