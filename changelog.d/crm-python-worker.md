### Added

- CRM Studio now uses a real Python worker. It replaces the earlier Node counting process.
- The worker has no third-party dependencies. It uses only the Python standard library.
- The app starts, stops, and health checks the worker. It restarts the worker a maximum of 3 times.
- The worker cannot send WhatsApp messages. The app always refuses a dispatch job from the worker.
- New jobs: segment, score-tag, draft-followup, campaign-run, CSV import, and scrape-contract.
- Follow-ups and campaigns create drafts only. Nothing is sent, and duplicates are removed.
- The tokens that protect the worker do not appear in logs, the environment, or the UI.
- A packaged app includes its own Python runtime (about 19.3 MB). It never uses the system Python.
- If the bundled runtime is missing, the app shows an error. It does not use another Python.
- Tested on Linux x64 only. The macOS and Windows bundles are not yet proven.
- No installer is built yet. The Python licence file must be added before release.
