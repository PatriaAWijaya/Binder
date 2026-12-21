### Added

- CRM Studio send guards, clean room from a functional specification:
  deterministic pre-send lint in Campaign, Jalankan, and Chat for empty
  placeholders, Anonymous greetings, empty greetings, risky links, length,
  and near-duplicate variants. Risky replies and drafts with foreign
  links or numbers, money transfer requests, or instruction quotes are
  held for human takeover in Chat. Opt-out stays permanent across
  reimport and channels. MCP tools carry read, write, and human risk
  tiers: MCP sends become drafts, paid runs and approved campaign starts
  need a person in the app. Contacts record source and consent basis,
  facts record evidence, time, and confidence, replied leads send before
  new outreach, and the public crawler validates DNS and every redirect
  hop against private addresses before fetching.
