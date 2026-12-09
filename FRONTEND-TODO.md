# Fundamentals frontend backlog

## Trading Activity — open-position risk (high priority)

- Publish per-position gross unrealized PnL in USD and as a percentage of the position's current collateral/margin, explicitly stating the denominator and whether fees/funding are included. Keep net PnL separate; missing prices or collateral must remain unavailable, not zero.
- Publish the protocol-calculated liquidation price where verifiable, with mark price and timestamp, long/short-aware signed distance to liquidation in price units and percent, and a near-liquidation filter/sort. Do not derive liquidation from leverage alone; include the actual maintenance threshold, fees/funding, collateral and protocol version where required. Flag already-crossed thresholds separately from pending/unknown estimates; this is monitoring, not a liquidation guarantee.
- Add position-level pair, network, side, leverage, collateral, size, entry/mark price, PnL USD, PnL %, liquidation price/distance and price coverage. Avoid publishing private or unnecessary trader identifiers.
- Reconsider widget order: headline volume/fees/revenue, open exposure and liquidation-risk summary, sortable open-position risk table, period growth/averages, network/asset/action breakdown, historical charts, then open-market coverage and Data Health. Keep detailed methodology expandable and test mobile layout.

## Contextual metric help (high priority)

- Add an accessible contextual popup to every widget heading, KPI label and table column header. Explain the specific measured quantity, units, denominator, time window, source, limitations and treatment of missing values; do not use generic placeholder definitions.
- Use a shared metric-definition registry and existing popup infrastructure. Support hover, keyboard focus, touch/click, Escape, and an accessible name; keep table sorting controls independent. Ensure popups escape table overflow and remain usable on mobile.
- Add an inventory/regression test for uncovered headers and check calculation definitions against the collector schema.

## Other pending work

- Data Health: display alternative source, policy exclusion and scope mismatch classifications.
- Legacy NFTs: bridge identity and redemption reconciliation, coverage and uncertainty.
- DEX liquidity: full tick/bin allocation and volume, reserves versus custody and executable liquidity.
- Further page-specific lazy loading, mobile/UI cleanup and performance monitoring.
