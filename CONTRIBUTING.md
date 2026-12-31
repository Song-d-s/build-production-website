# Contributing

Start with a small example of a website behavior that the skill misses. Include what the visitor tried, what should have changed and what you observed independently. Use invented content. For vulnerabilities, follow the [private reporting guidance](SECURITY.md).

## Local workflow

1. Follow the [browser setup](docs/install.md#browser-checks) with Node.js 24. Keep the npm lockfile.
2. Edit the smallest relevant file. Keep the main instructions concise and put framework details in the matching reference. Add a reproducer before changing a checker.
3. Run `npm run check` and the affected test command. Run `npm test` before submitting. For changes to timings, accessibility or the examples, also run `npm run audit:examples` and inspect the report.
4. Explain the original result, fix and new observation. Include skipped checks and any environmental limitations. For visual changes, check narrow and wide layouts, zoom, keyboard focus and reduced motion.

## Review criteria

- Keep framework and language choices under the user's control.
- A page load does not prove a transaction. Verify the result independently and include recovery.
- Keep dependencies for the examples and tests separate from the installed skill. Resolve optional project tools from a trusted workspace.
- Avoid em dashes in new content and source. Preserve original records supplied by users.
- Exclude generated output, credentials, private paths and real visitor records. Use relative links inside the repository.
- Changes to the portable skill should work with only its directory copied into the target. Treat the examples as demonstrations.

By submitting a contribution, you agree that your contribution is available under the [MIT license](LICENSE).
