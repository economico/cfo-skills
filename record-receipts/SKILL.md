---
name: record-receipts
description: Find vendor receipts and bills in the founder's email and record them in Economico.
---

Record the receipts and bills in the founder's mailbox for the period they name (last month if they name none): invoke the `manage-vendors` skill, find them as its `explore-email` reference describes, and handle each per its `vendor-contracts` reference — recording against an active contract, booking confident one-off spot purchases as standalone claims (overridable to a contract if wanted), or for recurring uncontracted vendors returning `needs_information`, researching unknown vendors' public pricing/ToS or asking the founder to resolve missing terms into a `rights-v2` catalog adoption or custom draft without auto-accepting legal terms, skipping any already recorded.
