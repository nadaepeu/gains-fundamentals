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

## Vault fund removal and withdrawal requests (high priority)

- Add a dedicated Vaults panel for pending fund-removal requests, with a matching summary in Timelocks & governance news. Distinguish governance/OC asset sends from ordinary LP withdrawal requests, trader payouts and routine transfers.
- Show network, vault, underlying asset, requested amount and USD mark, recipient, proposer/controller, schedule transaction, earliest execution time, status and history. Track executed, cancelled, expired (where the contract supports expiry), and unresolved requests separately; deduplicate by chain/controller/operation/call identity.
- For LP withdrawals, index request creation, amendment/cancellation, redemption and expiry according to each verified vault implementation; aggregate outstanding shares and estimated underlying by vault and eligible epoch. For governance sends, decode nested/batched calls and retain evidence of actual execution and transfers. Never label an incomplete index as no requests.
- Show the estimated impact on cash and collateralization only using validated accounting and explicit assumptions; show coverage and unresolved authority routes. Add regression cases for the two known gDAI requests (1,500 DAI Arbitrum and 7,500 DAI Polygon), without hardcoding them into the UI.

## Mint & Burn statistics (high priority)

- Add gross minted, gross burned, signed net issuance, burn/mint ratio, net issuance as a percentage of starting effective supply, daily averages and period-over-period changes for comparable 1D/7D/30D/365D and retained-history windows.
- Add cumulative and daily charts, chain/vault contributions, attribution by verified event reason (vault refill/depletion, legacy conversion, bridge or other), and largest events with transaction links. Keep lifetime contract counters separate from verified event totals; do not sum overlapping windows or classify bridge transfers as global issuance without reconciliation.
- Preserve missing values and coverage counts; distinguish net token supply change, sink transfers, and vault-attributed mint/burn. Test signed values, zeros and incomplete periods.

## Large-number formatting across all views (high priority)

- Audit visible and collapsed/hidden panels, especially Supply inventory reconciliation, Mint & Burn, treasury, liquidity, vaults, and wallet popups. Use consistent compact K/M/B/T quantities or readable grouped exact amounts where reconciliation precision matters.
- Preserve exact source strings in accessible tooltips/details and raw exports; keep numerical sorting and calculations unchanged. Never abbreviate addresses, token IDs, block numbers, raw audit residuals or tiny nonzero amounts into misleading values. Add tests for collapsed details and newly rendered tables.

## Trading contests (Monitor + Fundamentals)

- Monitor the official contest page (https://gains.trade/contests) and its public data sources. Discover upcoming, active and completed contests, with schedule, network/market scope, eligibility, scoring rules, prize pool, reward denomination and official links where available.
- Retain contest identity, changes to rules and dates, standings snapshots, participant counts and final results when published. Track reward distribution separately from advertised prizes; distinguish announced, allocated and verified paid amounts. Never infer zero participation or payouts from missing data.
- Add a Contests section to News & releases, with current and upcoming contests, archived results, source freshness and coverage. Link to Trading Activity only for reliably attributable contest activity; avoid counting contest prizes as protocol fees/revenue or repeating trading volume. Include contextual metric help and compact financial formatting.
- Add parser, deduplication, historical retention, incomplete source and rendering tests. Respect source access limits; do not publish unnecessary participant identifiers.

## Other pending work

- Data Health: display alternative source, policy exclusion and scope mismatch classifications.
- Legacy NFTs: bridge identity and redemption reconciliation, coverage and uncertainty.
- DEX liquidity: full tick/bin allocation and volume, reserves versus custody and executable liquidity.
- Further page-specific lazy loading, mobile/UI cleanup and performance monitoring.
