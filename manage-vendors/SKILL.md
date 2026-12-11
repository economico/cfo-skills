---
name: manage-vendors
description: "Run procurement and vendor spend in Economico: track vendor purchasing pipelines; look up and adopt vendor catalog plans or model agreements; record email receipts, vendor bills, company-card and founder-paid expenses; review subscriptions and tool usage."
---

# Manage vendors and procurement

Follow [economico](../economico/SKILL.md) for ground rules (`catalog {action: "describe", name}`
before executing; check payload shapes against worked examples (`catalog {action: "recipe", name}`); confirm the target business
before writing). Economico's own plan contract is already in the books — never model or import an
Economico invoice; pay one that is owed via [payments](../economico/references/payments.md).

## The procurement-to-pay loop

1. **Evaluate and negotiate (pipeline):** Track tools, subcontractors and suppliers under evaluation
   in the `vendor` pipeline (`opportunities.open`, `opportunities.stage`, `opportunities.link`) and
   capture vendor calls or quotes with [conversation intake](../economico/references/conversation-intake.md).
   See [pipelines](../economico/references/pipelines.md).
2. **Ingest, adopt, or model the agreement:** Submit contract/order-form PDFs or text (up to
   `256 KiB` extracted text for agreements) via `ingestions.start` (default `propose` mode;
   strictly offline server) or check `vendor_catalog` directly (`vendor_catalog` →
   `contracts.adopt`). When an agreement matches a public `rights-v2` catalog plan, adopt via
   `contracts.adopt` with private business-scoped overrides (negotiated discounts, seats,
   committed spend, dates, and account classification) kept strictly inside `BusinessDO`; when
   bespoke, model by hand with an inline `rights-v2` `contracts.create` (or `templates.create` +
   `contracts.create`). Ingestion prepares `draft` proposals only — review and accept explicitly
   via `contracts.accept` (never auto-accepted). Never author or adopt deprecated
   `priced-rights-v1` for customers. Read [vendor contracts](references/vendor-contracts.md).
   - For GitHub Actions amount vs. metered minutes, read [GitHub Actions](references/github-actions.md).
   - For Stripe Billing/Invoicing/Tax/Radar fees deducted from the Stripe balance and `rights-v2`
     `paymentFee` decomposition with `payments.process`, read
     [Stripe balance fees](references/stripe-balance-fees.md).
3. **Record receipts, bills and payments:** Find receipts and invoices in email via
   [explore email](references/explore-email.md) and retain/inspect source documents with
   `documents.receive` or `ingestions.start` (default `propose` mode; `64 KiB` extracted text for
   invoices/receipts). Classify expense accounts and functions via
   [accounts](../economico/references/accounts.md) (or update later with `contracts.reclassify_mapping`),
   sweep scheduled bills/amortizations with `contracts.sweep_due`, record tranches/receipts with
   `contracts.record_v2` (or `contracts.record` / `receipts.record` on legacy contracts), and
   preview/commit mid-term changes with `contracts {action: "amend_preview"}` and `contracts.amend_v2`.
   For uncontracted invoices/receipts:
   - **Confident one-off spot purchase:** record via the proposed `claims.record` directly (or
     override to a `rights-v2` contract if the founder actually wants a contract).
   - **Recurring spend (`needs_information`):** when ingestion flags a catalog match or an unknown
     / uncataloged vendor, research the vendor's public pricing/ToS (or ask the founder), supply
     missing terms (`startsAt`, `partyBindings`, `clauseOverrides`, `callerSuppliedTerms`, or a
     governing PDF) via `ingestions.resolve`, and explicitly review/accept the resulting `draft`
     via `contracts.accept` (never auto-accepted).
   Settle open payables or founder reimbursements separately via
   [payments](../economico/references/payments.md).
4. **Track usage, spend budgets and cut waste:** Record seat and platform usage and run
   subscription reviews via [vendor usage](references/vendor-usage.md) (`vendor_utilization`,
   `aging` with `direction: "payable"`, `payment_routes`). Economico has no budget-approval
   workflow, so when a founder wants monthly or quarterly vendor/category spend budgets or burn
   caps, track them as live `at_most` targets in [plan-and-track](../plan-and-track/SKILL.md).

## References and examples

- [Vendor contracts](references/vendor-contracts.md) — adopt-first, hand-modeling, tax, corrections, voids
- [GitHub Actions](references/github-actions.md) — amount vs. metered minutes and `invoice_overlap`
- [Stripe balance fees](references/stripe-balance-fees.md) — `txn_…` deductions and coverage windows
- [Explore email](references/explore-email.md) — finding and classifying emailed receipts and bills
- [Vendor usage](references/vendor-usage.md) — seat/platform utilization and subscription reviews
- Shared foundations in `economico`: [pipelines](../economico/references/pipelines.md),
  [conversation intake](../economico/references/conversation-intake.md),
  [accounts](../economico/references/accounts.md), [payments](../economico/references/payments.md),
  [evidence](../economico/references/evidence.md), [verify](../economico/references/verify.md)
- Worked examples with made-up data (`catalog {action: "recipe", name}`): `vendor-monthly-subscription`,
  `vendor-annual-prepay`, `vendor-bill-paid-from-bank`, `vendor-receipt-paid-from-bank`,
  `vendor-receipt-company-card`, `founder-paid-expense`, `founder-card-foreign-bill`,
  `founder-card-foreign-refund`, `founder-payment-before-bill`, `founder-refund-after-reimbursement`
