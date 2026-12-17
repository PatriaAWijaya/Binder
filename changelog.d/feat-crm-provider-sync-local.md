### Added

- CRM Studio can install and run Ollama or OpenCode locally from Setting Provider, list local models, and pull a chosen model without a terminal. Downloads come from official sources and are verified before install.
- CRM Studio in BINDER syncs provider and model from the first CRM-enabled BINDER agent. An exportable API key syncs through the local daemon only. OAuth-only providers show a plain status and never copy a login token.

### Fixed

- CRM Studio Provider now keeps a valid model for each provider. Changing provider changes the model, model list, base URL, and key status at once. Anthropic no longer keeps an OpenAI model.
