# Business model patterns

Business model patterns are composable pricing ideas for the company's offerings or a bespoke
client contract. They come from the vendor catalog's `patterns` shelf; they are not records in
the connected business. Use the business's `subjects`, `documents`, and `contracts {action: "overview"}`
reads to find saved templates and contracts, then `templates.create` or inline `contracts.create`
(`model: "rights-v2"`) to save the agreed result.

## Find a pattern

List these choices when asked to explore business models. Match the founder's service, pricing
method or unit to the examples; a combination expands into independently configurable rights.
The IDs match the workspace's Business model patterns explorer, not activity or document IDs.

| Pattern ID | Pattern | Components and search examples |
|---|---|---|
| fixed | Fixed price | One agreed amount: setup, milestone, subscription, availability retainer |
| unit | Per unit | Uniform, graduated or volume rates × quantity: seats, hours, API calls, transactions |
| percentage | Percentage of value | Share of an evidenced base: take rate, commission, revenue share |
| spread | Exchange spread | Margin between reference and customer exchange rates; support must be checked |
| setup | Setup fee | Fixed price for onboarding or implementation, with delivery criteria |
| access | Recurring access | Fixed price with configurable service and billing cadence |
| access-usage | Access plus usage | Fixed access + per-unit usage |
| setup-access | Setup plus ongoing access | Fixed setup + separate fixed recurring access |
| processing | Processing fee plus take rate | Per-transaction fee + percentage of the same evidenced value |
| time-services | Hourly or daily services | Per-unit time: consulting, freelance work, day rate, billable hours |
| retainer | Monthly retainer | Fixed recurring service; resolve availability versus prepaid work |
| milestones | Milestone-based project | Separate fixed fees for agreed deliverables and completion criteria |
| bespoke | Bespoke client services | Setup + billable hours + retainer + software access |

A block can appear several times. Setup and access remain different rights even if both have
fixed prices. Monthly, annual and other cadences are terms, not different pricing primitives.
A selection or copied brief is a modeling request, never evidence of a customer agreement.

A brief from the workspace gives each component a `catalogSource`: the catalog version's `cid`,
entry `slug`, `planKey` and, when that version demonstrates it, an `activity`. Read the version
with `vendor_catalog {action: "get", cid}` and take that activity as the component's executable
shape, with the version's templates, required terms and evidence. `catalogSource` records where
the card came from; never write it as a template or contract `vendorPlan`, which means adoption.
A component without an `activity` (percentage and exchange spread today) has no validated shape:
check the live calculation and currency semantics before promising support. Without a brief,
the relevant recipes in [modeling products](modeling-products.md#recipes) show the same shapes.
Adapt definitions, never example amounts, parties, dates, evidence or transactions.

For tiered components or Stripe tiered Prices, read [Stripe tiered pricing](stripe-tiered-pricing.md)
before mapping the schedule. Tier flat fees stay within their pricing component.

## Find saved templates and contracts

1. Verify the connection and target business using [connect](../../economico/references/connect.md). Call
   `subjects {action: "types"}` to learn supported filters.
2. Read `subjects {action: "list", type: "template"}` and
   `subjects {action: "list", type: "contract"}`. Follow each returned `nextCursor` with `after`
   until exhausted. Match the returned definitions locally by what is provided, pricing method,
   units, settlement/recognition timing, and ledger mapping.
3. Read candidates with `subjects {action: "get", type: "template", id}` or
   `contracts {action: "overview", contract_id}`. Inspect `definition.clauses`, `obligorRole`,
   `holderRole`, `unit`, `satisfactionTiming`, `settlement`, `tranche`, and `ledgerMapping`.
   Customer-facing clauses set `obligorRole` to `"self"` and `holderRole` to the customer role;
   vendor/cost clauses set `holderRole` to `"self"`. Reuse suitable immutable `templateDocumentId`
   versions or adapt the clause list into a new template or inline contract; don't mutate a shared
   plan for one bespoke deal.

Discovery is complete when every requested component maps to a reused `templateDocumentId` or a
`rights-v2` clause specification, with missing terms and evidence listed. Preserve separate
agreements with the same client and several offerings in the same company.

## Resolve the selection

Use source facts already available, then ask for unresolved decisions. For every component,
resolve currency, price, quantity source and scale, service dates, billing cadence, recognition
basis and evidence. [Modeling products](modeling-products.md) owns the definition rules.

- Time-based services: agree hours versus days, billable day length, fractional time and work approval evidence.
- Milestones: name each deliverable and its fixed fee, completion/acceptance evidence, billing trigger and recognition basis. Keep each milestone a separate right.
- Retainer: clarify availability versus prepaid hours/capacity, expiry, rollover and overage.
  Prepaid consumption must not invoice the original purchase again.
- Percentage: agree the gross/net base, refunds, currency, exact numerator/denominator and
  rounding. Verify a source-backed sample against the live rate calculation.
- Exchange spread: resolve both currencies, reference-rate source and margin method. A fee
  percentage is not a substitute for exchanging currencies. If unsupported, preserve the gap.
- Recurrence: distinguish service period, billing and collection; upfront billing does not mean
  immediate recognition. Keep measured usage separate from fixed recurring revenue.

## Save only the requested destination

Describe each live command before use. Keep exact amounts and quantities in declared integer
units and bind returned immutable document IDs, never pattern IDs or guessed IDs.

**Reusable company plan.** Compose the agreed `rights-v2` clauses and `parties` role bindings with
`templates.create` (`model: "rights-v2"`) with `definition.plan` set from the evidence:
`"on_sale"` when customers can buy it now, `"off_sale"` when it is pre-launch or retired. Don't
infer that it is on sale from creating it, and say the status in the brief. To revise a reusable plan, use `templates.replace` (or create a new
template for a distinct offering), preserving existing customer contracts. Read back the saved
template. Stop here: no customer or contract is required to define the company's offerings.

**Bespoke client contract.** Follow [customer contracts](../../manage-sales/references/customer-contracts.md). Resolve the real
client, agreement dates, source documents, clauses, and ledger mappings. Reuse a suitable
template via `templateDocumentId`, or pass an inline `rights-v2` `definition` directly to
`contracts.create` — exactly one, never both. An inline `rights-v2` contract needs no pre-saved
template or activity documents. Read back the resulting draft with
`contracts {action: "overview", contract_id}` (or `subjects {action: "get", type: "contract", id}`)
and stop. Acceptance, `contracts.sweep_due`, `contracts.record_v2`, and payments require their
separate instructions and evidence; a request to prepare a draft does not authorize those steps.

Show the resulting plan or draft contract, component names and IDs, what was reused, and any
unresolved terms or evidence. Do not report an unsupported component as configured. Browsing or
listing alone performs no writes; a request to save follows the skill's existing authority rules.

## Preserve the visual pattern

When saving a right from an agreed pattern, put its catalog ID in
`definition.externalReferences.economicoPattern`. This is a display reference, never pricing
logic or evidence. Keep it when reusing the right; change it if the service meaning changes.
For combinations, label the individual rights: `setup-access` becomes `setup` and `access`;
`access-usage` becomes `access` and `unit`; `processing` becomes `unit` and `percentage`;
`bespoke` becomes `setup`, `time-services`, `retainer`, and `access`. Each milestone uses
`milestones`. A single building block keeps its own ID. Read back the reference with the
saved definition. Existing rights without a reference use an icon inferred from their pricing.
