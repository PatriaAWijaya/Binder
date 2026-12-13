### Added

- Direct scrape now reads public pages and stores new leads in Cold.
  Duplicates are counted and never stored twice. Held, blocked, and
  opt out leads are never touched.
- Enrichment fetches lead websites and fills empty fields only.
  Existing values are never overwritten.
- Force scrape replaces the one time consent. It is an explicit user
  choice, recorded, and can be turned off at any time. While it is off
  direct jobs wait and take no data.
- The scrape interval can be set by hand. Empty means a random interval
  per request inside a polite range. The interval used is recorded on
  the job.
- Direct scrape honors robots.txt and stops honestly when a site asks
  crawlers to stay away.
