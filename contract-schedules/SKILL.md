---
name: contract-schedules
description: "Model recurring customer subscriptions, vendor prepaid contracts, retainers, deferred revenue, prepaid amortization, mid-term amendments, and cancellations natively with inline rights-v2 contracts, scheduled due sweeps, and exact minor-unit proration verification."
---

# Contract schedules, deferrals and proration

Follow [economico](../economico/SKILL.md) for ground rules (`catalog {action: "describe", name}`
before executing; confirm the target business before writing; never invent prices, dates or
amounts).

Use inline `rights-v2` contracts (`contracts.create` + `contracts.accept` + `contracts.sweep_due` /
`contracts.record_v2`) as the standard workflow for recurring customer SaaS subscriptions, vendor
prepaid software and infrastructure contracts, prepaid hour/credit retainers, mid-term amendments,
and cancellations. Because `rights-v2` supports one-shot inline contract creation without pre-saved
activity or template ceremony, scheduled deferrals and amortizations stay natively inside contracts
— keeping `aging`, `activity_claims`, `revenue_summary`, `saas_metrics`, and `party_contract_values`
in sync without raw `journal.post` deferral workarounds.

## Choosing the right workflow

- **Ingesting a contract, order form, or uncontracted invoice (`ingestions.start` + `ingestions.resolve`)**:
  Submit contract/order-form PDFs or text (up to `256 KiB` extracted text for agreements; `64 KiB`
  for invoices/receipts) via `ingestions.start` in default `propose` mode. The server is strictly
  offline (never fetches live URLs) and prepares `draft` proposals only:
  - Matches against a public `vendor_catalog` `rights-v2` plan propose `contracts.adopt` with
    private business-scoped overrides (negotiated discounts, seats, committed spend) kept strictly
    inside `BusinessDO`; bespoke agreements fall back to a source-cited `contracts.create` draft.
  - When an uncontracted recurring invoice returns `needs_information` for an unknown/uncataloged
    vendor or missing terms, research the vendor's public pricing/ToS (or ask the founder) and
    supply `startsAt`, `partyBindings`, `clauseOverrides`, `callerSuppliedTerms`, or a governing
    PDF via `ingestions.resolve`, then review and accept the resulting `draft` explicitly via
    `contracts.accept` (never auto-accepted).
- **Adopting a public `rights-v2` vendor plan (`vendor_catalog` + `contracts.adopt`)**:
  Check `vendor_catalog` first for vendor subscriptions and infrastructure plans. Adopt the
  matching `rights-v2` plan head with `contracts.adopt` and pass private business-scoped overrides
  (negotiated discounts, seat counts, committed spend, dates, and expense/ledger mapping) stored
  exclusively in this business's books (`BusinessDO`). Never adopt or author deprecated
  `priced-rights-v1` for customers.
- **Inline `rights-v2` contracts (`documents.receive` + `contracts.create` + `contracts.accept` + `contracts.sweep_due` / `contracts.record_v2`)**:
  Default for customer SaaS prepays, vendor annual/quarterly prepaids, consulting retainers or
  expiring credit tranches, 3-party marketplace splits, preview-locked mid-term upgrades/downgrades
  (`contracts {action: "amend_preview"}` -> `contracts.amend_v2`), and accounting reclassifications
  (`contracts.reclassify_mapping`). Inspect live state anytime with `contracts {action: "overview"}`.
- **Transitioning an active `priced-rights-v1` agreement (`contracts.succeed`)**:
  Moves an active `priced-rights-v1` subscription or credit pool cleanly onto `rights-v2` from an
  effective cutoff date while keeping pre-cutoff open invoices/bills settleable via
  `payments.record` / `payments.allocate` and carrying open credit/capacity lots forward without
  double-billing.
- **Standalone claims + exact proration (`claims.record` + `journal.post`)**:
  Use `claims.record` directly for confident one-off uncontracted spot invoices/receipts where no
  ongoing agreement exists (or override to a `rights-v2` contract if the founder actually wants a
  contract). Reserve `journal.post` strictly for non-contract manual accounting entries or
  historical opening adjustments; work the schedule by the integer rules in
  `references/proration-and-deferrals.md` for an independent tie-out check.

## The native `rights-v2` loop

### 1. Preserve the source document

Store the signed order form, vendor invoice, amendment addendum, or cancellation notice first with
`documents.receive` (`kind: "source_document"`). Pass the returned `documentId` in
`sourceDocumentIds` on `contracts.create` and cite `source_document` evidence on lifecycle and
recording commands. See [evidence](../economico/references/evidence.md).

### 2. Create and accept the `rights-v2` contract inline

Call `contracts.create` with an inline `rights-v2` definition binding directed roles (`obligorRole`
and `holderRole`, where `"self"` names this business) and semantic or numbered ledger mappings, then
activate it with `contracts.accept`:

- **Customer upfront or recurring SaaS (`provider = "self"` -> `customer`)**: defaults claim to
  `1120` Customer receivables, timing bridge to `2150` Deferred revenue, and recognition to `4110`
  Subscription revenue (`sku` from `product`).
- **Prepaid consulting retainer or expiring credits (`provider = "self"` -> `customer`)**: opens a
  shared Rights Sub-Ledger for the unit (`hour`, `credit`, `api_call`), tracks dual-currency
  carrying value via cumulative telescoping rounding, and enforces an explicit terminal disposition
  (`recognize_breakage`, `refund_claim`, `rollover`, `return_to_pool`, or `lapse`) so `2150` never
  strands expired balances.
- **Vendor annual/quarterly prepaid (`vendor` -> `customer = "self"`)**: defaults claim to `2110`
  Vendor payables, timing bridge to `1150` Prepaid expenses (`subKey: {}`), and recognition to the
  chosen expense account (`5310` SaaS and productivity tools, `5210` hosting and cloud
  infrastructure, `5220` AI and model inference, `5320` AI and developer tools) with
  `expenseFunction`.

### 3. Sweep due slices, record usage, settle cash, and amend or reclassify

| Step | Command | Accounting effect |
|---|---|---|
| **Run due billing, recognition & expiry** | `contracts.sweep_due` | Executes due `in_advance` / `in_arrears` claims, ratable `2150` -> `4110` / `1150` -> `5310` slices, and `expiresAt` dispositions in bounded time via the `next_due_at` cursor (halting cleanly with a finding if an external FX rate is missing). |
| **Grant, draw, hold, or close tranches** | `contracts.record_v2` | Grants prepaid tranches, draws units in pool order (auto-reopening straddled expiries on backdated usage), manages holds, or closes tranches with full indirect-tax parity. |
| **Settle invoices and bills** | `payments.record` / `payments.allocate` / `payments.offset` | Settles `1120` customer invoices and `2110` vendor bills against `1110` Cash or `2190` Card independently of the contract. |
| **Backdated or mid-term amendment** | `contracts {action: "amend_preview"}` -> `contracts.amend_v2` | Preview first (`patch`: `updateClauses`, `addClauses`, `endClauses`, `removeClauseKeys` or replacement `definition`) to inspect blockers, slice deltas, proposed claims, balanced postings, and `previewHash`; then commit with `expectedVersion` and `expectedPreviewHash` for exact `Target - Booked` delta reconciliation without rewriting history. |
| **Inspect contract state** | `contracts {action: "overview"}` | Returns clauses, resolved parties, tranches, ACTUS positions, ledger mappings, decomposed rail costs, governance state, graph links, `scheduleDue` cursor, and ledger lines. |
| **Reclassify accounting mapping** | `contracts.reclassify_mapping` | Updates prospective recognition (`expenseFunction` or revenue/expense account) or atomically transfers open bridge balances without faking a legal contract amendment. |

### 4. Independent schedule check and report tie-out

Cross-check any multi-period schedule, mid-term upgrade, or cancellation with the integer rules in
[proration and deferrals](references/proration-and-deferrals.md#how-the-amounts-are-computed).

Run `reports` with `aging`, `activity_claims`, `balance_sheet`, `income_statement`, `balances`,
`mapped_trial_balance`, `revenue_summary`, `saas_metrics`, and `party_contract_values` as of the
period end (UTC ISO instant), and confirm `2150` / `1150` drain to exact `"0"` when service or
tranche life completes.

## References

- [Proration and deferrals worked examples](references/proration-and-deferrals.md) — exact minor-unit
  schedules and proration math for annual SaaS prepay, vendor prepaid software, mid-term upgrades,
  and cancellations
- Related specialist skills: [manage-sales](../manage-sales/SKILL.md),
  [manage-vendors](../manage-vendors/SKILL.md)
- Shared foundations in `economico`: [accounts](../economico/references/accounts.md),
  [evidence](../economico/references/evidence.md), [verify](../economico/references/verify.md)
