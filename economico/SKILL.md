---
name: economico
description: "Set up, connect, get a fast first record or Stripe App sync, model a business, and run the books in Economico: first-session onboarding; resume sessions; explain how Economico works (accrual accounting, prepaid plans, recognition, payments, refusals); verify and show the books."
---

# Economico

Economico keeps one append-only, hash-chained double-entry history per business.
`rights-v2` contracts declare clauses with independent settlement, recognition, tranche,
governance, and financial-position rules. Billing creates claims; registered-account payments
settle them. Who pays never changes the right; lifecycle transitions are not extra clauses. Use
authorized source access only.

## Ground rules

1. **Never touch a real business to experiment.** Rehearse on a disposable business. State the
   target business slug and why before the first write.
2. **Describe before you execute.** `catalog {action: "describe", name}` is the schema of record.
   `catalog` `recipe`: examples only; schema wins.
3. **Propose, then record.** Record nothing that posts money until agreed, unless told to proceed.
   For full setup, ask scope before discovery, then review after `business-model.md` passes
   `model_preview` and is shown. Keep missing facts as gaps. Ask only decisions (recommendation
   first) via the host's question tool; read [asking the founder](references/asking-the-founder.md)
   before each round.
4. **Money is a minor-unit string.** Scale once by `10^decimals` from
   `ledgers {action: "get", ledger_id}` (`"4900"` is $49.00 USD, ¥4,900 JPY). Dates are
   `YYYY-MM-DD`; instants are UTC `Z`. Use the stated date; [verify in the business's zone](references/verify.md).
5. **Preserve supplied IDs.** Copy source IDs into `sourceFactId` and agreement IDs into document
   `externalId` unchanged; create IDs only if none exist. Store evidence with `documents.receive`
   and stable `idempotency_key`s.
6. **Never invent a number.** Prices, dates and amounts come from code, Stripe, order forms or
   receipts. Keep missing facts as gaps and request evidence in the final message.
7. **Refusals are information.** Read `code` and `message` and fix the input; never alter the
   economics to get around a rule.
8. **Report what the books say.** Reread [show the founder](references/show-the-founder.md) before
   the final reply; repeat tables and decisions inline (a brief link does not count).
9. **Model in this session**, without background agents or wakeups. User-authorized
   [scheduled capture](references/conversation-intake.md) may continue after chat.

## First session: fast first record or full model

Read [first session](references/first-session.md) first. Default to its
[fast first record](references/first-session.md#fast-first-record-builder-default) path for a
real statement in under 5 minutes: if they bill on Stripe, check `stripe_status` and give them
`https://economi.co/integrations/stripe` (or `economico stripe connect`) to authorize the live
Stripe App, then `stripe_preview` and `stripe_sync`; otherwise record one evidenced plan,
contract or bill right away. Use the 6-phase model below for a full `business-model.md` brief,
or resume [a later session](references/first-session.md#a-later-session).

| # | Phase | Output | Read |
|---|---|---|---|
| 1 | Connect and settle scope | A verified target; scope choices resolved before source reads | [connect](references/connect.md), [scope](references/first-session.md#0-agree-the-scope-one-round-of-questions), [questions](references/asking-the-founder.md) |
| 2 | Understand the machine | The model you map the business onto | [how Economico works](references/how-economico-works.md) |
| 3 | Discover | Notes on product, pricing, customers, costs, entity | [codebase](references/explore-codebase.md), [Stripe](../manage-sales/references/explore-stripe.md), [email](../manage-vendors/references/explore-email.md) |
| 4 | Propose | `business-model.md`, passing `model_preview`, then founder review of price book and costs | [first session](references/first-session.md), [brief template](references/business-model-brief.md) |
| 5 | Record | Legal form and owners, parties, accounts, templates, contracts, activity, evidence | [product-economics](../product-economics/SKILL.md), [manage-sales](../manage-sales/SKILL.md), [manage-vendors](../manage-vendors/SKILL.md), [setup-company](../setup-company/SKILL.md), [evidence](references/evidence.md), [accounts](references/accounts.md), [payments](references/payments.md) |
| 6 | Prove | Final message opening with views of the price book, contracts, statements and cap table | [verify](references/verify.md) |

Show [the founder views](references/show-the-founder.md) in phases 4–6: inline if supported, otherwise as text.

## Specialist skills and shared references

| The founder asks to… | Go to |
|---|---|
| connect an agent, log in, pick or create a business, run headless | [connect](references/connect.md) |
| how Economico works, or why something was refused | [how Economico works](references/how-economico-works.md) |
| design product pricing, reusable plans, patterns or unit economics | [product-economics](../product-economics/SKILL.md) |
| integrate a product backend over REST or MCP | [integrate-product](../integrate-product/SKILL.md) |
| prorate SaaS deferrals, vendor prepaids, upgrades or cancellations | [contract-schedules](../contract-schedules/SKILL.md) |
| run sales deals, customers, invoicing or Stripe App sync | [manage-sales](../manage-sales/SKILL.md) |
| ingest contracts, adopt vendor plans, receipts or bills | [manage-vendors](../manage-vendors/SKILL.md) |
| run hiring pipelines, candidates and accepted offers | [hiring](../hiring/SKILL.md) |
| manage People arrangements, payroll runs or seats | [manage-people](../manage-people/SKILL.md) |
| run a fundraise pipeline, close SAFEs, notes or priced rounds | [fundraise](../fundraise/SKILL.md) |
| set up company, entity, cap table, banks, cards or wallets | [setup-company](../setup-company/SKILL.md) |
| set goals, KPIs, OKRs, quotas, operating plans or views | [plan-and-track](../plan-and-track/SKILL.md) |
| write and publish a monthly investor update | [investor-update](../investor-update/SKILL.md) |
| record payments, reimbursements, transfers or corrections | [payments](references/payments.md) |
| choose the account for a cost or revenue line | [accounts](references/accounts.md) |
| manage shared pipeline mechanics or capture conversations | [pipelines](references/pipelines.md), [intake](references/conversation-intake.md) |
| resolve links, page collections or find record/party context | [links](references/record-links.md), [evidence](references/record-evidence.md) |
| import existing books, check the books or show a statement | [import](references/import.md), [verify](references/verify.md), [show the founder](references/show-the-founder.md) |

## What is not available today

No Economico email listener or bank feed; use your own access.
No planning scenarios, forecast overlays, tax returns or filings.
Economico moves money or signs only for its own plan the founder buys; it records what
happened elsewhere and emails customers only when asked.
