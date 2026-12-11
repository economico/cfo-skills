---
name: setup-company
description: "Set up a company's profile, legal entity and incorporation, bank accounts, company cards and crypto wallets, founder equity, cap table, LLC/partnership capital accounts, owner draws, distributions and year-end allocations in Economico."
---

# Set up company, accounts and ownership

Follow [economico](../economico/SKILL.md) for ground rules (`catalog {action: "describe", name}`
before executing; check payload shapes against worked examples (`catalog {action: "recipe", name}`); confirm the target business
before writing). For active fundraising pipelines and closing SAFEs or rounds, see
[fundraise](../fundraise/SKILL.md).

## What this skill owns

1. **Company profile & legal identity:** Update profile description/URL, record legal form and
   jurisdiction changes or incorporation in place (`business.incorporate` /
   `business.change_legal_form`, owner-only with formation documents).
2. **Financial accounts, cards & wallets:** Register checking/savings accounts, company cards,
   payment processors and watch-only crypto wallets with `accounts.register`, plus card statement
   settlement and opening balances.
3. **Ownership, governance & financing:** Establish actual owners, units, and instruments from
   formation documents (never guessed from cash received) using `rights-v2` `governance` clauses
   (`share_class`, `equity_issuance`, `restricted_stock`, `option_pool`, `option_grant`,
   `pro_rata_right`, `board_seat`, `protective_consent`, `compliance_duty`, `pto_accrual`) via
   `contracts.create`, `contracts.accept`, `contracts.record_governance`, and
   `contracts {action: "entitlements"}`, plus ACTUS `financial` clauses (`PAM`, `ANN`, `LAM`, `UMP`,
   `CLM`, `BNDWR`, `BNDCP`, `CEG`, `CEC`, `FXOUT`, `RBF`) via `contracts.record_position` and
   `contracts.sweep_due`. Legacy `priced-rights-v1` ownership recipes (`business {action: "get"}`)
   remain supported for existing books. Read [company setup](references/company-setup.md) before
   recording any legal identity, financial account, governance, or ownership fact.

## References and examples

- [Company setup](references/company-setup.md) — profile, financial accounts, cards/wallets, legal
  identity, founders' shares, LLC/project ownership, draws, distributions and allocations
- Shared foundations in `economico`: [accounts](../economico/references/accounts.md),
  [payments](../economico/references/payments.md),
  [indicative currency](../economico/references/indicative-currency.md),
  [evidence](../economico/references/evidence.md), [verify](../economico/references/verify.md)
- Worked examples with made-up data (`catalog {action: "recipe", name}`): `corporation-founders`,
  `single-member-llc`, `llc-members`, `project-owner`, `owner-cash-contribution`,
  `capital-distribution`, `safe`, `financing-commitment`, `financing-conversion-repayment`
