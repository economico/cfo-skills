---
name: integrate-product
description: "Integrate a founder's application backend with Economico over REST or MCP so sign-ups, plan changes, cancellations and live product usage record cleanly into the books."
---

# Integrate a product backend with Economico

Follow [economico](../economico/SKILL.md) for ground rules. Rehearse every integration against a
disposable sandbox business before pointing at real books. For pricing design or founder margin
reviews, use [product-economics](../product-economics/SKILL.md).

## Integration architecture

1. **Authenticate as a headless client:** Register a confidential client public key (RS256 >= 2048
   bits or ES256/P-256) on the target business and mint short-lived tokens with `private_key_jwt`
   at `/oauth/headless/token` (see [connect: REST and headless agents](../economico/references/connect.md#rest-for-a-product-backend)).
   Grant the narrowest permissions the backend actually needs.
2. **Discover schemas from OpenAPI or `catalog`:** Call `GET /v1/openapi.json` with
   `X-Economico-Business: <slug>` (or `catalog {action: "list"|"describe"}` over MCP) for the
   permission-filtered command and read surface. Headless tokens are refused `interactive` and
   `browser` commands.
3. **Establish reusable `rights-v2` templates once (or inline per deal):** Save the product's
   plans with `templates.create` (`model: "rights-v2"`, see
   [modeling products](../product-economics/references/modeling-products.md)) and pin their
   `documentId`s in configuration, or construct inline `rights-v2` definitions in `contracts.create`.
4. **Execute commands idempotently over REST:** Send `POST /v1/commands` with
   `X-Economico-Business: <slug>` and the command envelope (`name`, `input`, UTC `effective_at`,
   and a deterministic `idempotency_key` derived from the app's own event/checkout/webhook ID).
   - **Retry safety:** Retrying the exact `idempotency_key` replays the original receipt; reusing a
     key with different input is refused; domain no-ops answer `code: "no_change"`.
   - **Provenance:** Store order/checkout evidence via `documents.receive` with the source ID as
     `externalId`, and copy source event IDs unchanged into `sourceFactId` (never reorder or suffix
     without preserving the source event).
5. **Map product lifecycle events to Economico commands:**
   - **Sign-up:** `parties.create` (`cus_<id>`, `categories: ["customer"]`) → `contracts.create`
     (from `templateDocumentId` or inline `rights-v2` `definition`) → `contracts.accept` with
     checkout/order evidence.
   - **Scheduled billing, recognition & expiry:** `contracts.sweep_due` up to `asOf` (and
     `contracts.resume_flow` if an external FX or benchmark rate halted a clause).
   - **Usage, delivery & credit pools:** `contracts.record_v2` (`grant`, `draw`, `hold`,
     `release_hold`, `close`, `expire`, `reopen`) on the matching `clauseKey` with integer minor
     units or scaled integer `units` matching `unit.decimals`.
   - **Plan / seat change, reclassification, or cancel:** Preview amendments first via
     `contracts {action: "amend_preview"}` (`patch`: `updateClauses`, `addClauses`, `endClauses`,
     `removeClauseKeys` -> `previewHash`) then commit `contracts.amend_v2` with `expectedVersion`
     and `expectedPreviewHash`; use `contracts.reclassify_mapping` for prospective/bridge account
     reclassifications, and `contracts.cancel` or `contracts.terminate` with `expectedDocumentId`
     and `expectedStatus`.
   - **Payments & fees:** Record settled payments independently via `payments.record` (or
     `payments.process` for decomposed Stripe/processor fees — see
     [explore Stripe](../manage-sales/references/explore-stripe.md)) against open claims read from
     `POST /v1/reports` (`kind: "activity_claims"`), and inspect contract state via
     `contracts {action: "overview"}`.

## References and examples

- [Connect (REST & headless auth)](../economico/references/connect.md#rest-for-a-product-backend)
- [How Economico works](../economico/references/how-economico-works.md) — command envelope,
  idempotency, `rights-v2` clauses, schedules, amendments, refusals
- [Modeling products](../product-economics/references/modeling-products.md) — reusable templates
  and `rights-v2` clauses & tranches
- Worked examples with made-up data (`catalog {action: "recipe", name}`):
  `customer-monthly-subscription`, `customer-per-seat-subscription`,
  `customer-platform-fee-plus-usage`, `customer-prepaid-credits`,
  `customer-included-usage-overage`
