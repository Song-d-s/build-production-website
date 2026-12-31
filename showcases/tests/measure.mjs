import { once } from 'node:events'
import { auditQuality } from '../../skills/build-production-website/scripts/audit-quality.mjs'
import { serve, base } from '../preview.mjs'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
const preview = serve()
await once(preview, 'listening')
try {
  for (const [name, ready, label] of [
    ['studio', '.total button:enabled', 'Reserve a seat'],
    ['objects', '.filters button', 'Search objects'],
    ['desk', '.primary', 'New project'],
  ]) {
    const route = base + name + '/'
    const revision = createHash('sha256')
      .update(readFileSync('dist' + route + 'index.html'))
      .digest('hex')
      .slice(0, 16)
    const result = await auditQuality({
      origin: 'http://127.0.0.1:' + preview.address().port,
      route,
      width: 390,
      revision,
      ready,
      interact: async ({ page }) => {
        if (name === 'objects') {
          // Filter changes navigate to a shareable URL. Measure focus on the same document.
          await page.getByRole('searchbox').click()
          await page.locator('input[type=search]:focus').waitFor()
          return
        }
        await page.getByRole('button', { name: label, exact: true }).click()
        await page.locator('dialog[open]').waitFor()
      },
    })
    console.log(
      JSON.stringify({
        name,
        revision,
        vitals: result.vitals,
        checks: result.checks,
        status: result.status,
        issues: result.issues,
      }),
    )
    if (result.status !== 'passed') process.exitCode = 1
  }
} finally {
  preview.close()
}
