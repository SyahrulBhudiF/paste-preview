---
name: verifying-paste-preview
description: Verifies the Effect UI, HttpApi, and Cloudflare build of Paste Preview. Use after changing application behavior or architecture, or when asked to validate a change.
---

# Verifying Paste Preview

From the repository root, run `vp run check`, `vp run test:run`, `vp exec tsc --noEmit --pretty false -p tsconfig.json`, and `vp build`. Report when lint fell back to built-in rules instead of treating it as a full anti-slop pass. Run `vp run codegen` first if Panda configuration changed.

## Pick the test boundary

- Use `Story` for pure Message transitions and Command arguments, `HtmlScene` for a focused view, and `HtmlPlay` with an in-memory Layer for an interaction that must execute its Commands. Use `TestClock` for debounces, not real timers. Start with `node_modules/@effect/ui/ai-docs/src/10_ui/50_testing.ts`.
- Test request parsing and response schemas through the real HttpApi web handler. For protected pastes, assert the locked GET omits content and verifier, wrong passwords do not reveal content, and correct passwords expose only the public shape. Exercise changed rate-limit or expiry outcomes.
- `HtmlPlay` does not run DOM Mounts or prove focus, real storage, iframe isolation, or hydration. Run `vp dev` in a supervised service and use the browser for those. Inspect affected rendered states and report evidence.

## Browser and Worker checks

- For editor changes, type and preview real content, change language, then save or force a save failure; check the share link and whether the draft survives as intended. For password changes, check the dialog with keyboard, the locked page before unlock, a wrong password, and a correct password. Reload the locked URL and confirm it locks again.
- For SSR, routing, or deployment changes, run the built Worker locally with `vp preview`. Check `/`, a direct `/p/:id` request, a missing paste (HTTP 404), and that the built JS/CSS assets resolve. Inspect HTML and hydration state before scripts run; locked content and verifier must never appear. Use `HtmlServer.document` and `HtmlHydrate` together rather than hand-serializing state.
