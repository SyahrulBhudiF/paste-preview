---
name: building-effect-http
description: Changes Paste Preview's Effect HttpApi contract, Cloudflare Worker handlers, or KV-backed services. Use for API, expiry, rate limiting, password unlock, or server rendering changes.
---

# Building Effect HTTP features

- Start with `src/apis/paste-api.ts`: use Effect Schema for HttpApi inputs and public results. Keep this contract free of Cloudflare imports; the browser's `PasteClient` builds its client from it.
- Register endpoint implementations and per-IP limits in `src/apis/paste-http.ts`; wire Cloudflare bindings into the `PasteStorageService` and `PasteRateLimit` Layers in `src/apis/paste.ts` (`PasteServicesLive`). Keep per-paste unlock policy and KV access in `src/infrastructure/`.
- Keep the persisted KV schema and public Schema projections separate. `src/worker.ts` renders pages from the same public projection as the API. A locked read or render contains expiry metadata, never content or the password verifier. Only a successful unlock returns the content of a locked paste.
- Use tagged failures and Layer-provided services. API storage failures log through Effect and return typed `PasteStorageError` responses; browser mutations fail with operation-specific `PasteClientError`. Do not move Cloudflare bindings, verifier logic, or raw stored records into UI modules.
- Extend `tests/apis/paste.test.ts` to exercise transport changes through web `Request`/`Response` with a test Layer. Verify Worker behavior before concluding the HTTP or SSR wiring works; see `.agents/skills/verifying-paste-preview/SKILL.md`.
