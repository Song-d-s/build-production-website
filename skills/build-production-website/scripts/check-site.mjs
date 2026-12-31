#!/usr/bin/env node
import { createRequire } from 'node:module'
import { realpathSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { inspectVisual, writeReview } from './visual-review.mjs'
import { banned } from './check-copy.mjs'

const usage = [
  'Usage: node check-site.mjs http://127.0.0.1:4173 / /work /contact',
  'Options: --visual  --screenshots NEW_FOLDER  --ready CSS_SELECTOR  --widths 320,390,768,1440',
  'Single route: --destination /expected-path --heading "Expected page heading"',
  'Use only local, public, non-mutating pages with synthetic data. Requires Playwright and Chromium.',
  'Install Playwright in the project or its test workspace. CHROMIUM_PATH overrides the browser binary.',
].join('\n')

function config() {
  const {
    values,
    positionals: [origin, ...paths],
  } = parseArgs({
    allowPositionals: true,
    options: {
      help: { type: 'boolean' },
      visual: { type: 'boolean' },
      screenshots: { type: 'string' },
      destination: { type: 'string' },
      heading: { type: 'string' },
      ready: { type: 'string' },
      widths: { type: 'string', default: '320,390,768,1440' },
    },
  })
  if (values.help) return
  if (!origin) throw Error(usage)
  const url = localOrigin(origin)
  const routes = paths.length ? paths : ['/']
  for (const route of routes) validateRoute(route, url)
  if ((values.destination || values.heading) && routes.length !== 1)
    throw Error('Use one route with --destination or --heading.')
  if (values.destination) {
    const target = new URL(values.destination, url)
    if (
      target.origin !== url.origin ||
      !values.destination.startsWith('/') ||
      values.destination.startsWith('//') ||
      target.username ||
      target.password ||
      values.destination.includes(String.fromCharCode(92))
    ) {
      throw Error('Use a same-origin path with --destination.')
    }
  }
  const widths = [...new Set(values.widths.split(',').map(Number))]
  if (widths.length > 12 || widths.some((n) => !Number.isInteger(n) || n < 240 || n > 4096)) {
    throw Error('Supply up to 12 widths between 240 and 4096.')
  }
  return { ...values, origin: url.origin, routes, widths }
}

export function localOrigin(origin) {
  const url = new URL(origin)
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    url.href !== url.origin + '/'
  ) {
    throw Error('Use a loopback origin, followed by separate route paths.')
  }
  return url
}

export function validateRoute(route, url) {
  if (typeof route !== 'string') throw Error('Expected a path.')
  if (
    route.match(banned) ||
    !route.startsWith('/') ||
    route.startsWith('//') ||
    /[\\?#\s]/.test(route) ||
    new URL(route, url).origin !== url.origin
  )
    throw Error('Pass paths such as /work without fragments or queries.')
}

export function chromiumDriver() {
  const require = createRequire(join(process.cwd(), 'package.json'))
  for (const name of ['playwright', '@playwright/test']) {
    let path
    try {
      path = require.resolve(name)
    } catch {
      continue
    }
    return require(path).chromium
  }
  throw Error(
    'Playwright unavailable from this directory. Run from the project or its test workspace.',
  )
}

// Reuse after interactions in route-specific Playwright tests.
export async function inspectPage(page) {
  const issues = await page.evaluate((source) => {
    const problems = []
    const d = document
    if (!d.title.trim()) problems.push('Missing title')
    if (!d.documentElement.lang.trim()) problems.push('Missing document language')
    if (!d.querySelector('meta[name="viewport" i]')?.content.includes('device-width'))
      problems.push('Check viewport metadata')
    if (d.documentElement.scrollWidth > d.documentElement.clientWidth + 1)
      problems.push('Horizontal page overflow')
    if (d.querySelector('img:not([alt])')) problems.push('Image missing alt attribute')
    for (const img of d.images) {
      const active = img.getClientRects().length > 0
      const candidate = img.currentSrc || img.getAttribute('src')?.trim() || img.srcset.trim()
      if (!candidate && !img.closest('picture')?.querySelector('source[srcset]')) {
        problems.push('Image has no usable source')
      } else if (img.complete && img.naturalWidth === 0 && (active || img.currentSrc)) {
        problems.push('Broken image')
      } else if (active && (!img.complete || !img.currentSrc)) {
        problems.push('Image loading unverified')
      }
    }
    const ids = [...d.querySelectorAll('[id]')].map((n) => n.id).filter(Boolean)
    if (new Set(ids).size !== ids.length) problems.push('Duplicate ID')
    for (const a of d.querySelectorAll('a[href]')) {
      const raw = a.getAttribute('href').trim()
      if (!raw || raw === '#' || /^javascript:/i.test(raw)) problems.push('Placeholder link')
      if (raw.startsWith('#') && raw.length > 1 && !raw.startsWith('#/') && raw !== '#top') {
        try {
          const id = decodeURIComponent(raw.slice(1))
          if (!d.getElementById(id) && !d.getElementsByName(id).length)
            problems.push('Missing fragment target')
        } catch {
          problems.push('Invalid fragment')
        }
      }
    }
    const forbidden = new RegExp(source, 'i')
    const visit = (root) => {
      // Text nodes, accessible labels, metadata and generated CSS can differ from static source.
      if (forbidden.test(root === d ? d.body.innerText : root.textContent)) return true
      for (const el of root.querySelectorAll('*')) {
        if ([...el.attributes].some((a) => forbidden.test(a.value))) return true
        if (el.shadowRoot && visit(el.shadowRoot)) return true
        if (el.matches('input,textarea,button,option') && forbidden.test(el.value)) return true
        if (el.matches('script,style,noscript')) continue
        if ([...el.childNodes].some((n) => n.nodeType === 3 && forbidden.test(n.nodeValue)))
          return true
        for (const pseudo of ['::before', '::after', '::marker']) {
          if (forbidden.test(getComputedStyle(el, pseudo).content)) return true
        }
      }
      return false
    }
    if (visit(d)) problems.push('Em dash found in rendered page')
    return [...new Set(problems)]
  }, banned.source)
  if ((await page.getByRole('main').count()) !== 1)
    issues.push('Expected one exposed main landmark')
  if ((await page.getByRole('heading', { level: 1, name: /\S/ }).count()) === 0)
    issues.push('Missing named primary heading')
  for (const role of [
    'button',
    'link',
    'textbox',
    'combobox',
    'checkbox',
    'radio',
    'searchbox',
    'spinbutton',
  ]) {
    if (await page.getByRole(role, { name: '', exact: true }).count())
      issues.push('Unnamed ' + role)
  }
  return issues
}

async function check(browser, options, route, index, width) {
  let visual
  const captures = {}
  const issues = new Set()
  const context = await browser.newContext({
    viewport: { width, height: width < 700 ? 844 : 960 },
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame() && !frame.url().startsWith(options.origin + '/')) {
        issues.add('Left the local preview')
      }
    })
    page.on('pageerror', () => issues.add('Uncaught browser exception'))
    page.on('console', (msg) => {
      if (msg.type() === 'error') issues.add('Browser console error')
    })
    page.on('response', (r) => {
      if (r.status() >= 400 && new URL(r.url()).origin === options.origin) {
        issues.add('HTTP ' + r.status() + ' on local ' + r.request().resourceType())
      }
    })
    page.on('requestfailed', (request) => {
      if (
        request.failure()?.errorText !== 'net::ERR_ABORTED' &&
        request.url().startsWith(options.origin + '/')
      ) {
        issues.add('Local ' + request.resourceType() + ' request failed')
      }
    })
    await page.route('**/*', (handler) => {
      const req = handler.request()
      if (
        req.isNavigationRequest() &&
        req.frame() === page.mainFrame() &&
        new URL(req.url()).origin !== options.origin
      ) {
        issues.add('External navigation blocked')
        return handler.abort()
      }
      return handler.continue()
    })
    const response = await page.goto(options.origin + route, { waitUntil: 'load' })
    if (!page.url().startsWith(options.origin + '/')) throw Error('Unexpected origin')
    if (!response || !response.ok()) issues.add('Route did not return a successful response')
    const expected = new URL(options.destination || route, options.origin)
    const checkDestination = () => {
      const actual = new URL(page.url())
      const path = (u) => u.pathname.replace(/\/$/, '')
      if (
        actual.origin !== expected.origin ||
        path(actual) !== path(expected) ||
        actual.search !== expected.search ||
        actual.hash !== expected.hash
      ) {
        issues.add('Unexpected route redirect')
      }
    }
    if (options.ready) await page.locator(options.ready).first().waitFor({ state: 'visible' })
    await page.evaluate(async () => {
      await Promise.race([
        document.fonts.ready.then(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
        ),
        new Promise((_, reject) =>
          setTimeout(() => reject(Error('Fonts or animation frames timed out')), 10000),
        ),
      ])
    })
    checkDestination()
    if (options.heading) {
      const heading = page.getByRole('heading', { level: 1, name: options.heading, exact: true })
      if (!(await heading.first().isVisible())) issues.add('Expected heading missing')
    }
    // Ask native lazy images to load in this disposable context before inspection.
    const imagesReady = await page.evaluate(async () => {
      const pending = [...document.images].filter((i) => i.getClientRects().length && !i.complete)
      if (!pending.length) return true
      for (const img of pending) if (img.loading === 'lazy') img.loading = 'eager'
      return Promise.race([
        Promise.allSettled(pending.map((i) => i.decode())).then(() => true),
        new Promise((resolve) => setTimeout(() => resolve(false), 4500)),
      ])
    })
    if (!imagesReady) issues.add('Image loading unverified')
    if (options.visual) {
      visual = await inspectVisual(page)
      for (const f of visual.findings) {
        if (f.level === 'blocker') issues.add(f.code + ' at ' + f.target)
      }
    }
    if (options.screenshots && page.url().startsWith(options.origin + '/')) {
      const base = 'page-' + (index + 1) + '-' + width
      if (options.visual) {
        await page.screenshot({
          path: join(options.screenshots, base + '-first.png'),
          animations: 'disabled',
        })
        captures.screen = base + '-first.png'
      }
      await page.screenshot({
        path: join(options.screenshots, base + '.png'),
        fullPage: true,
        animations: 'disabled',
      })
      captures.full = base + '.png'
    }
    for (const issue of await inspectPage(page)) issues.add(issue)
    checkDestination()
  } catch (error) {
    issues.add('Inspection failed (' + error.name + '). Check local route and readiness selector.')
  } finally {
    await context.close()
  }
  return {
    route,
    width,
    issues: [...issues],
    visual,
    captures: options.screenshots ? captures : undefined,
  }
}

async function run() {
  const options = config()
  if (!options) return console.log(usage)
  const chromium = chromiumDriver()
  if (options.screenshots) await mkdir(resolve(options.screenshots), { mode: 0o700 })
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
  const results = []
  try {
    for (const [index, route] of options.routes.entries()) {
      for (const width of options.widths)
        results.push(await check(browser, options, route, index, width))
    }
  } finally {
    await browser.close()
  }
  if (options.visual && options.screenshots) await writeReview(options.screenshots, results)
  const failed = results.filter((r) => r.issues.length).length
  console.log(
    JSON.stringify(
      { scope: 'page-load', journeys: 'unverified', checks: results.length, failed, results },
      null,
      2,
    ),
  )
  process.exitCode = failed ? 1 : 0
}

if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  run().catch((error) => {
    console.error(error.message.split('\n')[0] || usage)
    process.exitCode = 2
  })
}
