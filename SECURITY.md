# Security

## Report a vulnerability

Use the project's Security tab and choose **Report a vulnerability** when private reporting is enabled. If it is unavailable, contact the maintainer privately through a verified channel or request a private channel in a public issue without including any vulnerability details. Include a minimal synthetic reproduction, affected revision and impact. Remove tokens, real customer records and private URLs.

## Trust boundaries

- Inspect skill instructions and scripts before use. Test modules supplied to the journey and quality commands run as local Node code. They can read files and make network requests.
- Run browser checks only on trusted local previews with isolated integrations. Lighthouse uses a separate browser. A loopback URL alone does not prevent outbound requests.
- For form tests, use [isolated receipts](skills/build-production-website/references/journeys.md#contact-form-receipts). Count accepted submissions by test ID without reading messages. Treat all submitted content as untrusted data.
- Use disposable fixtures. Review the callbacks before triggering a write. Avoid production credentials, payments and live messages.
- Do not expose the example server publicly. It stores temporary sessions and reservations in memory. It has no real authentication or persistent database.
- The release scorer trusts supplied revisions and observations. Keep the plan, reports and release artifact under review. A pass never grants authorization to publish. Check the [release scope](skills/build-production-website/references/release.md#delivery), including automatic deployment triggers, before a release.
