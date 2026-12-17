# GNS development priorities · 17 December 2026

This is a proposed work order for Monitor 0.7.570 and Fundamentals 8.90. Evidence comes from the source archives and the 17 December 06:00 UTC metrics snapshot, collected with Monitor 0.7.566. Later patches have been tested locally. Production results still need a newer publication.

## Do first

| Priority | Work | Evidence and completion check |
|---|---|---|
| 1 | Verify DEX recovery and trade direction | The starting snapshot had 0/9 Arbitrum and 0/11 Base pools scanned in the preceding 24 hours. Seven-day pool-block coverage was 22.75% and 17.85%. Check two successive worker rotations after 0.7.567. Verify that recent scans resume, historical gaps shrink and sampled swap logs agree with token order, decimals and buy/sell signs. Verify Aerodrome Fees separately from claims. |
| 2 | Resolve CEX availability and verify depth | Binance and Gate each had 288/288 five-minute reads. MEXC and Bitvavo each had 0/288 with HTTP 400 and 409. Verify the pair and trading status at each venue before changing endpoints. Keep failed observations distinct from zero depth. Reconcile bids, asks and returned book limits at all five bands. |
| 3 | Complete vault withdrawal coverage | Nine vaults reported partial recent candidates and one was outside monitoring. Index request, cancel, expiry and redemption events from deployment to the snapshot. Match remaining shares by epoch against pinned reads and reconcile redemption limits. Keep ordinary LP requests separate from OC removals. |
| 4 | Verify net trader P&L and protocol revenue | Reconcile funding, borrowing, fees and realized settlement against pinned examples per deployed version. Verify UTC endpoints, handle missing valuation marks and compare native fee allocations with provider revenue. Keep gross exposure and net profit separate. |
| 5 | Verify control and supply history | Governance coverage is partial on all four core chains. Complete controller indexing, check pending operations and reconcile bridge delivery, legacy issuance and original NFT identities. The five retirement tiers alone do not prove bridge identity. |

## Next engineering work

- **Team wallets.** Check the first 30-day publication for retained history and missing dates. Verify the first matched GNS transfer window on Base and Arbitrum. The change-triggered checks omit unchanged intervals. Add continuous coverage, repair missed windows and extend to stablecoins. Separate direct exchange deposits, router interactions, staking and internal moves. Require execution evidence to label sales or compensation.
- **Historical recovery.** Monitor successful blocks per worker-hour, archive read errors and snapshot age. Prioritize missing intervals. Extend hourly balances and time-bounded archive loading where historical coverage is incomplete.
- **Market modeling.** Compare current continuous pool depth with fee-aware pinned simulations. Report the first gap, supported quotes and price marks. Keep actual turnover distinct from executable quotes and static depth.
- **Frontend.** Test the deployed dashboard on desktop and mobile, including filtering, deep links, chart labels, cache refresh and memory. Consolidate duplicate navigation and reduce the default Overview density while preserving access to evidence.
- **Research.** Verify historical team and OC payment purpose, outstanding NFT evidence, lending and contest coverage. The order-confirmation experiment was marked not started. Any active testnet experiment remains a separate operator decision.

## Backlog audit

The original source lists had 87 unchecked top-level items in Monitor TODO.md, 68 in Fundamentals TODO.md and 3 in Fundamentals FRONTEND-TODO.md. These 158 entries include duplicates, older implementation requests, production checks and research questions. For example, the retained daily DEX summary request is still open in the original list even though monitor 0.7.164 and dashboard 5.22 already implement it. Its remaining work is production reconciliation.

Monitor TODO.md contains the collection, accounting and recovery history. Fundamentals TODO.md records accuracy and usability tasks. FRONTEND-TODO.md includes later UI releases and unboxed work. Preserve these files for context. Review this shortlist against the next snapshot before closing production tasks.
