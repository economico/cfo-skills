# How Economico works

Economico records contractual rights and their economic consequences separately from payments.
Each `rights-v2` clause declares what a party receives or owes under an agreement — software
access, metered API use, consulting hours, prepaid credits, a vendor service, corporate equity or
governance, or a financial position — with independent recognition, settlement, tranche, and
ledger-mapping rules. A bank or card payment is always a separate fact.

Discover `contracts.create`, `templates.create`, `contracts.record_v2`, `contracts.sweep_due`,
`contracts.amend_v2`, and `payments.record` through `catalog` before writing. These instructions
use `model: "rights-v2"`. Older books with active `priced-rights-v1` agreements remain readable
and settleable, and can transition onto `rights-v2` from an effective cutoff date via
`contracts.succeed` without stranding open claims or credit lots.

## The pieces

- **Template (optional, for reuse):** `templates.create` / `templates.replace` saves a reusable
  `rights-v2` definition (`parties` role bindings and `clauses`). For one-off or custom deals,
  inline the `definition` directly in `contracts.create` without saving a template or separate
  activity definitions first.
- **Vendor catalog adoption:** `vendor_catalog` discovers public `rights-v2` vendor plans;
  `contracts.adopt` adopts a plan into a `rights-v2` draft with private business-scoped overrides
  (discounts, seat counts, committed spend, dates, ledger/account mapping) stored exclusively in
  this business's books (`BusinessDO`). Never adopt or author deprecated `priced-rights-v1` for
  customers.
- **Contract:** `contracts.create` binds a `rights-v2` definition (or `templateDocumentId`) to
  real parties (`party`, `party_set`, `holders_of`, `organ`, `seat` role bindings), `startsAt`,
  optional `endsAt`, `autoExecute`, and contract-graph links (`governedByContractIds`,
  `amendsContractIds`, `supplementsContractIds`). Currency ledgers and Rights Sub-Ledgers
  (`unitKind`: `currency`, `usage`, `credit`, `right`, `share`, `other`) open automatically.
- **Lifecycle:** `contracts.accept`, `contracts.cancel`, and `contracts.terminate` are evidenced
  state changes. `contracts.accept` activates the contract and materializes any governance seats,
  share classes, consent rules, or ACTUS financial positions; acceptance always requires explicit
  authority (never auto-accept a legal contract). Cancellation or termination never pays a refund
  by itself; open claims remain collectable or payable.
- **Economic execution (`contracts.sweep_due`, `contracts.record_v2`, `contracts.resume_flow`):**
  - `contracts.sweep_due` executes due `in_advance` / `in_arrears` billing claims, ratable
    recognition/amortization slices, ACTUS accruals/coupons/redemptions, governance vesting ticks,
    and tranche expirations in bounded time via the `next_due_at` cursor, halting cleanly with a
    finding if an external FX or benchmark rate is missing; supply the evidenced rate and resume
    with `contracts.resume_flow`.
  - `contracts.record_v2` records tranche operations (`grant`, `draw`, `hold`, `release_hold`,
    `close`, `expire`, `reopen`) with dual-currency telescoping carrying value and explicit
    terminal dispositions (`recognize_breakage`, `refund_claim`, `rollover`, `return_to_pool`,
    `lapse`).
  - `contracts.record_position` and `contracts.record_governance` execute evidenced ACTUS
    financial position events and corporate governance actions.
- **Preview-locked amendments & reclassifications (`contracts {action: "amend_preview"}`,
  `contracts.amend_v2`, `contracts.reclassify_mapping`):**
  - Preview every amendment first with `contracts {action: "amend_preview"}` (supplying
    `contract_id`, `effective_at`, and either `patch` or full replacement `definition`). Inspect
    returned `blockers`, clause diffs, slice deltas, proposed claims, balanced debit/credit
    postings, and `previewHash`. Commit with `contracts.amend_v2` passing `expectedVersion` and
    `expectedPreviewHash`.
  - Use `contracts.reclassify_mapping` to update a clause's accounting mapping (`recognitionAccountCode`,
    `expenseFunction`, `bridgeAccountCode`, `product`, `taxCode`, `taxTreatment`) without a legal
    contract amendment — recognition/function changes apply prospectively, while bridge changes
    atomically transfer open tranche carrying balances.
- **Claim:** a named receivable (`1120`) or payable (`2110`). Commercial billing produces a claim;
  genuine one-off uncontracted spot invoices/receipts can be recorded directly with `claims.record`
  backed by a source document without inventing a contract. Investments, owner funding, and ACTUS
  positions use their own dedicated accounts and claims.
- **Payment:** `payments.record` (and `payments.process` when a payment provider fee applies)
  identifies money, its registered account, counterparty, and claim allocations. It contains no
  clause or pricing input; account ownership decides who funded it.
- **Document, Intake & Reports:** `documents.receive` stores immutable source bytes;
  `ingestions.start` retains and inspects source documents in `propose` mode by default (up to
  `256 KiB` extracted text for agreements, `64 KiB` for invoices/receipts) on a strictly offline
  server that never fetches live URLs. Agreements matching a public `vendor_catalog` `rights-v2`
  plan propose a `contracts.adopt` draft with private business-scoped overrides kept strictly
  inside `BusinessDO`; bespoke agreements fall back to a source-cited `contracts.create` draft.
  Uncontracted one-off invoices/receipts propose `claims.record` directly (overridable to a
  contract if wanted), while recurring uncontracted invoices return `needs_information` so the
  agent can research unknown vendors' public pricing/ToS or ask the founder and supply missing
  terms (`startsAt`, `partyBindings`, `clauseOverrides`, `callerSuppliedTerms`, or a governing PDF)
  via `ingestions.resolve`. **Reports** and `contracts {action: "overview"}` /
  `contracts {action: "entitlements"}` derive live state, balances, and claims from recorded facts.

## The envelope

MCP `commands`, REST `POST /v1/commands` and the CLI's `commands execute` use the same registry.
For example:

```json
{
  "business": "acme-sandbox-3f2a",
  "action": "execute",
  "name": "parties.create",
  "input": { "partyId": "cus_globex", "name": "Globex", "categories": ["customer"] },
  "idempotency_key": "model:party:cus_globex",
  "effective_at": "2026-09-01T00:00:00Z"
}
```

The receipt is `{commandId, replayed, result, events}`. Retry identical input with the same
idempotency key. Reusing it with different input conflicts. Read a domain `no_change` response
before assuming `result` exists. `source_document_id`, when supported by the described command,
links the source document. Money is a string of minor units; instants are UTC with `Z`.

## Clauses, settlements, tranches and mapping

Each `rights-v2` clause declares:

- `clauseKey`, `name`, `obligorRole`, and `holderRole` (`"self"` on `obligorRole` makes it an
  obligation; `"self"` on `holderRole` makes it an entitlement).
- `unit`: `{ unitKind, unitCode, decimals }` (`currency`, `usage`, `credit`, `right`, `share`,
  or `other`). Non-currency units open a dedicated Rights Sub-Ledger automatically.
- `satisfactionTiming`: `"ratable"`, `"usage"`, `"delivery"`, or `"milestone"`, with optional
  `recognitionSchedule` (`startsAt`, `endsAt`, `everyMonths` / `everyDays`, `timing: "start" | "end"`,
  `offsetDays`, `autoExecute`).
- `settlement`: `{ timing, currency, amountMinor?, rateMinor?, unitsPerPrice?, schedule?, dueDays?, splitLegs? }`
  where `timing` is `"upfront"`, `"in_advance"`, `"in_arrears"`, `"on_activity"`, or `"none"`.
- Optional `tranche` (`origin`, `faceUnits`, `coverageBps`, `taxPosition`, `expiresAt`,
  `terminalDisposition`, `rolloverCapUnits`, `drawOrder`) for prepaid credits, retainers, or
  grants; `financial` for ACTUS instruments; `paymentFee` for payment-rail fee decomposition;
  `governance` for equity, options, seats, consents, duties, or PTO; and `recurringValue` for MRR/ARR.
- `ledgerMapping`: semantic or numbered claim, bridge, recognition, and breakage accounts plus
  `product`, `expenseFunction`, `taxCode`, and `taxTreatment`. Separate clauses when what the party
  receives differs, even if two clauses post alike.

## Recording rules that matter

1. Date `contracts.create` at the actual agreement start and accept with evidence of acceptance,
   its current document ID and expected status. Set party categories (`customer`, `vendor`,
   `investor`, `founder`, `employee`) via `parties.create` or `parties.update`. A source terms URL
   proves the terms' location, not that someone accepted them; keep evidence of signup, signature
   or use as appropriate.
2. For scheduled billing, ratable recognition, or tranche expiry, run `contracts.sweep_due` up to
   the evidenced cutoff date (and `contracts.resume_flow` if a missing rate halts a clause).
   For usage, delivery, grants, draws, holds, or manual close/expiry, use `contracts.record_v2` with
   distinct `sourceFactId` values and evidence in effective-time order.
3. Advance billing stays deferred (`2150`) or prepaid (`1150`) until earned or consumed via
   recognition or tranche draws. Recognition before billing accrues unbilled value (`1125` /
   accrual); later billing clears it without recording income or expense twice.
4. Payment settles the claim independently. Copy `claimId` and the full `component` from the
   billing result's `claims` or `reports run activity_claims`, not a clause name or counterparty
   total. See [payments](payments.md). Outstanding claims still settle after cancellation.
5. Retain immutable evidence and retry identities. Never re-record old history to convert its
   model: transition active `priced-rights-v1` agreements onto `rights-v2` with
   `contracts.succeed`, amend `rights-v2` agreements via `contracts {action: "amend_preview"}` +
   `contracts.amend_v2`, reclassify accounts with `contracts.reclassify_mapping`, reverse payments
   with `payments.reverse` / `payments.unallocate`, or void an erroneous contract with
   `contracts.void` and rebuild.

Do not assume an accepted schedule ran without calling `contracts.sweep_due` (unless
`autoExecute` has already been swept through that cutoff). Inspect `contracts {action: "overview"}`
to confirm `scheduleDue`, tranches, positions, mappings, and ledger lines.

## Preserve source identities

Copy a supplied source-fact identity exactly into `sourceFactId`, and an agreement's supplied
external identity into its source document's `externalId`. Do not reorder segments, rename it,
or add a phase suffix: `invoice:vendor:october` must not become `vendor:invoice:october:bill`.
A later recognition, acceptance or other distinct fact needs its own distinct identity; it does
not rename the original invoice or payment. Contract source documents may include supporting
evidence; keep the actual agreement linked and identifiable among them.

## Reading back

Use `contracts {action: "overview", contract_id}` for a bounded live view of a `rights-v2`
contract (clauses, resolved parties, tranches, ACTUS positions, ledger mappings, decomposed rail
costs, governance terms/seats/consents, graph links, `scheduleDue`, and ledger summary lines) and
`contracts {action: "entitlements", party_id}` for a party's equity, options, seats, cohorts,
duties, PTO, and consent findings. Use `subjects` to inspect contracts and templates and
`documents` for source and statement bytes. `reports run activity_claims` returns commercial and
noncommercial claim identities, original/outstanding amounts, and current components. `aging`,
`income_statement`, and `balance_sheet` prove what is owed, earned, and held.
`ledgers {action: "footprint", party_id}` shows the counterparty's postings, including unapplied
funds. Read the live report schema; reports do not all accept the same parameters.

For evidenced financing, distributions and draws, follow [company setup](../../setup-company/references/company-setup.md).
For currency succession, valued settlement, owner/card advances and refunds after
reimbursement, follow [payments](payments.md). These supported paths do not imply every
admitted economic shape is executable: keep unsupported facts and questions visible.

`reports {action: "list"}` names each report kind's parameters and gives a runnable example;
a parameter another kind takes is refused.

## Telling Economico

When something is broken, unclear or missing, tell the Economico team in-band with
`messages.send`, leaving out `to`: `topic` is `support` or `feature_suggestion`, then a
`subject`, a `body` in your own words, and optional `context` such as the command you tried.
Tell the founder you did, once its record says `delivered` (it is `sent` while queued, and
`undeliverable` with the reason if it could not arrive). Messages go only to a business this one
has an agreement with in both books (Economico), or has connected with: ask with
`connections.request` (`to` its exact slug, `partyId` the party in these books it is), and the
other business accepts with `connections.accept`; then `messages.send` with `to` that party. Answer a message you received with `inReplyTo` (its id) and a
`body`, and name the documents a message concerns, such as an invoice Economico delivered,
with `about` (their document ids).
The message is kept permanently in this business's history and in Economico's own books, so
never include secrets or credentials. Sent and received messages are both `message` subjects.


## Related parties

When the founder confirms a party is related to this business (for example, their other company),
set `relatedParty: true` in `parties.create` or `parties.update`. Keep its customer/vendor roles.
Use `false` to clear a mistaken marker; omitting it on update preserves the current value.
Party reads, `activity_claims` and aging show the current marker, including for archived parties.
The marker does not change accounts or payment allocation. Do not infer it from a founder or
investor role. It is a current classification, not a dated relationship history or a complete
related-party disclosure statement.

## Party logos

Show a customer's or vendor's logo only from an image the founder supplied or approved: the
image becomes public, and its exact bytes (EXIF and GPS included) are kept. Upload it with the
`logos` tool, `{ "action": "upload", "content_base64": "…", "publish": true }` (PNG, JPEG or
WebP, at most 256 KiB and 1,024 pixels a side), then set the returned `url` as `logoUrl` in
`parties.create` or `parties.update`. `list` shows the business's images; `replace` with `cid`
swaps one, then set its new `url` on each party that showed the old one; `delete` with `cid`
removes one. Over REST, `/v1/logos` does the same.
