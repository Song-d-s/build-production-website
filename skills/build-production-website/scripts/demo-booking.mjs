#!/usr/bin/env node
// Demonstrate how a passing screen can hide a missing transaction.
// Only the disposable loopback server below receives fixture submissions.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { runJourneys } from './check-journeys.mjs'
import { chromiumDriver, inspectPage } from './check-site.mjs'

function fixture() {
  const state = { cosmetic: false, failNext: false, records: 0 }
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    if (req.method === 'POST' && req.url === '/reserve') {
      if (state.failNext) {
        state.failNext = false
        return res.writeHead(503).end()
      }
      if (!state.cosmetic) state.records++
      return res.writeHead(201).end()
    }
    if (req.method !== 'GET' || req.url !== '/') return res.writeHead(404).end()
    const status = state.records ? 'Confirmed' : 'Available'
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    res.end(
      '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<link rel="icon" href="data:,"><title>Evening class</title></head>' +
        '<body><main><h1>Evening class</h1><button>Reserve</button><p role="status">' +
        status +
        '</p></main>' +
        '<script>const btn=document.querySelector("button"); btn.onclick=async()=>{btn.disabled=true;' +
        'const res=await fetch("/reserve",{method:"POST"});' +
        'document.querySelector("[role=status]").textContent=res.ok?"Confirmed":"Retry";' +
        'btn.disabled=false}</script></body></html>',
    )
  })
  return { state, server }
}

async function demo() {
  const { state, server } = fixture()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const origin = 'http://127.0.0.1:' + server.address().port
  const observations = []
  const expected = { message: 'Confirmed', records: 1, afterReload: 'Confirmed' }
  const plan = [
    {
      id: 'reserve',
      route: '/',
      success: expected,
      recovery: { first: 'Retry', beforeRetry: 0, ...expected },
    },
  ]
  async function reserve(page, retry) {
    // Reset each scenario, then use the real page and an independent service observation.
    state.records = 0
    state.failNext = retry
    await page.reload()
    const button = page.getByRole('button', { name: 'Reserve' })
    const status = page.getByRole('status')
    const observed = {}
    if (retry) {
      await button.click()
      await page.getByText('Retry', { exact: true }).waitFor()
      observed.first = await status.innerText()
      observed.beforeRetry = state.records
    }
    await button.click()
    await page.getByText('Confirmed', { exact: true }).waitFor()
    observed.message = await status.innerText()
    observed.records = state.records
    await page.reload()
    observed.afterReload = await status.innerText()
    observations.push(observed)
    return observed
  }
  const tests = {
    reserve: {
      success: ({ page }) => reserve(page, false),
      recovery: ({ page }) => reserve(page, true),
    },
  }
  const examples = []
  try {
    const pending = await runJourneys({ origin, plan, revision: 'demo-no-tests' })
    if (pending.blocked !== 2 || pending.status !== 'blocked')
      throw Error('Missing tests must block the journey.')
    for (const cosmetic of [true, false]) {
      state.cosmetic = cosmetic
      state.records = 0
      const revision = cosmetic ? 'cosmetic' : 'working'
      const browser = await chromiumDriver().launch({
        executablePath: process.env.CHROMIUM_PATH || undefined,
      })
      let issues
      try {
        const page = await browser.newPage({ viewport: { width: 390, height: 900 } })
        await page.goto(origin)
        issues = await inspectPage(page)
        if (issues.length) throw Error('Unexpected page issue in ' + revision)
      } finally {
        await browser.close()
      }
      const result = await runJourneys({ origin, plan, tests, revision })
      if (cosmetic) {
        if (
          result.failed !== 2 ||
          !result.results.every(
            (r) => r.mismatches?.includes('records') && r.mismatches.includes('afterReload'),
          )
        ) {
          throw Error('Expected both false confirmations to fail on state and reload.')
        }
      } else if (result.passed !== 2) throw Error('Working success and retry must both pass.')
      examples.push({
        fixture: revision,
        initialPageIssues: issues,
        observations: observations.splice(0),
        result,
      })
    }
    console.log(
      JSON.stringify(
        { demo: 'Local booking with in-memory records', withoutTests: pending.status, examples },
        null,
        2,
      ),
    )
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

demo().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
