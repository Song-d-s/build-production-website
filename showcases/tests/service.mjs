import { strict as assert } from 'node:assert'
import { randomUUID } from 'node:crypto'
import { base } from '../preview.mjs'
export async function serviceProof(browser, origin, keys) {
  const a = await browser.newPage(),
    b = await browser.newPage()
  const request = (page, path, data, method = 'POST') =>
    page.request.fetch(origin + '/api/' + path, {
      method,
      headers: { origin, 'Content-Type': 'application/json' },
      data,
    })
  const read = async (page, path) => (await page.request.get(origin + '/api/' + path)).json()
  for (const p of [a, b]) {
    p.setDefaultTimeout(9000)
    await p.goto(origin + base + 'studio/')
    await p.getByText('Local test server', { exact: false }).waitFor()
    await p.getByRole('button', { name: 'Reserve a seat' }).click()
    await p.getByLabel('Demo name').fill('Reed')
  }
  await Promise.all(
    [a, b].map((p) => p.getByRole('button', { name: 'Confirm reservation' }).click()),
  )
  await Promise.all([a, b].map((p) => p.getByText(/Seat reserved|That seat was taken/).waitFor()))
  const [winner, other] = (await a.getByText('Seat reserved', { exact: true }).count())
    ? [a, b]
    : [b, a]
  const records = await read(winner, 'bookings')
  assert.equal(records.length, 1)
  assert(records[0].id)
  assert.deepEqual(await read(other, 'bookings'), [{ slot: 0, id: '', alias: '' }])
  assert.equal((await request(winner, 'bookings', records[0])).status(), 200)
  await request(other, 'bookings', records[0], 'DELETE')
  assert.deepEqual(await read(winner, 'bookings'), records)
  await winner.reload()
  await winner.getByRole('button', { name: 'My bookings (1)' }).click()
  await winner.getByText(new RegExp(records[0].id.slice(0, 8))).waitFor()
  await request(winner, 'bookings', records[0], 'DELETE')
  assert.deepEqual(await read(winner, 'bookings'), [])
  await other.getByText('That seat was taken.', { exact: false }).waitFor()
  await other.getByRole('button', { name: 'Sun 11 Apr 2 pm' }).click()
  await other.getByRole('button', { name: 'Reserve a seat' }).click()
  assert.equal(await other.getByLabel('Demo name').inputValue(), 'Reed')
  await other.getByRole('button', { name: 'Confirm reservation' }).click()
  await other.getByText('Seat reserved', { exact: true }).waitFor()
  assert.equal((await read(other, 'bookings'))[0].slot, 1)
  console.log(
    'One seat, two clients, one record. Owner, cancellation and alternate session checked.',
  )
  const project = { name: 'Atlas', month: 5, status: 'In progress', id: randomUUID(), budget: 1250 }
  assert.equal((await a.request.get(origin + '/api/projects')).status(), 401)
  assert.equal((await request(a, 'projects', project)).status(), 401)
  assert.equal((await request(b, 'session', { key: keys.viewer })).status(), 200)
  assert.equal((await request(b, 'projects', project)).status(), 403)
  assert.deepEqual(await read(b, 'projects'), [])
  await a.goto(origin + base + 'desk/')
  await a.getByLabel('Local workspace key').fill(keys.editor)
  await a.getByRole('button', { name: 'Sign in' }).click()
  await a.getByRole('button', { name: 'New project' }).click()
  await a.getByLabel('Project name').fill('Atlas')
  await a.getByLabel('Budget in USD').fill('1250')
  // Simulate a response lost after the service committed a write.
  await a.route(
    '**/api/projects',
    async (route) => {
      const response = await route.fetch()
      assert(response.ok())
      await route.abort()
    },
    { times: 1 },
  )
  await a.getByRole('button', { name: 'Add project' }).click()
  await a.getByRole('alert').waitFor()
  assert.equal((await read(b, 'projects')).length, 1)
  await a.getByRole('button', { name: 'Retry' }).click()
  await a.getByText('Atlas added.').waitFor()
  assert.equal((await read(b, 'projects')).length, 1)
  assert.equal((await read(b, 'projects'))[0].budget, 1250)
  await a.reload()
  await a.getByText('$66,250').waitFor()
  await a.getByRole('button', { name: 'Sign out' }).click()
  await a.getByLabel('Local workspace key').waitFor()
  assert.equal((await a.request.get(origin + '/api/projects')).status(), 401)
  console.log('Editor, viewer, sign out and lost response retry passed.')
  await a.close()
  await b.close()
}
