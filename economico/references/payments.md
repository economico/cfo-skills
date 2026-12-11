# Payments and corrections

Payments record money that moved elsewhere. They never initiate a transfer. A payment identifies
its registered account, direction, amount/currency, counterparty, effective instant, source fact,
evidence and allocations. A bill's `effectiveAt` is the invoice date; its payment's `effectiveAt`
is the payment date. Contracts determine what is owed; the account determines funding.

## Settle an identified claim

Describe `payments.record`, then use the billing result's `claims` entries directly for
`claimId` and `component`. For an existing claim or a remaining balance, read `activity_claims`.
Omit `contract_id`
to find contractless unapplied balances or recoverable owner/card funds. Copy `claimId` and
`component: {originLedgerId, accountCode}` exactly. An allocation contains those fields and a
positive amount. Several claims may share one payment if their party, currency, direction and
ledger agree. Partial payment leaves the rest outstanding. Do not substitute invoice text or
an aggregate party balance for claim identity.

- Company bank/wallet: settles the claim against that account's cash.
- Company card: settles the vendor claim and creates an attributable claim owed to its issuer.
  Register the evidenced issuer as `providerPartyId`. When its institution is unknown, use
  the disclosed account-scoped issuer role in [financial accounts](../../setup-company/references/company-setup.md#financial-accounts);
  omitting the party cannot create an attributable card-funding claim.
- Personal card/account: settles the vendor claim and creates an attributable owner claim.
  Register `ownerPartyId`; never add that owner to the vendor agreement just to describe payment.
  It is registered in the company's currency even when the card settles in another: the owner
  claim is the bill's amount, and the owner bears their card's conversion
  ([company setup](../../setup-company/references/company-setup.md#financial-accounts)). For a bill in another currency, state
  the payment (or the paid receipt's `payment`) in the bill's currency and amount, without
  `cashAmount`: it is recorded in the company's currency at the bill's booking rate, and the
  founder is owed that; the result's `currency` and `amount` say what was recorded, so report
  those. Never use the card statement's amount. Example: `founder-card-foreign-bill`
  (`catalog {action: "recipe", name: "founder-card-foreign-bill"}`).
  A vendor's refund of such a bill is stated the same way, in the bill's currency with
  `refundsFundingClaim`, and reduces what the founder is owed at the same rate. Example:
  `founder-card-foreign-refund` (`catalog {action: "recipe", name: "founder-card-foreign-refund"}`).
- Reimbursement/card-statement payment: use the company bank to settle the returned funding
  claim IDs/components. The counterparty is now the owner/issuer. No second expense is recorded.

An owner cash contribution first establishes an investment claim under an evidenced
`capital_contribution` exercise; its bank deposit is an independent incoming payment.
See [cash contributions](../../setup-company/references/company-setup.md#cash-contributions-without-new-units). Converting an
existing owner claim to equity instead uses an evidenced `convert_claim` exercise, without
cash. Reimbursement pays the owner claim. Do not silently change one into another.

Keep a supplied payment source ID unchanged in `sourceFactId`; do not reorder its segments or
add a payment suffix. An occurrence key or idempotency key is a separate identity.

## Unapplied money and transfers

For money whose matching claim is unknown, `payments.record` can retain an
unapplied residual (`allocations: []`, or an allocated total below the payment). Preserve its
payment ID. Later `payments.allocate` consumes that payment's funds and names the claims; it
moves no cash. Owner/card advances also retain a separate owner/issuer funding claim for
the unapplied portion. Keep the returned funding claim ID and component for reimbursement;
it belongs to the payment, without an invented vendor agreement. Matching later attributes
the original funding to the matched service but never creates another reimbursement claim.
Example: `founder-payment-before-bill` (`catalog {action: "recipe", name: "founder-payment-before-bill"}`).

`payments.transfer` records a movement between two identified company bank/wallet accounts. It
creates no invoice or service. Every amount lives only in the ledger of its own currency. For an
exchange between currencies, `amount`/`currency` is what left the source account and
`receivedAmount`/`receivedCurrency` is what arrived: both are evidenced facts, and no rate is
supplied. Exchanging USD 5,000 into CHF 4,500 posts USD 5,000 out of the bank against 3420
Currency exchange in the USD ledger, and CHF 4,500 into the franc account against 3420 in the CHF
ledger. No exchange gain or loss is posted. A transfer or payment that takes an account below
zero is recorded as an overdraft, not refused. Explicit fees remain separate evidenced economics.

To settle a claim in another currency than the payment, give the allocation two amounts:
`amount` is what it discharges in the claim's own currency (never more than the claim's balance)
and `cashAmount` is the payment-currency cash applied. A customer paying a CHF 2,000 invoice with
USD 2,200 states `amount` CHF 2,000 and `cashAmount` USD 2,200, each as a minor-unit string
(`"200000"` and `"220000"`). Do not supply `cashAmount` for a claim in the payment's own
currency. Owner/card funding claims and unapplied residuals stay in the payment currency, and
`payments.allocate`/`payments.unallocate` take the same two amounts for a cross-currency match.
Never infer one amount from the other with a rate: each must come from evidence.

A payment into or out of a company wallet names the token by its CAIP-19 as `currency`, with
`amount` in the token's smallest unit, never the token's symbol. A claim in dollars is then in
another currency: a customer paying a USD 79.00 invoice with 79 USDC on Base states `amount`
`"79000000"`, and the allocation `amount` `"7900"` with `cashAmount` `"79000000"`. Paying a
vendor's bill in tokens is the same with `direction: "out"`. Evidence it with
`{ "kind": "chain_tx", "ref": "<transaction hash>" }`; on a watched Tempo wallet use the
evidence pair in [company setup](../../setup-company/references/company-setup.md) instead.

An optional [market-rate sanity check](indicative-currency.md#optional-payment-price-check)
compares two independently evidenced executed amounts. It supplies neither amount and never
posts a guessed fee or difference. Missing rates leave only that comparison unavailable.

When the claim is in another currency than the business's functional one, it was booked at
its transaction date's rate, and settling it with cash in another currency realizes the
difference in the same event: the bill or invoice at that booked rate against the cash in the
functional currency goes to 7150 Realized foreign-exchange loss or 7250 Realized
foreign-exchange gain, attributed to the claim. You record only the evidenced amounts; the
kernel derives the gain or loss. Paying from a third currency (a CHF card on a EUR bill) values
the cash at the payment date's rate from the shared rate store. If the command answers
`missing_rates`, the store had no rate for that date: ask for the bank statement's rate and
state it as `exchangeRate` (`base`, `quote`, `date`, `numerator`, `denominator`, `evidence`)
rather than inventing one. Undo a match that realized FX whole, not in part.
Claim reads retain the original `component`, `unitCode` and `original` amount while showing
`ledgerId`, `ledgerUnitCode` and `ledgerOutstanding` for the ledger that holds the claim.

## Paid receipts

For new `rights-v2` paid receipts, record the contract (`contracts.create` + `contracts.accept`),
record or sweep the billing claim (`contracts.record_v2` / `contracts.sweep_due`), and record the
cash movement (`payments.record` or `payments.process`). On existing legacy `priced-rights-v1`
contracts, `receipts.record` atomically combines one new commercial billing phase with its full
payment at the same instant (`billing` and `payment` without allocations). Delivery/recognition
still require their own supported evidence and phases. For a bill already recorded, use
`payments.record` against its existing claim instead.

Use the same idempotency key when retrying the receipt. Changing the key is not a retry strategy:
source identity prevents duplicate billing/payment. A receipt is not evidence that an annual
service was fully consumed on the purchase date.

## Provider services

A processor's fee is a `paymentFee` clause on its `rights-v2` provider contract (or a legacy
priced service right). The financial account identifies the `providerPartyId` and accepted
`providerContractId`. Route terms select `rail`, `direction`, and `asset`.

`payments.process` takes the independent `payment`, `rail`, explicit `netAmount`, optional
`feeFacts`, `referenceRate`, `executionRate`, and service `evidence`. For `rights-v2` provider
agreements, it decomposes rail fees (`523010`, or `591010`/`5915` for wire/onchain), cross-border
surcharges (`523020`), FX spread (`523030`), dispute fees (`523040`), correspondent wire haircuts
(`591010`), network gas (`5915`), and rolling reserve holdbacks/releases (`111510` per provider
party) in one atomic event, reconciling gross vs. `netAmount`. Incoming net is gross minus fees
and reserve holdbacks plus reserve releases; outgoing net is gross plus fees. Net is signed in
the primary direction, so a fee larger than a tiny incoming payment gives negative net. Provider
fee taxes and cross-currency fees are currently refused. Do not also record the fee by hand.

## Correct a recorded mistake

- Retry lost responses using the original key before attempting a correction.
- `payments.unallocate` undoes all or part of a **later** `payments.allocate` match. Name its
  allocation ID, claim components, amounts and correction evidence. Funds return to unapplied;
  no cash moves. Reapply them to the correct claims.
- `payments.unoffset` undoes a vendor refund offset by the `offsetId` that `payments.offset`
  returned. Its date must be on or after the offset's; both claims reopen on that date. A bill an
  open offset settles can be replaced, carrying the offset onto the replacement; a contract whose
  claims it settles cannot be voided until the offset is undone.
- `payments.reverse` reverses a whole independent payment with correction evidence. It restores
  a payment's claims, or the live successor when its vendor bill was explicitly replaced;
  the original bill stays cancelled and unused excess vendor credit is consumed first. It
  also reverses funding. Consumed residual funds or reimbursed/converted funding claims
  must first be restored by supported dependent corrections. A refusal with `details.reason`
  `payment_already_applied` (the money was applied, for example to a vendor bill) or
  `funding_already_repaid` (the company already repaid the owner or card issuer) lists each
  consuming entry in `consumedBy`: `payments.unallocate` the named `allocationId`, or
  `payments.reverse` the named `paymentId`, then reverse. Another blocked claim can surface on the retry, and if an undo is itself refused, record the correction instead. A backdated reversal with later activity on the claim keeps the generic balance refusal. Tell the founder which entry
  blocks it; if that entry is right, record a correcting payment or credit instead. Initial allocations made inside
  `payments.record` use whole reversal followed by corrected recording.
- A real refund is a new opposite-direction payment against an evidenced refund claim, not a
  correction that erases the sale. Cancellation creates no cash movement. For an owner/card
  refund, set `refundsFundingClaim` to its original funding claim, use the same account,
  and fully allocate one evidenced refund claim (or the original unapplied advance).
  The returned `recoverableClaim`, when present, is money the reimbursed owner/issuer now
  owes the company. Record its return to the company bank separately. Example:
  `founder-refund-after-reimbursement` (`catalog {action: "recipe", name: "founder-refund-after-reimbursement"}`).
  The refund cannot exceed original funding or offset unrelated debts. Reverse dependent
  refunds before their original payment or later-match corrections, and collections before
  their refund. For an advance later matched to a bill, the refund is limited to what was
  actually matched to that agreement/right, net of corrections; future matches do not count.

Read claims, party cash and the balance sheet after correction. The changed record remains in
history, and the correcting events explain the new balances.

## Settle an existing historical invoice

Read the existing contract's `activity_claims` report. Preserve its `claimId`, original
`component`, source identity and remaining balance; allocate a new independent payment to
that claim. Do not recreate the invoice or rewrite the old contract to change its payer.
The original currency ledger must still be active; currency succession remains unsupported.
Historical capital distributions, financing repayments and refund claims retain their original
meaning. An owner-funded payment creates a separately reimbursable claim on the same report.
A historical bill already referenced by an independent payment or allocation cannot be edited;
use an evidenced linked credit for the commercial correction.

For a later `payments.allocate` match to an explicitly replaced vendor bill, use
`payments.unallocate` before reversing the cash payment. Unallocation reopens the live
replacement, leaves the original bill cancelled, and restores unapplied funds.

A payment, match or offset dated after the replacement moves to the replacement at its own date,
and so does an undo of it, whether the undo is recorded before the bill is replaced or after. Where
it is more than the replacement owes that day, the excess is a vendor refund on 1120 dated that day
(all of it when the replacement owes nothing): receive it with `payments.record` or settle it
against another bill from the vendor with `payments.offset`. An offset that stands on the
replacement date carries onto the replacement with the rest of what settled the old bill. Where the
replacement does not need all of it, the unused part goes back to the offset's own vendor refund on
the replacement date, as if the offset had been made against the replacement. This happens when the
bill the offset settles is replaced; replacing that replacement again carries the amount on as
replacement credit. Undoing the offset, on
a date before the replacement or after, reopens that refund in full, taking the amount from unused
replacement credit first and then adding it to the replacement's payable.
Undoing, after the bill has been replaced, a payment, match or offset dated after the replacement
first takes back that excess vendor refund and adds the rest to the live replacement's payable; the
cancelled bill stays closed. An undo takes the unused refund first and the rest off what
the payment still holds on the replacement. It is refused only when those two fall short because an
allocation or offset has used the refund: the refusal names the shortfall. Undo at least that much of
the settlement (part of a match with `payments.unallocate`; an offset or payment whole), dated on or
after the settlement, then date this undo on or after that and retry, keeping the original evidence. The replacement result’s
`remainingCredit` includes bounces already recorded in the command, even when their effective date
follows the replacement. Source retries retain that outcome. If a replacement was itself credited
with `refundSettled`, a bounce consumes its available refund credit; when a refund payment consumed
that credit, undo that payment with `payments.unallocate` or `payments.reverse` first, then retry
the original payment reversal.

For an initial refund-payment allocation, reverse the payment and record the actual cash refund
again with no allocations before retrying the bounce. This retains real cash as unapplied vendor
funds while freeing the refund claim. A later allocation can be unapplied without moving cash.
The same step applies when a cash refund consumed excess credit from a smaller replacement.
If the refund allocation was wholly or partly undone after the proposed bounce date, the reversal
refuses with that undo date. Date the payment correction at or after it and retain the original
bank bounce as evidence. This prevents simultaneously reopening payable and restoring vendor credit.
