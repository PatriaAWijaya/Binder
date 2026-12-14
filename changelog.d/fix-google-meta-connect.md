### Fixed

- Connect Gmail, Google Calendar, Google Drive, Google Docs, Google Sheets, Google Slides, and
  Meta Ads again. Google and Meta do not register BINDER as an app by itself, so Connect used to
  stop with "The sign-in server does not accept BINDER as an app yet" before any consent page.
  Connect now shows a plain setup guide and a form for the user's own Google Cloud OAuth client
  or Meta app, keeps the secret sealed on this computer, and then opens the provider consent page
  with the permissions for that app. One Google client connects all six Google apps. Any other
  app whose sign-in server refuses to register BINDER now offers the same own-client form after
  the refusal, instead of only "Try again".
