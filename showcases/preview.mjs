import express from 'express'
import session from 'express-session'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { isMainThread } from 'node:worker_threads'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
export const base = '/build-production-website/showcases/'
const root = fileURLToPath(new URL('dist/', import.meta.url))

// This service is for isolated local exercises only. Static Pages never calls it.
function attach(app, { editor, viewer, database }) {
  if (!editor || !viewer || editor === viewer || Math.min(editor.length, viewer.length) < 16)
    throw Error('Set distinct EDITOR_KEY and VIEWER_KEY values (at least 16 characters).')
  const db = new DatabaseSync(database)
  db.exec(
    'CREATE TABLE IF NOT EXISTS bookings (id TEXT PRIMARY KEY, slot INTEGER UNIQUE, alias TEXT, owner TEXT); CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT, budget INTEGER, month INTEGER, status TEXT)',
  )
  const check = (a, b) =>
    Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
  const api = express.Router()
  api.use(
    (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      if (
        req.method !== 'GET' &&
        (!req.is('application/json') || req.get('origin') !== 'http://' + req.get('host'))
      )
        return res.sendStatus(403)
      next()
    },
    express.json({ limit: '4kb' }),
    session({
      name: 'bpw.preview',
      secret: randomBytes(32).toString('hex'),
      resave: false,
      saveUninitialized: false,
      cookie: { httpOnly: true, sameSite: 'strict', maxAge: 60 * 60 * 1000, path: '/api' },
    }),
  )
  api.get('/session', (req, res) => res.json({ role: req.session.role || null }))
  api.post('/session', (req, res) => {
    const key = req.body?.key
    const role =
      typeof key === 'string' &&
      (check(key, editor) ? 'Editor' : check(key, viewer) ? 'Viewer' : null)
    if (!role) return res.sendStatus(401)
    const visitor = req.session.visitor
    req.session.regenerate((err) => {
      if (err) return res.sendStatus(500)
      req.session.visitor = visitor
      req.session.role = role
      res.json({ role })
    })
  })
  api.delete('/session', (req, res) =>
    req.session.destroy((err) => (err ? res.sendStatus(500) : res.json({ ok: true }))),
  )
  api.use('/projects', (req, res, next) => {
    if (!req.session.role) return res.sendStatus(401)
    if (req.method !== 'GET' && req.session.role !== 'Editor') return res.sendStatus(403)
    next()
  })
  api.use('/bookings', (req, res, next) => {
    req.session.visitor ??= randomBytes(16).toString('hex')
    next()
  })
  api.get('/bookings', (req, res) =>
    res.json(
      db
        .prepare('SELECT * FROM bookings')
        .all()
        .map(({ id, alias, slot, owner }) =>
          owner === req.session.visitor ? { id, alias, slot } : { slot, id: '', alias: '' },
        ),
    ),
  )
  api.get('/projects', (_, res) =>
    res.json(db.prepare('SELECT * FROM projects ORDER BY rowid DESC').all()),
  )
  const valid = (v, n) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= n
  api.use((req, res, next) =>
    typeof req.body?.id === 'string' && /^[0-9a-f-]{36}$/.test(req.body.id)
      ? next()
      : res.sendStatus(400),
  )
  api.post('/bookings', (req, res) => {
    const { id, alias, slot } = req.body
    if (!valid(alias, 36) || ![0, 1, 3].includes(slot)) return res.sendStatus(400)
    const owner = req.session.visitor
    db.prepare('INSERT OR IGNORE INTO bookings VALUES(?,?,?,?)').run(id, slot, alias, owner)
    if (
      !db
        .prepare('SELECT 1 FROM bookings WHERE id=? AND slot=? AND alias=? AND owner=?')
        .get(id, slot, alias, owner)
    )
      return res.sendStatus(409)
    res.json({ id })
  })
  api.post('/projects', (req, res) => {
    const { id, name, budget, status, month } = req.body
    if (
      !valid(name, 50) ||
      !Number.isInteger(budget) ||
      budget < 1 ||
      budget > 1000000 ||
      status !== 'In progress' ||
      month !== 5
    )
      return res.sendStatus(400)
    db.prepare('INSERT OR IGNORE INTO projects VALUES(?,?,?,?,?)').run(
      id,
      name,
      budget,
      month,
      status,
    )
    if (
      !db.prepare('SELECT 1 FROM projects WHERE id=? AND name=? AND budget=?').get(id, name, budget)
    )
      return res.sendStatus(409)
    res.json({ id })
  })
  api.delete('/projects', (req, res) => {
    db.prepare('DELETE FROM projects WHERE id=?').run(req.body.id)
    res.json({ ok: true })
  })
  api.delete('/bookings', (req, res) => {
    db.prepare('DELETE FROM bookings WHERE id=? AND owner=?').run(req.body.id, req.session.visitor)
    res.json({ ok: true })
  })
  app.use('/api', api)
  for (const name of ['studio', 'desk']) {
    const path = base + name + '/'
    const html = readFileSync(root + path + 'index.html', 'utf8').replace(
      '<head>',
      '<head><meta name="local-api" content="enabled"/>',
    )
    app.get([path, path + 'index.html'], (_, res) =>
      res.set('Cache-Control', 'no-store').send(html),
    )
  }
  return db
}
export function serve(port = 0, config) {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    if (req.get('host') !== '127.0.0.1:' + req.socket.localPort) return res.sendStatus(403)
    res.set('X-Content-Type-Options', 'nosniff')
    next()
  })
  const db = config && attach(app, config)
  app.get('/build-production-website/icon.svg', (_, res) =>
    res.sendFile(
      fileURLToPath(new URL('../skills/build-production-website/assets/icon.svg', import.meta.url)),
    ),
  )
  app.use(express.static(root))
  app.use((_, res) => res.status(404).send('Page not found'))
  const server = app.listen(port, '127.0.0.1')
  server.on('close', () => db?.close())
  return server
}
if (
  isMainThread &&
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const server = serve(
    4174,
    process.argv.includes('--service')
      ? { editor: process.env.EDITOR_KEY, viewer: process.env.VIEWER_KEY, database: ':memory:' }
      : undefined,
  )
  server.on('listening', () => {
    for (const name of ['studio', 'objects', 'desk'])
      console.log('http://127.0.0.1:4174' + base + name + '/')
  })
}
