# React and Next.js

## Find the rendering boundary

Trace the URL through the actual entry point, router, layout, data loader and client controls. Check the installed React and router versions. A dependency on React can also mean a single widget in a static page. Preserve the host's architecture and existing rendering mode.

## React

- Compose the route from semantic components. Derive filtered rows and totals during render. Use stable domain IDs as keys. Keep editing state near the form and put navigable state in the router.
- Perform a save in its submit handler. Reserve effects for external synchronization such as a subscription. Return cleanup functions and guard obsolete reads. Exercise mount, unmount and remount in development to catch duplicate listeners. Recheck the production build.
- Prefer the existing router loader or query cache for route data. Start independent reads together. Keep a useful pending state and provide error recovery. Profile an actual slow interaction before introducing memoization or changing state ownership.
- For client-rendered routes, verify the host serves valid deep links and handles unknown URLs as designed. For pre-rendered routes, make the first client render agree with HTML. Move browser-only reads beyond that initial render or supply a consistent server snapshot.

## Next.js

Identify the router for each URL, including `src/app` and `src/pages`. Both may exist. Keep their APIs separate.

| Route owner | Build the route | Verify |
| --- | --- | --- |
| App Router | Keep public content and server data in Server Components by default. Isolate state, browser APIs and handlers behind a small `'use client'` entry. Pass only the required serializable data to it. Use route metadata, loading, error and missing-resource conventions for the installed version. | Inspect client imports, serialized payloads, direct requests and client transitions. Check request-specific data with separate sessions. |
| Pages Router | Preserve page exports and layouts. Select static generation and paths for bounded public content or request-time props for request-specific responses on a supported runtime. Keep server credentials out of props. | Check generated paths, fallback behavior, refresh, head tags and the deployed runtime. |

Check the installed version's request APIs, caching defaults and invalidation behavior. Choose freshness per resource. After an authorized write, update the authoritative record, invalidate relevant cached views and reopen both detail and list routes. A static export needs every required route generated and an external runtime for dynamic operations.

## Worked verification

For a public article with a device-local save button, render the article heading and links in HTML. Give the control an initial pending state until storage is read, then enable it. A failed write must leave the old value intact. Verify heading stability in HTML mode, retry with the keyboard, reload, remove the item and inspect storage. Compare transferred client JS before and after moving interaction into the smaller boundary. For account-wide saves use a server record and verify from a separate session.

See [React effects](https://react.dev/learn/you-might-not-need-an-effect), [Next.js server and client components](https://nextjs.org/docs/app/getting-started/server-and-client-components) and [Pages Router generation](https://nextjs.org/docs/pages/building-your-application/rendering/static-site-generation).
