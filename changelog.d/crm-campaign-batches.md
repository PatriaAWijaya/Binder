### Added

- Campaigns run in sequential batches with a recorded batch size.
- The first batch needs explicit approval in Studio. Later batches follow the recorded rule.
- The kill switch holds the next batches. Quiet hours hold a batch until the next window.
- Held, blocked, and opt out leads never enter a batch. Sent stays 0 in test mode.
