# Plugins

This directory holds full plugin packages that ship in the BINDER repository.
Each plugin lives in its own directory (for example `plugins/crm-studio/`) and
keeps the layout of its package: a manifest (`plugin.json`), the MCP entry
points, the skills, the Studio UI, the code, the docs, and the installer.

This directory is not a catalog source. The plugin catalog reads only
`marketplace/plugin-catalog/` (see `docs/plugin-distribution.md`), and the
skill catalog build reads only `marketplace/production-catalog/`. A plugin
that sits here is not listed in either catalog until a separate step registers
it there. That step may need format work: the plugin catalog accepts one app
per plugin and only skills that are already published, while a package such as
CRM Studio has six apps and six unpublished skills.

To add a plugin, copy its package contents into `plugins/<slug>/`, record the
push target in its `plugin.json` notes, and push on the `binder` branch.
Do not put secrets, real phone numbers, lead data, `.env` files, logs, or
pairing QR codes in this directory.
