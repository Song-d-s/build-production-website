export type Booking = { id: string; slot: number; alias: string }
export type Project = {
  id: string
  name: string
  budget: number
  status: 'In progress' | 'In review' | 'Completed'
  month: number
}
export type Kind = 'bookings' | 'projects'
type Item = Booking | Project
export const connected = () => !!document.querySelector('meta[name="local-api"]')
export class Problem extends Error {
  constructor(public status: number) {
    super('Request failed')
  }
}
export async function request(path: string, method = 'GET', data?: unknown) {
  const response = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  })
  if (!response.ok) throw new Problem(response.status)
  return response.json()
}
const key = (kind: Kind) => 'bpw:showcase:1:' + kind
function local(kind: Kind): Item[] {
  const raw = localStorage.getItem(key(kind))
  if (raw === null) return []
  const values = JSON.parse(raw)
  if (
    !Array.isArray(values) ||
    !values.every(
      (row) =>
        row &&
        typeof row.id === 'string' &&
        (kind === 'bookings'
          ? typeof row.alias === 'string' && [0, 1, 3].includes(row.slot)
          : typeof row.name === 'string' &&
            Number.isInteger(row.budget) &&
            row.budget > 0 &&
            ['In progress', 'In review', 'Completed'].includes(row.status) &&
            Number.isInteger(row.month) &&
            row.month >= 0 &&
            row.month < 6),
    )
  )
    throw Error('Unreadable records')
  return values
}
export async function list(kind: 'bookings'): Promise<Booking[]>
export async function list(kind: 'projects'): Promise<Project[]>
export async function list(kind: Kind) {
  if (connected()) return request(kind)
  return local(kind)
}
// Serialize competing tabs. The API enforces the same rules in SQLite.
export async function write(kind: Kind, row: Item, remove = false) {
  if (connected()) return request(kind, remove ? 'DELETE' : 'POST', row)
  return navigator.locks.request(key(kind), () => {
    const rows = local(kind)
    const previous = rows.find((v) => v.id === row.id)
    if (!remove && previous) {
      if (JSON.stringify(row) !== JSON.stringify(previous)) throw new Problem(409)
      return
    }
    if (!remove && 'slot' in row && rows.some((v) => 'slot' in v && v.slot === row.slot))
      throw new Problem(409)
    localStorage.setItem(
      key(kind),
      JSON.stringify(remove ? rows.filter((v) => v.id !== row.id) : [row, ...rows]),
    )
  })
}
