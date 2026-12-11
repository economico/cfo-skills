# Modeling products and pricing

A product plan is a reusable `rights-v2` agreement template (`templates.create` with
`model: "rights-v2"`, `parties` role bindings, and `clauses`) containing the rights and obligations
a customer receives. A reusable price book precedes customer contracts and needs neither an
activated billing integration nor an existing customer. Save complete source-backed plans as
reusable templates before the first customer or checkout launch, rather than leaving them only in
the brief. Record each plan's launch status on the template as `definition.plan`: `"on_sale"` for
a plan customers can buy now, `"off_sale"` for a pre-launch or retired one. A template without
`plan` is internal and never appears in the price book (`subjects {action: "list", type:
"template", plan}`). Say the same status in the brief; do not invent customers, sales, or speculative prices. A monthly platform access clause can be
billed in advance, recognized ratably over the month, and paid later without separate activity
definitions.

For pattern discovery, saved-plan lookup, a combined workspace brief or a bespoke composition,
start with [business model patterns](business-model-patterns.md). It distinguishes reusable plan
setup (`templates.create`) from creating a bespoke client draft (`contracts.create` inline).

## Identify clauses, units, and settlements

List what the party receives, the evidence, pricing, settlement timing, satisfaction timing,
tranche rules, and ledger mapping. Separate access from measured overage when they are distinct
clauses. Keep included, free, and promotional offerings visible (for example, included/granted
tranches with `origin: "included"` or `"granted"` and `settlement.timing: "none"`). Mark
incomplete pricing as unknown in the brief rather than inventing a rate or dropping the clause.
Two real clauses may use identical posting shapes; do not merge them because their account codes
match.

Use `model: "rights-v2"` on `templates.create` and inline `contracts.create` definitions:

- **`parties`:** Role bindings (`kind: "party"` with `"self"` participating in at least one role,
  `party_set`, `holders_of`, `organ`, or `seat`). Set party categories (`customer`, `vendor`,
  `investor`, `founder`, `employee`) via `parties.create` or `parties.update`.
- **Each clause in `clauses`:**
  - `clauseKey`, `name`, `obligorRole`, `holderRole` (`"self"` as obligor = obligation to deliver;
    `"self"` as holder = entitlement to receive).
  - `unit`: `{ unitKind, unitCode, decimals }` (`currency`, `usage`, `credit`, `right`, `share`,
    `other`). Non-currency units open a Rights Sub-Ledger automatically. Keep quantity scaling
    explicit: e.g. `decimals: 6` or `unitsPerPrice: "1000000"` for millionths of an hour.
  - `satisfactionTiming`: `"ratable"`, `"usage"`, `"delivery"`, or `"milestone"`, with optional
    `recognitionSchedule` (`startsAt`, `endsAt`, `everyMonths` / `everyDays`, `timing: "start" | "end"`,
    `offsetDays`, `autoExecute`).
  - `settlement`: `{ timing, currency, amountMinor?, rateMinor?, unitsPerPrice?, schedule?, dueDays?, splitLegs? }`
    with `timing`: `"upfront"`, `"in_advance"`, `"in_arrears"`, `"on_activity"`, or `"none"`.
    Declare `recurringValue: { interval: "monthly" | "yearly", amountMinor }` on fixed recurring
    customer clauses so MRR/ARR reports reflect contractual run rate. Give it the list price
    before any discount. A discount (a coupon, launch offer or negotiated percentage) goes only in
    `settlement.concession` (`basisPoints` or `amountMinor`, optional `startsAt` / `endsAt`), which
    reduces both the billed amount and `recurringValue`: a discounted `recurringValue` next to a
    concession takes the discount twice.
  - `ledgerMapping`: `claimAccountCode`, `bridgeAccountCode`, `recognitionAccountCode`,
    `breakageAccountCode`, `product`, `expenseFunction`, `taxCode`, `taxTreatment` (`"inclusive"` |
    `"exclusive"`). Payment method and GL account are not separate clauses.

Common SaaS and usage shapes in `rights-v2`:

- **Fixed access / annual prepayment:** `satisfactionTiming: "ratable"` with `recognitionSchedule`
  and `settlement.timing: "in_advance"` (or `"upfront"`). `contracts.sweep_due` runs due billing
  and ratable `2150` -> `4110` recognition slices without creating twelve separate definitions.
- **Usage / metered:** `satisfactionTiming: "usage"`, `settlement: { timing: "in_arrears" | "on_activity", rateMinor, unitsPerPrice }`,
  recorded via `contracts.record_v2` as usage occurs.
- **Prepaid credits / retainers / expiring allowances (`tranche`):** Add `tranche` (`poolKey`,
  `origin`: `"bought" | "granted" | "included" | "rollover"`, `faceUnits`, `coverageBps`,
  `taxPosition`: `"reduces_tax_base" | "excludes_tax" | "includes_tax"`, `expiresAt`,
  `terminalDisposition`: `"recognize_breakage" | "refund_claim" | "rollover" | "return_to_pool" | "lapse"`,
  `rolloverCapUnits`, `drawOrder`). Operate the pool via `contracts.record_v2` (`grant`, `draw`,
  `hold`, `release_hold`, `close`, `expire`, `reopen`) and `contracts.sweep_due` for scheduled
  expiries. Dual-currency carrying values release via cumulative telescoping rounding so `2150`
  drains to exact zero at close/expiry. For included usage + overage, pair an `origin: "included"`
  tranche clause with an overage clause (`allowOverage` / metered draw).
- **Mid-term price, seat, or clause changes:** Preview via `contracts {action: "amend_preview"}`
  (`patch`: `updateClauses`, `addClauses`, `endClauses`, `removeClauseKeys`) and commit via
  `contracts.amend_v2` with `expectedVersion` and `expectedPreviewHash`. Use
  `contracts.reclassify_mapping` for prospective/bridge account changes without amending legal
  terms.

## Reuse and identity

A template follows an agreement boundary. Reuse a `templates.create` plan across customers when
their clauses and timing match; bind `templateDocumentId` in `contracts.create` and override
`parties`, `startsAt`, `endsAt`, or `autoExecute`. For one-off negotiated terms, author an inline
`rights-v2` `definition` directly in `contracts.create`. Split an agreement only when evidence
shows distinct agreements or materially different rights, never for different bank accounts.

Name `clauseKey` values for what the customer receives (`access`, `api_usage`, `onboarding`), not
accounting stages (`bill`, `pay`, `accept`). Keep external product/price identifiers in brief notes
and `product` SKU mappings.

## Build and prove

1. Describe commands via `catalog` before calling them. Save reusable plans with
   `templates.create` (`model: "rights-v2"`), or draft a bespoke contract inline with
   `contracts.create`. For plan-only setup, read back the template (`subjects {action: "get", type: "template", id}`)
   and stop. For draft-only setup, read back the contract (`contracts {action: "overview", contract_id}`)
   and stop.
2. When recording an evidenced agreement, date `contracts.create` at the actual `startsAt` and
   accept through `contracts.accept` with `expectedDocumentId` and acceptance evidence.
3. Run `contracts.sweep_due` up to the cutoff date (and `contracts.resume_flow` if a rate is missing)
   and record tranche grants/draws/holds/closures with `contracts.record_v2`.
4. Read `activity_claims` and settle claims with independent [payments](../../economico/references/payments.md).
   Test a different supported paying account without changing the contract.
5. Inspect `contracts {action: "overview", contract_id}`, `revenue_summary`, `saas_metrics`,
   `balance_sheet`, and `income_statement`, comparing recorded totals with the source evidence.

## Publish a plan to the vendor catalog

Only when the founder asks to share a plan or pattern publicly, so other businesses' agents can
adopt it. Publishing is public: show the founder the bundle before publishing, and use their
public pricing page as `pricingUrl`.

1. `plan_publications {action: "preview", templateId, pricingUrl, planKey}` on an active on-sale
   template; add `shelf: "patterns"` for a business model pattern. Show the returned `bundle`
   and `cid`.
2. After the founder agrees, send the returned `publish` object back unchanged with
   `action: "publish"`. Add `domain` (and `method: "dns"`) only if the founder set up the proof,
   and tell the founder what `proofOutcome` says: a failed check still publishes, unverified.
3. A version is never edited. To change prices or terms, update the template, preview with
   `supersedes` (the old `cid`) and a `summary`, and publish the new version. `withdraw` with
   `cid` stops new adoptions of a version; adopters keep it, and a new version can supersede it.

A failure says what to fix (an off-sale template, a changed preview, a connection without
`public.manage`); fix that and retry. Only the owner, or the owner's interactive agent,
publishes.

## Recipes

Validated service examples with made-up data, from `catalog {action: "recipe", name}` (or list all with
`catalog {action: "recipes"}`): `customer-monthly-subscription`, `customer-annual-prepaid`,
`customer-consulting-hourly-milestone`, `customer-per-seat-subscription`,
`customer-platform-fee-plus-usage`, `customer-prepaid-credits`,
`customer-included-usage-overage`, `stripe-gross-net-payout`, and `vendor-annual-prepay`.
