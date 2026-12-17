#!/usr/bin/env python3
"""Exercise the actual dashboard in Chromium, served locally with no external RPCs."""
import functools
import os
import re
import sys
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect

ROOT = Path(os.getenv("GF_SITE_DIR") or Path(__file__).resolve().parents[1])

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def copyfile(self, source, outputfile):
        # Navigations can cancel a pending HTTP response. Other failures remain visible.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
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
                for section in ['treasury','supply','distribution','vaults','trading','history','markets','news','timelocks','sources','network-benchmarks','overview']:
                    page.locator(f'#nav a[href="#{section}"]').click()
                    expect(page).to_have_url(re.compile(re.escape(origin + '/#' + section) + r'(?:$|[/?])'), timeout=60000)
                    expect(page.locator('#nav a[aria-current=page]')).to_have_attribute('href', '#' + section, timeout=60000)
                    assert page.locator('#content').inner_text().strip(), section
                    health = page.locator('#page-data-health')
                    indicator = page.locator('[data-page-health]')
                    summary = health.locator(':scope > summary')
                    expect(health.locator('.page-health-body')).not_to_be_visible()
                    expect(indicator).to_have_attribute('aria-expanded', 'false')
                    indicator.click()
                    expect(health.locator('.page-health-body')).to_be_visible()
                    expect(indicator).to_have_attribute('aria-expanded', 'true')
                    summary.click()
                    expect(health.locator('.page-health-body')).not_to_be_visible()
                    expect(indicator).to_have_attribute('aria-expanded', 'false')
                    summary.click()
                    expect(health.locator('.page-health-body')).to_be_visible()
                    # Leave open: navigating to the next page must collapse it.
                    if section == 'treasury':
                        page.locator('[data-treasury-view="fees"]').click()
                        expect(page.locator('.audit-status')).to_contain_text('Published audit', timeout=30000)
                        expect(page.locator('.audit-history')).to_contain_text('Retained claim history', timeout=30000)
                        assert not page.locator('section.panel').filter(has=page.get_by_role('heading', name='Governance fees by collateral', exact=True)).locator(':scope > .tablewrap .quantity-precision').count()
                        expect(page.locator('#governanceReload')).not_to_be_visible()
                    if section == 'supply':
                        page.locator('[data-supply-view="legacy"]').click()
                        headings = page.locator('#content h2')
                        for title in ['GFARM2 migration', 'Legacy NFTs', 'Conditional supply scenario']:
                            expect(page.get_by_role('heading', name=title, exact=True)).to_be_visible()
                        titles = headings.all_text_contents()
                        assert titles.index('GFARM2 migration') < titles.index('Legacy NFTs') < titles.index('Conditional supply scenario')
                        expect(page.get_by_text('Combined legacy allocation', exact=True)).to_be_visible()
                        page.locator('[data-supply-view="mint"]').click()
                        expect(page.locator('#content')).to_contain_text('Mint & burn reconciliation')
                        page.locator('[data-supply-view="overview"]').click()
                        page.locator('#supplySeries').select_option('gns_price_usd')
                        expect(page.locator('#content')).to_contain_text('GNS price')
                    if section == 'distribution':
                        page.locator('[data-distribution-view="cex"]').click()
                        expect(page.get_by_role('heading', name='CEX spot order-book liquidity', exact=True)).to_be_visible()
                        expect(page.locator('details[data-pref="cex/custody"]')).to_be_visible()
                        expect(page.locator('details[data-pref="cex/custody"]')).not_to_have_attribute('open', '')
                        expect(page.get_by_text('Four-chain holdings summary', exact=False)).to_have_count(0)
                        page.locator('[data-distribution-view="all"]').click()
                        expect(page.locator('#distributionHistoryChoice')).to_have_count(0)
                        expect(page.locator('#spotOverviewBand')).to_be_visible()
                        expect(page.get_by_role('heading', name='Spot liquidity comparison', exact=True)).to_have_count(0)
                        page.locator('[data-distribution-view="comparison"]').click()
                        expect(page.get_by_role('heading', name='Spot liquidity comparison', exact=True)).to_be_visible()
                        expect(page.get_by_role('img', name='Buy GNS · ask depth, CEX versus DEX', exact=True)).to_be_visible(timeout=60000)
                        expect(page.get_by_role('img', name='Sell GNS · bid depth, CEX versus DEX', exact=True)).to_be_visible(timeout=60000)
                        expect(page.get_by_role('heading', name='Historical CEX vs DEX turnover', exact=True)).to_be_visible()
                        expect(page.locator('#spotVolumePeriod')).to_be_visible()
                        page.locator('#spotVolumePeriod').select_option('7')
                        expect(page.locator('#spotVolumePeriod')).to_have_value('7')
                    if section == 'news':
                        page.locator('[data-news-view="funds"]').click()
                        expect(page.locator('#fundNewsDate')).to_be_visible()
                        expect(page.get_by_role('heading', name='Fee claim news', exact=True)).to_be_visible()
                        expect(page.get_by_role('heading', name='Executed timelock news', exact=True)).to_be_visible()
                        expect(page.get_by_role('heading', name="Today's fund movements", exact=True)).to_be_visible()
                        page.locator('[data-news-view="news"]').click()
                        expect(page.get_by_role('heading', name="Today's fund movements", exact=True)).to_have_count(0)
                    if section == 'trading':
                        expect(page.get_by_role('heading', name='Recent trader realized P&L history', exact=True)).to_be_visible(timeout=30000)
                        page.locator('[data-trading-view="settlements"]').click()
                        expect(page.get_by_role('heading', name='Daily vault PnL counter history', exact=True)).to_be_visible(timeout=30000)
                        period = page.locator('#realizedHistoryPeriod')
                        expect(period).to_be_visible()
                        period.select_option('7')
                        expect(period).to_have_value('7')
                        expect(page.get_by_role('heading', name='Cumulative realized P&L proxy', exact=True)).to_be_visible()
                        period.select_option('30')
                    if section == 'overview':
                        expect(page.get_by_role('heading', name='Recent trader realized P&L history', exact=True)).to_be_visible(timeout=30000)
                        expect(page.get_by_role('heading', name='Recent trader realized P&L history', exact=True)).to_have_count(1)
                        group = page.locator('details[data-pref="overview/holdings-detail"]')
                        expect(group).to_be_visible()
                        expect(group).not_to_have_attribute('open', '')
                        history = group.locator('#distributionHistoryChoice')
                        expect(history).to_have_count(0)
                        group.locator(':scope > summary').click()
                        expect(group).to_have_attribute('open', '')
                        expect(history).to_be_visible()
                        history.select_option('staking')
                        expect(history).to_have_value('staking')
                        history.select_option('identified_holdings')
                        expect(history).to_have_value('identified_holdings')
                        expect(group).to_have_attribute('open', '')
                        group.locator(':scope > summary').click()
                        expect(history).not_to_be_visible()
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
                        expect(page.locator('details[data-pref="timelocks/coverage"]')).to_have_count(0)
                        page.locator('[data-timelock-view="coverage"]').click()
                        expect(page.locator('#content')).to_contain_text('Governance coverage')
                        page.locator('[data-timelock-view="history"]').click()
                        expect(page.locator('#content')).to_contain_text('Governance operation history')
                        page.locator('[data-timelock-view="proposals"]').click()
                        expect(page.get_by_role('heading', name='Snapshot proposals', exact=True)).to_be_visible(timeout=30000)
                        page.locator('[data-timelock-view="contests"]').click()
                        expect(page.get_by_role('heading', name='Contest catalogue discovery', exact=True)).to_be_visible(timeout=30000)
                        expect(page.locator('[data-timelock-view="contests"]')).to_have_attribute('aria-pressed', 'true')
                        page.locator('[data-timelock-view="active"]').click()
                        expect(page.get_by_role('heading', name='Active governance operations', exact=True)).to_be_visible(timeout=30000)
                    if section == 'network-benchmarks':
                        expect(page.locator('#content')).to_contain_text('Experimental passive network measurements')
                        expect(page.locator('#networkExperimentPeriod')).to_have_value('1h')
                        page.locator('#networkExperimentPeriod').select_option('7d')
                        expect(page.locator('#networkExperimentPeriod')).to_have_value('7d')
                        page.locator('#networkExperimentChoice').select_option('hypercore')
                        expect(page.locator('#networkExperimentMetric')).to_have_value('api_ms')
                        expect(page.locator('#networkExperimentChoice')).to_have_value('hypercore')
                        expect(page.locator('#content')).to_contain_text('Historical comparison · Public BTC book response')
                        page.locator('#networkExperimentMetric').select_option('ws_gap_ms')
                        expect(page.locator('#networkExperimentMetric')).to_have_value('ws_gap_ms')
                        expect(page.get_by_role('heading', name='HyperCore · WS observed update interval · Daily Mean', exact=True)).to_be_visible()
                        page.locator('#networkDailyStat').select_option('p95')
                        expect(page.get_by_role('heading', name='HyperCore · WS observed update interval · Daily P95', exact=True)).to_be_visible()
                        page.locator('#networkDailyStat').select_option('mean')
                        page.locator('#networkExperimentChoice').select_option('base')
                        expect(page.locator('#networkExperimentMetric')).to_have_value('rpc_ms')
                        expect(page.locator('#content')).to_contain_text('Historical comparison · RPC read response')
                        page.locator('#networkExperimentChoice').select_option('megaeth')
                        page.locator('#networkExperimentMetric').select_option('mini_spacing_ms')
                        expect(page.locator('#networkExperimentMetric')).to_have_value('mini_spacing_ms')
                        expect(page.get_by_role('heading', name='MegaETH · Mini-block source timestamp spacing · Daily Mean', exact=True)).to_be_visible()
                        page.locator('#networkExperimentChoice').select_option('base')
                        expect(page.locator('#networkExperimentMetric')).to_have_value('rpc_ms')
                    if section == 'sources':
                        # The collection tab deliberately defers historical data.
                        # Wait for the requested view, not just the old page content.
                        page.locator('[data-source-view="history"]').click()
                        expect(page).to_have_url(origin + '/#sources/history', timeout=30000)
                        expect(page.locator('[data-source-view="history"]')).to_have_attribute('aria-pressed', 'true', timeout=60000)
                        expect(page.get_by_role('heading', name='Historical flow coverage', exact=True)).to_be_visible(timeout=60000)
                        expect(page.get_by_role('heading', name='Historical retrieval statistics', exact=True)).to_be_visible()
                        expect(page.get_by_role('heading', name='Collection status', exact=True)).to_have_count(0)
                page.locator('#theme').click()
                page.set_viewport_size({'width': 390, 'height': 844})
                page.locator('#navToggle').click()
                expect(page.locator('#navToggle')).to_have_attribute('aria-expanded', 'true')
                page.locator('#nav a[href="#supply"]').click()
                expect(page.locator('#navToggle')).to_have_attribute('aria-expanded', 'false')
                expect(page.locator('#nav a[aria-current=page]')).to_have_attribute('href', '#supply', timeout=60000)
                assert not errors, '\n'.join(errors)
                print('Chromium: all twelve routes, legacy scenarios, ranking scale toggle, theme and mobile navigation passed.')
            except Exception:
                # Preserve the state of the failing navigation rather than just the assertion.
                if 'page' in locals():
                    try:
                        print('Browser failure URL:', page.url, file=sys.stderr)
                        print('Browser failure state:', page.evaluate("""()=>({hash:location.hash,profile:typeof metricsProfile==='function'?metricsProfile():null,loading:typeof loading==='boolean'?loading:null,ready:typeof routeMetricsReady==='function'?routeMetricsReady(currentRoute()):null,notice:document.getElementById('notice')?.textContent,active:document.querySelector('#nav a[aria-current=page]')?.getAttribute('href')})"""), file=sys.stderr)
                        page.screenshot(path='browser-smoke-failure.png',timeout=5000)
                    except Exception as diagnostic_error:
                        print('Browser diagnostic unavailable:', diagnostic_error, file=sys.stderr)
                raise
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == '__main__':
    main()
