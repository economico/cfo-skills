# Explore Stripe

Stripe knows what was charged, to whom, and when. It does not know what was agreed. Use it as
evidence to reconcile against signed terms and the product's code, never as the authority over
them.

## Live Stripe App (recommended first path)

Recommend the live read-only Stripe App (`co.economi.stripe-sync`) first whenever a founder bills
on Stripe: check `stripe_status` (`economico stripe status`) so you never duplicate synced
objects; if disconnected, have a signed-in human connect at `/integrations/stripe`
(`economico stripe connect`); then run `stripe_preview` before confirming backfill and
`stripe_sync` (`economico stripe sync`) for incremental syncs.

## Fallback: direct Stripe access

Use direct read-only Stripe access below only when the app is not connected or for raw details:

- the Stripe MCP server, if the founder connected it to your host. It can also write: call only
  its read tools;
- the Stripe CLI after the founder runs `stripe login` themselves. Never ask for, read, type, paste
  or echo a Stripe key: command lines end up in shell history, process lists and transcripts;
- an export the founder drops in the workspace (CSV or JSON).

Never create, update or refund anything in Stripe. If only test mode is available, say so: test
data describes the integration, not the business.

## What to pull

```bash
stripe products list --limit 100 --active true
stripe prices list --limit 100 --expand data.tiers
stripe subscriptions list --status all --limit 100 --expand data.customer
stripe customers list --limit 100
stripe invoices list --limit 100 --status paid          # and --status open
stripe billing meters list                              # usage-based billing
stripe balance_transactions list --limit 100            # fees, payouts, refunds
stripe payouts list --limit 100
```

Page with `--starting-after <last id>` until `has_more` is false.

## Map Stripe objects to the model

| Stripe | Becomes | Notes |
|---|---|---|
| Product + its active recurring Price(s) | One template per purchasable plan (`plan: "on_sale"`) | Record the product and price ids in the activity's `externalReferences` |
| Price `recurring.interval` month / year | Monthly or annual schedule | An annual price billed upfront is the annual-prepaid recipe |
| Price `billing_scheme: tiered`, `tiers_mode` | A `tiered` calculation, `graduated` or `volume` | Read [tiered pricing](../../product-economics/references/stripe-tiered-pricing.md); preserve boundaries, unit amounts, tier flat fees and zero usage |
| Price `recurring.usage_type: metered`, a billing meter | A usage activity with a `rate` or `tiered` calculation | The meter's event name is the usage unit |
| Price `transform_quantity` | Explicit quantity transformation, only if supported | Preserve `divide_by` and rounding; dividing the rate alone is not equivalent. Stripe disallows this with tiers |
| `unit_amount_decimal` (on a price or a tier) | Rate over a larger unit | Stripe states it in **cents**, like `unit_amount`: `"0.002"` is 0.002¢ a unit (a five-hundredth of a cent), not $0.002. Shift the decimal point off the rate and onto `unitsPerPrice`: `"0.002"` is rate `2` per `1000` units, `"0.15"` rate `15` per `100`. Never round the rate to a whole cent a unit |
| Subscription (active, trialing, past_due, or canceled inside the history window) | One customer contract bound to the plan's template | Contract `startsAt` = the subscription's `start_date` when you record history, so every past period is billed and earned; the current period's start only when the founder wants no history. A canceled one: run `contracts.terminate` effective at `ended_at`, citing the cancellation, right after accepting the contract, so it reads terminated and leaves MRR; then check `activity_claims` for any period after `ended_at` billed before the termination and tell the founder |
| Subscription `quantity` > 1 | Seats: price × quantity | Use a seat template or a per-contract price term |
| Coupon / discount on a subscription | `settlement.concession` on this customer's contract | Keep the list price in `settlement.amountMinor` and `recurringValue`; the concession takes the discount off both. On a clause with usage tiers it discounts only the fixed fee: when the coupon also discounts usage, put the usage on its own clause with the same concession |
| Customer | A party with `categories: ["customer"]` | Party id from the Stripe id: `cus_…` is already a good id |
| Paid invoice | Evidence for a bill occurrence, and the charge for its `collect` | `sourceFactId` `stripe:invoice:<in_id>` |
| Charge / payment intent | Payment evidence: `{ "kind": "stripe_object", "ref": "ch_…" }` | |
| Balance transaction fee | Payment processing expense on 5230 | Stripe is a vendor: see [vendor contracts](../../manage-vendors/references/vendor-contracts.md) |
| Payout | A transfer between the Stripe balance and the bank | Register the Stripe balance as its own financial account if you record cash at Stripe |
| Refund | A linked credit or refund on the original contract | Record it against the original invoice's claim |

## Reconciling

- For each active subscription, check the price against the plan in code. A price that no plan
  uses is a legacy or negotiated price: model it as a per-contract term and flag it.
- For each customer, look for a signed agreement in email. If one exists, the agreement's terms
  win and Stripe is evidence of billing under it.
- Sum MRR in code from the subscriptions you will record (price × quantity, annual ÷ 12, minus
  recurring discounts). Compare with the MRR Stripe's dashboard shows, if the founder can tell
  you. Explain any difference before recording.
- Stripe's currency and amounts are already minor units, the decimal ones too. A USD
  `unit_amount` of 4900 is `"4900"` in Economico, and a `unit_amount_decimal` of `"0.002"` is
  rate `2` per `1000` units. Before recording a usage price, price one round quantity both ways
  (Stripe's decimal × quantity in cents, and `activity_effects` or the rate × quantity ÷
  `unitsPerPrice`); a factor of 100 between them is a dollars-for-cents slip.

## Cash: gross or net

Customers pay the gross amount; Stripe deposits the net after fees. Keep the three facts
apart, because each settles something different:

1. **The charge**: each invoice's `collect` at gross, into a financial account for the Stripe
   balance. This is what clears the customer's receivable; one charge settles one invoice.
2. **The fee**: Stripe's fee as a vendor expense on 5230 payment processing, paid out of the
   Stripe balance account (Stripe is a vendor contract like any other).
3. **The payout**: a transfer of the net from the Stripe balance account to the bank.

Use `payments.process` for an evidenced gross receipt and its processing fee: it records the
receipt, bills and recognises the provider service, and settles that fee from the Stripe balance.
It already owns that processing expense. Product fees (Billing, Invoicing, Tax, Radar) are
separate components: match their itemized balance transactions to the adopted contract and pay
its existing claims, following [vendor contracts](../../manage-vendors/references/vendor-contracts.md#stripe-fees-deducted-from-the-balance).
A monthly report or payout containing a fee already recorded creates no second expense.

Record the evidenced money movements in date order, with receipts before their deductions and
payouts. Use `payments.transfer` from the Stripe balance account to the bank for the net payout;
it has no fee expense. A negative Stripe balance flags missing receipts or an evidenced advance.

There is no shortcut that records only payouts: a payout is a net sum across many invoices, so
recording it alone leaves every invoice open in receivables, and recording the fee against the
bank as well takes it off cash twice. Cash at the bank then equals the payouts, and the Stripe
balance account returns to zero after each payout.
`stripe-gross-net-payout` (`catalog {action: "recipe", name: "stripe-gross-net-payout"}`) is a tested worked example: two
charges at gross, their fees and one payout of the net. A payout larger than the balance is
not refused: the Stripe balance account goes negative, which shows the missing receipt.
