# Project context

Paste Preview is one Cloudflare Worker serving an Effect UI editor at `/`, shared paste pages at `/p/:id`, and a schema-defined Effect HttpApi at `/api/pastes`. Existing paste IDs, KV keys and records remain stable across UI and transport changes.

- `src/worker.ts` resolves document requests and renders `App` with the Vite HTML template. `src/client.ts` hydrates the same `App`. The browser's `PasteClient` uses the shared HttpApi contract; only the Worker reaches Cloudflare bindings.
- Feature pages compose a schema, pure update, and view. Feature-only controls live in `src/features/paste-preview/components/`; stateful controls own their Models and communicate through events. CSS remains in Panda style modules.
- Stored pastes may include a salted PBKDF2 verifier. Password protection gates access; it does not encrypt content. Public responses and SSR state never contain the verifier. The locked result contains only status and expiry. Do not store a plaintext password in a draft, log, or serialized state.
- Title, custom expiry, and password are opt-in. The default expiry is seven days. Browser draft persistence is independent of stored, shared pastes.
