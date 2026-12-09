# Proration and deferrals: worked examples

Every example below uses USD minor units (cents, 2 decimals) and exact integer arithmetic
(see "How the amounts are computed"). Check `catalog {action: "describe", name: "claims.record"}`,
`payments.record` and `journal.post`, and confirm party IDs, bank account IDs and functional
currency before writing.

## How the amounts are computed

Use integers only (minor units, no floating point):

1. Split the term into calendar-month buckets; the first and last may be partial. A bucket's
   recognition posts on its last day.
2. Weight each bucket: `daily` weights it by its days; `monthly` by `days / days in that month`
   (a full month is 1), scaled to integers with the least common multiple of the month lengths.
3. Each bucket gets `floor(total x weight / sum of weights)`. Hand the leftover minor units out one
   at a time to the buckets with the largest fractional remainder, the later bucket winning ties.
4. A mid-term change spreads its delta (`(new total - old total) x remaining days / total days`
   for `daily`, or the invoiced amount) over the months from the effective date by the same rule.
   The unamortized old balance plus the delta is spread over those months.
5. Check conservation: the periods sum to the total, and the deferred balance ends at `"0"`.

## 1. Annual SaaS prepay (customer deferred revenue)

**Facts:** Acme Corp (`party_acme`) signs a 12-month SaaS subscription (`2026-01-01` through
`2026-12-31`, 365 days) for $12,000.00 (`"1200000"` cents), invoiced on `2026-01-01` as
`INV-2026-001` and paid by wire into `operating-bank` on `2026-01-10`.

### Store the signed order form

```json
{
  "name": "documents.receive",
  "idempotency_key": "doc:order:acme-2026-annual",
  "effective_at": "2026-01-01T00:00:00Z",
  "input": {
    "kind": "source_document",
    "contentBase64": "<base64 of signed order form PDF>",
    "externalId": "order:acme-2026-annual",
    "title": "Acme Corp 2026 Annual Order Form"
  }
}
```

Retain the returned `documentId` (below: `<doc_acme_order>`).

### Compute the schedule

| Month | Window | Days | `daily` (`actual/actual`) | Cumul. (`daily`) | Remaining `2150` (`daily`) | `monthly` equal |
|---|---|---:|---:|---:|---:|---:|
| `2026-01` | `2026-01-01`..`2026-01-31` | 31 | `101918` | `101918` | `1098082` | `100000` |
| `2026-02` | `2026-02-01`..`2026-02-28` | 28 | `92054` | `193972` | `1006028` | `100000` |
| `2026-03` | `2026-03-01`..`2026-03-31` | 31 | `101918` | `295890` | `904110` | `100000` |
| `2026-04` | `2026-04-01`..`2026-04-30` | 30 | `98630` | `394520` | `805480` | `100000` |
| `2026-05` | `2026-05-01`..`2026-05-31` | 31 | `101918` | `496438` | `703562` | `100000` |
| `2026-06` | `2026-06-01`..`2026-06-30` | 30 | `98630` | `595068` | `604932` | `100000` |
| `2026-07` | `2026-07-01`..`2026-07-31` | 31 | `101918` | `696986` | `503014` | `100000` |
| `2026-08` | `2026-08-01`..`2026-08-31` | 31 | `101918` | `798904` | `401096` | `100000` |
| `2026-09` | `2026-09-01`..`2026-09-30` | 30 | `98630` | `897534` | `302466` | `100000` |
| `2026-10` | `2026-10-01`..`2026-10-31` | 31 | `101918` | `999452` | `200548` | `100000` |
| `2026-11` | `2026-11-01`..`2026-11-30` | 30 | `98630` | `1098082` | `101918` | `100000` |
| `2026-12` | `2026-12-01`..`2026-12-31` | 31 | `101918` | `1200000` | `0` | `100000` |
| **Total** | | **365** | **`1200000`** | | | **`1200000`** |

### Book billing (`claims.record`), settlement (`payments.record`) and monthly recognition (`journal.post`)

Billing on `2026-01-01` (creates the `1120` claim tracked in `aging`, `activity_claims` and
`revenue_summary`, and returns `component` for payment matching):

```json
{
  "name": "claims.record",
  "idempotency_key": "sched:acme-2026:bill:INV-2026-001",
  "effective_at": "2026-01-01T00:00:00Z",
  "source_document_id": "<doc_acme_order>",
  "input": {
    "claimId": "INV-2026-001",
    "direction": "receivable",
    "partyId": "party_acme",
    "currency": "USD",
    "amount": "1200000",
    "dueDate": "2026-01-31",
    "description": "Annual SaaS billing INV-2026-001 (2026-01-01..2026-12-31)",
    "externalRef": "contract:acme-2026:bill:INV-2026-001",
    "counterLines": [
      {
        "accountCode": 2150,
        "subKey": { "kind": 2, "partyId": "party_acme" },
        "direction": "credit",
        "amount": "1200000",
        "externalId": "contract:acme-2026"
      }
    ]
  }
}
```

Cash settlement on `2026-01-10` via `payments.record` (clears `1120` in `aging` and updates
`revenue_summary.paid`):

```json
{
  "name": "payments.record",
  "idempotency_key": "sched:acme-2026:cash:INV-2026-001",
  "effective_at": "2026-01-10T00:00:00Z",
  "input": {
    "financialAccountId": "operating-bank",
    "direction": "in",
    "amount": "1200000",
    "currency": "USD",
    "partyId": "party_acme",
    "effectiveAt": "2026-01-10T00:00:00Z",
    "sourceFactId": "bank:2026-01-10:wire-acme",
    "evidence": [{ "kind": "signed_doc", "ref": "<doc_bank_wire>" }],
    "allocations": [
      {
        "claimId": "INV-2026-001",
        "component": { "originLedgerId": "<origin_ledger_id>", "accountCode": 1120 },
        "amount": "1200000"
      }
    ]
  }
}
```

January recognition on `2026-01-31` (`daily` method, `$1,019.18` = `"101918"`):

```json
{
  "name": "journal.post",
  "idempotency_key": "sched:acme-2026:rec:2026-01",
  "effective_at": "2026-01-31T23:59:59Z",
  "source_document_id": "<doc_acme_order>",
  "input": {
    "description": "SaaS revenue recognition 2026-01 (31/365 days)",
    "currency": "USD",
    "externalRef": "contract:acme-2026:rec:2026-01",
    "lines": [
      {
        "accountCode": 2150,
        "subKey": { "kind": 2, "partyId": "party_acme" },
        "direction": "debit",
        "amount": "101918",
        "externalId": "contract:acme-2026"
      },
      {
        "accountCode": 4110,
        "subKey": { "kind": 3, "sku": "saas-pro-annual" },
        "direction": "credit",
        "amount": "101918",
        "externalId": "contract:acme-2026"
      }
    ]
  }
}
```

Repeat each month-end for elapsed months only. After `2026-01-31`, `balance_sheet` shows `1110` =
`1200000`, `1120` = `0`, `2150` = `1098082`, and `income_statement` shows `4110` = `101918`.

## 2. Vendor prepaid software (partial first and last month)

**Facts:** The company prepays $3,600.00 (`"360000"` cents) for an annual SaaS productivity tool
from `party_vendor_tool`, covering `2026-03-16` through `2027-03-15` (365 days across 13 calendar
months), billed `2026-03-16` as `V-9042` and paid from `operating-bank` on `2026-03-20`. Expense
classifies to `5310` (`general_and_administrative`). For production cloud hosting use `5210` with
`cost_of_revenue`; for production inference use `5220` with `cost_of_revenue`.

| Month | Days | `daily` (`actual/actual`) | Remaining `1150` (`daily`) | `monthly` (partial first/last) | Remaining `1150` (`monthly`) |
|---|---:|---:|---:|---:|---:|
| `2026-03` (`03-16`..`03-31`) | 16 | `15781` | `344219` | `15484` | `344516` |
| `2026-04` | 30 | `29589` | `314630` | `30000` | `314516` |
| `2026-05` | 31 | `30575` | `284055` | `30000` | `284516` |
| `2026-06` | 30 | `29589` | `254466` | `30000` | `254516` |
| `2026-07` | 31 | `30575` | `223891` | `30000` | `224516` |
| `2026-08` | 31 | `30575` | `193316` | `30000` | `194516` |
| `2026-09` | 30 | `29589` | `163727` | `30000` | `164516` |
| `2026-10` | 31 | `30575` | `133152` | `30000` | `134516` |
| `2026-11` | 30 | `29589` | `103563` | `30000` | `104516` |
| `2026-12` | 31 | `30575` | `72988` | `30000` | `74516` |
| `2027-01` | 31 | `30576` | `42412` | `30000` | `44516` |
| `2027-02` | 28 | `27617` | `14795` | `30000` | `14516` |
| `2027-03` (`03-01`..`03-15`) | 15 | `14795` | `0` | `14516` | `0` |
| **Total** | **365** | **`360000`** | | **`360000`** | |

Record the vendor bill on `2026-03-16` with `claims.record` (note `1150` uses empty
`subKey: {}`, and the payable appears in `aging`):

```json
{
  "name": "claims.record",
  "idempotency_key": "sched:vendor-tool-2026:bill:V-9042",
  "effective_at": "2026-03-16T00:00:00Z",
  "source_document_id": "<doc_vendor_bill>",
  "input": {
    "claimId": "V-9042",
    "direction": "payable",
    "partyId": "party_vendor_tool",
    "currency": "USD",
    "amount": "360000",
    "dueDate": "2026-03-20",
    "description": "Prepaid annual software V-9042 (2026-03-16..2027-03-15)",
    "externalRef": "vendor:tool-2026:bill:V-9042",
    "counterLines": [
      {
        "accountCode": 1150,
        "subKey": {},
        "direction": "debit",
        "amount": "360000",
        "externalId": "vendor:tool-2026"
      }
    ]
  }
}
```

Pay `2110` on `2026-03-20` with `payments.record` (`direction: "out"`, allocating `"360000"`
to `{ claimId: "V-9042", component: { originLedgerId: "<origin_ledger_id>", accountCode: 2110 } }`).
Amortize March (`16` days) on `2026-03-31`:

```json
{
  "name": "journal.post",
  "idempotency_key": "sched:vendor-tool-2026:amort:2026-03",
  "effective_at": "2026-03-31T23:59:59Z",
  "source_document_id": "<doc_vendor_bill>",
  "input": {
    "description": "Prepaid software amortization 2026-03 (16/365 days)",
    "currency": "USD",
    "externalRef": "vendor:tool-2026:amort:2026-03",
    "lines": [
      {
        "accountCode": 5310,
        "subKey": { "kind": 6, "expenseFunction": "general_and_administrative" },
        "direction": "debit",
        "amount": "15781",
        "externalId": "vendor:tool-2026"
      },
      {
        "accountCode": 1150,
        "subKey": {},
        "direction": "credit",
        "amount": "15781",
        "externalId": "vendor:tool-2026"
      }
    ]
  }
}
```

## 3. Mid-term upgrade / seat expansion

### 3a. Stated addendum delta (`monthly` method)

**Facts:** Acme Corp is on the $12,000.00 (`"1200000"`) annual contract (`2026-01-01`..`2026-12-31`,
`monthly` method). Months `2026-01` through `2026-06` are already recognized (`"600000"`), leaving
`"600000"` in `2150`. Effective `2026-07-01`, Acme signs an expansion addendum adding 5 seats for
$3,000.00 (`"300000"`) covering `2026-07-01`..`2026-12-31`, invoiced as `INV-2026-045`.

Outputs:
- `deltaMinor`: `"300000"` → `deltaPeriods`: `"50000"` per month for `2026-07`..`2026-12`.
- `unamortizedOldMinor`: `"600000"`, `revisedRemainingMinor`: `"900000"` → `revisedPeriods`:
  `"150000"` per month for `2026-07`..`2026-12`.
- Conservation: `600000 + 900000 = 1500000` (`1200000 + 300000`).

Post:
1. Store the signed addendum with `documents.receive` (`<doc_acme_addendum>`).
2. Bill the addendum on `2026-07-01` with `claims.record` (`claimId: "INV-2026-045"`,
   `direction: "receivable"`, `amount: "300000"`, counterLine Cr `2150` `"300000"` — now
   `2150` = `"900000"`), and settle it with `payments.record` when paid.
3. Each month-end from `2026-07` through `2026-12`, recognize `"150000"` (Dr `2150` / Cr `4110`).
   At `2026-12-31`, `2150` returns to `"0"` and total revenue is `"1500000"`.

### 3b. Mid-month annualized rate change (`daily` method)

**Facts:** On a `daily` contract (`2026-01-01`..`2026-12-31`, `"1200000"`, `"595068"` recognized
through `2026-06-30`), the annualized rate upgrades to `"1800000"` effective `2026-07-16` (`169`
remaining days out of `365`):

- Computed `deltaMinor`: `"277808"` (`(1800000 - 1200000) * 169 / 365`, exact `bigint`).
- `deltaPeriods`: `2026-07` (16 days) `"26301"`, `2026-08` `"50959"`, `2026-09` `"49315"`,
  `2026-10` `"50959"`, `2026-11` `"49315"`, `2026-12` `"50959"` (sum `"277808"`).
- Always prefer the invoice's stated delta when an invoice states an explicit prorated charge;
  use the new annualized total when calculating the proration itself.

## 4. Mid-term cancellation / credit memo

**Facts:** Acme Corp is on the $12,000.00 (`"1200000"`) `daily` annual contract
(`2026-01-01`..`2026-12-31`). Months `2026-01` through `2026-05` have been recognized
(`"496438"`), leaving `"703562"` in `2150`. Acme cancels effective `2026-06-16` (last day of
service `2026-06-15`: 166 earned days, 199 unearned days) and receives a credit memo / refund for
unearned service.

Outputs:
- `earnedDays`: `166`, `unearnedDays`: `199` (`166 + 199 = 365`).
- `earnedMinor`: `"545753"`, `unearnedMinor`: `"654247"` (`545753 + 654247 = 1200000`).
- `unamortizedBalanceBeforeCancelMinor`: `"703562"` (`1200000 - 496438`).
- `catchUpRecognitionMinor`: `"49315"` (`545753 - 496438`, exact June 1–15 stub).
- `reversalMinor`: `"654247"` (`703562 - 49315 = 654247`).

Store the cancellation notice with `documents.receive` (`<doc_acme_cancel>`), then post two
balanced journals:

1. **Stub-period catch-up recognition on `2026-06-15`** (`"49315"`):
   - Dr `2150` (`party_acme`) `"49315"` / Cr `4110` (`sku: "saas-pro-annual"`) `"49315"`.
   - `2150` drops from `"703562"` to `"654247"`; cumulative revenue reaches `"545753"`.
2. **Unearned deferral reversal on `2026-06-16`** (`"654247"`):
   - Record a standalone customer refund payable with `claims.record` (`claimId: "CM-2026-012"`,
     `direction: "payable"`, `kind: "refund"`, counterLine Dr `2150` `"654247"`).
   - Then either apply it against an open customer invoice with `payments.offset` **or** pay the
     cash refund out of `operating-bank` with `payments.record` (`direction: "out"`, allocating
     to `CM-2026-012` so `revenue_summary.refunded` updates automatically).

```json
{
  "name": "claims.record",
  "idempotency_key": "sched:acme-2026:cancel:refund-claim",
  "effective_at": "2026-06-16T00:00:00Z",
  "source_document_id": "<doc_acme_cancel>",
  "input": {
    "claimId": "CM-2026-012",
    "direction": "payable",
    "kind": "refund",
    "partyId": "party_acme",
    "currency": "USD",
    "amount": "654247",
    "description": "Cancellation refund of unearned SaaS deferral (2026-06-16..2026-12-31, 199/365 days)",
    "externalRef": "contract:acme-2026:cancel:CM-2026-012",
    "counterLines": [
      {
        "accountCode": 2150,
        "subKey": { "kind": 2, "partyId": "party_acme" },
        "direction": "debit",
        "amount": "654247",
        "externalId": "contract:acme-2026"
      }
    ]
  }
}
```

**Verification after cancellation:** `2150` Deferred revenue = `"0"`, `4110` Subscription revenue =
`"545753"`, net cash kept = `1200000 - 654247 = "545753"`. Every cent balances.
