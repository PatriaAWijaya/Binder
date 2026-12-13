### Fixed

- One shared send gate now holds the global kill switch and the daily cap per channel. Posting and future dispatch claim at the same point.
- Draft paths refuse opt out leads, and one lead keeps one active draft per channel.
- The direct campaign run is retired. Campaign drafts go through batches with rule approval.
- A batch behind a failed batch fails honestly, and a parked job can cancel.
- Force scrape needs a fresh explicit confirmation. A legacy choice never confirms itself.
