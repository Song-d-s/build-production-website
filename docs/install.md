# Installation and updates

## Choose a scope

The portable unit is the full [build-production-website folder](../skills/build-production-website/SKILL.md), including its scripts, references, assets, metadata and license. For project-local Codex use, open a terminal at the root of this distribution with Node.js 24 available.

```sh
node tools/install.mjs ../my-site
```

Replace `../my-site` with an existing site directory. Quote paths containing spaces. The installer creates missing parent directories and copies the skill into `.agents/skills/build-production-website`. It does not install packages, modify site manifests or contact a network service. A pre-existing destination stops the operation. The command works from PowerShell as well.

For a manual install, copy the same folder to the workspace location supported by your agent. Check the [Agent Skills format](https://agentskills.io/specification) and [Codex discovery rules](https://developers.openai.com/codex/skills/). Avoid duplicate installations with the same name. Agent discovery and support for command execution vary.

## Smoke test

Open the site in your agent. Start a new session if the picker has cached the previous list. Mention `$build-production-website` and describe the intended site and primary visitor task. For a deployment rehearsal, request a local preview and a list of remaining launch blockers. Check that the agent can read the bundled references and report actual test outcomes.

To check the installation from the project root without launching an agent, run the read-only stack inspector.

```sh
node .agents/skills/build-production-website/scripts/inspect-stack.mjs .
```

## Browser checks

The guidance and stack inspector work without the distribution's test dependencies. The executable browser checks require a trusted Node workspace with Playwright and Chromium. To keep dependencies out of the site, use this distribution as that workspace. Run once from its root.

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

Compare your installed directory with the new release. Preserve local changes and move the existing copy outside the agent's discovery paths. Install the new version, then rerun the inspector and the site's tests. To roll back, restore the previous copy after moving aside the new one. To remove the skill, remove only its installed directory. Leave sibling skills and site files intact.
