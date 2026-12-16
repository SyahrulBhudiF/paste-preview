---
name: building-effect-ui
description: Builds or refactors Paste Preview pages, controls, and state with Effect UI. Use for Html components, user interactions, preview rendering, and browser hydration.
---

# Building Effect UI features

Read `node_modules/@effect/ui/AGENTS.md` and the relevant example in its `ai-docs/` before using a new API. This app pins a public-preview snapshot; prefer its installed source and declarations to examples from a different version. Keep `strict` and `exactOptionalPropertyTypes` enabled.

- Use `paste-editor.ts` and `editor/{schema,update,view}.ts` as the page pattern: the entry composes the component and Layers; the schema defines its Model and Messages; the update derives state and issues Commands; the view composes focused controls from `components/`. Keep small controls together if their own state and markup are short.
- Use typed Messages for facts and child events for requests or outcomes. Use `Html.H<M>` with plain view functions for controls that need no Model; add an `Html.component` when a child owns its own state.
- Keep `update` and `view` pure. Use Commands for writes and finite browser work, Mounts for host-node work, and Queries for data reads that need caching or cancellation. Route paste mutations through the typed `PasteClient` Layer, not ad hoc fetches in handlers, and surface `PasteClientError.message` as inline feedback.
- Use `Schema.Redacted` for password values in Models, Messages, and Command arguments. Never put passwords in draft storage, URLs, or SSR snapshots. Do not send locked content or storage-only fields as page props.
- Use Effect UI Kit for combobox and dialog focus/keyboard behavior. Keep Panda recipes separate from markup. Keep actionable failures inline and preserve editor content after a failed save.
- Use `.agents/skills/verifying-paste-preview/SKILL.md` to choose a test and verify the affected browser state.
