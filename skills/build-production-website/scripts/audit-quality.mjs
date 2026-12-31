#!/usr/bin/env node
import { realpathSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromiumDriver, localOrigin, validateRoute } from './check-site.mjs'
import {
  resolveTool,
  measureBuild,
  runLighthouse,
  validateLimits,
  evaluateLimits,
  summarize,
} from './quality-metrics.mjs'

const usage = [
  'node audit-quality.mjs http://127.0.0.1:4173 / --revision BUILD_ID [options]',
  'Options: --width 390 --ready "main" --assets ./dist --limits ./limits.json',
  'Optional: --interaction ./reviewed-test.mjs --lighthouse --runs 3',
  'Requires a trusted local preview with isolated services, Playwright, Chromium, axe-core and web-vitals.',
  'Interaction modules execute trusted Node code. Lighthouse uses its own mobile browser profile.',
  'Exit 0 = requested automated checks passed, 1 = failed or blocked, 2 = invalid setup.',
].join('\n')

function validate(o) {
  const base = localOrigin(o.origin)
  validateRoute(o.route, base)
  const target = new URL(o.route, base)
  if (target.pathname !== o.route) throw Error('Use a canonical encoded path.')
  if (typeof o.revision !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,127}$/i.test(o.revision))
    throw Error('Supply a short revision ID.')
  if (!Number.isInteger(o.width) || o.width < 240 || o.width > 4096)
    throw Error('Use a width from 240 to 4096.')
  if (![1, 3, 5].includes(o.runs)) throw Error('Choose 1, 3 or 5 Lighthouse runs.')
  if (o.limits !== undefined) validateLimits(o.limits)
  if (o.interact !== undefined && typeof o.interact !== 'function')
    throw Error('Invalid interaction.')
  return target
}

async function installMetrics(page) {
  const source = await readFile(
    join(dirname(resolveTool('web-vitals')), 'web-vitals.iife.js'),
    'utf8',
  )
  // Scope instrumentation to the main document. Store only measurements, never DOM or event data.
  await page.addInitScript({
    content: `(()=>{
    if(window!==top)return
    ${source}
    const data={lcpMs:null,cls:null,inpMs:null}
    Object.defineProperty(window,'__bpwVitals',{value:data})
    const options={reportAllChanges:true}
    webVitals.onLCP(m=>data.lcpMs=m.value,options)
    webVitals.onCLS(m=>data.cls=m.value,options)
    webVitals.onINP(m=>data.inpMs=m.value,options)
  })()`,
  })
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
  })
}

export async function inspectAccessibility(page) {
  const axe = await readFile(resolveTool('axe-core/axe.min.js'), 'utf8')
  await page.evaluate(`(()=>{ ${axe}\n })()`)
  return page.evaluate(async () => {
    const report = await window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      iframes: false,
    })
    const summarizeRule = (r) => ({ rule: r.id, impact: r.impact, nodes: r.nodes.length })
    return {
      engine: report.testEngine.version,
      frames: document.querySelectorAll('iframe,frame').length,
      passedRules: report.passes.length,
      violations: report.violations.map(summarizeRule),
      review: report.incomplete.map(summarizeRule),
    }
  })
}

async function inspectImages(page) {
  return page.evaluate(() => {
    const findings = []
    const images = [...document.images]
    let oversizedImages = 0,
      unloaded = 0,
      broken = 0
    images.forEach((img, index) => {
      const rect = img.getBoundingClientRect()
      const issues = []
      if (!img.complete) unloaded++
      else if (!img.naturalWidth) {
        if (img.loading === 'lazy' && !img.currentSrc) unloaded++
        else {
          broken++
          issues.push('broken')
        }
      }
      if (!img.width || !img.height || !img.hasAttribute('width') || !img.hasAttribute('height'))
        issues.push('review-space-reservation')
      // Browser density correction, cropping and vector graphics can change this estimate.
      if (
        img.complete &&
        rect.width > 0 &&
        rect.height > 0 &&
        !/^(data:image\/svg)|\.svg(?:[?#]|$)/i.test(img.currentSrc) &&
        img.naturalWidth > rect.width * devicePixelRatio * 2 &&
        img.naturalHeight > rect.height * devicePixelRatio * 2
      ) {
        oversizedImages++
        issues.push('oversized')
      }
      if (issues.length)
        findings.push({
          index: index + 1,
          display: [Math.round(rect.width), Math.round(rect.height)],
          intrinsic: [img.naturalWidth, img.naturalHeight],
          issues,
        })
    })
    return { total: images.length, oversizedImages, unloaded, broken, findings }
  })
}

async function inspectRoute(browser, target, o, report, gate) {
  const context = await browser.newContext({
    viewport: { width: o.width, height: 900 },
    deviceScaleFactor: 1,
    serviceWorkers: 'block',
  })
  const issues = new Set()
  let timer
  try {
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.origin === target.origin) return route.continue()
      issues.add('outside-request')
      return route.abort()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(12000)
    let navigations = 0
    page.on('framenavigated', (frame) => {
      if (frame === page.mainFrame()) {
        navigations++
        if (!frame.url().startsWith(target.origin + '/')) issues.add('left-preview')
      }
    })
    page.on('pageerror', () => issues.add('uncaught-error'))
    page.on('response', (res) => {
      if (res.status() >= 400) issues.add('http-error')
    })
    page.on('requestfailed', (request) => {
      const error = request.failure()?.errorText || ''
      if (
        request.isNavigationRequest() &&
        /ERR_CONNECTION_REFUSED|ERR_ADDRESS_UNREACHABLE|ERR_CONNECTION_TIMED_OUT/.test(error)
      ) {
        issues.add('preview-unreachable')
      } else issues.add('request-failed')
    })
    await installMetrics(page)
    const response = await page.goto(target.href)
    const correct = () => page.url().replace(/\/$/, '') === target.href.replace(/\/$/, '')
    if (!response?.ok() || !correct()) {
      issues.add('unexpected-start-page')
      throw Error('navigation')
    }
    if (o.ready) await page.locator(o.ready).first().waitFor({ state: 'visible' })
    await settle(page)
    if (!correct()) throw Error('destination')
    report.images = await inspectImages(page)
    gate('images', report.images.broken ? 'failed' : report.images.unloaded ? 'blocked' : 'passed')
    const accessibility = async (state) => {
      const a = await inspectAccessibility(page)
      report.accessibility[state] = a
      gate('axe-' + state, a.violations.length ? 'failed' : a.passedRules ? 'passed' : 'blocked')
    }
    await accessibility('initial')
    if (o.interact) {
      const before = navigations
      try {
        await Promise.race([
          Promise.resolve().then(() => o.interact({ page })),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(Error('timeout')), 20000)
          }),
        ])
        await settle(page)
        if (navigations !== before || !correct()) throw Error('document-changed')
        gate('interaction', 'passed')
      } catch {
        gate('interaction', 'failed')
        throw Error('interaction')
      }
      await accessibility('changed')
    }
    await page
      .waitForFunction(
        (requireInput) => {
          const v = window.__bpwVitals
          return v && v.lcpMs !== null && v.cls !== null && (!requireInput || v.inpMs !== null)
        },
        Boolean(o.interact),
        { timeout: 3000 },
      )
      .catch(() => {})
    report.vitals = await page.evaluate(() => {
      const data = window.__bpwVitals
      const metric = (n) => (Number.isFinite(n) && n >= 0 ? n : null)
      return { lcpMs: metric(data?.lcpMs), cls: metric(data?.cls), inpMs: metric(data?.inpMs) }
    })
    const v = report.vitals
    gate(
      'vitals',
      v.lcpMs === null || v.cls === null || (o.interact && v.inpMs === null) ? 'blocked' : 'passed',
    )
    if (!correct()) issues.add('unexpected-destination')
  } catch {
    issues.add('incomplete-route-inspection')
  } finally {
    clearTimeout(timer)
    await context.close()
    report.issues = [...issues]
    gate('route', issues.has('preview-unreachable') ? 'blocked' : issues.size ? 'failed' : 'passed')
  }
}

export async function auditQuality(options) {
  const o = { width: 390, runs: 3, ...options }
  const target = validate(o)
  for (const dependency of ['axe-core/axe.min.js', 'web-vitals']) {
    try {
      resolveTool(dependency)
    } catch {
      throw Error('Missing audit dependency in the test workspace: ' + dependency)
    }
  }
  const report = {
    scope: 'local-automated-checks',
    revision: o.revision,
    route: o.route,
    width: o.width,
    timestamp: new Date().toISOString(),
    fieldData: 'unmeasured',
    accessibility: {},
    images: null,
    vitals: null,
    build: null,
    lighthouse: null,
    issues: [],
    checks: [],
  }
  const gate = (key, status) => report.checks.push({ key, status })
  if (o.assets) {
    try {
      report.build = await measureBuild(o.assets)
      gate('build-inventory', 'passed')
    } catch {
      gate('build-inventory', 'blocked')
    }
  }
  const driver = chromiumDriver()
  const executablePath = process.env.CHROMIUM_PATH || driver.executablePath()
  const browser = await driver.launch({ executablePath })
  try {
    report.browser = browser.version()
    await inspectRoute(browser, target, o, report, gate)
  } finally {
    await browser.close()
  }
  const required = ['route', 'images', 'axe-initial', 'vitals']
  if (o.interact) required.push('interaction', 'axe-changed')
  for (const key of required)
    if (!report.checks.some((item) => item.key === key)) gate(key, 'blocked')
  if (o.lighthouse) {
    if (!report.issues.length) {
      try {
        report.lighthouse = await runLighthouse(target.href, o.runs, executablePath)
      } catch {
        report.issues.push('lighthouse-unavailable-or-incomplete')
      }
    }
    gate('lighthouse-run', report.lighthouse ? 'passed' : 'blocked')
  }
  if (o.limits) report.checks.push(...evaluateLimits(report, o.limits))
  const review = new Set()
  for (const state of Object.values(report.accessibility)) {
    if (state.review.length) review.add('axe-incomplete')
    if (state.frames) review.add('frames-excluded')
  }
  if (report.images?.findings.length) review.add('image-findings')
  if (report.lighthouse?.samples.some((s) => s.warnings)) review.add('lighthouse-warnings')
  return { ...report, review: [...review], ...summarize(report.checks) }
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      revision: { type: 'string' },
      ready: { type: 'string' },
      width: { type: 'string' },
      limits: { type: 'string' },
      assets: { type: 'string' },
      interaction: { type: 'string' },
      lighthouse: { type: 'boolean' },
      runs: { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  if (values.help) return console.log(usage)
  if (
    positionals.length !== 2 ||
    !values.revision ||
    (values.runs !== undefined && !values.lighthouse)
  )
    throw Error(usage)
  for (const value of Object.values(values))
    if (typeof value === 'string' && !value.trim()) throw Error('Empty argument.')
  const [origin, route] = positionals
  const options = {
    origin,
    route,
    revision: values.revision,
    width: Number(values.width ?? 390),
    ready: values.ready,
    assets: values.assets,
    lighthouse: values.lighthouse,
    runs: Number(values.runs ?? 3),
  }
  if (values.limits) {
    try {
      options.limits = JSON.parse(await readFile(resolve(values.limits), 'utf8'))
    } catch {
      throw Error('Could not read the limits JSON.')
    }
  }
  validate(options)
  if (values.interaction) {
    options.interact = (await import(pathToFileURL(resolve(values.interaction)).href)).interact
    if (typeof options.interact !== 'function') throw Error('Expected a named interact function.')
  }
  const report = await auditQuality(options)
  console.log(JSON.stringify(report, null, 2))
  process.exitCode = report.status === 'passed' ? 0 : 1
}
if (process.argv[1] && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  main().catch((e) => {
    console.error(e.message.split('\n')[0])
    process.exitCode = 2
  })
}
