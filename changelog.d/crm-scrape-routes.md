### Added

- CRM scrape jobs now run through a fixed route order. The official API
  comes first, then Apify, then direct scrape. The route and every
  fallback reason are recorded on the job.
- Direct scrape needs a recorded risk consent first. Without it the job
  waits and takes no data. Consent can be revoked at any time.
- Direct scrape is polite. It waits between requests to one site, honors
  Retry-After, stops on a block, and caps time and answer size.
- Scrape and enrichment jobs no longer wait for a verdict. Old waiting
  jobs run again. A job with no target address fails honestly.
- LinkedIn is never requested by the server. Manual import stays.
