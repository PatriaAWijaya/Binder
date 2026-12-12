### Added

- CRM Studio now links WhatsApp inside the app. The local CRM Studio page shows a WhatsApp
  panel below activation with honest link states (not linked, waiting for scan, connected,
  disconnected, failed with a plain reason and one recovery action), three plain steps, and
  the QR code drawn in the app from the bundled gateway. The QR renews itself while waiting,
  polling is bounded, and a stale code is hidden instead of left looking scannable. Linking
  starts only on the explicit button press. Activation still creates no session. Unlinking
  asks for confirmation, logs the session out, and deletes it, so linking again needs a new
  scan. Link payloads carry state, a reason code, and the QR text only while waiting. The
  status change event never carries the QR. No API key, token, path, or webhook secret enters
  a payload or the UI. Joined servers and the web client keep the previous CRM surface,
  because the gateway and its session store run on this computer. Text is complete in English
  and Indonesian.
