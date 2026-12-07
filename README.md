# Tab

A shared planning and expense app with personal and room agents. The supported app lives at `/app`; `/` redirects there.

## Development

Use Node 24 and npm. Configure `.env.local` with the existing Privy, MongoDB, and model-provider settings, and enable `DINNER_ROOMS_ENABLED=true`.

```sh
npm ci
npm run dev
```

## Validation

```sh
npm run verify:dinner
npm run build
```

Disposable browser fixtures and live-model test commands are listed in `package.json`. Use isolated data for bill mutations.

See [architecture](docs/dinner-room-architecture.md), [agent behavior](docs/tab-agent.md), [performance diagnostics](docs/dinner-performance.md), and [legacy removal](docs/legacy-removal.md).
