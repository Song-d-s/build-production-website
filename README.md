# Build Production Website

[**Website**](https://build-production-website.inwardessay2048.chatgpt.site) · [**Try the booking demo**](https://build-production-website.inwardessay2048.chatgpt.site/#demo) · [Install](docs/install.md) · [Benchmarks](docs/benchmarks.md) · [Contribute](CONTRIBUTING.md) · [Release notes](CHANGELOG.md)

An open-source agent skill that turns a brief into a working JavaScript or TypeScript website. It guides design, implementation, browser testing and release preparation. For each critical action, it checks the outcome and tests recovery after a failure.

[![Two pages display Confirmed. Only the one with a saved booking stays confirmed after a refresh.](docs/booking-proof.svg)](https://build-production-website.inwardessay2048.chatgpt.site/#demo)

**Try it without installing anything.** In the [interactive demo](https://build-production-website.inwardessay2048.chatgpt.site/#demo), select **Simulate a failed save**, book both seats, then retry and reload. Only the second confirmation survives. The demo uses temporary storage in your browser tab.

## Run the server test locally

From this checkout, use Node.js 24 and npm. The demo starts two temporary local booking flows. Both pass the initial page check. One changes a label, the other creates a reservation.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run proof
```

Look for `cosmetic` with two failed scenarios and `working` with two passed scenarios. The command exits successfully only when it detects the false confirmation, accepts the real one and blocks missing tests. No external service or account is needed for the demo.

## Install the skill

To use it in a Codex project, run the following from this checkout. Replace the last argument with an existing site directory. The installer uses only built-in Node modules.

```sh
node tools/install.mjs ../my-site
```

The installer copies the portable [skill directory](skills/build-production-website/SKILL.md) into `.agents/skills/build-production-website/` in your project. It refuses to replace existing files. For another compatible agent, copy the complete directory to its supported skills location. See [installation and updates](docs/install.md).

Open your site project and try this brief.

> Use $build-production-website to build a print workshop website in TypeScript. Show the schedule without JavaScript. Let visitors reserve a real seat, recover if someone else takes it and find their confirmation after refresh. Check mobile and keyboard use. Prepare a local build and tell me what still blocks launch. Do not publish.

The agent should identify who owns the reservation, build the complete flow, and check the saved record independently. If the service is missing, it should report that gap. Publishing needs explicit authorization.

## Run both examples

```sh
npm run demo
```

Open [Overprint Studio](http://127.0.0.1:4173/) or [Margin](http://127.0.0.1:4173/margin/) while the server is running. Change `PORT` if required.

| Example | What to try | What the automated tests verify |
| --- | --- | --- |
| [Overprint Studio](examples/press/index.html) · JavaScript | Select a time, book it, reload and cancel. Try the same seat in a second browser profile. | A failed request leaves no record. Two clients competing for the last seat get one success and one conflict. A repeated request creates no duplicate. |
| [Margin](examples/margin/app.ts) · TypeScript | Save a note, filter the list, reload and remove the note. | A rejected storage write gives a retry. The saved ID, filtered view and removal survive reload or navigation as applicable. |

These are local demonstrations. Reservations live in memory until the server restarts. Saved notes stay in the current browser profile and origin. The server binds to loopback only.

## Verify a build

| Command | Coverage |
| --- | --- |
| `npm run check` | Skill metadata, local links, syntax, copy rules, workflow settings and an isolated installation |
| `npm run benchmark` | Both sites at 390 and 1440 CSS pixels, four rendering comparisons, eight journey scenarios and a last-seat race |
| `npm run audit:examples` | The benchmark plus an interaction audit and three mobile Lighthouse loads per site |
| `npm test` | Package checks, 51 regression tests, the booking proof and the benchmark |

See [benchmark protocol](docs/benchmarks.md) for expected results and limitations. Browser checks run in a trusted test workspace. Use `CHROMIUM_PATH` to point to a compatible installed Chromium if necessary.

## Inside the skill

- **Project discovery.** Read the existing stack, package manager, routing and rendering choices. [Choose an architecture](skills/build-production-website/references/architecture.md) for a new build.
- **Frontend implementation.** Follow the [JavaScript and TypeScript guide](skills/build-production-website/references/javascript-typescript.md) and the relevant conventions for [React and Next.js](skills/build-production-website/references/react-next.md), [Angular](skills/build-production-website/references/angular.md), [Vue and Nuxt](skills/build-production-website/references/vue-nuxt.md), or [Svelte, SvelteKit and Astro](skills/build-production-website/references/svelte-astro.md).
- **Design and interaction.** Choose a [visual direction](skills/build-production-website/references/design-direction.md). Review [screens and states](skills/build-production-website/references/visual-checks.md) and [test visitor outcomes](skills/build-production-website/references/journeys.md).
- **Release evidence.** Evaluate [performance and accessibility](skills/build-production-website/references/quality.md). Use a [launch report](skills/build-production-website/assets/launch-report.md) to identify failed or missing checks for the current build.

The skill includes a project-wide writing convention that excludes em dashes. Keep original user records and external contracts intact.

## Contribute

A small failing example with a reproducible command is especially useful. Read [Contributing](CONTRIBUTING.md), [Security](SECURITY.md), the [MIT license](LICENSE) and the [release notes](CHANGELOG.md).
