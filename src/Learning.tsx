import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  Activity,
  Cloud,
  CloudCheck,
  CheckCircle2,
  Timer,
  BookOpen,
  ArrowUpRight,
  Bot,
  Radio,
  ChevronRight,
  UserPlus,
  LogIn,
} from 'lucide-react'
import { time, roles, type Session, type Incident } from './model'
import { library } from './incidents.mjs'
import { accountName, sync, login, logout, watch, state, conflicted } from './account'

type Row = { s: Session; c: Incident; index: number }
export function ProfileSync() {
  const [create, make] = useState(false),
    [error, fail] = useState(''),
    [loading, load] = useState(false)
  const status = useSyncExternalStore(watch, state)
  const user = accountName()
  if (user)
    return (
      <div className="profileSync">
        <h2>
          <CloudCheck />
          {user}
        </h2>
        <small role="status">{status}</small>
        <p>
          Synced through this ProdDown server. Guest practice stays separate. Sign-in lasts for this tab,
          up to seven days.
        </p>
        {conflicted() && (
          <div>
            <p>Different edits to the same item will be replaced by the version you choose.</p>
            <div className="row">
              <button className="secondary" onClick={() => sync('server')}>
                Keep server edits
              </button>
              <button className="secondary" onClick={() => sync('tab')}>
                Keep tab edits
              </button>
            </div>
          </div>
        )}
        <div className="row">
          <button className="secondary" onClick={() => sync()}>
            <Cloud />
            Sync now
          </button>
          <button className="subtle" onClick={logout}>
            Sign out
          </button>
        </div>
      </div>
    )
  return (
    <details className="profileSync">
      <summary>
        <Cloud />
        Sync across browsers
        <ChevronRight />
      </summary>
      <p>
        Use a practice account on this server. Sessions include chat, solutions and extracted text. Use
        fictional data.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          load(true)
          fail('')
          try {
            await login(
              create ? 'create' : 'login',
              String(data.get('user')),
              String(data.get('password')),
              !!data.get('copy'),
            )
          } catch (e) {
            fail((e as Error).message)
            load(false)
          }
        }}
      >
        <label>
          Username
          <input
            name="user"
            autoComplete="username"
            pattern={'[a-zA-Z0-9_\\-]{3,28}'}
            required
            maxLength={28}
            placeholder="3–28 letters, numbers, _ or -"
          />
        </label>
        <label>
          Passphrase
          <input
            name="password"
            type="password"
            autoComplete={create ? 'new-password' : 'current-password'}
            placeholder="At least 12 characters"
            required
            minLength={12}
            maxLength={128}
          />
        </label>
        {create && (
          <label className="aiOption">
            <input name="copy" type="checkbox" />
            Copy guest practice to this account
          </label>
        )}
        {error && <small role="alert">{error}</small>}
        <div className="row">
          <button className="secondary" disabled={loading}>
            {create ? <UserPlus /> : <LogIn />}
            {create ? 'Create account' : 'Sign in'}
          </button>
          <button
            className="link"
            disabled={loading}
            type="button"
            onClick={() => {
              make(!create)
              fail('')
            }}
          >
            {create ? 'Use existing account' : 'New account'}
          </button>
        </div>
      </form>
    </details>
  )
}
export function SyncStatus() {
  const status = useSyncExternalStore(watch, state)
  useEffect(() => {
    if (accountName()) void sync()
  }, [])
  return accountName() ? (
    <span className="local">
      <Cloud />
      {status}
    </span>
  ) : null
}
const skills = ['Root cause', 'System constraints', 'Evidence', 'Fix rationale', 'Communication']
const coaching = [
  'Explain the exact order of events that triggered the failure.',
  'Name the single rule that must hold even under load.',
  'Cite a trace, a measurement and the first failing test.',
  'Explain why your change also works on the hardest input.',
  'Write a customer update in two sentences. Include impact and next steps.',
]
export function Learning({
  sessions,
  launch,
  role,
  profile,
}: {
  sessions: Row[]
  launch: (c: Incident, index: number) => void
  role: number
  profile: () => void
}) {
  const closed = sessions.filter((r) => r.s.finished)
  const assessed = sessions.filter((r) => r.s.scores?.length === 5 && r.s.evaluated === r.s.answer)
  const avg = (ns: number[]) =>
    ns.length ? Math.round(ns.reduce((a, b) => a + b, 0) / ns.length) : null
  const scores = skills.map((_, i) => avg(assessed.map((r) => r.s.scores[i])))
  const weakest = assessed.length ? scores.indexOf(Math.min(...scores.map(Number))) : -1
  const times = closed.map((r) => r.s.elapsed)
  const acknowledgements = sessions
    .map((r) => r.s.live?.ackAt)
    .filter((x): x is number => typeof x === 'number')
  const slower = sessions.find((r) => r.s.live?.peak >= 2 && !r.s.finished)
  const incomplete = closed.find((r) => r.s.scores.length !== 5 || r.s.answer !== r.s.evaluated)
  const priority = slower ?? sessions.find((r) => !r.s.finished) ?? incomplete
  const next =
    priority?.c ??
    library
      .filter((c) => !closed.some((r) => r.c.id === c.id && r.index === role))
      .sort((a, b) => Number(b.role === role) - Number(a.role === role) || a.level - b.level)[0] ??
    library[0]
  const recommendation = priority?.s.finished
    ? 'Your patch passed. Explain the cause and the evidence in Report to get feedback on five skills.'
    : slower
      ? 'Contain the impact before the next escalation. Open Response to weigh the trade-off.'
      : weakest >= 0 && Number(scores[weakest]) < 100
        ? coaching[weakest]
        : priority
          ? 'Finish the interrupted investigation and verify the failure no longer reproduces.'
          : 'Start by acknowledging the page. Then inspect one failing request before you patch it.'
  return (
    <section className="learning pageIn">
      <div className="row">
        <h1>Practice insights</h1>
        <button className="secondary" onClick={profile}>
          <Cloud />
          {accountName() || 'Sync practice'}
        </button>
      </div>
      <p>Based on the latest attempt for each incident and role.</p>
      <div className="statsGrid">
        {[
          [CheckCircle2, 'Resolved', closed.length + ' / ' + sessions.length],
          [Timer, 'Mean time to resolve', times.length ? time(avg(times)!) : '—'],
          [
            Radio,
            'Mean time to acknowledge',
            acknowledgements.length ? time(avg(acknowledgements)!) : '—',
          ],
          [Bot, 'Team investigations', sessions.reduce((n, r) => n + (r.s.live?.tasks.length || 0), 0)],
        ].map(([Icon, title, value]: any) => (
          <div key={title} className="card">
            <Icon />
            <span>{title}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="learnGrid">
        <div className="card">
          <h2>
            <Activity />
            Debrief skills
          </h2>
          <p>
            {assessed.length
              ? assessed.length + ' scored debriefs · average out of 100'
              : 'Assess a report to see your strongest skills and what to practice.'}
          </p>
          {skills.map((skill, i) => (
            <div className="skillLine" key={skill}>
              <span>{skill}</span>
              {i === weakest && Number(scores[i]) < 100 && <small>Practice next</small>}
              <b>{scores[i] ?? '—'}</b>
            </div>
          ))}
        </div>
        <div className="card nextLesson">
          <h2>
            <BookOpen />
            Your next session
          </h2>
          <span className="eyebrow">
            {roles[priority?.index ?? role]} · INC-{next.id}
          </span>
          <h3>{next.title}</h3>
          <p>{recommendation}</p>
          <button className="primary" onClick={() => launch(next, priority?.index ?? role)}>
            {priority?.s.finished
              ? 'Finish debrief'
              : priority
                ? 'Continue investigation'
                : 'Open incident'}
            <ArrowUpRight />
          </button>
        </div>
      </div>
      <h2>Response history</h2>
      <div className="card">
        {sessions.length ? (
          sessions.slice(0, 10).map(({ s, c, index }) => (
            <button className="reviewRow" key={c.id + index} onClick={() => launch(c, index)}>
              <span>
                {c.title}
                <small>
                  {roles[index]} · {s.finished ? 'Resolved' : 'In progress'}
                </small>
              </span>
              <span>
                {s.live?.interventions ?? 0} {s.live?.interventions === 1 ? 'mitigation' : 'mitigations'}
              </span>
              <span>
                {s.tries} {s.tries === 1 ? 'test run' : 'test runs'}
              </span>
              <time>{time(s.elapsed)}</time>
              <ChevronRight />
            </button>
          ))
        ) : (
          <p className="padded">Your first incident will appear here.</p>
        )}
      </div>
    </section>
  )
}
