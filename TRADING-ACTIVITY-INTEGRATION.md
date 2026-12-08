# Trading Activity — frontend integration

This additive patch targets the separate `gains-fundamentals` repository. The
current Fundamentals checkout was not supplied; no assumptions are made about
its page IDs, application source layout, script bundler or release version.
The supplied Monitor v0.6.88 archive contains the necessary metrics already.
No collector changes or new API calls are required.

## Install

1. Add `<link rel="stylesheet" href="trading-activity.css">` to the page head.
2. Load `<script src="trading-activity.js" defer></script>` **before** the
   existing deferred app script. If the application has a source build, add the
   file to its established build/copy process instead and verify the resulting
   script is loaded before the rendering hook.
3. In the existing Trading Activity render function, identify its dedicated
   content element (not the whole application shell) and the fully assembled
   metrics object. Replace the old page render with:

   ```js
   window.GainsTradingActivity.render(tradingActivityContainer, metrics);
   ```

   The variable names above are placeholders for the real local variables.
   The function replaces children of that container, so don't point it at a
   parent shared with other pages, tabs, or navigation. Keep the existing
   refresh/loading/error logic. Call after split JSON parts are merged.
4. If the old page has additional position/exposure detail or data health
   widgets that must be retained, pass their actual DOM nodes, not HTML strings:

   ```js
   window.GainsTradingActivity.render(tradingActivityContainer, metrics, {
     openPositionDetails: existingOpenPositionDetailsNode,
     dataHealth: existingDataHealthNode
   });
   ```

   These nodes will be moved into the dedicated sections. Do not retain old
   headline or chart widgets outside this renderer, or they will be duplicated.
   The open market coverage widget now precedes data health. Move any GNS token
   trading or wallet-specific widgets to their relevant pages in the real app.
5. Run the existing build and release checks, update the version/changelog
   according to the actual frontend checkout, and test refresh/navigation.

## Tests

```sh
node --check trading-activity.js
node tests/trading-activity.test.cjs
```

The optional snapshot argument checks the exact 8 December 2026 archived
snapshot (not an arbitrary future snapshot).

## Accounting

- Volume: OpenChainBench `free_volume_history.venues.gains.days`; rolling 24h
  separately from native Gains. Never add overlapping rolling windows.
- Fees/revenue: `market_history.protocols['gains-network']` daily observations.
- Lifetime: official rounded Gains volume counter and reported DeFiLlama fee/
  revenue counters. Never extrapolate or sum a partial archive as lifetime.
- Averages: actual observed daily values, scaled by 7/30/365; missing dates
  are excluded from the denominator and coverage is displayed. All history
  means retained completed daily history, not protocol lifetime.
- Growth and fee efficiency require complete corresponding UTC windows;
  cross-source fee ratios are indicative only. Conflicting duplicate dates
  are excluded; identical duplicates count once. Missing is not zero.
- Position counts and coverage are for returned rows on four configured
  chains; PnL remains partial until the collector expands market price coverage.
- The renderer does not invent pair-level volume or liquidation statistics
  when the existing collector cannot verify them.
