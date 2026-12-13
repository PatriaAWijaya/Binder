### Added

- The local CRM Studio page now has payment applications. Only the
  owner account can open the list. The account session is checked
  again against the account service on every load, the owner email
  must match exactly, and a present unverified email claim keeps the
  list closed. A refusal shows plain words and no list.
- Payment applications live in the bundled CRM database (schema v20).
  Reference, tier, contact, message, status, and times only. No bank
  account data, no licence code, and no proof file is stored.
- The account service user now states that the email is verified, so
  owner only surfaces can read that claim when it is present.
