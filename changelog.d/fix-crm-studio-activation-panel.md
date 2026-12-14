### Fixed

- Show the CRM Studio activation panel on this computer again. The local server names itself as the plugin host, and the panel gate read that as a joined server, so the page fell back to a check-only surface with a Launch button that could not start anything and a green status dot while Studio was not running. The activation button now turns on the bundled services, the status dot matches its label, Launch opens only while Studio answers, and Check again reads the status again.
