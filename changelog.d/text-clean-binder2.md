### Fixed

- CRM Studio Provider now uses the selected BINDER agent through a secure loopback broker, including OAuth agents with no exportable API key. Save, Load models, Refresh models, and Test connection work without extracting credentials. Model catalogs load live when credentials exist, fall back to dated official catalogs, support search and custom models, show source status, detect new, missing, and deprecated models at startup and on periodic refresh, and never replace the active model silently. Ollama and OpenCode show installed and pullable models.
- CRM Studio now uses the BINDER app icon with only the blue field changed to black across Mac, Windows, Linux, installer, favicon, and Marketplace surfaces.
