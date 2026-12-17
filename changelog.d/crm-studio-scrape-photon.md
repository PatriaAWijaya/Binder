### Fixed

- CRM Studio Maps scrape keeps working when public map mirrors fail. It
  tries the next mirror, geocodes the district correctly, and falls back to
  Photon search with plain limited-result status. The risk checkbox now
  reads Risiko saya tanggung.

- CRM Studio scrape from the Database form now shows a Hasil scrape
  preview first. Leads enter the Database only after the Simpan Leads
  button saves the selected rows, with the same dedupe and an idempotent
  saved state. MCP scrape keeps saving directly.
