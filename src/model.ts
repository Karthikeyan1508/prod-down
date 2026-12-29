import { locales } from './languages.mjs'
import { getEntry, setEntry, accountName } from './account'
import { createContext, useContext, useEffect } from 'react'
import { broken, noisy, simulate } from './engine.mjs'
import { openingFor, policyResult, bookingResult, type RoomAction } from './incidentRoom'
import { library, roleTitles, starter } from './incidents.mjs'
import { runSuite } from './workloads.mjs'
export const roles = roleTitles
export type Incident = (typeof library)[number]
export type CheckRun = ReturnType<typeof runSuite>[number]
export function retrieve<T>(key: string, initial: T): T {
  try {
    return JSON.parse(getEntry(key) ?? 'null') ?? initial
  } catch {
    return initial
  }
}
export function save(key: string, value: unknown) {
  try {
    setEntry(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export const languages = Object.fromEntries(
  Object.entries(locales).map(([code, locale]) => [code, locale.label]),
) as Record<Lang, string>
export const team = {
  Meera: 'Engineering Manager',
  Arjun: 'Backend Engineer',
  Priya: 'Support Lead',
  Ananya: 'QA Engineer',
}
export type Name = keyof typeof team
export type Lang = keyof typeof locales
export type Page = 'Simulator' | 'Evidence' | 'Patch lab' | 'Report'
export type Panel = 'System logs' | 'Database' | 'API requests'
export type Message = {
  by: Name | 'You'
  text: string
  lang?: Lang
  id?: number
  at?: number
  topic?: string
  tone?: 'urgent' | 'relieved'
  link?: Page
  order?: number
  attempt?: number
  positive?: boolean
  attachment?: boolean
  local?: boolean
  agent?: string
  assigned?: boolean
}
export type Scan = { fields: string[]; raw: string }
export const fresh = (c: Incident, index: number) => ({
  updated: 0,
  finished: false,
  stage: 1,
  patch: c.kind === 'tickets' ? broken : starter(c),
  mail: noisy,
  tested: '',
  verified: '',
  answer: '',
  scores: [] as number[],
  evaluated: '',
  grader: '',
  ...openingFor(c),
  notes: '',
  translation: '',
  target: 'kn-IN' as Lang,
  original: '',
  scans: [null, null] as (Scan | null)[],
  elapsed: 0,
  tries: 0,
  visited: [] as string[],
  tab: (index === 1 ? 'Database' : index === 3 ? 'API requests' : 'System logs') as Panel,
  person: 'Meera' as Name,
  order: c.kind === 'tickets' ? 1 : 0,
  step: c.kind === 'tickets' ? 5 : runSuite(c)[0].events.length + 1,
  after: false,
  lang: 'en-IN' as Lang,
  role: roles[index],
  name: 'You',
  page: 'Simulator' as Page,
})
export type Session = ReturnType<typeof fresh>
export type Run = ReturnType<typeof simulate>[number]
export function sessionKey(c: Incident, role: number) {
  return 'proddown:run:' + c.id + ':' + role
}
export function readState(c: Incident, index: number): Session {
  const initial = fresh(c, index)
  const saved = retrieve<Partial<Session>>(sessionKey(c, index), {})
  const merged = { ...initial, ...saved, role: roles[index], live: { ...initial.live, ...saved.live } }
  if (!saved.live && (saved.finished || (saved.lastRun?.first === -1 && saved.tested === saved.patch))) {
    merged.live.closed = true
    merged.live.history = [{ age: 0, closed: true, held: false, risk: 0, canary: false }]
  }
  if (saved.messages && saved.seq === undefined) {
    merged.seq = merged.messages.length
    merged.messages = merged.messages.map((m, i) => ({ ...m, id: i + 1 }))
    merged.pending = []
    // Preserve the learner’s conversation when upgrading a pre-channel run.
    if (!merged.tries && merged.messages.length === 3 && merged.messages.every((m) => m.by !== 'You')) {
      Object.assign(merged, openingFor(c))
    } else if (!merged.finished) {
      merged.pending = [
        {
          id: ++merged.seq,
          by: 'Meera',
          topic: 'resume',
          text: 'Welcome back. ' + c.impact + ' Can you update us on where the investigation stands?',
        },
      ]
    }
    if (merged.tries && merged.tested === merged.patch) {
      try {
        merged.lastRun =
          c.kind === 'tickets'
            ? bookingResult(simulate(merged.patch, merged.mail), merged.stage)
            : policyResult(runSuite(c, merged.patch), c.kind)
      } catch {
        merged.lastRun = null
      }
    }
    merged.lastActivity = merged.elapsed
  }
  return merged
}
export function migrateBooking() {
  if (accountName()) return
  const old = retrieve<Session | null>('proddown:incident-042:v1', null)
  if (!old) return
  const key = sessionKey(
    library.find((c) => c.kind === 'tickets')!,
    Math.max(0, roles.indexOf(old.role)),
  )
  if (retrieve(key, null)) return
  if (
    old.tries ||
    old.visited.length ||
    old.messages.length > 3 ||
    old.patch !== broken ||
    old.notes ||
    old.answer ||
    old.scans.some(Boolean)
  ) {
    let finished = false
    try {
      finished =
        old.stage === 2 &&
        old.verified === old.mail &&
        simulate(old.patch, old.mail).every((r) => r.emails)
    } catch {}
    save(key, { ...old, finished, updated: Date.now() })
  }
}
export const Ctx = createContext<{
  s: Session
  c: Incident
  checks: CheckRun[] | null
  light: boolean
  update: (data: Partial<Session>) => void
  mark: (key: string) => void
  say: (message: Message) => void
  reactTo: (action: RoomAction) => void
  deliverNext: (id: number, translation?: Pick<Message, 'text' | 'lang'>) => void
  paused: boolean
  drawer: boolean
  go: (p: Page) => void
  toast: (text: string) => void
  modal: (kind: string) => void
  configured: boolean
  results: Run[] | null
  passed: boolean
  done: boolean
  jump: (step: number, panel: Panel, actor?: number) => void
  focus: number
  select: (i: number) => void
  playing: boolean
  play: (b: boolean) => void
  sendTo: (person: Name, msg: string) => void
  speak: (t: string, name: Name, lang: Lang, tone?: Message['tone']) => Promise<void>
  speaking: string
  preparing: boolean
  stop: () => void
}>(null!)
export function useSim() {
  return useContext(Ctx)
}
export async function post(path: string, data: object, signal?: AbortSignal) {
  const form = data instanceof FormData
  const timeout = AbortSignal.timeout(
    path === 'speak' ? 120000 : path === 'parse' ? 95000 : signal ? 15500 : 33000,
  )
  const response = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'X-ProdDown': '1', ...(form ? {} : { 'Content-Type': 'application/json' }) },
    body: form ? data : JSON.stringify(data),
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok)
    throw Error((await response.json().catch(() => ({}))).error || 'Request failed. Retry in a moment.')
  return path === 'speak' ? response.blob() : response.json()
}
export function time(sec: number) {
  return [Math.floor(sec / 60), sec % 60].map((n) => String(n).padStart(2, '0')).join(':')
}
export function useClock(active: boolean, increment: () => void) {
  useEffect(() => {
    if (active) {
      const id = setInterval(increment, 1000)
      return () => clearInterval(id)
    }
  }, [active, increment])
}
