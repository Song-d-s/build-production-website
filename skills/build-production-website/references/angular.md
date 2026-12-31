# Angular

## Follow the workspace

Read `angular.json` or the workspace project configuration. Locate the target application, its production builder, configurations, source root, bootstrap, providers, router, app TS config and output path. Check Angular, CLI and TypeScript compatibility against the installed project. Respect standalone components or existing NgModule boundaries. Preserve the project's change detection model.

## Implement by responsibility

- Keep route orchestration in a page component. Pass display data into focused components and emit explicit actions. Put API parsing and persistence behind an injected service. Scope providers deliberately so a feature draft cannot leak between unrelated routes.
- Use the existing reactive model. On versions with signals, derive synchronous views with `computed`. For observable searches, use the project's cancellation pattern such as `switchMap`, handle errors inside the inner read and clean up subscriptions with the async pipe or a supported lifecycle helper. Do not cancel business writes casually.
- Use typed reactive forms where established. Keep validation messages connected to inputs, preserve the draft on failure and focus the first invalid control. Check pending and repeat submits. Enforce permissions in the service that owns the record, even if a router guard controls the view.
- Follow supported template syntax. Track reorderable lists by a stable record ID using `track` or `trackBy`. Defer a heavy optional route when measurements justify it. Check bundle budgets in the selected production configuration. Investigate regressions before changing a threshold.
- For SSR or prerendering, keep server execution free of unconditional browser globals. Initialize DOM-dependent libraries at the supported browser lifecycle point. Compare server and client content, check for duplicate reads and inspect hydration diagnostics.

## Prove a real route

For a catalog search, open a filtered URL directly. Delay the first response, enter a second query, and resolve the older response last. Confirm the new rows and URL remain consistent. Fail one read, retry without losing the query, then use Back. Reorder rows and verify keyboard focus stays with the correct item.

Run the target's template-aware production build, configured type checks and tests. Confirm which strict template options actually ran. Serve the correct browser output or SSR entry, test the deployment base path and revisit a lazy route through a hard reload. Record initial and lazy bundle sizes from the build when comparing a performance change.

See [Angular build targets](https://angular.dev/tools/cli/build), [signals](https://angular.dev/guide/signals), [template control flow](https://angular.dev/guide/templates/control-flow) and [route guards](https://angular.dev/guide/routing/route-guards).
