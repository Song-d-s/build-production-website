# Release notes

## Unreleased

- Find the [skill on skills.sh](https://skills.sh/imdyusuf/build-production-website/build-production-website) and [preview the repository from the CLI](docs/install.md#find-the-skill-on-skillssh) before installing.
- Verify contact forms with isolated receipt counts and keep submissions out of agent instructions and reports. Separate website release permission from infrastructure access.
- Choose Codex, Claude Code or Cursor in the [installation guide](docs/install.md) or on the [website](https://imdyusuf.github.io/build-production-website/#install).
- Install a reviewed checkout with `node tools/install.mjs "../my-site" --agent claude-code`. The original command still defaults to Codex.
- Run `npm run test:agents` to verify both installers in temporary projects and check that existing copies are preserved.

## 0.1.0-rc.1

First release candidate for the Build Production Website agent skill.

- Turn a JavaScript or TypeScript brief into a site with route, interaction and release checks.
- Detect framework and workspace signals, then load only the guidance needed by the target.
- Verify a browser action against a separate record and exercise recovery after failure.
- Inspect rendering with JavaScript off and on, review responsive states and audit accessibility before and after interaction.
- Evaluate client budgets and reconcile release evidence against a specific build.
- Try two local projects, a false-confirmation experiment and a race for one seat.

See the [installation instructions](docs/install.md) and [benchmark protocol](docs/benchmarks.md). The initial scope is local Chromium verification. The examples use synthetic data. Publication, live integrations and real-user measurements remain outside the test suite.
