### Added

- The local CRM Studio page now has scrape settings. Route status shows
  per source whether the official API is connected, not connected, or
  not available, whether Apify and its actor are set, and whether direct
  scrape is on or off.
- Official API credentials and the Apify token with an actor per source
  can be saved, tested, and removed from the form. A secret is sealed on
  this computer, the field clears after saving, and it is never shown
  again.
- Direct scrape has a plain risk warning and an inline confirmation
  before it turns on. The recorded choice and the parked job note stay
  visible. The wait between requests can be set by hand or left empty
  for a random polite wait.
- Each scrape job in the queue now shows the route used, why an earlier
  route was passed over, the wait that was used, and the found, new,
  duplicate, and failed counts in plain words.
