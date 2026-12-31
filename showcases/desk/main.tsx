import { useEffect, useRef, useState, StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Layers,
  LayoutDashboard,
  FolderKanban,
  Plus,
  Search,
  X,
  ArrowUpRight,
  ArrowRight,
  Wallet,
  ChartNoAxesCombined,
  LogOut,
  Code2,
  Trash2,
  Activity,
  ArrowLeft,
} from 'lucide-react'
import { connected, Problem, list, request, write, type Project } from '../records'
import './desk.css'

const server = connected()
const statuses = ['In progress', 'In review', 'Completed'] as const
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
const sample: Project[] = [
  'Tidal identity',
  'Atlas mobile app',
  'Beacon website',
  'Draft packaging',
  'Mora campaign',
  'Orbit editorial',
  'Fluent type system',
  'Cedar website',
  'Patch app',
  'Arcade brand',
  'Slate print',
  'Birdsong store',
].map((name, i) => ({
  id: 'example-' + i,
  name,
  month: 5 - Math.floor(i / 2),
  budget: [9200, 7400, 3200, 4950, 6000, 7550, 4800, 4800, 6500, 5000, 3500, 2100][i],
  status: statuses[[0, 1, 2, 0, 0, 2, 1, 2, 0, 1, 2, 2][i]],
}))
const money = (n: number) => '$' + n.toLocaleString('en-US')
const total = (rows: Project[]) => rows.reduce((sum, p) => sum + p.budget, 0)
function Overview({ rows }: { rows: Project[] }) {
  const [metric, select] = useState('Budget')
  const series = months
    .map((_, i) => rows.filter((p) => p.month === i))
    .map((items) => (metric === 'Budget' ? total(items) : items.length))
  const max = Math.max(...series)
  const unit = metric === 'Budget' ? 1000 : 1
  const step = Math.ceil(max / (unit * 4)) * unit
  const counts = statuses.map((s) => rows.filter((p) => p.status === s).length)
  const metrics = [
    { label: 'Total budget', value: money(total(rows)), Icon: Wallet },
    { label: 'Active projects', value: rows.length - counts[2], Icon: Activity },
    {
      label: 'Completed work',
      value: money(total(rows.filter((p) => p.status === 'Completed'))),
      Icon: ChartNoAxesCombined,
    },
  ]
  return (
    <>
      <section aria-label="Portfolio totals" className="totals">
        {metrics.map(({ label, value, Icon }) => (
          <div className="card" key={label}>
            <span className="symbol">
              <Icon size={21} />
            </span>
            {label}
            <strong>{value}</strong>
          </div>
        ))}
      </section>
      <div className="charts">
        <section className="card">
          <div className="row">
            <h2>Project activity</h2>
            <select
              aria-label="Chart metric"
              value={metric}
              onChange={(e) => select(e.target.value)}
            >
              <option>Budget</option>
              <option>Projects</option>
            </select>
          </div>
          <div className="chart">
            <div className="ticks" aria-hidden="true">
              {[4, 3, 2, 1, 0].map((i) => (
                <div key={i}>{i && unit === 1000 ? '$' + (i * step) / 1000 + 'k' : i * step}</div>
              ))}
            </div>
            <div className="bars">
              {series.map((v, i) => (
                <div
                  className="bar"
                  role="img"
                  aria-label={months[i] + ' ' + (metric === 'Budget' ? money(v) : v + ' projects')}
                  key={i}
                  style={{ height: (100 * v) / (4 * step) + '%' }}
                >
                  <span>{metric === 'Budget' ? money(v) : v}</span>
                  <b>{months[i]}</b>
                </div>
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <h2>Project status</h2>
          <div className="breakdown">
            <div className="ring">
              <svg aria-hidden="true" viewBox="0 0 100 100">
                {counts.map((n, i) => (
                  <circle
                    key={i}
                    cx="50"
                    cy="50"
                    r="43"
                    fill="none"
                    strokeWidth="11"
                    pathLength="100"
                    strokeDasharray={Math.max(0, (n / rows.length) * 100 - 0.8) + ' 100'}
                    strokeDashoffset={
                      (-counts.slice(0, i).reduce((a, b) => a + b, 0) * 100) / rows.length
                    }
                  />
                ))}
              </svg>
              <strong>{rows.length}</strong>Projects
            </div>
            <ul>
              {statuses.map((s, i) => (
                <li key={s}>
                  <span className={'dot c' + i} />
                  {s}
                  <b>{counts[i]}</b>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </>
  )
}
function current() {
  return location.hash === '#/projects' ? 'Projects' : 'Overview'
}
function Workspace() {
  const [page, navigate] = useState(current),
    [entries, set] = useState<Project[]>([]),
    [role, access] = useState(server ? '' : 'Demo'),
    [loadError, problem] = useState('')
  const [text, search] = useState(''),
    [status, filter] = useState('All statuses'),
    [name, rename] = useState(''),
    [amount, price] = useState('')
  const [busy, wait] = useState(false),
    [error, warn] = useState(''),
    [notice, say] = useState('')
  const modal = useRef<HTMLDialogElement>(null),
    draft = useRef<Project | null>(null)
  const [remove, select] = useState<Project | null>(null)
  const readOnly = role === 'Viewer'
  const rows = [...entries, ...sample]
  const overview = page === 'Overview'
  const filtered = rows.filter(
    (p) =>
      (status === 'All statuses' || status === p.status) &&
      p.name.toLowerCase().includes(text.trim().toLowerCase()),
  )
  const visible = overview ? rows.slice(0, 4) : filtered
  useEffect(() => {
    function route() {
      navigate(current())
      filter('All statuses')
      search('')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', route)
    return () => window.removeEventListener('hashchange', route)
  }, [])
  useEffect(() => {
    document.title = page + ' | Cadence'
  }, [page])
  async function load() {
    problem('')
    try {
      const user = server ? (await request('session')).role : 'Demo'
      if (!user) {
        set([])
        access('Guest')
        return
      }
      set(await list('projects'))
      access(user)
    } catch {
      access('')
      problem('Unable to open this workspace. Check storage or your connection.')
    }
  }
  useEffect(() => {
    void load()
  }, [])
  async function auth(key?: string) {
    wait(true)
    problem('')
    try {
      await request('session', key ? 'POST' : 'DELETE', { key })
      set([])
      access('')
      rename('')
      price('')
      draft.current = null
      say('')
      await load()
    } catch {
      problem(key ? 'Could not sign in. Check your access key.' : 'Sign out failed. Try again.')
    } finally {
      wait(false)
    }
  }
  async function save() {
    if (busy || readOnly) return
    if (!remove && !name.trim()) {
      warn('Give the project a name.')
      return
    }
    if (
      !remove &&
      (!draft.current ||
        draft.current.name !== name.trim() ||
        draft.current.budget !== Number(amount))
    )
      draft.current = {
        id: crypto.randomUUID(),
        name: name.trim(),
        budget: Number(amount),
        month: 5,
        status: 'In progress',
      }
    const record = remove || draft.current
    if (!record) return
    wait(true)
    warn('')
    try {
      await write('projects', record, !!remove)
      const fresh = await list('projects')
      if (fresh.some((p) => p.id === record.id) === !!remove) throw Error()
      set(fresh)
      say(record.name + (remove ? ' removed.' : ' added.'))
      filter('All statuses')
      search('')
      draft.current = null
      rename('')
      price('')
      modal.current?.close()
    } catch (e) {
      if (e instanceof Problem && e.status === 401) {
        modal.current?.close()
        set([])
        access('Guest')
        problem('Session expired. Sign in again.')
      } else warn('Change unverified. Check your connection or browser storage, then retry.')
    } finally {
      wait(false)
    }
  }
  if (!role || role === 'Guest')
    return (
      <main className="signin">
        <h1>Cadence</h1>
        {role === 'Guest' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void auth(String(new FormData(e.currentTarget).get('key')))
            }}
          >
            <label>
              Local workspace key
              <input type="password" name="key" required autoComplete="current-password" />
            </label>
            <button className="primary" disabled={busy}>
              Sign in
            </button>
          </form>
        ) : (
          !loadError && <p>Loading workspace…</p>
        )}
        {loadError && (
          <p role="alert">
            {loadError} <button onClick={load}>Retry</button>
          </p>
        )}
      </main>
    )
  return (
    <div className="shell">
      <a
        href="#content"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          document.getElementById('content')!.focus()
        }}
      >
        Skip to content
      </a>
      <aside>
        <div className="brand">
          <Layers size={29} strokeWidth={2.6} />
          Cadence
        </div>
        <p>Workspace</p>
        <nav>
          <a aria-current={overview ? 'page' : undefined} href="#/overview">
            <LayoutDashboard />
            Overview
          </a>
          <a aria-current={!overview ? 'page' : undefined} href="#/projects">
            <FolderKanban />
            Projects
          </a>
        </nav>
        <div className="end">
          <a href="https://github.com/imdyusuf/build-production-website/tree/main/showcases/desk">
            <Code2 />
            Source code
          </a>
          <a href="https://imdyusuf.github.io/build-production-website/#showcases">
            <ArrowLeft />
            All showcases
          </a>
        </div>
        <div className="profile">
          <span>AS</span>
          <div>
            Alex Stone<small>{server ? role : 'Sample workspace'}</small>
          </div>
          {server && (
            <button title="Sign out" aria-label="Sign out" onClick={() => auth()}>
              <LogOut />
            </button>
          )}
        </div>
      </aside>
      <main id="content" tabIndex={-1}>
        <header className="row">
          <div>
            <h1>{page}</h1>
            <p>Studio portfolio · Jan to Jun 2027 · {server ? role : 'Browser demo'}</p>
          </div>
          {!readOnly && (
            <button
              className="primary"
              onClick={() => {
                select(null)
                warn('')
                modal.current?.showModal()
              }}
            >
              <Plus size={18} />
              New project
            </button>
          )}
        </header>
        <div className="notice" role="status">
          {notice}
        </div>
        {loadError && <p role="alert">{loadError}</p>}
        {overview && <Overview rows={rows} />}
        <section className="card ledger">
          <div className="row">
            <h2>{overview ? 'Recent projects' : 'All projects'}</h2>
            {overview ? (
              <a href="#/projects">
                View all <ArrowUpRight size={17} />
              </a>
            ) : (
              <span>{filtered.length} results</span>
            )}
          </div>
          {!overview && (
            <div className="toolbar">
              <label>
                <Search size={17} />
                <input
                  type="search"
                  value={text}
                  aria-label="Search projects"
                  placeholder="Search projects"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                value={status}
                aria-label="Project status"
                onChange={(e) => filter(e.target.value)}
              >
                {['All statuses', ...statuses].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          )}
          <div className="tablehead">
            <span>Project</span>
            <span>Start</span>
            <span>Status</span>
            <span>Budget</span>
          </div>
          {visible.map((p) => (
            <div className="entry" key={p.id}>
              <b>
                <i>{p.name.slice(0, 1).toUpperCase()}</i>
                {p.name}
              </b>
              <span>{months[p.month]} 2027</span>
              <div>
                <span className={'badge c' + statuses.indexOf(p.status)}>{p.status}</span>
              </div>
              <span>{money(p.budget)}</span>
              {!sample.includes(p) && !readOnly && (
                <button
                  aria-label={'Remove ' + p.name}
                  onClick={() => {
                    select(p)
                    warn('')
                    modal.current?.showModal()
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
          {!visible.length && (
            <p>
              No matching projects.{' '}
              <button
                onClick={() => {
                  search('')
                  filter('All statuses')
                }}
              >
                Clear filters
              </button>
            </p>
          )}
        </section>
        <footer>
          <a href="https://imdyusuf.github.io/build-production-website/#showcases">All showcases</a>
          <a href="https://github.com/imdyusuf/build-production-website/tree/main/showcases/desk">
            View source
          </a>
        </footer>
      </main>
      <dialog
        ref={modal}
        aria-labelledby="form-title"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
      >
        <div className="row">
          <h2 id="form-title">{remove ? 'Remove project?' : 'New project'}</h2>
          <button disabled={busy} aria-label="Close" onClick={() => modal.current?.close()}>
            <X size={21} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void save()
          }}
        >
          {remove ? (
            <p>Remove {remove.name} from the workspace and portfolio totals?</p>
          ) : (
            <>
              <p>June 2027 · {server ? 'Local team demo' : 'Saved in this browser only'}</p>
              <label>
                Project name
                <input
                  required
                  maxLength={50}
                  value={name}
                  disabled={busy}
                  onChange={(e) => rename(e.target.value)}
                  placeholder="Sample project"
                />
              </label>
              <label>
                Budget in USD
                <input
                  type="number"
                  required
                  min="1"
                  max="1000000"
                  step="1"
                  value={amount}
                  disabled={busy}
                  onChange={(e) => price(e.target.value)}
                />
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} className="primary">
            {busy ? 'Saving…' : error ? 'Retry' : remove ? 'Confirm removal' : 'Add project'}
            <ArrowRight size={18} />
          </button>
        </form>
      </dialog>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Workspace />
  </StrictMode>,
)
