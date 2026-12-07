#!/usr/bin/env python3
"""Exercise the actual dashboard in Chromium, served locally with no external RPCs."""
import functools
import os
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def main():
    server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'
    errors = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH') or None, args=['--no-sandbox'])
            try:
                page = browser.new_page(viewport={'width': 1440, 'height': 900})
                page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin + '/') else route.abort())
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(origin + '/#overview', wait_until='domcontentloaded')
                expect(page.locator('#nav a[aria-current=page]')).to_have_attribute('href', '#overview', timeout=30000)
                page.locator('#autoRefresh').click()
                for section in ['treasury','supply','distribution','vaults','history','markets','news','timelocks','sources','overview']:
                    page.locator(f'#nav a[href="#{section}"]').click()
                    expect(page.locator('#nav a[aria-current=page]')).to_have_attribute('href', '#' + section)
                    assert page.locator('#content').inner_text().strip(), section
                    if section == 'supply':
                        page.locator('[data-supply-view="legacy"]').click()
                        expect(page.locator('#content')).to_contain_text('Legacy token & NFT conversion exposure')
                        expect(page.locator('#content')).to_contain_text('GNS + GFARM2 + NFTs')
                        page.locator('[data-supply-view="mint"]').click()
                        expect(page.locator('#content')).to_contain_text('Mint & burn reconciliation')
                        page.locator('[data-supply-view="overview"]').click()
                        page.locator('#supplySeries').select_option('gns_price_usd')
                        expect(page.locator('#content')).to_contain_text('GNS price')
                    if section == 'distribution':
                        page.locator('[data-distribution-view="cex"]').click()
                        expect(page.locator('#content')).to_contain_text('Centralized exchanges')
                        page.locator('[data-distribution-view="all"]').click()
                        page.locator('#distributionHistoryChoice').select_option('staking')
                    if section == 'vaults':
                        page.locator('[data-vault-view="performance"]').click()
                        expect(page.locator('#content')).to_contain_text('Historical vault share performance')
                        page.locator('[data-vault-view="history"]').click()
                        expect(page.locator('#content')).to_contain_text('coverage history')
                        page.locator('[data-vault-view="overview"]').click()
                    if section == 'markets':
                        scale = page.locator('#rankingScale')
                        if not scale.count():
                            page.locator('[data-market-view="activity"]').click()
                        expect(scale).to_have_value('log')
                        scale.select_option('linear')
                        expect(scale).to_have_value('linear')
                        scale.select_option('log')
                        expect(scale).to_have_value('log')
                        page.locator('[data-market-view="history"]').click()
                        page.locator('#marketHistoryMetric').select_option('capture')
                        expect(page.locator('#content')).to_contain_text('Daily revenue as % of reported fees')
                    if section == 'timelocks':
                        page.locator('[data-timelock-view="history"]').click()
                        expect(page.locator('#content')).to_contain_text('Governance operation history')
                    if section == 'sources':
                        page.locator('[data-source-view="history"]').click()
                        expect(page.locator('#content')).to_contain_text('Historical flow coverage')
                page.locator('#theme').click()
                page.set_viewport_size({'width': 390, 'height': 844})
                page.locator('#navToggle').click()
                expect(page.locator('#navToggle')).to_have_attribute('aria-expanded', 'true')
                page.locator('#nav a[href="#supply"]').click()
                expect(page.locator('#navToggle')).to_have_attribute('aria-expanded', 'false')
                expect(page.locator('#nav a[aria-current=page]')).to_have_attribute('href', '#supply')
                assert not errors, '\n'.join(errors)
                print('Chromium: all ten routes, legacy scenarios, ranking scale toggle, theme and mobile navigation passed.')
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
