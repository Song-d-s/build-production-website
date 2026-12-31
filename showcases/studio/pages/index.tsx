import Head from 'next/head'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock3,
  MapPin,
  Ticket,
  X,
  UsersRound,
} from 'lucide-react'
import { connected, list, Problem, write, type Booking } from '../../records'

const times = ['Sat 10 Apr', 'Sun 11 Apr', 'Sat 17 Apr', 'Sun 18 Apr']
const hours = ['10 am', '2 pm', '10 am', '2 pm']
const home = 'https://imdyusuf.github.io/build-production-website/'
export default function Workshop() {
  const [slot, choose] = useState(0),
    [rows, show] = useState<Booking[]>([]),
    [alias, name] = useState(''),
    [error, warn] = useState(''),
    [conflict, reportConflict] = useState(false),
    [busy, wait] = useState(false),
    [loaded, ready] = useState(false),
    [server, mode] = useState(false)
  const [screen, open] = useState<'book' | 'saved' | 'cancel' | 'records' | 'about'>('book')
  const dialog = useRef<HTMLDialogElement>(null),
    draft = useRef<Booking | null>(null)
  const saved = rows.find((r) => r.slot === slot && r.id)
  const occupied = (i: number, all = rows) => i === 2 || all.some((r) => r.slot === i)
  async function restore() {
    try {
      const all = await list('bookings')
      show(all)
      choose((n) =>
        occupied(n, all)
          ? Math.max(
              0,
              times.findIndex((_, i) => !occupied(i, all)),
            )
          : n,
      )
      ready(true)
      warn('')
    } catch {
      warn('Could not read bookings. Check storage access or your connection.')
    }
  }
  useEffect(() => {
    mode(connected())
    void restore()
  }, [])
  function panel(view: typeof screen) {
    open(view)
    reportConflict(false)
    warn('')
    dialog.current?.showModal()
  }
  async function save(cancel = false) {
    if (busy) return
    if (!cancel && !alias.trim()) {
      warn('Enter a demo name.')
      return
    }
    if (
      !cancel &&
      (!draft.current || draft.current.slot !== slot || draft.current.alias !== alias.trim())
    )
      draft.current = { id: crypto.randomUUID(), alias: alias.trim(), slot }
    const item = cancel ? saved : draft.current
    if (!item) return
    wait(true)
    warn('')
    try {
      try {
        await write('bookings', item, cancel)
      } catch (e) {
        if (e instanceof Problem && e.status === 409) {
          await restore()
          dialog.current?.close()
          reportConflict(true)
          return
        }
        throw e
      }
      const all = await list('bookings')
      if (all.some((r) => r.id === item.id) === cancel) throw Error()
      show(all)
      draft.current = null
      name('')
      if (cancel) {
        choose(item.slot)
        open('records')
      } else open('saved')
    } catch {
      warn('Could not verify this change. Check your connection or storage and try again.')
    } finally {
      wait(false)
    }
  }
  const count = rows.filter((v) => v.id).length
  return (
    <>
      <Head>
        <title>Wheel throwing for beginners | Alba Studio</title>
        <meta
          name="description"
          content="Choose a two-hour introduction to wheel throwing in this pottery booking demo. View and manage your sample seat."
        />
        <link rel="canonical" href={home + 'showcases/studio/'} />
        <link rel="icon" href="/build-production-website/icon.svg" />
      </Head>
      <header>
        <a className="wordmark" href="#workshop">
          <svg width="43" height="35" aria-hidden="true" viewBox="0 0 44 36">
            <path fill="currentColor" d="M1 15h42c-2 11-11 15-21 15S3 26 1 15M12 32h20v3H12z" />
            <path
              d="M5 12q17-22 34 0M12 12q10-12 20 0"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          Alba Studio
        </a>
        <nav>
          <a href="#workshop">Workshop</a>
          <button disabled={!loaded} onClick={() => panel('about')}>
            Studio info
          </button>
        </nav>
        <button className="tickets" disabled={!loaded} onClick={() => panel('records')}>
          <Ticket size={18} /> My bookings ({count})
        </button>
      </header>
      <main id="workshop">
        <figure>
          <img
            src="/build-production-website/showcases/studio/wheel.webp"
            width="1160"
            height="1160"
            fetchPriority="high"
            alt="A potter shaping wet terracotta on the wheel"
          />
          <figcaption>
            <span>01</span> Ceramics series
          </figcaption>
        </figure>
        <article>
          <small>Hands-on workshop</small>
          <h1>
            Wheel throwing
            <br />
            <i>for beginners</i>
          </h1>
          <div className="facts">
            <span>
              <Clock3 />2 hours
            </span>
            <span>
              <UsersRound />6 people
            </span>
            <span>
              <MapPin />
              Bengaluru
            </span>
          </div>
          <p>
            Centre a ball of clay, pull up the walls and shape your first bowl. We’ll glaze and fire
            your favourite piece for you.
          </p>
          <fieldset disabled={busy}>
            <legend>
              Choose a session <span>April 2027 · IST</span>
            </legend>
            <div className="sessions">
              {times.map((day, i) => (
                <button
                  key={day}
                  disabled={occupied(i) || !loaded}
                  aria-pressed={slot === i && !occupied(i)}
                  onClick={() => {
                    reportConflict(false)
                    choose(i)
                  }}
                >
                  {day}
                  <span>
                    {i === 2
                      ? 'Full'
                      : rows.some((r) => r.slot === i && r.id)
                        ? 'Booked'
                        : occupied(i)
                          ? 'Full'
                          : hours[i]}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          {conflict && <p role="alert">That seat was taken. Choose another date.</p>}
          {error && !dialog.current?.open && (
            <p role="alert">
              {error} {!loaded && <button onClick={restore}>Retry</button>}
            </p>
          )}
          <div className="total">
            <strong>
              ₹2,400<span>per person</span>
            </strong>
            <button
              className="action"
              disabled={busy || !loaded || occupied(slot)}
              onClick={() => panel('book')}
            >
              {occupied(slot) ? 'All sessions full' : 'Reserve a seat'} <ArrowRight />
            </button>
          </div>
          <p className="hint">
            Demo only · No payment · {server ? 'Local test server' : 'Saved in this browser'}
          </p>
          <noscript>Enable JavaScript to reserve a demo seat.</noscript>
        </article>
      </main>
      <footer>
        <button className="mobile" onClick={() => panel('about')}>
          Studio info
        </button>
        <a href={home + '#showcases'}>
          All showcases <ArrowUpRight size={16} />
        </a>
        <a href="https://github.com/imdyusuf/build-production-website/tree/main/showcases/studio">
          View source <ArrowUpRight size={16} />
        </a>
      </footer>
      <dialog
        ref={dialog}
        aria-labelledby="dialog-title"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
        onClose={() => {
          warn('')
          if (screen === 'saved' || screen === 'records') void restore()
        }}
      >
        <button
          className="close"
          aria-label="Close"
          disabled={busy}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <small>Alba Studio · Demo</small>
        <h2 id="dialog-title">
          {
            {
              book: 'Your reservation',
              saved: 'Seat reserved',
              records: 'My bookings',
              cancel: 'Cancel this seat?',
              about: 'Studio info',
            }[screen]
          }
        </h2>
        {screen === 'about' ? (
          <>
            <p>
              Our sample studio is in Indiranagar, Bengaluru. Arrive ten minutes early in clothes
              you can get muddy. Clay, aprons and firing are included.
            </p>
            <p>
              Sessions run for two hours. Collect your bowl three weeks later. This fictional studio
              takes no real bookings.
            </p>
          </>
        ) : screen === 'records' ? (
          <>
            {!count && <p>No reservations yet. Choose an open session to get started.</p>}
            {rows
              .filter((v) => v.id)
              .map((v) => (
                <div className="record" key={v.id}>
                  <p>
                    {times[v.slot]} · {hours[v.slot]} IST
                    <br />
                    {v.alias} · {v.id.slice(0, 8)}
                  </p>
                  <button
                    onClick={() => {
                      choose(v.slot)
                      open('cancel')
                    }}
                  >
                    Cancel
                  </button>
                </div>
              ))}
          </>
        ) : (
          <>
            <p>
              {times[slot]} 2027 · {hours[slot]} IST · 1 seat
            </p>
            {screen === 'book' ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void save()
                }}
              >
                <label>
                  Demo name
                  <input
                    required
                    pattern=".*\S.*"
                    maxLength={36}
                    autoComplete="off"
                    placeholder="Use a fictional name"
                    value={alias}
                    onChange={(e) => name(e.target.value)}
                    disabled={busy}
                  />
                </label>
                <button className="action" disabled={busy}>
                  {busy ? 'Checking…' : error ? 'Retry reservation' : 'Confirm reservation'}
                  <ArrowRight />
                </button>
              </form>
            ) : screen === 'saved' ? (
              <>
                <p>
                  Booked for {saved?.alias}. Demo reference <b>{saved?.id.slice(0, 8)}</b>. Find
                  this seat again in My bookings.
                </p>
                <button className="action" onClick={() => dialog.current?.close()}>
                  Done <Check />
                </button>
              </>
            ) : (
              <button className="action" disabled={busy} onClick={() => save(true)}>
                {busy ? 'Checking…' : 'Confirm cancellation'}
              </button>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  )
}
