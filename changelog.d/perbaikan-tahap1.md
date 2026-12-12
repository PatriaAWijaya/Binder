### Fixed

- The CRM Studio Marketplace page no longer shows the pilot tester prompt or terminal install
  instructions. The example prompts are generic for any business, and the description says plainly
  when CRM Studio is not running on this computer.
- A new release gate scans the shipped plugin catalog for tester and personal content and fails the
  release when it finds any.
- Settings, Servers now lists every company, including offline and broken ones, each with a visible
  remove, delete, or leave button when the existing guards allow it. Companies that cannot be
  removed say why in plain words.
- Launch CRM Studio now checks through the main process whether Studio really answers on this
  computer. When it does not, the page says CRM Studio is not running and offers a recheck instead
  of opening an empty browser page. The Connected label no longer claims more than was checked.
- Release leftovers corrected: the whats-new notes now say 774 skills, the missing 0.1.3 whats-new
  entry exists in every language, the README no longer promises builds the 0.1.4 release does not
  have, and the changelog lost its draft markers and gained the workflow mirror entries.
