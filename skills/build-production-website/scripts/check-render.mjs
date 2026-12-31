#!/usr/bin/env node
import { parseArgs } from 'node:util'
import { realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromiumDriver, localOrigin, validateRoute } from './check-site.mjs'

const help = [
  'Usage: node check-render.mjs http://127.0.0.1:4173 /products --selector "main h1" --mode html',
  'Use --mode html when the chosen content must exist without JS, or --mode client when JS is required.',
  'Optional: --text "Products" (exact normalized text), --ready "main[data-ready]" (after JS), --width 390',
  'Use an isolated local preview with synthetic data. This check does not interact with controls or certify hydration.',
].join('\n')
const normalize = (s) => s.replace(/\s+/g, ' ').trim()

async function observe(browser, options, enabled) {
  const context = await browser.newContext({
    javaScriptEnabled: enabled,
    serviceWorkers: 'block',
    viewport: { width: options.width, height: 900 },
    reducedMotion: 'reduce',
  })
  const issues = new Set()
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  let status = null,
    visible = false,
    content = '',
    count = 0
  try {
    page.on('pageerror', () => issues.add('uncaught-error'))
    page.on('console', (msg) => {
      if (msg.type() === 'error') issues.add('console-error')
      if (
        ['warning', 'error'].includes(msg.type()) &&
        /hydrat(?:e|ing|ion)|server.rendered.*mismatch|NG05\d\d/i.test(msg.text())
      )
        issues.add('possible-hydration-mismatch')
    })
    await page.route('**/*', (handler) => {
      const req = handler.request()
      if (
        req.isNavigationRequest() &&
        req.frame() === page.mainFrame() &&
        new URL(req.url()).origin !== options.origin
      ) {
        issues.add('unexpected-origin')
        return handler.abort()
      }
      return handler.continue()
    })
    const response = await page.goto(options.origin + options.route)
    status = response?.status() ?? null
    if (!response?.ok()) issues.add('bad-response')
    const matches = page.locator(options.selector)
    if (enabled) {
      if (options.ready) await page.locator(options.ready).first().waitFor({ state: 'visible' })
      await matches.first().waitFor({ state: 'visible' })
    }
    const actual = new URL(page.url())
    if (
      actual.origin !== options.origin ||
      actual.pathname.replace(/\/$/, '') !==
        new URL(options.route, options.origin).pathname.replace(/\/$/, '') ||
      actual.search ||
      actual.hash
    )
      issues.add('unexpected-destination')
    count = await matches.count()
    if (count === 1 && (await matches.isVisible())) {
      content = normalize(await matches.innerText())
      visible = Boolean(content)
    }
    if (enabled || options.mode === 'html') {
      if (count > 1) issues.add('ambiguous-selector')
      if (!visible) issues.add('missing-visible-text')
      else if (options.text && content !== normalize(options.text)) issues.add('unexpected-text')
    }
  } catch (e) {
    issues.add(e.name === 'TimeoutError' ? 'readiness-timeout' : 'incomplete-inspection')
  } finally {
    await context.close()
  }
  return { status, visible, count, content, issues: [...issues] }
}

export async function inspectRender(browser, config) {
  const origin = localOrigin(config.origin)
  const options = { ...config, origin: origin.origin, width: Number(config.width ?? 390) }
  validateRoute(options.route, origin)
  if (!['html', 'client'].includes(options.mode)) throw Error('Set --mode html or --mode client.')
  if (!options.selector?.trim()) throw Error('Supply a selector for one element with stable text.')
  if (!Number.isInteger(options.width) || options.width < 240 || options.width > 4096)
    throw Error('Width must be between 240 and 4096.')
  const before = await observe(browser, options, false)
  const after = await observe(browser, options, true)
  const changed = before.visible && after.visible ? before.content !== after.content : null
  const failed =
    before.issues.length > 0 ||
    after.issues.length > 0 ||
    (options.mode === 'html' && changed === true)
  // Do not include the underlying text, request headers, HTML or console messages.
  const summary = ({ status, visible, count, issues }) => ({ status, visible, count, issues })
  return {
    scope: 'rendered-text',
    route: options.route,
    width: options.width,
    mode: options.mode,
    withoutJavaScript: summary(before),
    withJavaScript: summary(after),
    changed,
    status: failed ? 'failed' : 'passed',
  }
}
async function main() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      selector: { type: 'string' },
      ready: { type: 'string' },
      mode: { type: 'string' },
      width: { type: 'string' },
      text: { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  if (values.help) return console.log(help)
  if (positionals.length !== 2) throw Error(help)
  const [origin, route] = positionals
  validateRoute(route, localOrigin(origin))
  const browser = await chromiumDriver().launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  })
  try {
    const result = await inspectRender(browser, { ...values, origin, route })
    console.log(JSON.stringify(result, null, 2))
    process.exitCode = result.status === 'passed' ? 0 : 1
  } finally {
    await browser.close()
  }
}
if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  main().catch((e) => {
    console.error(e.message.split('\n')[0])
    process.exitCode = 2
  })
}
