# JavaScript and TypeScript foundations

## Identify the application

Run `node "$SKILL_DIR/scripts/inspect-stack.mjs" .` in an existing project or pass the path of the target package. It reads package metadata, selected filenames and installed manifests. It never runs project scripts. Script names suggest checks to inspect. Review the commands and lifecycle hooks before executing them.

- At a workspace root, find the deployable package from the requested URL, CI or host configuration. Inspect that package separately. Check shared dependencies and the workspace install root. A hoisted version can differ from the version resolved by a specific build.
- For multiple frameworks, identify the route owner and any embedded components. For conflicting package managers, use repository instructions, CI and lockfile ownership to resolve the conflict before installing. Keep existing lockfiles intact.
- Treat versions, entry files and language as clues. Confirm them in source, the lockfile and build configuration. Missing entries, unconventional layouts, package aliases, nested workspaces and virtual installs can hide the actual stack. An unknown result never authorizes replacement or scaffolding over existing files.
- When no framework guide matches, follow the installed stack's own routing, data, rendering and release conventions. Check its versioned documentation before relying on an API.

## Build a complete route

1. Choose where the first useful content comes from. Render public copy and links in HTML when feasible. Use a real link for navigation and a form with a submit handler for a transaction. Scope DOM queries and events to the feature. Remove listeners, timers and observers on teardown.
2. Keep shareable filters in the URL. Derive totals and labels from their source. Keep drafts local, validate requests at the service boundary and re-read authoritative results after writes. Use browser storage only for device-local features. Handle blocked reads, corrupt data and failed writes. Avoid exposing session secrets.
3. Parse external data at runtime. Check HTTP status, parse the expected format and validate fields before rendering. Keep invalid data separate from an empty list. Use safe text bindings. Avoid injecting untrusted HTML.
4. For overlapping reads, cancel obsolete requests when supported and use a request sequence or equivalent so a late response cannot overwrite newer state. Keep the previous result visible if appropriate. For writes, prevent duplicate submission and use service-level deduplication when required. A canceled request can still complete on the server.
5. Exercise slow, empty, failed and successful responses. Delay search A, finish B, then resolve A. Confirm B remains visible. Force a failed save, verify the underlying record is unchanged, retry and refresh. Check keyboard focus, pending labels and status announcements.

## Match the language

**JavaScript**. Keep JS projects in JS. Use ES modules when the toolchain supports them. Add JSDoc at unclear boundaries or use the project's `checkJs` configuration. Cover parsers and domain transitions with executable tests. Avoid adding a compiler for a small static site.

**TypeScript**. Keep existing constraints. Prefer strict checking in new TS projects. Narrow unknown input before use. Model exclusive states explicitly and keep server-only fields out of browser types. For example, use the following shape for a read that never retains stale data.

```ts
type Result<T> =
  | { kind: 'loading' }
  | { kind: 'empty' }
  | { kind: 'ready', data: T }
  | { kind: 'failed', message: string, retryable: boolean }
```

Render each case explicitly. Use a separate mutation state when editing already loaded data. Avoid assertions that silence missing fields. Do not weaken compiler settings to make the build pass.

## Prove the build

Run the project's independent type checks where applicable. Vite transpilation alone gives no type-check evidence. Select the app's TS config or framework checker, including templates and generated types. Check CI scripts and verify any skipped diagnostics. A missing check stays unverified.

Compare a cold load and a repeat visit to the built route. Inspect transferred JS, repeated requests and interaction delay. Measure before and after a targeted change such as deferring a secondary editor. Keep essential content and the primary action available early.

Consult [TypeScript strict checks](https://www.typescriptlang.org/tsconfig/strict.html) and [Vite TypeScript behavior](https://vite.dev/guide/features.html) for the applicable release.
