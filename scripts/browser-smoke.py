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
                        expect(page.locator('#content')).to_contain_text('Legacy token & NFT conversion exposure')
                        expect(page.locator('#content')).to_contain_text('GNS + GFARM2 + NFTs')
                    if section == 'markets':
                        scale = page.locator('#rankingScale')
                        if not scale.count():
                            page.locator('[data-market-view="activity"]').click()
                        expect(scale).to_have_value('log')
                        scale.select_option('linear')
                        expect(scale).to_have_value('linear')
                        scale.select_option('log')
                        expect(scale).to_have_value('log')
                page.locator('#theme').click()
                page.set_viewport_size({'width': 390, 'height': 844})
                page.locator('#nav a[href="#supply"]').click()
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
