import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFile, realpath } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

const routes = new Map([
  ['/', ['press/index.html', 'text/html']],
  ['/press/app.js', ['press/app.js', 'text/javascript']],
  ['/press/style.css', ['press/style.css', 'text/css']],
  ['/margin/', ['margin/index.html', 'text/html']],
  ['/margin/style.css', ['margin/style.css', 'text/css']],
  ['/margin/app.js', ['margin/dist/app.js', 'text/javascript']],
])

// One demo seat per session. The check and insertion run synchronously in one process.
export async function start(port = 0) {
  const reservations = new Map()
  const sessions = new Set()
  let origin
  const server = createServer(async (req, res) => {
    const url = req.url.split('?')[0]
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (req.headers.host !== new URL(origin).host) return res.writeHead(403).end()
    if (url === '/api/reservations') {
      res.setHeader('Content-Type', 'application/json')
      const json = (code, body) => res.writeHead(code).end(JSON.stringify(body))
      let id = req.headers.cookie?.match(/(?:^|; *)ticket=([a-f0-9-]+)/)?.[1]
      if (req.method === 'GET' && !sessions.has(id)) {
        id = randomUUID()
        sessions.add(id)
        res.setHeader('Set-Cookie', 'ticket=' + id + '; Path=/; HttpOnly; SameSite=Strict')
      }
      const current = () => [...reservations].find(([, owner]) => owner === id)?.[0] ?? null
      const state = () => ({ mine: current(), taken: [...reservations.keys()] })
      if (req.method === 'GET') return json(200, state())
      if (req.headers.origin !== origin || !sessions.has(id)) return json(403, {})
      if (req.method === 'DELETE') {
        reservations.delete(current())
        return json(200, state())
      }
      if (req.method !== 'POST') return json(405, {})
      const slot = req.headers['x-session']
      if (!['morning', 'afternoon'].includes(slot)) return json(400, {})
      if (current() === slot) return json(200, state())
      if (current() || reservations.has(slot)) return json(409, state())
      reservations.set(slot, id)
      return json(201, state())
    }
    const file = routes.get(url)
    if (!file || req.method !== 'GET') return res.writeHead(404).end('Page not found')
    try {
      const body = await readFile(new URL('./' + file[0], import.meta.url))
      res.writeHead(200, { 'Content-Type': file[1] + '; charset=utf-8' }).end(body)
    } catch {
      res.writeHead(500).end('Run npm run build before starting this demo.')
    }
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  origin = 'http://127.0.0.1:' + server.address().port
  return {
    origin,
    count: () => reservations.size,
    close() {
      server.close()
      server.closeAllConnections()
    },
  }
}

if (process.argv[1] && pathToFileURL(await realpath(process.argv[1])).href === import.meta.url) {
  const site = await start(Number(process.env.PORT ?? 4173))
  console.log('Print workshop   ' + site.origin + '/')
  console.log('Reading list     ' + site.origin + '/margin/')
  console.log('Demo only. Restart to clear reservations. Press Ctrl+C to stop.')
}
