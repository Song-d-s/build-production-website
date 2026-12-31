# Installation and updates

## Quick install for Codex

Open a terminal in the project where you want to use the skill. With Node.js 24, npm and Git available, run this command and review any installation prompts.

```sh
npx skills add imdyusuf/build-production-website --skill build-production-website -a codex
```

This uses the [skills CLI](https://github.com/vercel-labs/skills) to install the current version from the default branch into `.agents/skills/build-production-website/`. It also writes `skills-lock.json` in your project. Start a fresh Codex session and mention `$build-production-website`.

The quick install includes the skill and its scripts. For the example sites and the full test suite, [set up the browser checks](#browser-checks).

## Choose a scope

### Install the tagged release without the CLI

To pin the first release candidate, start in the parent folder of your site. Use this method instead of a second installation in the same project. The included installer uses Node.js 24 and requires no npm packages.

```sh
git clone --branch v0.1.0-rc.1 https://github.com/imdyusuf/build-production-website.git
cd build-production-website
node tools/install.mjs "../my-site"
```

Replace `../my-site` with an existing site directory. Quote paths containing spaces. The installer creates missing parent directories and copies the skill into `.agents/skills/build-production-website`. It does not install packages, modify site manifests or contact a network service. A pre-existing destination stops the operation. The command works from PowerShell as well.

### Other agents

For a manual install, copy the entire [skill folder](../skills/build-production-website/SKILL.md), including scripts, references, assets, metadata and license, to the location supported by your agent. Check the [Agent Skills format](https://agentskills.io/specification) and [Codex discovery rules](https://developers.openai.com/codex/skills/). Avoid duplicate installations with the same name. Agent discovery and support for command execution vary.

## Smoke test

Open the site in your agent. Start a new session if the picker has cached the previous list. Mention `$build-production-website` and describe the intended site and primary visitor task. For a deployment rehearsal, request a local preview and a list of remaining launch blockers. Check that the agent can read the bundled references and report actual test outcomes.

To check the installation from the project root without launching an agent, run the read-only stack inspector.

```sh
node .agents/skills/build-production-website/scripts/inspect-stack.mjs .
```

## Browser checks

The guidance and stack inspector work without the distribution's test dependencies. The executable browser checks require a trusted Node workspace with Playwright and Chromium. To keep the test dependencies out of your site, use a separate checkout. If you used the quick install, run these commands outside your site first.

```sh
git clone https://github.com/imdyusuf/build-production-website.git
cd build-production-website
```

From the repository root, run the following once.

```sh
npm ci --ignore-scripts
npx playwright install chromium
```

On Linux runners that need browser system packages, use the documented [Playwright CI setup](https://playwright.dev/docs/ci-intro) with appropriate permissions. For an existing compatible browser, set `CHROMIUM_PATH` to its executable instead of downloading another copy. Browser versions can change results.

Start the site's production preview on a loopback port. From the distribution, replace the example origin and paths with actual local routes.

```sh
node skills/build-production-website/scripts/check-site.mjs http://127.0.0.1:4173 / --visual
node skills/build-production-website/scripts/check-render.mjs http://127.0.0.1:4173 / --selector "main h1" --mode html
```

Adapt [journey tests](../skills/build-production-website/references/journeys.md) and [quality budgets](../skills/build-production-website/references/quality.md) to your project. Review executable modules before running them. Keep credentials, external integrations and customer records out of local fixtures.

## Change versions or remove

For a CLI installation, run `npx skills check` in the project to inspect updates. Use `npx skills remove build-production-website -a codex` to remove this project installation and update the lockfile. Review local changes before removing or updating a skill.

For manual installations, use the steps below.

Compare your installed directory with the new release. Preserve local changes and move the existing copy outside the agent's discovery paths. Install the new version, then rerun the inspector and the site's tests. To roll back, restore the previous copy after moving aside the new one. To remove the skill, remove only its installed directory. Leave sibling skills and site files intact.
