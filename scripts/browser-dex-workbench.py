#!/usr/bin/env python3
"""Exercise the complete DEX workbench in isolated Chromium, using published metrics."""
import argparse
import base64
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
ap = argparse.ArgumentParser(description=__doc__)
ap.add_argument('--metrics', type=Path, default=root/'metrics.json')
ap.add_argument('--screenshots', type=Path)
args = ap.parse_args()
snapshot = json.loads(args.metrics.read_text())
spec = snapshot['aggregates'].pop('_publication_parts', None)
if spec:
    for field in spec['fields']:
        value = json.loads(''.join(json.loads((args.metrics.parent/p['file']).read_text()) for p in field['parts']))
        (snapshot if field['scope']=='root' else snapshot['aggregates'])[field['key']] = value
html = re.sub(r'<script\b[^>]*>.*?</script>|<link\b[^>]*>', '', (root/'index.html').read_text(), flags=re.S)
html = html.replace('src="gains-logo.webp"', 'src="data:image/webp;base64,'+base64.b64encode((root/'gains-logo.webp').read_bytes()).decode()+'"')
code = (root/'app.js').read_text().replace('restoreViewHash();showUpdate();load();','restoreViewHash();showUpdate();')
css = (root/'style.css').read_text()
results = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (320,390,768,1440):
        page = browser.new_page(viewport={'width':width,'height':844 if width<1000 else 900}, has_touch=width<=900)
        page.set_default_timeout(10000)
        errors=[]
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_content(html)
        page.add_style_tag(content=css)
        page.add_script_tag(content=code)
        page.evaluate('raw=>{data=validate(JSON.parse(raw));local=true;restoreViewHash("#distribution/dex");location.hash="#distribution/dex";render();}',json.dumps(snapshot))
        page.wait_for_selector('#dex-aggregate .dex-bin-chart:not(.dex-cumulative-chart) svg')
        assert page.locator('#dex-aggregate .dex-bin-chart:not(.dex-cumulative-chart)').count()==1
        assert page.locator('#dex-aggregate .dex-cumulative-chart').count()==1
        viewbox=page.locator('#dex-aggregate .dex-bin-chart:not(.dex-cumulative-chart) svg').get_attribute('viewBox')
        assert viewbox.split()[2]==('420' if width<=760 else '800'),viewbox
        assert page.locator('#dex-pool .dex-bin-chart:not(.dex-cumulative-chart)').count()>0
        assert page.locator('#dex-depth .depth-target-chart').count()==4
        assert page.locator('#poolLiquidityChoice').count()==1
        assert page.locator('#poolLiquidityMetric').count()<=1
        assert page.locator('#dex-aggregate [data-lazy-research="dex/aggregate-buckets"]').count()==1
        assert page.locator('#dex-markets [data-lazy-research="dex/contract-custody"]').count()==1
        assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1')
        if args.screenshots and width in (390,1440):
            args.screenshots.mkdir(parents=True,exist_ok=True)
            # Section-only captures exclude fixed navigation chrome; layout checks above use the unmodified page.
            capture_style=page.add_style_tag(content='.rail,.top,.skip-link{visibility:hidden!important}')
            page.locator('#dex-aggregate').screenshot(path=str(args.screenshots/f'aggregate-{width}.png'))
            page.locator('#dex-pool').screenshot(path=str(args.screenshots/f'pool-{width}.png'))
            page.locator('#dex-depth').screenshot(path=str(args.screenshots/f'depth-{width}.png'))
            capture_style.evaluate('(el)=>el.remove()')
        # Navigation must not mutate the shareable hash or trigger a full redraw.
        original=page.evaluate('location.hash')
        page.get_by_role('button',name='Pool explorer',exact=True).click()
        assert page.evaluate('document.activeElement.id')=='dex-pool'
        assert page.evaluate('location.hash')==original
        # Zoom and bin readout remain interactive after a rerender.
        page.locator('#aggregateLiquidityZoom').select_option('100x')
        assert page.locator('#aggregateLiquidityZoom').input_value()=='100x'
        chart=page.locator('#dex-aggregate .dex-bin-chart:not(.dex-cumulative-chart)')
        chart.get_by_role('button',name='Next price bin').click()
        assert 'per GNS' in chart.locator('.dex-bin-readout').inner_text()
        assert 'GNS:' in chart.locator('.dex-bin-readout').inner_text()
        cumulative=page.locator('#dex-aggregate .dex-cumulative-chart')
        cumulative.get_by_role('button',name='Next price bin').click()
        assert 'Buy GNS / asks' in cumulative.locator('.dex-bin-readout').inner_text()
        assert 'Sell GNS / bids' in cumulative.locator('.dex-bin-readout').inner_text()
        # A disclosure must build its table without replacing the graph.
        page.evaluate('window.testDexGraph=document.querySelector("#dex-aggregate svg")')
        detail=page.locator('details[data-pref="dex/aggregate-buckets"]')
        detail.locator('summary').click()
        detail.locator('table').wait_for()
        assert page.evaluate('window.testDexGraph===document.querySelector("#dex-aggregate svg")')
        detail.locator('summary').click()
        # Exercise the supported pool architectures and controls on actual data.
        keys=page.evaluate('''()=>Object.fromEntries(['concentrated_ticks','liquidity_book','constant_product'].map(k=>[k,dexPoolProfiles().find(p=>p.profile_kind===k&&['observed_window','observed_reserves'].includes(p.status))]).filter(([k,p])=>p).map(([k,p])=>[k,p.chain+'/'+p.address]))''')
        for kind,key in keys.items():
            page.locator('#poolLiquidityChoice').select_option(key)
            assert page.locator('#poolLiquidityChoice').input_value()==key
            assert page.locator('#poolLiquidityMetric').count()<=1
            if kind=='concentrated_ticks':
                assert page.locator('#poolLiquidityMetric').count()==1
                page.locator('#poolLiquidityMetric').select_option('inventory')
                assert page.locator('#dex-pool .dex-bin-chart:not(.dex-cumulative-chart)').count()==1
                page.locator('#poolLiquidityMetric').select_option('active')
                assert page.locator('#dex-pool .dex-bin-chart:not(.dex-cumulative-chart)').count()>=1
            elif kind=='liquidity_book':
                assert page.locator('#poolLiquidityMetric').count()==0
                assert page.locator('#dex-pool .dex-bin-chart:not(.dex-cumulative-chart)').count()==1
            else:
                assert page.locator('#poolLiquidityZoom').count()==0
                assert page.locator('#dex-pool .dex-bin-chart:not(.dex-cumulative-chart)').count()==0
        page.locator('#chainFilter').select_option('arbitrum')
        assert page.locator('#chainFilter').input_value()=='arbitrum'
        assert page.evaluate('dexPoolProfiles().every(p=>p.chain==="arbitrum")')
        assert page.evaluate('document.documentElement.scrollWidth<=document.documentElement.clientWidth+1')
        assert not errors,errors
        results.append({'width':width,'sections':4,'aggregate_and_pool_charts':True,'navigation':True,'zoom_and_bin':True,'lazy_evidence':True,'pool_architectures':list(keys),'chain_filter':True,'overflow_px':0,'inventory_viewbox':viewbox})
        page.close()
    browser.close()
print(json.dumps(results,indent=2))
