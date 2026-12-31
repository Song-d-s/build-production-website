# Svelte, SvelteKit and Astro

## Svelte

Inspect the compiler version and the component's reactivity mode. In runes components, keep owned mutable state in `$state` and pure calculations in `$derived`. Preserve legacy reactive assignments in existing legacy components. Use lifecycle hooks or effects for external work, with cleanup for timers and subscriptions. Avoid synchronizing two mutable copies of one value. Use stable IDs in keyed lists and keep writes in explicit handlers.

For a client-only Svelte application, identify the router and deployment fallback. Verify a deep link, reload and an unknown path. Run the project's Svelte-aware checks, including component types where configured.

## SvelteKit

- Trace the route through layouts, page components, load functions, actions and endpoints. Keep private reads in server-only modules or server load. Universal load can run in the browser. Return only values the visitor may receive. Keep user data scoped to the request.
- Use load for reads and associate dependencies with relevant parameters. Avoid side effects in load. Preserve parallel loading where possible. Account for component reuse when navigating between parameters. Clear obsolete drafts deliberately.
- For server-backed forms, use actions where supported, validate on the server and preserve useful input on failure. Test the native submit path before enhancement if promised. After a write, invalidate the relevant data and reopen the URL.
- Check the adapter and per-route prerender, SSR and client settings. For static output, enumerate dynamic paths, check direct links and verify all writes have a separate runtime. For server output, exercise the actual server entry.

## Astro

Start with HTML and CSS. Read the output configuration, route files, content schema and installed integrations. Validate content during the build. Generate all required static paths. Verify that any on-demand rendering has an adapter and supported host.

Prefer a native control or small browser module for simple interaction. Add a hydrated framework island only when it earns its cost. Use an immediate strategy for essential controls and a visibility or idle strategy for optional features when sensible. Check the host page and each island's component framework. Avoid shipping duplicate runtimes unintentionally. Keep server-only fields out of island props.

## Worked verification

On a public article, deliver the heading, copy and navigation with JavaScript disabled. Enable JavaScript and exercise the bookmark control. Navigate between articles, then Back, and verify each ID retains its own value. Simulate a rejected write and retry. For deferred controls, scroll into view and interact immediately. Compare network requests and transferred JS before and after deferring a secondary component. Check static output through the intended host's path conventions.

See [Svelte derived values](https://svelte.dev/docs/svelte/$derived), [Kit state](https://svelte.dev/docs/kit/state-management), [load](https://svelte.dev/docs/kit/load), [static adapter](https://svelte.dev/docs/kit/adapter-static), [Astro islands](https://docs.astro.build/en/concepts/islands/) and [on-demand rendering](https://docs.astro.build/en/guides/on-demand-rendering/).
