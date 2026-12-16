### Changed

- The built-in CRM is now CRM Studio Management, active only for the verified owner account. Other accounts get no menu, no route, and no data: the backend, IPC, Team API, settings switch, rail, page, web client, and agent tools all refuse.
- CRM Studio registrants, orders, invoices, entitlement, admin verification, activation, expiry, refund, and device state project from the CRM Studio core, the single source of truth, into Customers and Payments as read-only rows that rebuild idempotently before every read.
- CRM Studio itself runs standalone with its own UI. Its Dashboard, Database, Campaign, Chat, Setting, WhatsApp, scrape, campaign, posting, licence, and migration surfaces and runtime were removed from BINDER, including the WAHA and Python worker bundles.
- BINDER keeps only the connection: daemon and entitlement status, the six MCP tools for agents while the standalone daemon serves them, a button that opens the standalone app, and install guidance when it is absent.
