# Architecture and setup

## Choose by workload

Use the existing stack or the one requested. For a new project without constraints, select the least complex option that supports the user journeys and deployment environment.

| Workload | Starting point | Prove first |
| --- | --- | --- |
| Small static site, portfolio or event | Semantic HTML, CSS and progressive JS modules, or a static generator for shared templates | Direct routes, fast first render and useful core content without client JS |
| Documentation, magazine, directory | Static generation or server rendering with typed content and selective interactive components | Editorial workflow, clean URLs, previews, pagination, updates and redirects |
| Private interactive dashboard | Client application with a router and trusted API, or an existing full-stack framework | Session restoration, permission boundaries, deep links and data refresh |
| Booking site, public marketplace or store | Pre-rendered public pages plus server routes or a managed backend for transactions | Stored business state, retry safety and verified confirmations |
| Mixed public site and signed-in app | Split rendering by route in one maintainable project when possible | Public content is indexable and private responses never enter shared caches |

Respect a JS preference with modules, runtime validation and useful JSDoc. Prefer strict TypeScript for a new data-heavy app when the user leaves the language open. Keep an explicit frontend-only scope. Describe the backend contract when a required server is outside that scope.

## Start from an empty directory

1. Inspect available runtime and package manager versions, hosting limits, dependency access and target browser support. Use the requested or locally supported stable toolchain. Verify version-sensitive setup against official documentation when necessary.
2. For a plain site, create actual route files, a shared stylesheet and only necessary modules. Add a reproducible build or documented static publish directory. Keep server, test and config files outside the public root. Prove deep link and 404 behavior on the target server.
3. For framework work, use its supported generator in an empty destination or create the minimum valid project manually. Disable demo pages, sample assets and integrations outside scope. Inspect generated changes. Keep one package manager and its lockfile. Skip unnecessary dependencies for static content.
4. Implement one real route and its data contract. Run the development server and check the browser before expanding. Add remaining pages, shared navigation, failure states and release configuration. Use project-native format, lint, type, test and build commands. Document any absent checks and meaningful equivalents.

## Map the first route

Before duplicating the pattern across pages, trace one URL from entry point to rendering code, data source, user action and persisted result. Follow the project guidance linked from the main workflow. Record what happens on a direct request, after navigation and on refresh. Resolve the server runtime and any required cache invalidation before expanding.

## Keep limits clear

- Separate route composition, reusable UI, domain logic and external adapters as they emerge. Reuse existing design primitives. Avoid abstractions that serve only hypothetical requirements.
- Use URLs for shareable filters and pagination, local state for ephemeral UI, and server-backed state for shared or durable records. Validate inbound data at runtime. Model loading, failure, empty and success explicitly.
- Check the hosting model early. A static host cannot run a server-only route. Use supported functions, a separate service or a different authorized host. Never replace server persistence with in-memory state for real customers.
- Build correct cache keys for public variations, locales and tenants. Keep authenticated data private. Check asset prefixes, redirects, rewrites, cookies and URL refresh under the actual base path.
