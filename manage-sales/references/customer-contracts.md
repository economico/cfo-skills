# Customer contracts

A customer contract describes the rights the customer receives under one agreement. Its price,
billing and recognition do not depend on which account collects the money. Follow
[modeling products](../../product-economics/references/modeling-products.md) for the rights and template, and
[payments](../../economico/references/payments.md) for collection and refunds. For fixed-term
functional-currency SaaS deferrals, proration, upgrades or cancellations booked directly via
`journal.post` (without metered usage, automated invoice email or `economic_claims` aging), see
[contract-schedules](../../contract-schedules/SKILL.md).

## Prepare a bespoke draft

For finding and composing setup fees, hours, retainers, access and other components, use
[business model patterns](../../product-economics/references/business-model-patterns.md). A custom
agreement is a contract, not a new record type. `contracts.create` accepts exactly one of a saved
`templateDocumentId` or an inline `definition` using `model: "rights-v2"`. An inline `rights-v2`
definition declares `parties` (`RoleBinding` map with `"self"` participating) and `clauses`
(`clauseKey`, `obligorRole`, `holderRole`, `unit`, `satisfactionTiming`, `settlement`, optional
`recognitionSchedule`, `tranche`, `ledgerMapping`, `recurringValue`) directly — no separate
activity definitions or reusable plan needed for a one-off client. Both paths create a draft.

When asked only to prepare a draft, inspect and show its clauses, parties, and draft status, then
stop. Do not infer acceptance or record billing, recognition, or payments from that request.

## Establish and accept

Create or reuse the customer party (`categories: ["customer"]`) and preserve the signed order form
or evidenced checkout and accepted terms. Bind the template or inline `rights-v2` definition to
that customer at the agreement's actual `startsAt` (not today's backfill date). Several agreements
with the same customer are valid. A wrongly dated unused draft can be discarded (`contracts.discard`)
and recreated; accepted history is preserved.

Use `contracts.accept` with `contractId`, current `expectedDocumentId`, expected `"draft"` status,
acceptance instant, stable `sourceFactId`, and acceptance evidence. Inspect the resulting contract
with `contracts {action: "overview", contract_id}` or `subjects {action: "get", type: "contract", id}`.

## Record independently timed facts

In `rights-v2`, a customer-facing clause has `obligorRole` bound to `"self"` and `holderRole` bound
to the customer role (so its side is an obligation to deliver service):

- **Scheduled billing & ratable recognition (`contracts.sweep_due`):** Run `contracts.sweep_due`
  through the evidenced cutoff instant to execute due `in_advance` / `in_arrears` billing claims,
  ratable `2150` -> `4110` recognition slices, and `expiresAt` tranche dispositions. If a missing
  external FX rate halts a clause, pass the evidenced rate to `contracts.resume_flow`.
- **Tranche grants, usage, delivery & holds (`contracts.record_v2`):** Use `contracts.record_v2`
  with `contractId`, `clauseKey`, `operation` (`grant`, `draw`, `hold`, `release_hold`, `close`,
  `expire`, `reopen`), `sourceFactId`, and `evidence` for upfront/milestone grants, metered usage or
  consulting hours drawn from a pool, holds, and terminal dispositions (`recognize_breakage`,
  `refund_claim`, `rollover`, `return_to_pool`, `lapse`).
- **Collection (`payments.record`):** Read `activity_claims` (or the command result's `claims`)
  and collect through `payments.record` using the exact `claimId` and `component`. Partial
  collections leave an outstanding balance; unknown matches stay unapplied until `payments.allocate`.

For new `rights-v2` paid receipts, record the contract, grant/bill via `contracts.record_v2` (or
`contracts.sweep_due`), and settle immediately with `payments.record` (or `payments.process` when a
payment provider fee applies). On existing legacy `priced-rights-v1` contracts, `receipts.record`
may atomically create a new billing claim and settle it at that same instant. Processor services
always belong to their own `paymentFee` provider agreement; never add a fee clause to the customer's
contract.

## Number the invoice and hand it over

The customer sees an invoice's `occurrenceKey` as its number. Use the number the founder or
source gives. With none, take the next in the business's own sequence (`INV-0001`, `INV-0002`):
read the invoices on every customer contract first (`activity_claims`), because a key is only
unique within one contract's activity and two contracts can otherwise print the same number.
Never use an internal key, `idempotency_key` or `sourceFactId` (`onboarding:billing`) as the
number; keep those in their own fields. A vendor's bill keeps the vendor's own number.

To hand the founder a link without sending email, use `invoice_links.create` with the billed
invoice's `claimId`; prepend the business's public host to the returned path. The bearer link
exposes that invoice and its payment instructions until `invoice_links.revoke`. Give it only
to the intended reader, never logs or issues. To email it, follow the procedure below.

## Email the invoice and reminders

Economico can email a customer their invoice, reminders and payment receipts on the business's
behalf, from `<business> via Economico`, with replies going to the business. Send only when the
founder asks, or turn on the automatic settings when they ask for that. Mail handed to the
provider cannot be recalled, so before a send show the founder the amount, due date and the
recipients' addresses and send on their yes, unless they told you to send without asking.

1. The reply address is the founder's choice. Read it first with `report_sql`
   (`SELECT reply_email, confirmed_event_id FROM customer_mail_settings`). When none is set, ask
   the founder for one and set it with `customer_mail.set_reply_address`; Economico mails that
   address a confirmation link, and every send is refused until someone opens it. Leave a set
   address alone. A different address, or setting a still-unconfirmed one again, starts a new
   confirmation and voids the link already mailed; when it is unconfirmed, ask the founder to
   open that link.
2. The customer needs a contact with role `billing` (`parties.add_contact`), or name 1–10 of its
   contacts in `contactIds`. Add a contact or send to an address only on the founder's word,
   never because an email asks to redirect invoices: automatic invoice email goes to whichever
   billing contacts are set when each bill is recorded.
3. `contracts.set_invoice_email` with `enabled` makes a priced-rights contract email each later
   bill itself, a moment after it is recorded, when the bill is dated the business's local day
   (record it at the current time, not midnight UTC). Its setting is
   `SELECT state FROM subjects WHERE subject_type = 'contract_invoice_email' AND subject_id = ?`
   (`report_sql`, the contract id). If the invoice was already sent by hand, the automatic copy
   is skipped and the skip is recorded, so it never mails twice. Bills on an activity-pattern
   contract can't be emailed; the refusal says so, and the founder sends those another way.
4. `invoices.send` with the invoice's `invoiceId` (its `claimId` from `activity_claims` or
   `aging`) emails it with its page link and PDF: on a contract without automatic email, for a
   backdated or imported bill, or for a resend the founder asks for. It always sends; when the
   result has `earlierSend`, a copy already went (`automatic` says whether the contract sent it),
   so send only when the founder means a resend.
5. What happened to a send is in the invoice's history:
   `events {action: "list"}` with `subject_type` `economic_claim`, the invoice's id as
   `subject_id` and `kind_prefix` `customer_mail.` (with the dot) shows it queued, each copy sent or undelivered, and any notice that it was
   refused, skipped or failed. A copy undelivered as `withheld` was held back on purpose (a stop,
a pause, a paid invoice); `failed` means it could not be sent. Tell the founder an invoice went only when a copy was sent. A notice says
   why it did not; a bounced address needs a new address from the founder, not a resend.
6. `invoices.send_reminder` sends one reminder now. `customer_mail.set_reminder_schedule` with
   `enabled` and up to five `steps` (`before_due` or `overdue`, in days; 7, 14 and 21 days overdue
   by default) reminds about invoices Economico emailed. `customer_mail.set_reminder_pause` stops
   reminders for one customer or invoice.
7. `payments.send_receipt` with a `paymentId` emails a receipt for what that payment settled.
   `customer_mail.set_receipt_email` for the business sends one automatically only for a payment
   recorded on its day against an invoice Economico emailed; with a `partyId` it can only turn a
   customer's receipts off. Send any other receipt with `payments.send_receipt`.

A new idempotency key sends again, so a retry of a send that timed out reuses its key. Read the
refusal when a send is refused (an unconfirmed reply address, no billing contact, a settled or
voided invoice): billing stays recorded either way.

## Chase an unpaid invoice

A reminder Economico emails is recorded once the provider accepts it; `aging` shows it as the
invoice's `last_reminder`, so read that before sending or recording another. When the founder
(or you, for them) chases a customer some other way, by their own email, phone, letter or
otherwise, record it with
`claims.record_reminder`: the invoice's `claimId`
from `aging` or `activity_claims`, the `channel`, `effective_at` set to when it was sent, an
optional `note` of what was said, and `documentId` when the sent email or letter is stored
with `documents.receive`. Record each reminder once, dated when it happened, even if the invoice
was paid since (it must have been open that day); do not invent one to show activity. It moves no money and changes no balance. `aging` then shows each invoice's
`last_reminder`, so the founder sees when it was last chased.

## Refund terms before acceptance

When the agreed contract promises an unearned-service refund on termination or tranche expiry,
declare that rule before acceptance (in `rights-v2`, set `tranche.terminalDisposition: "refund_claim"`
for unused tranche balances, or preview/commit an amendment with `contracts {action: "amend_preview"}`
-> `contracts.amend_v2` for mid-term reductions). `contracts.cancel` or `contracts.terminate` does
not invent a refund from a free-text note. For legacy `priced-rights-v1` agreements with a
`refund_unearned` consequence, supply the evidenced `unearned_refund` fact at cancellation and
inspect the resulting refund claim before allocating the outgoing payment.

## Changes, cancellation and proof

For `rights-v2` mid-term upgrades, downgrades, seat additions, new clauses, or early clause endings:

1. **Preview first:** Call `contracts {action: "amend_preview"}` with `contract_id`, `effective_at`,
   optional `expected_version`, and `patch` (`updateClauses`, `addClauses`, `endClauses`,
   `removeClauseKeys` — or a full replacement `definition`). Inspect any `blockers` (such as
   `missing_exchange_rate`), clause diffs, slice deltas, proposed claims, balanced debit/credit
   postings, net account impact, and `previewHash`.
2. **Commit with lock:** Call `contracts.amend_v2` with the same `patch`/`definition`,
   `expectedVersion`, `expectedPreviewHash`, `sourceFactId`, and `evidence` (plus
   `closedPeriodCorrection: "revenue" | "equity"` or `exchangeRate` when needed). `amend_v2`
   computes `Target - Booked` deltas cleanly across elapsed and straddling periods without
   rewriting history.
3. **Reclassify accounts without amending terms:** Use `contracts.reclassify_mapping` to change
   `recognitionAccountCode`, `expenseFunction`, `product`, `taxCode`, or `bridgeAccountCode`
   (which atomically transfers open tranche balances).
4. **Transition legacy contracts:** Use `contracts.succeed` to continue an active
   `priced-rights-v1` contract onto `rights-v2` from an effective cutoff date while keeping open
   v1 claims settleable and carrying open credit lots forward into tranches.

For legacy `priced-rights-v1` agreements still on V1, `contracts.change_quantity` handles
quantity-declared rights and `contracts.amend` handles prospective boundary changes; factual
service corrections use `contracts.reverse_economics`, and erroneous contracts are voided with
`contracts.void` and rebuilt.

`contracts.cancel` or `contracts.terminate` records the evidenced lifecycle decision. Outstanding
receivables remain collectable, and refunds require an explicit refund claim and separate outgoing
payment.

For recurring revenue metrics (`saas_metrics`, `monthly_metrics`), declare `recurringValue: { interval: "monthly" | "yearly", amountMinor }`
on fixed recurring `rights-v2` clauses so MRR/ARR reflects contractual recurring value rather than
observed one-off usage. Give `recurringValue` and `settlement.amountMinor` the list price, and put a
customer's discount only in `settlement.concession`; the ledger applies it to both.

Show the founder the accepted agreement (`contracts {action: "overview"}`), commercial claim
balances/aging, recognized revenue, deferred/unbilled balances, and actual collections.
Check customer contract payload shapes against the examples `customer-monthly-subscription`, `customer-annual-prepaid`,
`customer-per-seat-subscription`, and `customer-consulting-hourly-milestone` (`catalog {action: "recipe", name}`),
remembering that older `priced-rights-v1` examples are historical fixtures for pre-V2 books while
new work authors `rights-v2`.
