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
- **Standalone claims + stateless proration (`scripts/prorate.mjs` + `claims.record` + `journal.post`)**:
  Reserve `journal.post` strictly for non-contract manual accounting entries or historical opening
  adjustments where no agreement is being tracked; use `scripts/prorate.mjs` anytime you want an
  independent exact-minor-unit schedule preview or tie-out check.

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

### 4. Independent schedule check with `scripts/prorate.mjs` and report tie-out

You can cross-check any multi-period schedule, mid-term upgrade, or cancellation in exact `bigint`
minor units with `scripts/prorate.mjs`:

```sh
node skills/economico-skills/contract-schedules/scripts/prorate.mjs schedule \
  --start 2026-01-01 --end 2026-12-31 --total 1200000 --method monthly
```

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
