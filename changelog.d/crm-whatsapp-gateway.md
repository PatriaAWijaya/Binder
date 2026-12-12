### Added

- CRM Studio now runs a WhatsApp gateway service (`crm-whatsapp`) in the local supervisor graph,
  after the database gateway. WAHA with the NOWEB engine runs as a sidecar child on a dynamic
  loopback port with dashboard and Swagger disabled, session data under
  `userData/crm-studio/whatsapp`, and a per install API key sealed in the secure store. The main
  process client covers session status, QR payload, guarded text send (test numbers only by
  default), webhook receive with polling fallback, and group plus participant lists. Activation
  creates no session and pairs no number; without a WAHA bundle the service fails honestly.
