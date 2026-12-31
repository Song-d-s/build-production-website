import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync, readdirSync, mkdirSync } from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import axe from 'axe-core'
import { inspectPage } from '../../skills/build-production-website/scripts/check-site.mjs'
import { base, serve } from '../preview.mjs'
import { serviceProof } from './service.mjs'
const root = 'dist' + base
const hash = createHash('sha256')
for (const name of ['studio', 'objects', 'desk']) {
  let js = 0,
    css = 0,
    html = 0,
    largest = 0
  const folder = root + name + '/'
  for (const file of readdirSync(folder, { recursive: true }).sort()) {
    if (!/\.(html|js|css|webp|woff2|svg)$/.test(file)) continue
    const data = readFileSync(folder + file)
    hash.update(name + '/' + file).update(data)
    if (file.endsWith('.html')) html += gzipSync(data).length
    if (file.endsWith('.js')) js += gzipSync(data).length
    if (file.endsWith('.css')) css += gzipSync(data).length
    if (file.endsWith('.webp')) largest = Math.max(largest, data.length)
  }
  console.log(name, { js, css, html, largest })
  assert(js < 220000 && css < 20000 && html < 60000 && largest < 160000)
}
console.log('Release tree', hash.digest('hex').slice(0, 16))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const api = { editor: randomUUID(), viewer: randomUUID(), database: ':memory:' }
const server = serve(),
  service = serve(0, api)
await Promise.all([server, service].map((s) => (s.listening ? null : once(s, 'listening'))))
const origin = (s) => 'http://127.0.0.1:' + s.address().port
const url = (name) => origin(server) + base + name + '/'
const failures = []
const button = (p, name) => p.getByRole('button', { name, exact: true })
const field = (p, name) => p.getByLabel(name, { exact: true })
const capture = process.env.CAPTURE
if (capture) mkdirSync(capture, { recursive: true })
async function audit(p, phase) {
  await p.evaluate(async () => {
    await document.fonts.ready
    for (const img of document.images) {
      if (img.getClientRects().length) {
        img.loading = 'eager'
        await img.decode()
      }
    }
  })
  assert.deepEqual(await inspectPage(p), [], phase)
  if (capture) await p.screenshot({ path: capture + '/' + phase + p.viewportSize().width + '.png' })
  if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: axe.source })
  const violations = await p.evaluate(async () =>
    (
      await window.axe.run({
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      })
    ).violations.map((v) => [v.id, v.nodes.map((n) => n.target)]),
  )
  assert.deepEqual(violations, [], JSON.stringify({ phase, violations }))
  console.log('Checked', phase, p.viewportSize().width)
}
async function ref(p, name) {
  return p.evaluate((k) => JSON.parse(localStorage.getItem('bpw:showcase:1:' + k) || '[]'), name)
}
async function blocked(p) {
  await p.evaluate(() => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      Storage.prototype.setItem = set
      throw new DOMException('Demo refusal', 'QuotaExceededError')
    }
  })
}
async function studio(p) {
  await p.goto(url('studio'))
  const reserve = button(p, 'Reserve a seat')
  await p.waitForFunction(() => document.querySelector('.total button:enabled'))
  await audit(p, 'studio')
  assert(await button(p, 'Sat 17 Apr Full').isDisabled())
  await button(p, 'Sun 11 Apr 2 pm').click()
  await reserve.click()
  await button(p, 'Confirm reservation').click()
  assert(await p.locator('input:invalid').count())
  await field(p, 'Demo name').fill('River')
  await blocked(p)
  await button(p, 'Confirm reservation').click()
  await p.getByRole('dialog').getByRole('alert').waitFor()
  assert.deepEqual(await ref(p, 'bookings'), [])
  await audit(p, 'studio-error')
  await button(p, 'Retry reservation').click()
  await p.getByText('Seat reserved', { exact: true }).waitFor()
  const records = await ref(p, 'bookings')
  assert.equal(records.length, 1)
  assert.equal(records[0].slot, 1)
  await p.reload()
  await button(p, 'My bookings (1)').click()
  await p.getByText(new RegExp(records[0].id.slice(0, 8))).waitFor()
  await button(p, 'Cancel').click()
  await button(p, 'Confirm cancellation').click()
  await p.getByText(/No reservations yet/).waitFor()
  assert.deepEqual(await ref(p, 'bookings'), [])
}
async function objects(p) {
  await p.goto(url('objects'))
  await audit(p, 'objects')
  await button(p, 'Lighting').press('Enter')
  await field(p, 'Search objects').fill('oak')
  await p.getByText('No matching objects').waitFor()
  await audit(p, 'objects-empty')
  await button(p, 'Clear filters').press('Enter')
  assert(await field(p, 'Search objects').evaluate((el) => el === document.activeElement))
  await button(p, 'Seating').click()
  await field(p, 'Search objects').fill('oak')
  await p.waitForURL('**/?kind=Seating&q=oak')
  const filtered = p.url()
  assert(filtered.endsWith('?kind=Seating&q=oak'))
  await p.reload()
  assert.equal(await p.locator('.tile:visible').count(), 1)
  await p.getByRole('link', { name: /Fold Chair/ }).click()
  await p.reload()
  await p.getByRole('heading', { name: 'Fold Chair' }).waitFor()
  assert(p.url().endsWith('/objects/fold/'))
  await audit(p, 'objects-detail')
  await p.goBack()
  assert.equal(p.url(), filtered)
  assert.equal(await p.locator('.tile:visible').count(), 1)
}
async function desk(p) {
  await p.goto(url('desk'))
  await p.getByRole('heading', { name: 'Overview' }).waitFor()
  await audit(p, 'desk')
  await field(p, 'Chart metric').selectOption('Projects')
  await p.getByRole('img', { name: 'Jan 2 projects' }).waitFor()
  await button(p, 'New project').click()
  await field(p, 'Project name').fill('Ceramics identity')
  await field(p, 'Budget in USD').fill('940')
  await blocked(p)
  await button(p, 'Add project').click()
  await p.getByRole('dialog').getByRole('alert').waitFor()
  assert.deepEqual(await ref(p, 'projects'), [])
  assert.equal(await field(p, 'Project name').inputValue(), 'Ceramics identity')
  await audit(p, 'desk-error')
  await button(p, 'Retry').click()
  await p.getByText('$65,940', { exact: true }).waitFor()
  assert.equal((await ref(p, 'projects')).length, 1)
  await p.getByText('View all', { exact: true }).click()
  await p.waitForURL('**/#/projects')
  await p.reload()
  await field(p, 'Search projects').fill('Ceramics')
  assert.equal(await p.locator('.entry').count(), 1)
  await field(p, 'Project status').selectOption('Completed')
  await button(p, 'Clear filters').click()
  await button(p, 'Remove Ceramics identity').click()
  await button(p, 'Confirm removal').click()
  await p.getByText('Ceramics identity removed.').waitFor()
  assert.deepEqual(await ref(p, 'projects'), [])
}
try {
  for (const w of [390, 1440]) {
    const p = await browser.newPage({
      viewport: { width: w, height: w === 390 ? 844 : 960 },
      hasTouch: w === 390,
      reducedMotion: w === 390 ? 'reduce' : 'no-preference',
    })
    p.setDefaultTimeout(12000)
    p.on('pageerror', (e) => failures.push(e.message))
    p.on('response', (r) => {
      if (r.status() >= 400) failures.push(r.url())
    })
    for (const work of [objects, desk, studio]) await work(p)
    await p.close()
  }
  const plain = await browser.newPage({ javaScriptEnabled: false })
  for (const name of ['studio', 'objects', 'desk']) {
    await plain.goto(url(name))
    assert.equal(await plain.locator('main h1').count(), Number(name !== 'desk'))
    if (name === 'objects') {
      const links = await plain
        .locator('.tile')
        .evaluateAll((a) => a.map((el) => [el.href, el.querySelector('h2').textContent]))
      assert.equal(links.length, 6)
      for (const [href, title] of links) {
        assert.equal((await plain.goto(href)).status(), 200)
        assert.equal(await plain.locator('h1').innerText(), title)
      }
    }
    if (name === 'studio') assert.equal(await plain.locator('.sessions button').count(), 4)
    assert.equal((await plain.goto(url(name) + 'missing/')).status(), 404)
  }
  await plain.close()
  await serviceProof(browser, origin(service), api)
  assert.deepEqual(failures, [])
  console.log('Passed booking, catalog, dashboard, rendering and service checks.')
} finally {
  await browser.close()
  server.close()
  service.close()
}
