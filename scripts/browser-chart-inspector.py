#!/usr/bin/env python3
"""Exercise production chart rendering and pointer/keyboard interactions in Chromium.
Uses synthetic dated observations, without network or RPC access.
Requires playwright and Chromium (CHROMIUM_PATH optional).
"""
import argparse
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--screenshot', type=Path)
    args = parser.parse_args()
    html = re.sub(r'<script\b[^>]*>.*?</script>', '', (ROOT/'index.html').read_text(), flags=re.S)
    html = re.sub(r'<link\b[^>]*>', '', html)
    code = (ROOT/'app.js').read_text()
    assert 'restoreViewHash();showUpdate();load();' in code
    code = code.replace('restoreViewHash();showUpdate();load();', 'restoreViewHash();showUpdate();')
    rows = [{'day': '2026-12-01', 'value': 12}, {'day': '2026-12-02', 'value': 0}, {'day': '2026-12-03', 'value': 20}]
    results = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            for width in (320,390,768,1440):
                mobile = width <= 900
                page = browser.new_page(viewport={'width':width,'height':844}, has_touch=mobile, is_mobile=mobile)
                errors=[]
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.set_content(html,wait_until='domcontentloaded')
                page.add_style_tag(content=(ROOT/'style.css').read_text())
                page.add_script_tag(content=code)
                page.evaluate('''rows=>{const c=$('content');c.innerHTML=chart('Fixture series',rows,'value',fmt)+chart('Single observation',rows.slice(0,1),'value',fmt)+signedDailyFlowChart('Partial and missing',[{day:'2026-12-01',value:0},{day:'2026-12-02',value:null,partialValue:-12,priced:2,expected:10},{day:'2026-12-03',value:null}])+comparisonChart('Comparison',[['2026-12-01',10],['2026-12-03',30]],[['2026-12-02',20]],'A','B','Fixture',fmt,fmt,'linear');enhanceCharts(c);enhanceCharts(c);}''',rows)
                card=page.locator('#content .chart-card').first
                svg=card.locator('svg.trend')
                toolbar=card.locator('.chart-inspector')
                assert toolbar.count()==1
                prev=toolbar.get_by_role('button',name='Previous observation')
                nxt=toolbar.get_by_role('button',name='Next observation')
                value=toolbar.locator('.chart-inspector-value')
                date=toolbar.locator('.chart-inspector-date')
                prev.click(); assert '2026-12-03' in date.inner_text() and nxt.is_disabled()
                prev.click(); assert '2026-12-02' in date.inner_text() and value.inner_text()=='0'
                prev.click(); assert '2026-12-01' in date.inner_text() and prev.is_disabled()
                point=svg.locator('[data-point]').first
                point.focus(); point.press('ArrowRight'); assert '2026-12-02' in date.inner_text()
                page.locator('#content .chart-inspector.single-observation').wait_for()
                single=page.locator('#content .chart-inspector.single-observation')
                assert '2026-12-01' in single.inner_text() and not single.locator('button').first.is_visible()
                assert single.locator('..').locator('svg .chart-text text').count()==2, 'single value axis repeated'
                assert 'Single observation' in single.locator('..').locator('.chart-summary').inner_text()
                pnl=page.locator('.pnl-daily-trend').locator('..').locator('.chart-inspector')
                pnl.get_by_role('button',name='Next observation').click(); assert '$0' in pnl.inner_text()
                pnl.get_by_role('button',name='Next observation').click(); assert 'Partial subtotal' in pnl.inner_text() and '2/10 vaults' in pnl.inner_text()
                pnl.get_by_role('button',name='Next observation').click(); assert 'Unavailable' in pnl.inner_text()
                compare=page.locator('svg.market-compare').locator('..').locator('.chart-inspector')
                for day in ('01','02','03'):
                    compare.get_by_role('button',name='Next observation').click(); assert '2026-12-'+day in compare.inner_text()
                card.scroll_into_view_if_needed()
                svg.evaluate('(el)=>el.scrollIntoView({block:"center"})')
                if mobile:
                    bounds=svg.bounding_box(); points=svg.locator('[data-point]').all()
                    first,last=points[0].bounding_box(),points[-1].bounding_box()
                    x0=first['x']+first['width']/2; x1=last['x']+last['width']/2
                    y=bounds['y']+bounds['height']/2
                    page.touchscreen.tap(x0,y); assert '2026-12-01' in date.inner_text()
                    cdp=page.context.new_cdp_session(page)
                    def touch(kind,x=None,y=None):
                        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if x is None else [{'x':x,'y':y}]})
                    touch('touchStart',x0,y)
                    for i in range(1,6): touch('touchMove',x0+(x1-x0)*i/5,y)
                    touch('touchEnd'); assert '2026-12-03' in date.inner_text()
                    # Native vertical pan must remain possible and must not select a different point.
                    svg.evaluate('(el)=>el.scrollIntoView({block:"center"})'); page.wait_for_timeout(100)
                    bounds=svg.bounding_box(); x=bounds['x']+bounds['width']/2; y=bounds['y']+bounds['height']/2
                    before=page.evaluate('scrollY')
                    touch('touchStart',x,y)
                    for i in range(1,7): touch('touchMove',x,y-i*22)
                    touch('touchEnd'); page.wait_for_timeout(250)
                    assert page.evaluate('scrollY')>before+10, 'vertical pan blocked'
                    assert '2026-12-03' in date.inner_text(), 'vertical pan changed selected date'
                    cdp.detach()
                else:
                    pt=svg.locator('[data-point]').last.bounding_box()
                    page.mouse.move(pt['x']+pt['width']/2,pt['y']+pt['height']/2)
                    assert '2026-12-03' in date.inner_text()
                card.locator('.chart-expand').click()
                dialog=page.locator('#chartDialog')
                assert dialog.is_visible()
                dt=dialog.locator('.chart-inspector'); assert dt.count()==1
                dt.get_by_role('button',name='Next observation').click(); assert '2026-12-01' in dt.inner_text()
                dt.get_by_role('button',name='Next observation').click(); assert '2026-12-02' in dt.inner_text()
                dialog.locator('.dialog-close').click(); assert not dialog.is_visible()
                assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1')
                assert not errors, errors
                if args.screenshot and width==390:
                    args.screenshot.parent.mkdir(parents=True,exist_ok=True)
                    card.screenshot(path=str(args.screenshot))
                results.append({'width':width,'touch':mobile,'keyboard':True,'chronological_comparison':True,'partial_and_missing':True,'expanded_chart':True,'single_observation':True,'vertical_pan':mobile,'overflow_px':0})
                page.close()
        finally: browser.close()
    print(json.dumps(results,indent=2))

if __name__=='__main__': main()
