# Build Production Website

[Website](https://imdyusuf.github.io/build-production-website/) · [Try the demo](https://imdyusuf.github.io/build-production-website/#demo) · [Showcases](showcases/README.md) · [Installation guide](docs/install.md) · [Benchmarks](docs/benchmarks.md) · [Contribute](CONTRIBUTING.md) · [Release notes](CHANGELOG.md)

An open-source agent skill that takes a JavaScript or TypeScript site from a brief to a tested build. It checks whether each critical action worked and whether the visitor can recover from a failure.

## Install the skill

Run this in your project folder with Node.js 24, npm and Git.

```sh
npx skills add imdyusuf/build-production-website --skill build-production-website -a codex
```

Start a new Codex session in that folder and try this prompt.

> Use $build-production-website to build a print workshop site in TypeScript. Show the schedule without JavaScript. Let visitors reserve a seat, recover if the class fills up and find their confirmation after refresh. Test mobile and keyboard use. Show me what still blocks launch. Do not publish.

See the [installation guide](docs/install.md) for the pinned release, other agents and browser test setup.

## Did the booking stick?

<a href="https://imdyusuf.github.io/build-production-website/#demo">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/booking-proof.svg">
    <img src="docs/booking-demo.gif" alt="After a failed save and retry, both pages say Confirmed. Only the page with a saved record keeps the booking after reload." width="1200">
  </picture>
</a>

[Try the interactive demo](https://imdyusuf.github.io/build-production-website/#demo) or [view the static comparison](docs/booking-proof.svg). The demo uses temporary storage in your tab. The test below checks a record on a local server.

## Built with the skill

| [Alba Studio](https://imdyusuf.github.io/build-production-website/showcases/studio/) | [Form Archive](https://imdyusuf.github.io/build-production-website/showcases/objects/) | [Cadence](https://imdyusuf.github.io/build-production-website/showcases/desk/) |
| --- | --- | --- |
| [![Pottery workshop booking](showcases/screens/studio.webp)](https://imdyusuf.github.io/build-production-website/showcases/studio/) | [![Six design objects](showcases/screens/objects.webp)](https://imdyusuf.github.io/build-production-website/showcases/objects/) | [![Project budget dashboard](showcases/screens/desk.webp)](https://imdyusuf.github.io/build-production-website/showcases/desk/) |
| Next.js + TypeScript | Astro + TypeScript | React + TypeScript |
| Reserve and cancel a seat | Share a filtered collection | Add a project and update the charts |

The public demos use fictional data and browser storage. The [showcase guide](showcases/README.md) includes the briefs, source, phone views and a local server for testing competing bookings and team permissions.

## Run the server test locally

To reproduce the test, run these commands from a clone of this repository with Node.js 24 and npm. The test starts two temporary booking sites. One changes a label and the other saves a reservation.

```sh
npm ci --ignore-scripts
npx playwright install chromium
npm run proof
```

Look for `cosmetic` with two failed scenarios and `working` with two passed scenarios. The command exits successfully only when it detects the false confirmation, accepts the real one and blocks missing tests. No external service or account is needed for the demo.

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
