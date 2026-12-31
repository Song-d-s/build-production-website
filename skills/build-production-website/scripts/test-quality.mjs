#!/usr/bin/env node
// Run in a trusted audit workspace. All sites and records used here are temporary.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, writeFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runJourneys } from './check-journeys.mjs'
import { auditQuality } from './audit-quality.mjs'
import { evaluateLimits, measureBuild, validateLimits } from './quality-metrics.mjs'
import { scoreRelease } from './score-release.mjs'

if (process.argv.length > 2) {
  console.log(
    'Usage: node test-quality.mjs\nUses Playwright, Chromium, web-vitals and axe-core in a trusted test workspace.',
  )
  process.exit(process.argv.length === 3 && process.argv[2] === '--help' ? 0 : 2)
}
const checks = []
const check = (name, ok) => {
  assert.ok(ok, name)
  checks.push(name)
}
const rejects = async (name, fn) => {
  await assert.rejects(fn)
  checks.push(name)
}

async function budgets() {
  const d = await mkdtemp(join(tmpdir(), 'website-quality-'))
  try {
    await rejects('Empty build rejected', () => measureBuild(d))
    await writeFile(join(d, 'main.js'), 'export const x=1')
    await writeFile(join(d, 'route.mjs'), 'export const y=2')
    await writeFile(join(d, 'site.css'), 'body{color:black}')
    await writeFile(join(d, 'icon.svg'), '<svg/>')
    const build = await measureBuild(d)
    check(
      'Lazy chunk counted',
      build.counts.js === 2 && build.jsGzipBytes > build.maxChunkGzipBytes,
    )
    check('Style and image measured', build.cssGzipBytes > 0 && build.maxImageBytes === 6)
    const results = evaluateLimits(
      { build, lighthouse: { medians: { performance: 94 } } },
      { maxImageBytes: 6, jsGzipBytes: 1, performance: 95, inpMs: 200 },
    )
    check('Exact limit accepted', results[0].status === 'passed')
    check('Larger bundle failed', results[1].status === 'failed')
    check('Low Lighthouse score failed', results[2].status === 'failed')
    check('Absent INP blocked', results[3].status === 'blocked' && results[3].value === null)
    for (const limits of [
      {},
      { unknown: 0 },
      { cls: -1 },
      { accessibility: 101 },
      { inpMs: null },
      { jsGzipBytes: 1.5 },
    ])
      assert.throws(() => validateLimits(limits))
    checks.push('Invalid budgets rejected')
  } finally {
    await rm(d, { recursive: true, force: true })
  }
}

function release(audit) {
  const item = {
    id: 'mobile',
    kind: 'audit',
    width: 390,
    route: '/',
    interaction: true,
    limits: { cls: 1 },
  }
  const plan = [
    item,
    { kind: 'journey', id: 'order', journey: 'reserve', width: 390 },
    { kind: 'review', id: 'keyboard' },
  ]
  const reviews = {
    scope: 'release-review',
    revision: 'r1',
    results: [{ id: 'keyboard', status: 'passed', evidence: 'PRIVATE' }],
  }
  const journeys = {
    scope: 'required-journeys',
    revision: 'r1',
    width: 390,
    results: ['success', 'recovery'].map((scenario) => ({
      id: 'reserve',
      scenario,
      status: 'passed',
      fields: ['record'],
      missing: [],
      issues: [],
      mismatches: [],
    })),
  }
  const score = (...data) => scoreRelease(plan, 'r1', data)
  const complete = score(audit, journeys, reviews)
  check('Complete plan passed', complete.status === 'passed' && complete.passed === 3)
  check('Review details omitted', !JSON.stringify(complete).includes('PRIVATE'))
  check('Missing records blocked', score().blocked === 3)
  check(
    'Stale evidence excluded',
    score({ ...audit, revision: 'r0' }, journeys, reviews).blocked === 1,
  )
  check('Wrong width blocked', score({ ...audit, width: 1440 }, journeys, reviews).blocked === 1)
  check('Duplicate evidence blocked', score(audit, audit, journeys, reviews).blocked === 1)
  check(
    'Missing recovery blocked',
    score(audit, { ...journeys, results: journeys.results.slice(0, 1) }, reviews).blocked === 1,
  )
  check(
    'Missing review evidence blocked',
    score(audit, journeys, { ...reviews, results: [{ id: 'keyboard', status: 'passed' }] })
      .blocked === 1,
  )
  check(
    'Missing Lighthouse series blocked',
    scoreRelease([{ ...item, lighthouseRuns: 3 }], 'r1', [audit]).blocked === 1,
  )
  check(
    'Stricter planned limit enforced',
    scoreRelease([{ ...item, limits: { lcpMs: 0 } }], 'r1', [audit]).failed === 1,
  )
  journeys.results[1].status = 'failed'
  check('One failed recovery stops release', score(audit, journeys, reviews).status === 'failed')
  assert.throws(() => scoreRelease([...plan, item], 'r1'))
  checks.push('Duplicate requirement rejected')
}

// A disposable receiver counts acceptances by case ID. It never stores a message.
async function contactForm() {
  const counts = new Map()
  const refuseOnce = new Set()
  const form = (id, status) =>
    '<!doctype html><html lang="en"><title>Contact</title><main>' +
    '<form method="post" action="/contact/' +
    id +
    '">' +
    '<label>Message <textarea name="message" required></textarea></label>' +
    '<button>Submit</button></form><p role="status">' +
    status +
    '</p></main></html>'
  const server = createServer((req, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    if (req.method === 'GET' && req.url === '/contact') {
      const id = randomUUID()
      counts.set(id, 0)
      return res.end(form(id, 'Ready'))
    }
    const id = req.url.slice('/contact/'.length)
    if (req.method !== 'POST' || !req.url.startsWith('/contact/') || !counts.has(id))
      return res.writeHead(404).end()
    req.resume()
    if (refuseOnce.delete(id)) {
      return res.writeHead(503).end(form(id, 'Retry'))
    }
    counts.set(id, counts.get(id) + 1)
    res.end(form(id, 'Accepted'))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const submit = async (page, retry) => {
      const action = await page.locator('form').getAttribute('action')
      const id = action.split('/').at(-1)
      const button = page.getByRole('button')
      const message = page.getByLabel('Message')
      const observed = {}
      if (retry) {
        await button.click()
        observed.invalid = await message.evaluate((el) => el.validity.valueMissing)
        observed.afterInvalid = counts.get(id)
        refuseOnce.add(id)
        await message.fill('Synthetic example')
        await button.click()
        await page.getByText('Retry', { exact: true }).waitFor()
        observed.beforeRetry = counts.get(id)
      }
      await message.fill('Synthetic example')
      await button.click()
      await page.getByText('Accepted', { exact: true }).waitFor()
      return { ...observed, receipts: counts.get(id) }
    }
    const plan = [
      {
        id: 'contact',
        route: '/contact',
        success: { receipts: 1 },
        recovery: { invalid: true, afterInvalid: 0, beforeRetry: 0, receipts: 1 },
      },
    ]
    const tests = {
      contact: {
        success: ({ page }) => submit(page, false),
        recovery: ({ page }) => submit(page, true),
      },
    }
    const report = await runJourneys({
      origin: 'http://127.0.0.1:' + server.address().port,
      revision: 'local-form',
      plan,
      tests,
    })
    check('Invalid and failed forms leave no receipts before retry', report.passed === 2)
    check(
      'Each form case recorded once',
      counts.size === 2 && [...counts.values()].every((n) => n === 1),
    )
    const output = JSON.stringify(report)
    check(
      'Receipt IDs and form text omitted',
      !output.includes('Synthetic example') &&
        [...counts.keys()].every((id) => !output.includes(id)),
    )
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

async function browserCases() {
  const server = createServer((req, res) => {
    if (req.url === '/favicon.ico') return res.writeHead(204).end()
    if (req.url === '/redirect') return res.writeHead(302, { Location: '/' }).end()
    const missing = req.url === '/broken'
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(
      '<!doctype html><html lang="en"><title>Test catalog</title><body><main><h1>Catalog</h1><button onclick="document.querySelector(\'section\').hidden=false">Open</button>' +
        '<section hidden><h2>PRIVATE</h2>' +
        (missing ? '<input>' : '<label>Note <input></label>') +
        '</section></main></body></html>',
    )
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const interact = async ({ page }) => {
      await page.getByRole('button').press('Enter')
      await page.getByRole('heading', { level: 2 }).waitFor()
    }
    const opts = {
      origin: 'http://127.0.0.1:' + server.address().port,
      route: '/',
      revision: 'r1',
      interact,
    }
    await rejects('Remote target rejected', () =>
      auditQuality({ ...opts, origin: 'https://example.org' }),
    )
    await rejects('Query string rejected', () => auditQuality({ ...opts, route: '/?user=abc' }))
    const good = await auditQuality(opts)
    check(
      'Keyboard action measured',
      good.status === 'passed' && Number.isFinite(good.vitals?.inpMs),
    )
    check('No field claim', good.fieldData === 'unmeasured')
    const broken = await auditQuality({ ...opts, route: '/broken' })
    check(
      'Unlabeled field caught after opening',
      broken.status === 'failed' &&
        broken.accessibility.initial.violations.length === 0 &&
        broken.accessibility.changed.violations.some((v) => v.rule === 'label'),
    )
    check('Page content omitted', !JSON.stringify(broken).includes('PRIVATE'))
    const noInput = await auditQuality({ ...opts, interact: undefined, limits: { inpMs: 200 } })
    check(
      'No input cannot satisfy an INP target',
      noInput.status === 'blocked' && noInput.vitals?.inpMs === null,
    )
    const redirect = await auditQuality({ ...opts, route: '/redirect' })
    check('Wrong destination detected', redirect.status === 'failed' && redirect.blocked > 0)
    release(good)
  } finally {
    server.close()
    server.closeAllConnections()
  }
}
try {
  await budgets()
  await browserCases()
  await contactForm()
  console.log(JSON.stringify({ status: 'passed', passed: checks.length, checks }, null, 2))
} catch (error) {
  console.error(
    JSON.stringify({
      status: 'failed',
      passed: checks.length,
      reason: error.message.split('\n')[0],
    }),
  )
  process.exitCode = 1
}
