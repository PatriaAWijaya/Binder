### Added

- CRM Studio now has a licence screen on the local plugin page, beside the
  activation panel. It shows the honest licence state, the yearly prices per
  channel (Basic Rp600.000 for one account, Business Rp1.000.000 for five
  accounts, Premium Rp1.500.000 for ten accounts), and one field for the
  licence code. The code is checked on this computer and stored sealed. It
  is never shown again. A wrong or expired code is refused with a plain
  reason and never replaces a licence that still works. After a valid code
  is saved, CRM Studio can be turned on again from the same screen. The
  owner account needs no code, and the screen says so without asking for
  one. Text is complete in English and Indonesian.
- The WAHA WhatsApp sidecar packaging is prepared without compiling an
  installer. A bundle script prunes WAHA to the NOWEB engine with
  production dependencies only, without Chromium and without the unused
  WEBJS, WPP, and GOWS engines, and carries the Apache 2.0 licence and a
  notice. The installer configuration includes the sidecar on macOS,
  Windows, and Linux. Native addons still need an Electron ABI rebuild in
  the packaging stage, and Windows remains unproven on a real machine.
