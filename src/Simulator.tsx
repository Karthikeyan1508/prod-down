import { useEffect, useMemo, useState, useRef } from 'react'
import {
  Maximize2,
  Minimize2,
  Activity,
  Network,
  Terminal,
  Database,
  ArrowLeftRight,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Search,
  TriangleAlert,
  Check,
  X,
  ChevronDown,
  RotateCcw,
  ChevronRight,
  ArrowUpRight,
  GitBranch,
} from 'lucide-react'
import { customers, simulate, times } from './engine.mjs'
import { useSim, type Panel, type Run } from './model'
import { Telemetry } from './Telemetry'
import { Avatar, DbArt, ServerArt } from './Art'

const original = simulate()
const panels: Panel[] = ['System logs', 'Database', 'API requests']
const icons = [Terminal, Database, ArrowLeftRight]
export function Simulator() {
  const { s, update, results, mark, focus, select, playing, play } = useSim()
  const [speed, setSpeed] = useState(1),
    [wide, setWide] = useState(false)
  const { step, order, after } = s
  const followup = useMemo(() => (s.stage === 2 ? simulate(s.patch) : null), [s.stage, s.patch])
  const replay = results || followup
  const run = (after && replay ? replay : original)[order]
  const at = run.events[Math.min(step, 4) - 1]
  const count = at?.rows.length || 0
  const trouble = count > 1
  const last = step === 5
  const seek = (i: number) => {
    play(false)
    select(-1)
    update({ step: i })
    mark('timeline')
  }
  function toggle() {
    if (last) update({ step: 0 })
    select(-1)
    play(!playing)
    mark('timeline')
  }
  useEffect(() => {
    if (!playing) return
    if (step === 5) {
      play(false)
      return
    }
    const id = setTimeout(() => update({ step: step + 1 }), 1500 / speed)
    return () => clearTimeout(id)
  }, [step, speed, playing])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement).closest('input,textarea,button,select,[contenteditable],dialog') ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.key === 'Escape') setWide(false)
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'ArrowLeft') seek(Math.max(0, step - 1))
      if (e.key === 'ArrowRight') seek(Math.min(5, step + 1))
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const open = (tab: Panel, i = -1) => {
    select(i)
    update({ tab })
    mark(tab)
    play(false)
    setWide(false)
  }
  return (
    <div className="stack simStack">
      <Telemetry />
      <section className={'card map ' + (wide ? 'wide' : '')}>
        <div className="bar">
          <h2>
            <Network />
            System map
          </h2>
          <div className="row">
            {replay && (
              <label className="select tiny">
                <GitBranch />
                <select
                  aria-label="Replay source"
                  value={after ? 'patched' : 'original'}
                  onChange={(e) => {
                    update({ after: e.target.value === 'patched' })
                    seek(5)
                  }}
                >
                  <option value="original">Original</option>
                  <option value="patched">{results ? 'Patched' : 'Booking fix'}</option>
                </select>
                <ChevronDown />
              </label>
            )}
            <span className="stamp">
              <span className={playing ? 'dot green' : 'dot'} />
              {times[step]}
            </span>
            <button
              className="icon"
              title={wide ? 'Exit full screen' : 'Expand map'}
              onClick={() => setWide(!wide)}
            >
              {wide ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
        </div>
        <div className={'canvas ' + (playing ? 'replaying' : '')}>
          <svg className="wires" viewBox="0 0 1000 240" preserveAspectRatio="none" aria-hidden>
            {[0, 1].map((i) => (
              <g key={i} className={'wire w' + i + (focus === 1 - i ? ' faded' : '')}>
                <path
                  className="track"
                  d={
                    i
                      ? 'M170 170H303C377 170 337 131 405 131H505'
                      : 'M170 70H303C377 70 337 109 405 109H505'
                  }
                />
                <path
                  className="flow"
                  d={
                    i
                      ? 'M170 170H303C377 170 337 131 405 131H505'
                      : 'M170 70H303C377 70 337 109 405 109H505'
                  }
                />
              </g>
            ))}
            <g className={'wire ' + (trouble ? 'red' : 'green')}>
              <path className="track" d="M506 120H825" />
              <path className="flow" d="M506 120H825" />
            </g>
          </svg>
          {customers.map((c, i) => {
            const active = step < 5 && at?.actor === i
            const written = run.events.slice(0, step).find((e) => e.write && e.actor === i)
            return (
              <button
                key={i}
                className={'source src' + i + (focus === i || active ? ' chosen' : '')}
                onClick={() => open('API requests', i)}
              >
                <Avatar who={i ? 'Passenger' : 'Rahul'} />
                <span>
                  {c.name}
                  <small>
                    {written ? (written.accepted[i] ? '201 Created' : '409 Conflict') : c.req}
                  </small>
                </span>
                <i />
              </button>
            )
          })}
          <button className="service api" onClick={() => open('System logs')}>
            <ServerArt />
            <strong>Booking API</strong>
            <small>
              <span className="dot green" />
              Online
            </small>
          </button>
          <button
            className={'service db ' + (trouble ? 'conflict' : '')}
            onClick={() => open('Database')}
          >
            <DbArt alert={trouble} />
            <strong>Seat database</strong>
            <small className={trouble ? 'red' : 'green'}>
              <span className="dot" />
              {trouble ? 'Conflict' : count ? 'Reserved' : 'Available'}
            </small>
          </button>
          <button
            className={'mid ' + (trouble ? 'red' : 'green')}
            title="Inspect writes"
            onClick={() => open('Database')}
          >
            {trouble ? (
              <TriangleAlert size={16} />
            ) : count ? (
              <Check size={15} />
            ) : (
              <Activity size={15} />
            )}
          </button>
          <div className="wireLabel">
            {count ? count + ' write' + (count === 1 ? '' : 's') : 'Seat 12A'}
          </div>
        </div>
        <div className="transport">
          <div className="row controls">
            <button
              className="icon"
              title="Previous event (←)"
              disabled={!step}
              onClick={() => seek(step - 1)}
            >
              <SkipBack />
            </button>
            <button
              className="bigplay"
              title={playing ? 'Pause' : 'Play replay (Space)'}
              onClick={toggle}
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              className="icon"
              title="Next event (→)"
              disabled={last}
              onClick={() => seek(step + 1)}
            >
              <SkipForward />
            </button>
          </div>
          <div className="scrub">
            <div className="row timelineTitle" aria-live="polite">
              <b>Replay</b>
              <span>
                {last
                  ? run.ok
                    ? s.stage === 2 && !run.emails
                      ? 'Email mismatch'
                      : 'One booking'
                    : 'Conflict detected'
                  : !step
                    ? 'Requests received'
                    : customers[at.actor].name + ' · ' + at.message.split(' →')[0]}
              </span>
            </div>
            <div className="events" role="group" aria-label="Incident events">
              {times.map((t, i) => {
                const e = run.events[i - 1]
                const label =
                  i === 0
                    ? 'Start'
                    : i === 5
                      ? 'Result'
                      : (e.write
                          ? e.changed
                            ? 'Write '
                            : 'Deny '
                          : e.message.startsWith('Read')
                            ? 'Read '
                            : 'Start ') + run.order[i - 1]
                return (
                  <button
                    key={i}
                    className={'event ' + (i > 0 && i < 5 ? 'e' + e.actor : '')}
                    aria-pressed={i === step}
                    title={t + ' · ' + (e ? e.message : label)}
                    onClick={() => seek(i)}
                    onPointerEnter={(ev) => {
                      if (ev.buttons === 1 && ev.pointerType === 'mouse') seek(i)
                    }}
                  >
                    {i > 0 && i < 5 && <i className="dot" />}
                    {label}
                  </button>
                )
              })}
            </div>
          </div>
          <button
            className="speed"
            title="Change playback speed"
            onClick={() => setSpeed(speed === 2 ? 0.5 : speed * 2)}
          >
            {speed}×
          </button>
          <button className="icon rewind" onClick={() => seek(0)} title="Rewind to start">
            <RotateCcw />
          </button>
        </div>
      </section>
      <Inspector run={run} open={open} />
    </div>
  )
}

function Inspector({ run, open }: { run: Run; open: (p: Panel, i?: number) => void }) {
  const { s, focus, select, update, play, mark } = useSim()
  const [filter, setFilter] = useState(''),
    [finding, setFinding] = useState(false),
    [detail, setDetail] = useState(-1)
  const { step, tab } = s
  const current = run.events[Math.min(4, step) - 1]
  const events = run.events.slice(0, step)
  const logList = useRef<HTMLDivElement>(null)
  useEffect(() => {
    setDetail(-1)
    setFilter('')
    setFinding(false)
  }, [tab, focus])
  useEffect(() => {
    if (logList.current) logList.current.scrollTop = logList.current.scrollHeight
  }, [step, tab, run])
  const logs = [
    { actor: -1, level: 'INFO', msg: 'POST /bookings   ·   KA-204   ·   seat 12A   × 2' },
    ...events.map((e) => ({
      actor: e.actor,
      level: e.rows.length > 1 ? 'WARN' : e.write && e.accepted[e.actor] ? 'OK' : 'INFO',
      msg: customers[e.actor].req + '   ' + e.message,
    })),
    ...(step === 5
      ? [
          {
            actor: -1,
            level: !run.ok ? 'ERROR' : s.stage === 2 && !run.emails ? 'WARN' : 'OK',
            msg: !run.ok
              ? run.rows.length > 1
                ? 'Conflict: seat 12A has two confirmed bookings'
                : 'Booking invariant violated'
              : s.stage === 2 && !run.emails
                ? 'Incorrect confirmation emails'
                : 'Verified one confirmed booking',
          },
        ]
      : []),
  ]
  const entries = logs
    .map((l, i) => ({ ...l, i }))
    .filter(
      (l) =>
        (focus === -1 || l.actor === focus || l.actor === -1) &&
        (l.msg + l.level + times[l.i]).toLowerCase().includes(filter.toLowerCase()),
    )
  const inspect = (i: number, id: number) => {
    play(false)
    update({ step: i })
    select(id)
    mark('timeline')
  }
  return (
    <section className="card inspector">
      <div className="tabs">
        {panels.map((t, i) => {
          const Icon = icons[i]
          return (
            <button className={tab === t ? 'active' : ''} key={t} onClick={() => open(t)}>
              <Icon />
              {t}
            </button>
          )
        })}
        {tab === 'System logs' && (
          <button
            className="icon"
            onClick={() => {
              setFilter('')
              setFinding(!finding)
            }}
            title="Search logs"
          >
            {finding ? <X /> : <Search />}
          </button>
        )}
      </div>
      {finding && (
        <input
          className="find"
          autoFocus
          placeholder="Search events, codes or timestamps"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      )}
      {focus !== -1 && (
        <div className="filter">
          {customers[focus].id} · {customers[focus].req}{' '}
          <button className="icon" onClick={() => select(-1)} title="Clear focus">
            <X />
          </button>
        </div>
      )}
      {tab === 'System logs' ? (
        <div className="logs" ref={logList}>
          {entries.map((l) => (
            <button
              key={l.i}
              onClick={() => inspect(l.i, l.actor)}
              className={'log ' + l.level + (l.i === step ? ' latest' : '')}
            >
              <time>{times[l.i]}</time>
              <b>{l.level}</b>
              <span>{l.msg}</span>
            </button>
          ))}
          {!entries.length && <p className="padded muted">No matching events at this point.</p>}
        </div>
      ) : tab === 'Database' ? (
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                {['booking_id', 'passenger', 'bus', 'seat', 'status'].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {current?.rows.map((i) => (
                <tr key={i} className={focus === i ? 'selected' : ''}>
                  <td>
                    <button className="link" onClick={() => open('API requests', i)}>
                      {customers[i].id}
                      <ArrowUpRight />
                    </button>
                  </td>
                  <td>{customers[i].name}</td>
                  <td>KA-204</td>
                  <td className={current.rows.length > 1 ? 'red' : ''}>12A</td>
                  <td className="green">Confirmed</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!current?.rows.length && (
            <p className="padded muted">No tickets written yet. Seat 12A is free.</p>
          )}
          {s.stage === 2 && (
            <p className="padded">
              Emails to {current?.mail.map((i) => customers[i].name).join(', ') || 'nobody yet'}
            </p>
          )}
        </div>
      ) : (
        <div className="requests">
          {customers.map((c, i) => {
            const index = events.findIndex((e) => e.write && e.actor === i)
            const ok = current?.accepted[i]
            return (
              <div key={i} className={focus === i ? 'selected' : ''}>
                <button className="line" onClick={() => setDetail(detail === i ? -1 : i)}>
                  <span>{c.req}</span>
                  <b className="green">POST</b> /bookings{' '}
                  <span>{index < 0 ? 'Pending' : ok ? '201 Created' : '409 Conflict'}</span>
                  <ChevronRight />
                </button>
                {(detail === i || focus === i) && (
                  <div className="payload">
                    <code>
                      {JSON.stringify({
                        passenger: c.name,
                        seat: '12A',
                        bus: 'KA-204',
                        booking_id: ok ? c.id : null,
                      })}
                    </code>
                    {index >= 0 && (
                      <button
                        className="link"
                        onClick={() => {
                          inspect(index + 1, i)
                          open('Database', i)
                        }}
                      >
                        View write attempt <ArrowUpRight />
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
