# Evidence and source documents

Every entry the model posts should be explainable by an external artifact: an agreement, a
receipt, an invoice, a charge, a bank line. Economico stores those artifacts immutably and links
them to the commands they justify, so the books can be audited from the first day.

For explanatory sources, references, notes, renditions and corrected associations, follow
[record evidence](record-evidence.md). Those exact reads do not imply general search or record/party rollups.

## Store the source

```json
{
  "name": "documents.receive",
  "idempotency_key": "doc:email:render:INV-2026-06-0042",
  "effective_at": "2026-07-01T00:00:00Z",
  "input": {
    "kind": "source_document",
    "contentBase64": "<base64 of the exact PDF or UTF-8 text>",
    "externalId": "email:render:INV-2026-06-0042",
    "title": "Render invoice INV-2026-06-0042"
  }
}
```

- `title` is what the founder will see the document listed as (one line, at most 200
  characters). Give one for an email or a scan; leave it out when the file names itself
  (a Markdown heading, a PDF with a `/Title`), and Economico reads that. Without either,
  the list shows the `externalId`.

- Accepted: nonempty UTF-8 text (plain text, Markdown, an email rendered as text) or a PDF, up to
  10 MiB. The bytes ride inline in the tool call, so send anything beyond a small file over
  REST or the CLI (`--args @receive.json`, a JSON file of these arguments with the bytes
  base64-encoded in `contentBase64`). Use `context_file` for opaque office, email, HTML or binary evidence within the same 10 MiB artifact limit; retention does not claim extraction or execute the file.
- The bytes are stored exactly and addressed by hash. Sending identical bytes again returns
  `no_change` with the existing document id in `details`.
- `externalId` is how you find it again: `documents {action: "list", kind: "source_document",
  external_id: "email:render:INV-2026-06-0042"}`.
- Uploading a document records nothing by itself: no terms, no acceptance, no money.
- To inspect and extract a contract, order form, invoice, or receipt into a draft proposal, submit
  the file or text with `ingestions.start` (default `propose` mode; up to `256 KiB` extracted text
  for `agreement` documents and `64 KiB` for invoices/receipts). The ingestion server runs
  strictly offline and never fetches live URLs. When an uncontracted recurring invoice returns
  `needs_information`, research the vendor's public pricing/ToS or ask the founder, supply missing
  terms (`startsAt`, `partyBindings`, `clauseOverrides`, `callerSuppliedTerms`, or a governing PDF)
  via `ingestions.resolve` (which keeps `caller_supplied_terms` provenance distinct from
  source-text spans), and accept any resulting `draft` explicitly via `contracts.accept`.

For an email, store the attachment if the invoice is a PDF; otherwise store a text rendering with
the headers that identify it (From, Date, Subject, Message-ID) followed by the body.

Use the host's file-writing tool to create a UTF-8 file directly in the current workspace,
then encode it with `base64 < file.txt`. Use an already permitted equivalent when a scratch
path or shell command is refused; a denied method does not make the accounting operation
unavailable. Ask the founder when the operation itself requires permission, rather than
repeating a denied shell command. No script interpreter is needed. The text must be UTF-8: a refusal
saying the source is a binary office file usually means it was not, and a Latin-1 encoder
mangled a `•` or an em dash.

## Cite it

| Where | How |
|---|---|
| A contract's basis | `contracts.create` `sourceDocumentIds: ["<doc id>"]` |
| Acceptance | `evidence.acceptance: [{ kind: "signed_doc", ref: "<doc id>" }]` |
| Tranche, position, or governance recording | `evidence: [{ kind: "signed_doc", ref: "<doc id>" }]` on `contracts.record_v2`, `contracts.record_position`, `contracts.record_governance` |
| Money moved | `evidence: [{ kind: "stripe_object", ref: "ch_…" }]` or `[{ kind: "other", ref: "<doc id or bank line>" }]` |
| The recording's own source | the envelope's `source_document_id` on `contracts.record_v2` / `contracts.amend_v2` |

Evidence kinds are `signed_doc`, `stripe_object`, `chain_tx`, `tap_message`, `x402_receipt`, and
`other`. Use the most specific that is true; a `ref` can be a document id, a provider object id,
a transaction hash or a URL.

## Identities

| Identity | Scope | Build it from |
|---|---|---|
| `idempotency_key` | the whole business, per command | the step and the source: `model:party:cus_acme`, `email:render:INV-2026-06-0042` |
| `sourceFactId` | the whole business, per recorded fact | the source system and its id: `stripe:invoice:in_1Q…`, `render:invoice:INV-…`, `bank:2026-07-20:line-12` |
| `occurrenceKey` | one contract activity | the business identity of the happening: the invoice number, `usage:2026-08`, `schedule:<start>:<end>` |
| document `externalId` | the business's documents | the source identity: `email:<vendor>:<number>`, `stripe:checkout:<id>` |

Deterministic identities make the whole session safe to rerun: a repeat returns the original
receipt instead of posting twice.

When the founder or source already supplies a fact ID or agreement external ID, preserve it
exactly. The examples above explain how to create an ID only when none was supplied; they do
not authorize renaming an existing ID or appending a billing/payment suffix to it.
