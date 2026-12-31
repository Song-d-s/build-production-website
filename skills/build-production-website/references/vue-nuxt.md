# Vue and Nuxt

## Vue

Confirm the Vue major version, router, store, build tool and single-file component conventions. Preserve Options API or Composition API patterns already in use. Keep a Vue widget within its host boundary. Avoid rewriting the application to introduce a different API.

- Keep values flowing down through props and changes flowing up through events. Derive display values with computed properties. For Composition API code, extract reusable stateful behavior into a composable with explicit inputs and cleanup. Retain reactivity when passing a prop or route parameter.
- Watch only the relevant parameter for an external side effect. Dispose obsolete reads with the installed version's cleanup API or a request sequence. Avoid deep watches over large collections. Keep stable keys when a list can reorder.
- Keep a form draft local and retain it on failure. Submit through one explicit handler and surface pending, field errors and success. Use a shared store only when multiple consumers need the same state.
- Check template types with the configured Vue-aware command, such as `vue-tsc` for compatible TS projects. Test public and lazy routes by loading them directly. Inspect transferred JS and component updates on the critical interaction before adding optimization.

## Nuxt

Find the installed Nuxt version and actual source directory. Check pages, layouts, plugins, route rules, data utilities, server handlers and deployment preset. Use the version's directory conventions. For older projects, keep their supported loading and lifecycle APIs.

1. For an SSR route on current Nuxt versions, prefer `useFetch` or `useAsyncData` with a stable key for initial data that can be reused on hydration. Include relevant route and filter dimensions. Keep request data isolated. Verify actual requests during direct entry and navigation.
2. Keep per-user state request-scoped. Use supported SSR-safe state helpers for serializable client-visible values. Keep secrets in server-only configuration. Do not serialize private service credentials or share personalized HTML across accounts.
3. Use an explicit user action for mutations. Reconcile the keyed data after success, handle retry safely and confirm list and detail pages agree. Defer browser storage and DOM-only plugins until the browser lifecycle.
4. Verify which pages are generated and which handlers require a live server. Exercise the production preset or the generated public directory as appropriate. Record gaps when the host cannot serve a required handler.

## Worked verification

For a bilingual product directory, open a filtered URL directly and verify its title with JavaScript disabled if HTML delivery is required. Change language and category through navigation, delay one earlier request and confirm its response cannot replace the new results. Check back navigation, refresh and the network trace for duplicate initial requests. In a personalized view, use two independent test accounts to confirm isolation.

See [Vue performance](https://vuejs.org/guide/best-practices/performance), [Vue TypeScript](https://vuejs.org/guide/typescript/overview), [Nuxt data fetching](https://nuxt.com/docs/4.x/getting-started/data-fetching) and [Nuxt state](https://nuxt.com/docs/4.x/getting-started/state-management).
