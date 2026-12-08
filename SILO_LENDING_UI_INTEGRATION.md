# Silo V1 — Fundamentals UI integration candidate

Target release: v3.18 (not a version bump). Adds a self-contained ES module, scoped CSS and tests. The main dashboard source was unavailable at the requested revision, so this patch does **not** change app.js, index.html, release version or the existing navigation and holdings chart.

## Integration

1. Rename Staking & Exchanges to Staking & Markets and create a Lending markets tab in the current navigation. Retain the current staking, gGNS, CEX, DEX and delisting views and their URL routes.
2. Load `lending-markets.css` in the existing stylesheet entry point and import the new module using the repository's existing bundler or native ES module setup. If `app.js` is a classic script, use a dynamic `import('./lending-markets.mjs')` in its async initialization rather than adding a top-level static import.
3. Pass the Monitor envelope (`{latest, history, activity}`) to `renderLendingMarkets(container, envelope)` when the tab is rendered. The collector standalone file is `silo-v1.json`; production should use whichever publication mechanism is chosen in Monitor. Prefer the already loaded metrics envelope to a second independent fetch. If it is published separately, check HTTP success and surface failures as unavailable. Call again on refresh.
4. Use `lendingHoldings(envelope, existingCustodyRows)` to get the lending category custody row. If `duplicate` is true, reclassify the existing row to lending, do not add `gns_held` a second time. Otherwise the returned `additional_gns_held` is the new amount. Keep chain, block and timestamp; do not combine materially mismatched snapshots without a coverage warning. If the function returns null, mark lending coverage unavailable rather than counting zero.
5. Feed `historySeries(envelope)` into the existing daily holdings and APY graph components, preserving gaps. The included renderer shows the last 30 snapshot rows in a responsive table; charts in the current UI require actual chart integration. The holdings category should be labeled **Lending markets**. Do not mix lending liquidity into DEX liquidity, exchange balances, or staking yields.

## Tests

```sh
node --check lending-markets.mjs
node tests/lending-markets.test.mjs
```

The tests cover formatting, missing values, daily history and chain/address-based deduplication. No browser or actual dashboard integration tests have been run. Borrower rankings and liquidation scenarios intentionally remain unavailable until the Monitor publishes verified coverage. Run the existing layout and release verification suites after integrating the main page.
