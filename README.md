# Paste Preview

Share code, Markdown, and HTML through public links. Each paste can have a title, an expiry, and an optional password. Built with Effect UI and deployed on Cloudflare Workers.

![Paste Preview editor with a share link](docs/editor.png)

## Features

- Paste code, Markdown, HTML, or plain text.
- Detect the language automatically, or choose one from the list.
- Set a title, an expiry from one hour to thirty days, and an optional password.
- Preview Markdown inline and HTML in a sandboxed iframe.
- Download the shared source with the matching file extension.
- Password protection gates access to the paste. It does not encrypt the stored content.

![Shared paste page with the download action](docs/shared-paste.png)

## Stack

- Effect 4.2 with built-in Effect UI and UI Kit
- Effect HttpApi
- Panda CSS
- Cloudflare Workers and KV

## Architecture

- `src/worker.ts` renders each page on the server and serves `/api/pastes` through the shared Effect HttpApi contract. `src/client.ts` hydrates the same `App` in the browser.
- Pages keep their schema, pure update, and view in separate files. Smaller controls live in `src/features/paste-preview/components/`; Panda styles stay in dedicated style modules.
- `cloudflare.config.ts` defines the Worker, bindings, and asset routing; `.cloudflare/types/index.d.ts` holds the generated Worker types.
- Pastes live in Cloudflare KV. Password-protected pastes store a salted PBKDF2 verifier; public responses and hydration state never contain it. Password protection gates access and does not encrypt the stored content.
- Shared paste pages start locked, unlock through the API, and reveal only the public paste shape after a correct password.

## Development

```sh
vp install   # install dependencies
vp dev       # start the dev server
```

## Checks

```sh
vp run check          # format and lint
vp run test:run       # tests
vp run typecheck      # native TypeScript 7 typecheck
vp build              # production build
```

## Agent docs

- [AGENTS.md](AGENTS.md) — repository rules and commands for coding agents.
- [.agents/CONTEXT.md](.agents/CONTEXT.md) — architecture and domain decisions.
- [Building Effect UI](.agents/skills/building-effect-ui/SKILL.md) — components, updates, Commands, and hydration.
- [Building Effect HTTP](.agents/skills/building-effect-http/SKILL.md) — HttpApi contracts, Worker adapters, and KV services.
- [Verifying Paste Preview](.agents/skills/verifying-paste-preview/SKILL.md) — unit, browser, and Worker checks.

## Deploy

```sh
vp run alchemy:login   # once, to connect the Cloudflare account
vp run deploy
```

Live at [preview.ryuko.my.id](https://preview.ryuko.my.id).
