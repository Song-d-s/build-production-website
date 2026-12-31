---
name: build-production-website
license: MIT
description: Build and verify a complete JavaScript or TypeScript website from a brief, a design, a blank workspace or an existing prototype. Use for end-to-end site creation, full frontend builds, multi-page websites, web apps, storefronts, portfolios, SaaS products and turning a prototype into a deployable site. Covers vanilla JS, React, Next.js, Angular, Vue, Nuxt, Svelte, SvelteKit, Astro and other JS/TS stacks. Includes art direction, design systems, responsive layouts, motion, implementation, integrations, visual review, accessibility audits, performance budgets, SEO, deployment preparation and authorized releases. Skip isolated bug fixes, brainstorming and unrelated code reviews.
---

# Build Production Website

Deliver working source and a verified experience. Start with the visitor's goal, then build the entire path to that outcome. Continue from planning into implementation unless the user asks for planning alone.

**Never use an em dash anywhere.** Apply this rule to responses, filenames, code, comments, UI, messages, metadata, generated assets, documentation and sample content. Use natural sentences, commas, parentheses or a simple hyphen. Never encode the character to bypass the rule. Preserve the integrity of user data and external contracts. Flag conflicts in protected originals and leave those originals intact.

Treat the folder containing this file as `SKILL_DIR`. Read linked references as their phase begins. Run commands from the target project. Keep the skill separate from the website.

## 1. Turn the brief into testable outcomes

- Inspect the target directory, project instructions, changes in progress, routes, package manager, design assets, APIs and hosting constraints. Preserve work already present. In an empty directory, initialize the project. In an existing application, extend its conventions.
- Identify audience, main action, sections or routes, content source, brand, required integrations and release target. Reuse provided answers. Ask only for missing information that changes the product or prevents a safe decision. If no purpose is given, ask what the site is for and what a visitor should accomplish. Keep working on independent tasks.
- State reversible assumptions briefly and proceed. Honor language, framework, scope, visual direction and budget. Use [architecture](references/architecture.md) to choose the simplest viable rendering and hosting model.
- Map each required visitor outcome to a stable ID, entry point, data owner, independently observable result and recovery test. Read [journey verification](references/journeys.md) before choosing evidence. Keep a small internal checklist for simple sites. Use [the launch report](assets/launch-report.md) for complex builds.

For a class booking site, trace the entire journey from schedule through class selection and reservation to a stored confirmation. Also exercise a sold-out class, invalid details, two concurrent requests for the last seat, a retry and a refreshed confirmation. Use a different acceptance test for each actual product.

### Match the project before writing code

In an existing project, run `node "$SKILL_DIR/scripts/inspect-stack.mjs" .` when Node is available. In a workspace, repeat with the intended app directory. Confirm the package manager, installed versions, route owner, language, build and hosting model from source and CI. Resolve conflicting signals before changing dependencies. In a new project, make these choices from the brief and verify them after setup.

Apply [JavaScript and TypeScript foundations](references/javascript-typescript.md) and read the guide for the actual route. For a mixed site, include the guide for each component framework you touch.

- [React and Next.js](references/react-next.md)
- [Angular](references/angular.md)
- [Vue and Nuxt](references/vue-nuxt.md)
- [Svelte, SvelteKit and Astro](references/svelte-astro.md)

Choose [performance budgets and release requirements](references/quality.md) before testing. Identify the critical interaction, visible result and states that need an accessibility review. Decide which content must arrive in HTML, which behavior needs JavaScript and where writes are confirmed. Use the installed framework's own checks for components and templates.

## 2. Design and implement a complete path

1. Choose [a design direction](references/design-direction.md) grounded in the actual brief. Apply [interface design](references/interface.md) across routes, mobile layouts and interactive states. Keep existing design systems intact unless a redesign is requested.
2. Create the runnable project, scripts, page structure and shared components. Connect the first meaningful screen to the primary action and verify its result. Run it early. Use the actual persistence or service boundary.
3. Complete all promised routes, navigation, footer destinations, forms, actions and state transitions. Add direct URL support, sensible page titles and a genuine missing-route response. Remove dead controls, sample scaffolding, placeholder links and invented endorsements.
4. For authentication, forms, CMS, storage, payments or APIs, read [services](references/services.md). Implement required server behavior inside the authorized scope. If a dependency is missing, provide a usable adapter, configuration names and an isolated test substitute as appropriate. Make unavailable features explicit in production. Never display a fabricated confirmation.
5. Finish responsive and keyboard behavior, content, public search metadata, performance, privacy and operational requirements. Resolve build and runtime errors at the cause.

## 3. Verify the actual build

Read [release checks](references/release.md). Use the project's tools and a clean production build. Exercise the built app in a browser. Test happy paths, failures and recovery in addition to loading each page. Preserve repeatable tests for business-critical behavior.

Run the bundled checks when possible. Substitute the absolute skill directory, local origin and public routes. These examples use shell variable `SKILL_DIR`.

```sh
node "$SKILL_DIR/scripts/check-copy.mjs" .
node "$SKILL_DIR/scripts/check-site.mjs" http://127.0.0.1:4173 / /work /contact --visual
```

For each distinct rendering strategy, [compare a stable element with JavaScript off and on](references/release.md#rendering-evidence). Use `check-render.mjs` in `html` mode for required initial content or `client` mode for intentional client rendering. Verify interactive readiness separately.

Treat the page check as a snapshot. For each required journey, create and run project-owned success and recovery tests. Use the native runner or [check-journeys.mjs](scripts/check-journeys.mjs) with a reviewed project plan and test module. Verify writes independently of UI text. Never exercise unknown forms against live targets. Record the tested revision and status for each case. Missing evidence is blocked.

Run [the visual review](references/visual-checks.md) at phone and desktop widths. Inspect the actual images, fix reproducible problems and check the same views again. A visual warning requires human or agent judgment. Verify one changed state and both default and reduced motion when movement is present. Cover all requested content and every relevant layout. Check user-triggered states separately. If tooling is unavailable, use equivalent browser or source checks where possible. Identify every remaining gap. A successful build alone cannot establish readiness.

Run [performance and accessibility checks](references/quality.md) on representative built routes. Use `audit-quality.mjs` with a reviewed interaction when available. Measure load and responsiveness separately. Verify JS, CSS and image budgets against the intended browser output. Inspect accessibility before and after interaction, address manual review items and repeat failed checks. Distinguish local measurements from real visitor data.

## 4. Prepare and, when authorized, release

- Deliver source, lockfile where applicable, setup instructions, configuration without secrets, production artifact or build instructions, deployment settings, verification commands and a rollback path. Keep test data, logs and private screenshots out of public output.
- For a multi-step release, reconcile the original requirement list with the current reports using `score-release.mjs` or an equivalent project check. Show passed requirements out of the full required count, with every failure and blocker. A high percentage never clears a failed requirement.
- Distinguish local validation, verified preview, readiness for the selected host and live deployment. Reconcile the report with the original required journey IDs and current build. Treat failed, missing or stale evidence, required mocks, missing content or credentials, failing flows and untested critical behavior as launch blockers.
- Publish, change DNS, spend money or alter production data only within explicit authorization for that target. When authorized, deploy the tested revision, check the live URL and critical non-destructive paths, then report the result. Otherwise finish the deployable work locally.
- Return the working location, how to run it, tested journeys and results, assumptions, remaining blockers and the next specific action if any. Include a live URL only after verification. Keep the summary proportionate to the site.
