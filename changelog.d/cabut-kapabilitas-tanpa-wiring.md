### Fixed

- BINDER no longer advertises workflow presence or attachment thumbhash support to other
  devices. Neither function is wired in this build, so a peer no longer waits for presence
  spots or image placeholders that never come. A peer that still advertises them keeps
  working. Its extra capability names are ignored.
