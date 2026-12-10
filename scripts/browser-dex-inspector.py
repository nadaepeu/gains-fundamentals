#!/usr/bin/env python3
"""Exercise DEX bin navigation, gap behavior and expanded chart in Chromium."""
import os,re,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>', '', (root/'index.html').read_text(),flags=re.S)
code=(root/'app.js').read_text().replace('restoreViewHash();showUpdate();load();','restoreViewHash();showUpdate();')
results=[]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,768,1440):
        mobile=width<=900
        page=browser.new_page(viewport={'width':width,'height':844},has_touch=mobile,is_mobile=mobile)
        page.set_default_timeout(5000)
        errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.set_content(html);page.add_style_tag(content=(root/'style.css').read_text());page.add_script_tag(content=code)
        page.evaluate('''()=>{$('content').innerHTML=dexBinChart(`<svg class="pool-liquidity-chart" viewBox="0 0 800 260" aria-label="Fixture bins">${dexBinHit(100,100,20,180,'First bin · 0 GNS',false)}${dexBinHit(350,100,20,180,'Second bin · 10 GNS',false)}${dexBinHit(600,100,20,180,'Third bin · 20 GNS',false)}</svg>`); }''')
        chart=page.locator('#content .dex-bin-chart');prev=chart.get_by_role('button',name='Previous price bin');nxt=chart.get_by_role('button',name='Next price bin');read=chart.locator('.dex-bin-readout')
        nxt.click();assert 'First bin' in read.inner_text() and prev.is_disabled()
        nxt.click();assert 'Second bin' in read.inner_text()
        nxt.click();assert 'Third bin' in read.inner_text() and nxt.is_disabled()
        prev.click();assert 'Second bin' in read.inner_text()
        assert page.evaluate('''()=>{const svg=document.querySelector('#content svg'),p=svg.createSVGPoint();p.x=270;p.y=100;const q=p.matrixTransform(svg.getScreenCTM());return dexBinAt(svg,q.x,q.y)===null;}''')
        first=chart.locator('[data-dex-bin]').first
        first.focus();first.press('End');assert 'Third bin' in read.inner_text()
        if mobile:
            first.scroll_into_view_if_needed();box=first.bounding_box();page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2);assert 'First bin' in read.inner_text()
        first.focus();first.press("Home");assert "First bin" in read.inner_text()
        chart.get_by_role('button',name='Expand liquidity chart').click();dialog=page.locator('#chartDialog');assert dialog.is_visible();dialog.get_by_role('button',name='Next price bin').click();assert 'Second bin' in dialog.locator('.dex-bin-readout').inner_text();dialog.locator('.dialog-close').click()
        assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1');assert not errors,errors
        results.append({'width':width,'navigation':True,'gap':True,'expanded':True,'touch':mobile});page.close()
    browser.close()
print(json.dumps(results,indent=2))
