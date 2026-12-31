import { createRequire } from 'node:module'
import { createReadStream } from 'node:fs'
import { readdir, lstat } from 'node:fs/promises'
import { join, extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream/promises'

export const resolveTool = (name) =>
  createRequire(join(process.cwd(), 'package.json')).resolve(name)
const loadTool = (name) => import(pathToFileURL(resolveTool(name)).href)

async function gzipBytes(file) {
  let size = 0
  await pipeline(createReadStream(file), createGzip({ level: 9 }), async (stream) => {
    for await (const chunk of stream) size += chunk.length
  })
  return size
}

// This measures emitted files, including lazy chunks. It is independent of browser traffic.
export async function measureBuild(root) {
  if (!(await lstat(root)).isDirectory()) throw Error('Expected a client output directory.')
  const totals = { jsGzipBytes: 0, cssGzipBytes: 0, maxChunkGzipBytes: 0, maxImageBytes: 0 }
  const counts = { html: 0, js: 0, css: 0, images: 0 }
  async function visit(folder) {
    for (const entry of await readdir(folder, { withFileTypes: true })) {
      const file = join(folder, entry.name)
      if (entry.isSymbolicLink())
        throw Error('Symbolic link in output. Verify the artifact separately.')
      if (entry.isDirectory()) {
        if (['node_modules', '.git'].includes(entry.name))
          throw Error('Choose browser output only.')
        await visit(file)
        continue
      }
      if (!entry.isFile()) throw Error('Unexpected file type in output.')
      const ext = extname(entry.name).toLowerCase()
      if (['.js', '.mjs', '.cjs'].includes(ext)) {
        const bytes = await gzipBytes(file)
        totals.jsGzipBytes += bytes
        totals.maxChunkGzipBytes = Math.max(totals.maxChunkGzipBytes, bytes)
        counts.js++
      } else if (ext === '.css') {
        totals.cssGzipBytes += await gzipBytes(file)
        counts.css++
      } else if (/^\.(avif|webp|jpe?g|png|apng|gif|svg|ico|bmp|jxl)$/.test(ext)) {
        totals.maxImageBytes = Math.max(totals.maxImageBytes, (await lstat(file)).size)
        counts.images++
      } else if (/^\.html?$/.test(ext)) counts.html++
    }
  }
  await visit(root)
  if (!counts.html && !counts.js && !counts.css) throw Error('No built HTML, JS or CSS found.')
  return { counts, ...totals }
}

const validNumber = (n) => Number.isFinite(n) && n >= 0
const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
export async function runLighthouse(url, runs, executablePath) {
  const [{ default: lighthouse }, { launch }] = await Promise.all([
    loadTool('lighthouse'),
    loadTool('chrome-launcher'),
  ])
  const chrome = await launch({
    chromePath: executablePath,
    chromeFlags: ['--headless', '--disable-dev-shm-usage'],
    logLevel: 'silent',
  })
  const samples = []
  let version
  try {
    for (let i = 0; i < runs; i++) {
      const { lhr } = await lighthouse(url, {
        port: chrome.port,
        logLevel: 'silent',
        output: 'json',
        onlyCategories: ['performance', 'accessibility'],
      })
      const finalURL = lhr.finalDisplayedUrl || lhr.finalUrl
      if (
        lhr.runtimeError ||
        finalURL?.replace(/\/$/, '') !== url.replace(/\/$/, '') ||
        lhr.configSettings.formFactor !== 'mobile'
      )
        throw Error('Invalid Lighthouse navigation.')
      const sample = {
        performance: lhr.categories.performance?.score,
        accessibility: lhr.categories.accessibility?.score,
        lcpMs: lhr.audits['largest-contentful-paint']?.numericValue,
        cls: lhr.audits['cumulative-layout-shift']?.numericValue,
        tbtMs: lhr.audits['total-blocking-time']?.numericValue,
      }
      if (
        !Object.values(sample).every(validNumber) ||
        sample.performance > 1 ||
        sample.accessibility > 1
      )
        throw Error('Lighthouse metrics incomplete.')
      version = lhr.lighthouseVersion
      samples.push({
        ...sample,
        performance: Math.round(100 * sample.performance),
        accessibility: Math.round(100 * sample.accessibility),
        warnings: lhr.runWarnings?.length ?? 0,
      })
    }
    const medians = Object.fromEntries(
      ['performance', 'accessibility', 'lcpMs', 'cls', 'tbtMs'].map((key) => [
        key,
        median(samples.map((run) => run[key])),
      ]),
    )
    return { version, profile: 'mobile', samples, medians }
  } finally {
    await chrome.kill()
  }
}

const spec = {
  lcpMs: 'vitals',
  cls: 'vitals',
  inpMs: 'vitals',
  oversizedImages: 'images',
  jsGzipBytes: 'build',
  cssGzipBytes: 'build',
  maxChunkGzipBytes: 'build',
  maxImageBytes: 'build',
  performance: 'lighthouse',
  accessibility: 'lighthouse',
}
export function validateLimits(limits) {
  if (!limits || typeof limits !== 'object' || Array.isArray(limits) || !Object.keys(limits).length)
    throw Error('Expected a nonempty limits object.')
  for (const [key, value] of Object.entries(limits)) {
    if (!Object.hasOwn(spec, key) || !validNumber(value))
      throw Error('Unknown budget or invalid number.')
    if (spec[key] === 'lighthouse' && value > 100) throw Error('Scores must be between 0 and 100.')
    if ((spec[key] === 'build' || key === 'oversizedImages') && !Number.isSafeInteger(value))
      throw Error('Use whole bytes or counts.')
  }
}

export function evaluateLimits(evidence, limits) {
  validateLimits(limits)
  return Object.entries(limits).map(([key, threshold]) => {
    const min = spec[key] === 'lighthouse'
    const source = min ? evidence.lighthouse?.medians : evidence[spec[key]]
    const value = source?.[key]
    return {
      key,
      rule: min ? 'minimum' : 'maximum',
      threshold,
      value: validNumber(value) ? value : null,
      status: !validNumber(value)
        ? 'blocked'
        : (min ? value >= threshold : value <= threshold)
          ? 'passed'
          : 'failed',
    }
  })
}

export function summarize(gates) {
  if (!gates.length || gates.some((g) => !['passed', 'failed', 'blocked'].includes(g.status)))
    throw Error('Incomplete checks.')
  const count = (status) => gates.filter((g) => g.status === status).length
  const passed = count('passed'),
    failed = count('failed'),
    blocked = count('blocked')
  return {
    status: failed ? 'failed' : blocked ? 'blocked' : 'passed',
    passed,
    failed,
    blocked,
    total: gates.length,
  }
}
