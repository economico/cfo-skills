# Changelog

## 2.1.4 (2026-12-10)

- Skills describe `catalog` recipes as worked examples with made-up data to check payload shapes against; each skill keeps its own steps and rules.

## 2.1.3 (2026-12-10)

- The starter measures are `catalog` recipes of kind `measure`: `plan-and-track` lists them with `catalog {action: "recipes", kind: "measure"}` instead of an MCP resource.

## 2.1.2 (2026-12-10)

- Founders' shares use `rights-v2` service vesting: cliff and vesting months mean service vesting only, `autoExecute` stays unset so the ledger's timer records each tranche, and milestone or board-certified vesting is not scheduled.
- Plans record their sale status as `definition.plan`, so saved plans show in the price book and prelaunch plans stay off sale.
- `recurringValue` is the list price when a customer has a discount; the discount goes in `settlement.concession` only.
- A canceled Stripe subscription is ended with `contracts.terminate` right after it is accepted, and periods billed past its end are reported to the founder. A coupon that also discounts usage goes on its own usage clause.

## 2.1.1 (2026-12-09)

- Fit the pack to the Claude plugin directory limits: the proration calculator is no longer shipped (`contract-schedules` states its integer rules instead), the changelog keeps releases from 2.0.0, and the starter measure recipes are served over MCP only.
- The Stripe and vendor-usage guidance no longer reads or asks for keys or tokens.

## 2.1.0 (2026-12-08)

- Added the `contract-schedules` skill: recurring customer subscriptions, vendor prepaids, retainers, deferred revenue, prepaid amortization, mid-term amendments and cancellations with inline `rights-v2` contracts and scheduled due sweeps, with exact integer proration rules to verify every schedule.
- Moved contract guidance to unified `rights-v2` contracts: `manage-sales`, `manage-vendors`, `product-economics` and `integrate-product` now create, sweep, record, amend (`amend_preview`, `contracts.amend_v2`) and inspect contracts through clauses with independent settlement, recognition, tranche, governance and financial-position rules.
- `setup-company` records ownership, governance and financing as `rights-v2` governance clauses (share classes, issuances, restricted stock, option pools and grants, pro-rata rights, board seats, consents, compliance duties, PTO accrual) and ACTUS financial positions (loans, bonds, guarantees, FX outrights, revenue-based financing); legacy `priced-rights-v1` ownership recipes remain supported for existing books.
- Standalone claims can be recorded and voided without a contract (`claims.record`, `claims.void`).
- `economico/references/connect.md` explains claiming a YC offer with a Bookface verification link, and that a verified current-batch YC plan activates without a card.

## 2.0.2 (2026-12-03)

- Listing copy now leads with "the custom ERP you build with your agent" and "an ERP shaped like your business, not your business bent to fit an ERP", and says general ledger instead of double-entry books.

## 2.0.1 (2026-11-26)

- Simplified plan-billing instructions in `economico/references/connect.md` to saved-card and browser billing flows, and removed machine-payment protocol wording from the skill pack and changelog.

## 2.0.0 (2026-11-26)

- Split the monolithic `economico` skill into 11 focused, action-oriented business-function skills (`economico`, `manage-sales`, `product-economics`, `integrate-product`, `manage-vendors`, `hiring`, `manage-people`, `fundraise`, `setup-company`, `plan-and-track`, and self-contained `investor-update`) alongside the 5 preserved slash-command shortcuts (`add-customer`, `send-invoice`, `record-payment`, `record-receipts`, `record-vendor-invoice`), served uniformly via Skills over MCP (`/mcp`) and this plugin.
- Moved shared primitives (`pipelines` and `conversation-intake`, alongside `payments`, `accounts`, `evidence`, `verify`, and `show-the-founder`) into `economico` core so business-function skills reuse them without duplication, and split GitHub Actions and Stripe balance-fee runbooks into dedicated references under `manage-vendors`.
- Moved the 32 worked JSON examples and 2 starter report templates out of the skill directories into MCP `catalog {action: "recipes"|"recipe"}`, keeping every skill well under Claude Code's 400 KB per-skill and 100 KB per-file scanned-skill limits.

Earlier releases are in this repository's git history.
