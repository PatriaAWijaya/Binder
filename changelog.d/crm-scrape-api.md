### Added

- Official API credentials can be stored per scrape source in the app.
  They are sealed on this computer like the licence and never shown
  again. Status shows only whether a source is connected and when it
  last changed. A connection test reports an honest result.
- Scrape jobs now run the official API first when it is connected.
  Maps, Telegram, Facebook pages, and Instagram business accounts have
  an official route. Sources with no official API say so honestly.
- Apify can be connected with a sealed token and an actor per source.
  A failed official API call falls back to Apify, then to direct scrape
  only while force scrape is on. Every route outcome is recorded.
- New leads from every route enter Cold. Duplicates are counted and
  held, blocked, and opt out leads are never touched.
