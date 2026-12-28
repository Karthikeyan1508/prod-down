import { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react'
import {
  Network,
  AppWindow,
  Boxes,
  ChartColumn,
  CloudLightning,
  MonitorSmartphone,
  Printer,
  RefreshCw,
  MemoryStick,
  ScrollText,
  Cpu,
  Gauge,
  ListOrdered,
  ArrowRight,
  Server,
  Activity,
  Terminal,
  SkipBack,
  Play,
  SkipForward,
  Pause,
  RotateCcw,
  FileText,
  FlaskConical,
  ArrowUpRight,
  Lightbulb,
  FileCode2,
  CheckCircle2,
  TriangleAlert,
  SlidersHorizontal,
  Check,
  ChevronDown,
  Workflow,
  Database,
} from 'lucide-react'
import { policyResult } from './incidentRoom'
import { runSuite, policyFor } from './workloads.mjs'
import { starter } from './incidents.mjs'
import { useSim, type CheckRun, type Panel } from './model'
import { Telemetry } from './Telemetry'
import { symbols } from './Illustrations'

const Editor = lazy(() => import('./CodeEditor'))
const panels: Panel[] = ['System logs', 'Database', 'API requests']
const labels = ['Event log', 'Service state', 'Request trace']
const icons = [Terminal, Database, Workflow]
type Frame = { phase: string; values: string[]; metric: number; bad: boolean }

function frames(r: CheckRun) {
  return r.events as Frame[]
}
export function Operations() {
  const { s, c, checks, update, play, playing, mark, select, focus, reactTo } = useSim()
  const base = useMemo(() => runSuite(c), [c])
  const runs = s.after && checks ? checks : base,
    run = runs[s.order] ?? runs[0]
  const trace = frames(run),
    last = trace.length + 1,
    step = Math.min(last, s.step),
    ev = trace[Math.min(step, trace.length) - 1]
  const issue = run.ok ? -1 : trace.findIndex((e) => e.bad)
  const showIssue = step === last && issue >= 0
  const frame = showIssue ? trace[issue] : ev
  const eventID = (i: number) => 'evt-' + String(i).padStart(2, '0')
  const [speed, setSpeed] = useState(1)
  const serviceIcons: Record<string, (typeof Server)[]> = {
    payments: [symbols.payments, Server, ScrollText],
    query: [ListOrdered, Gauge, Database],
    cache: [symbols.cache, Database, AppWindow],
    pool: [Server, Network, Database],
    stream: [Boxes, Server, Printer],
    memory: [symbols.memory, Cpu, MemoryStick],
    pipeline: [ScrollText, Server, ChartColumn],
    retry: [MonitorSmartphone, RefreshCw, CloudLightning],
  }
  const nodes = serviceIcons[c.kind]
  const [cursor, setCursor] = useState(-1)
  const log = useRef<HTMLDivElement>(null)
  const bad = step === last ? !run.ok : ev?.bad
  const seek = (i: number) => {
    play(false)
    update({ step: i })
    mark('timeline')
  }
  function toggle() {
    if (step === last) update({ step: 0 })
    play(!playing)
    mark('timeline')
  }
  useEffect(() => {
    if (!playing) return
    if (step === last) {
      play(false)
      return
    }
    const t = setTimeout(() => update({ step: step + 1 }), 1300 / speed)
    return () => clearTimeout(t)
  }, [playing, step, last, speed])
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [step, s.tab, s.order])
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement).closest('button,select,input,textarea,dialog,[contenteditable]') ||
        document.querySelector('dialog[open]')
      )
        return
      if (e.code === 'Space') {
        e.preventDefault()
        toggle()
      }
      if (e.key === 'ArrowRight') seek(Math.min(last, step + 1))
      if (e.key === 'ArrowLeft') seek(Math.max(0, step - 1))
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  })
  function switchTab(i: number, node = -1) {
    update({ tab: panels[i] })
    select(node)
    mark(panels[i])
  }
  const stat = step === last ? (run.ok ? 'Verified' : 'Check failed') : ev?.phase || 'Ready'
  const lines = [
    'Begin · ' + run.title,
    ...trace.map((e) => e.phase + ' · ' + e.values.join(' → ')),
    (run.ok ? 'Verified · ' : 'Mismatch · ') + run.observed + ' · expected ' + run.expected,
  ]
  return (
    <div className="stack ops simStack">
      <Telemetry />
      <section className="card">
        <div className="bar">
          <h2>
            <Network />
            System map
            {showIssue && (
              <button
                className="faultJump"
                title="Jump to first warning"
                onClick={() => {
                  seek(issue + 1)
                  switchTab(0)
                }}
              >
                <TriangleAlert />
                {eventID(issue + 1)}
              </button>
            )}
          </h2>
          <div className="row opTools">
            {checks && (
              <label className="select tiny">
                <SlidersHorizontal />
                <select
                  aria-label="Replay source"
                  value={s.after ? 'patched' : 'original'}
                  onChange={(e) => {
                    play(false)
                    update({ after: e.target.value === 'patched', step: 99 })
                  }}
                >
                  <option value="original">Original</option>
                  <option value="patched">Patched</option>
                </select>
                <ChevronDown />
              </label>
            )}
            <label className="select tiny">
              <Workflow />
              <select
                aria-label="Workload"
                value={s.order}
                onChange={(e) => {
                  play(false)
                  update({ order: +e.target.value, step: 99 })
                }}
              >
                {runs.map((r, i) => (
                  <option key={i} value={i}>
                    {r.title}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
          </div>
        </div>
        <div
          className={'canvas nodes ' + (bad ? 'fault' : '')}
          style={{ '--tint': c.color } as React.CSSProperties}
        >
          <div className="nodeWire" aria-hidden>
            <div />
            <div />
          </div>
          {nodes.map((Icon, i) => (
            <button
              className={'node node' + i + (focus === i ? ' focused' : '')}
              key={i}
              title={frame?.values[i]}
              onClick={() => {
                play(false)
                reactTo({
                  type: 'inspect',
                  node: c.nodes[i],
                  index: i,
                  value: frame?.values[i] || '',
                  workload: run.title,
                })
                switchTab(1, i)
              }}
            >
              <span className="nodeBox">
                <i className="rack" />
                <i className="rack" />
                <span className="deviceGlyph">
                  <Icon />
                </span>
                {i === 2 && step === last && (bad ? <TriangleAlert /> : <CheckCircle2 />)}
              </span>
              <strong>{c.nodes[i]}</strong>
              <small>{frame?.values[i] || 'Waiting'}</small>
            </button>
          ))}
        </div>
        <div className="transport">
          <div className="row controls">
            <button
              className="icon"
              title="Previous event (←)"
              disabled={step === 0}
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
              disabled={step === last}
              onClick={() => seek(step + 1)}
            >
              <SkipForward />
            </button>
          </div>
          <div className="scrub">
            <div className="row timelineTitle">
              <b>Replay</b>
              <span className={bad ? 'red' : step === last ? 'green' : ''}>
                {stat} · {c.metric} {ev?.metric ?? 0}
              </span>
            </div>
            <div className="events" role="group" aria-label="Incident events">
              {lines.map((line, i) => (
                <button
                  className="event"
                  key={i}
                  title={line}
                  aria-label={line}
                  aria-pressed={step === i}
                  onClick={() => seek(i)}
                >
                  {i === 0 ? (
                    'Start'
                  ) : i === last ? (
                    'Result'
                  ) : (
                    <>
                      <span className="eventLong">{trace[i - 1].phase}</span>
                      <span className="eventShort">{i}</span>
                    </>
                  )}
                </button>
              ))}
            </div>
          </div>
          <button
            className="speed"
            title="Change speed"
            onClick={() => setSpeed(speed === 2 ? 0.5 : speed * 2)}
          >
            {speed}×
          </button>
          <button className="icon rewind" title="Rewind to start" onClick={() => seek(0)}>
            <RotateCcw />
          </button>
        </div>
      </section>
      <section className="card inspector">
        <div className="tabs">
          {panels.map((tab, i) => {
            const Icon = icons[i]
            return (
              <button key={i} className={tab === s.tab ? 'active' : ''} onClick={() => switchTab(i)}>
                <Icon />
                {labels[i]}
              </button>
            )
          })}
        </div>
        {s.tab === panels[0] ? (
          <div ref={log} className="logs">
            {lines.slice(0, step + 1).map((line, i) => {
              const level = i === last ? (run.ok ? 'OK' : 'ERROR') : trace[i - 1]?.bad ? 'WARN' : 'INFO'
              return (
                <button key={i} className={'log ' + level} onClick={() => seek(i)}>
                  <time>{eventID(i)}</time>
                  <b>{level}</b>
                  <span>{line}</span>
                </button>
              )
            })}
          </div>
        ) : s.tab === panels[1] ? (
          <div className="tableWrap">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Observed state</th>
                </tr>
              </thead>
              <tbody>
                {c.nodes.map((name, i) => (
                  <tr key={i} className={focus === i ? 'selected' : ''}>
                    <td>{name}</td>
                    <td>{frame?.values[i] || 'Waiting for events'}</td>
                  </tr>
                ))}
                <tr>
                  <td>{c.metric}</td>
                  <td>{ev?.metric ?? 0}</td>
                </tr>
                {step === last && (
                  <tr>
                    <td>Expected</td>
                    <td className={run.ok ? 'green' : 'red'}>{run.expected}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="requests">
            {trace.slice(0, step).map((e, i) => (
              <div key={i}>
                <button className="line" onClick={() => setCursor(i === cursor ? -1 : i)}>
                  <b>#{i + 1}</b>
                  {e.phase}
                  <span>{e.values[0]}</span>
                  <ChevronDown />
                </button>
                {cursor === i && (
                  <div className="payload">
                    {c.nodes[1]} · {e.values[1]} → {e.values[2]}
                    <button
                      className="link"
                      onClick={() => {
                        seek(i + 1)
                        switchTab(1)
                      }}
                    >
                      Inspect state <ArrowUpRight />
                    </button>
                  </div>
                )}
              </div>
            ))}
            {!step && <p className="padded">Start the replay to see requests.</p>}
          </div>
        )}
      </section>
    </div>
  )
}

export function Records() {
  const { c, update, go, mark } = useSim()
  return (
    <section className="card records">
      <div className="bar">
        <h2>
          <FileText />
          Incident evidence
        </h2>
        <small>INC-{c.id}</small>
      </div>
      <div className="tickets">
        {c.artifacts.map(([title, ...lines], i) => (
          <article key={i}>
            <h3>
              {i ? <Activity /> : <FileText />}
              {title}
            </h3>
            <ul>
              {lines.map((line, j) => (
                <li key={j}>{line}</li>
              ))}
            </ul>
            <button
              className="link"
              onClick={() => {
                mark('timeline')
                update({
                  order: 0,
                  step: i ? 99 : 1,
                  after: false,
                  tab: i ? 'Database' : 'API requests',
                })
                go('Simulator')
              }}
            >
              {i ? 'Inspect result' : 'Trace input'}
              <ArrowUpRight />
            </button>
          </article>
        ))}
      </div>
      <p className="mission">
        <strong>Acceptance rule</strong>
        <br />
        {c.guard}
      </p>
    </section>
  )
}

export function PolicyLab() {
  const { s, c, checks, passed, go, update, reactTo, sendTo, mark } = useSim()
  const [code, showCode] = useState(false),
    [error, setError] = useState('')
  const baseline = useMemo(() => runSuite(c), [c])
  const count = checks?.filter((r) => r.ok).length ?? 0
  const original = starter(c)
  const [hint, showHint] = useState(c.level === 0)
  const setPatch = (patch: string) => {
    update({ patch, after: false })
    setError('')
  }
  let values: Record<string, string> | null
  try {
    values = policyFor(c, s.patch)
  } catch {
    values = null
  }
  const test = () => {
    try {
      const suite = runSuite(c, s.patch)
      const first = suite.findIndex((r) => !r.ok)
      update({
        tested: s.patch,
        lastRun: policyResult(suite, c.kind),
        tries: s.tries + 1,
        after: true,
        order: Math.max(first, 0),
        step: 99,
        tab: 'System logs',
      })
      mark('lab')
      setError('')
    } catch (e) {
      setError((e as Error).message)
      reactTo({ type: 'error', detail: (e as Error).message })
    }
  }
  return (
    <div className="stack policy">
      <section className="card">
        <div className="bar">
          <h2>
            <FileCode2 />
            {c.file}
          </h2>
          <div className="row">
            <button className="subtle" onClick={() => showCode(!code)}>
              {code ? 'Settings' : 'Edit JSON'}
            </button>
            <button className="subtle" onClick={() => setPatch(original)}>
              <RotateCcw />
              Reset
            </button>
          </div>
        </div>
        {code ? (
          <Suspense fallback={<p className="padded">Loading editor…</p>}>
            <Editor source={s.patch} onChange={setPatch} />
          </Suspense>
        ) : values ? (
          <div className="policies">
            {c.fields.map((f) => (
              <div role="group" className="setting" aria-label={f.label} key={f.key}>
                <div>
                  <strong>{f.label}</strong>
                  <small>{f.help}</small>
                </div>
                <div className="choiceSet">
                  {f.options.map((v) => (
                    <button
                      key={v}
                      aria-pressed={values?.[f.key] === v}
                      onClick={() => setPatch(JSON.stringify({ ...values, [f.key]: v }, null, 2))}
                    >
                      {values?.[f.key] === v && <Check />}
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="warning">Correct the JSON or reset to use settings.</p>
        )}
        {error && (
          <div role="alert" className="warning">
            {error}
          </div>
        )}
        <div className="bar pad">
          <button className="subtle" onClick={() => showHint(!hint)}>
            <Lightbulb />
            {hint ? 'Hide clue' : 'Show clue'}
          </button>
          <button className="primary" onClick={test}>
            <Play />
            Run {baseline.length} tests
          </button>
        </div>
        {hint && (
          <div className="clue">
            {c.clue}{' '}
            <button
              className="link"
              onClick={() =>
                sendTo('Arjun', 'Give me a hint on ' + c.title + ' without revealing the answer.')
              }
            >
              Ask Arjun <ArrowUpRight />
            </button>
          </div>
        )}
        <details className="inside">
          <summary>Configuration reference</summary>
          {c.fields.map((f) => (
            <p key={f.key}>
              <code>{f.key}</code> · {f.options.join(' / ')}
              <br />
              {f.help}
            </p>
          ))}
          {c.level === 0 && (
            <p>Compare each failing workload against the acceptance rule in Evidence.</p>
          )}
        </details>
      </section>
      <section className="card">
        <div className="bar">
          <h2>
            <FlaskConical />
            Workload tests
          </h2>
          <strong className={passed ? 'green' : ''}>
            {checks ? count + ' / ' + baseline.length + ' passed' : 'Baseline'}
          </strong>
        </div>
        <div className="tableWrap">
          <table>
            <thead>
              <tr>
                <th>Workload</th>
                <th>Expected</th>
                <th>{checks ? 'Patched' : 'Original'}</th>
                <th>Replay</th>
              </tr>
            </thead>
            <tbody>
              {(checks ?? baseline).map((r, i) => (
                <tr key={i}>
                  <td>{r.title}</td>
                  <td>{r.expected}</td>
                  <td className={r.ok ? 'green' : 'red'}>{r.observed}</td>
                  <td>
                    <button
                      className="link"
                      onClick={() => {
                        update({ order: i, after: !!checks, step: 99, tab: 'System logs' })
                        go('Simulator')
                      }}
                    >
                      Inspect <ArrowUpRight />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {passed ? (
          <div className="bar pad">
            <span className="green">All workloads verified</span>
            <button className="primary" onClick={() => go('Report')}>
              Review incident <ArrowRight />
            </button>
          </div>
        ) : (
          <p className="mission">
            {checks ? 'Inspect a failing replay and adjust the policy.' : c.guard}
          </p>
        )}
      </section>
    </div>
  )
}
