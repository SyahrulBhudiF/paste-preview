# Paste Preview — Agent Rules

Paste Preview uses Effect UI and Effect v4 HttpApi on Cloudflare Workers. Read [.agents/CONTEXT.md](.agents/CONTEXT.md) for architecture and domain rules.

## Workflows

- [Building Effect UI](.agents/skills/building-effect-ui/SKILL.md): components, pure updates, Commands, styling, and hydration. Read `node_modules/effect/AGENTS.md` and the UI examples under `node_modules/effect/ai-docs/src/90_ui/` before using an unfamiliar Effect UI API.
- [Building Effect HTTP](.agents/skills/building-effect-http/SKILL.md): shared HttpApi contracts, Worker adapters, and KV-backed services.
- [Verifying Paste Preview](.agents/skills/verifying-paste-preview/SKILL.md): Effect UI tests, HTTP transport tests, and browser and Worker verification.

## Commands

- `vp install` — install with pnpm via Vite+ (not `pnpm install` or Bun).
- `vp dev` — local Worker dev server; `vp build` / `vp preview` — production build and local preview. Worker configuration and bindings live in `cloudflare.config.ts`.
- `vp run check` — format and lint; `vp run lint:fix` — auto-fix lint.
- `vp run test:run` — Vitest; add a path to run one test file. Tests mirror `src/` under `tests/`.
- `vp run typecheck` — generate `.cloudflare/types/index.d.ts` with `cf workers types`, then run native TypeScript 7 typecheck. The installed `tsc` is the Go compiler; stable TypeScript 7 does not ship a separate `tsgo` binary.
- `vp run cf-typegen` — regenerate the gitignored Worker types after editing `cloudflare.config.ts`.
- `vp run codegen` — regenerate the gitignored Panda runtime after editing `panda.config.ts`.
- Husky pre-commit runs the check, native typecheck, and application tests.

## Conventions

- TypeScript is strict with `exactOptionalPropertyTypes`, ES2022, and bundler module resolution. Use `import type` for type-only imports; `@/*` maps to `src/` and `@styled/*` to the generated Panda runtime.
- Use PascalCase for components and Schemas, kebab-case for files, and tagged errors for domain failures. Keep pure domain rules as plain functions.
- Keep page definitions thin: separate schema, update, and view, with focused feature controls under `src/features/*/components/`. Keep Panda styles in dedicated modules and use tokens from `panda.config.ts`.
- Keep request validation at the HttpApi boundary and KV validation in infrastructure. Services use `Context.Service`, `Layer`, and typed failures. Only Worker-side modules may import Cloudflare bindings.
