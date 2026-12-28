import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  CirclePause,
  Headphones,
  Siren,
  Radio,
  ShieldCheck,
  Undo2,
  Users,
  X,
  Workflow,
  ChevronRight,
  Gauge,
  Bot,
} from 'lucide-react'
import { useSim, time, post, type Name } from './model'
import { book, rank, statusLine } from './live.mjs'
import { candidates, crewKey, rolesAtWork } from './crew.mjs'
import { Avatar } from './Art'
import { latest } from './incidentRoom'

function useCrew() {
  const { s, c, paused, configured, reactTo } = useSim()
  const l = s.live
  const [working, work] = useState('')
  const [visible, show] = useState(!document.hidden)
  useEffect(() => {
    const listener = () => show(!document.hidden)
    document.addEventListener('visibilitychange', listener)
    return () => document.removeEventListener('visibilitychange', listener)
  }, [])
  const key = crewKey(s)
  const ready =
    visible &&
    !paused &&
    l.agents &&
    !l.closed &&
    (!!l.requested ||
      (s.elapsed >= l.nextTask && l.tasks.length < 12 && s.elapsed - s.lastActivity >= 3))
  const running = useRef(false)
  const active = !paused && visible && (ready || running.current)
  useEffect(() => {
    if (!ready) {
      work('')
      running.current = false
      return
    }
    const options = candidates(s, c)
    if (!options.length) {
      work('')
      running.current = false
      return
    }
    running.current = true
    const ctrl = new AbortController()
    let timer: number
    async function decide() {
      let choice = options[0]
      const ai = configured && l.ai && !l.requested
      work(
        l.requested
          ? l.requested + ' is investigating'
          : l.partner
            ? l.partner + ' is verifying'
            : ai
              ? 'Team reviewing evidence'
              : choice.by + ' is investigating',
      )
      let generated = false
      if (ai)
        try {
          const data = await post(
            'crew',
            {
              incident: c.id,
              context: [
                s.role,
                s.page,
                statusLine(s, c),
                s.shared,
                ...s.activity.slice(-3).map((a) => a.event),
              ]
                .join(' · ')
                .slice(0, 850),
              notes: l.tasks.slice(-3).map((t) => t.by + ' · ' + t.fact),
              options: options.map((o) => ({ by: o.by, label: o.label, fact: o.fact })),
            },
            ctrl.signal,
          )
          if (options[data.index] && data.question) {
            choice = { ...options[data.index], question: data.question, partner: data.partner }
            generated = true
          }
        } catch {
          /* Keep the measured finding if AI planning is unavailable. */
        }
      if (ctrl.signal.aborted) return
      work(choice.by + ' · ' + choice.label)
      timer = window.setTimeout(
        () => {
          running.current = false
          work('')
          reactTo({ type: 'finding', task: { ...choice, ai: generated }, key })
        },
        l.requested ? 400 : 1200,
      )
    }
    void decide()
    return () => {
      ctrl.abort()
      clearTimeout(timer)
      running.current = false
    }
  }, [active, key, configured, reactTo, l.tasks.length, Math.floor(l.age / 60)])
  return working
}
export function Bridge() {
  const { s, c, reactTo, paused, configured, go } = useSim()
  const l = s.live
  const dialog = useRef<HTMLDialogElement>(null)
  const [title, cost, downstream, effect, unit] = book(c, s)
  const working = useCrew()
  const degraded = rank(l) >= 2
  const recent = l.tasks.at(-1)
  const control = (action: string) => reactTo({ type: 'control', action })
  const close = () => dialog.current?.close()
  const tone = l.closed ? 'calm' : degraded ? 'hot' : l.held ? 'calm' : ''
  const failed = (latest(s)?.first ?? -1) >= 0
  const detail = l.closed
    ? 'Normal traffic restored'
    : l.canary
      ? 'Canary · rollback in ' + l.canary + 's'
      : degraded
        ? downstream + ' degraded'
        : l.held
          ? title
          : working || (recent ? recent.by + ' · ' + recent.label : 'Monitoring ' + c.nodes[1])
  return (
    <>
      <section className={'bridge ' + tone} aria-label="Simulated production">
        <span className="pulseLabel">
          {paused ? <CirclePause /> : degraded ? <Siren /> : <Activity />}
          {paused ? 'Paused clock' : l.closed ? 'Recovered' : degraded ? 'Alert' : 'Live'}
        </span>
        <span>
          <b>{l.affected}</b> {unit}
        </span>
        <span>
          <b>{l.cases}</b> {l.cases === 1 ? 'report' : 'reports'}
        </span>
        <span className="bridgeNote">
          {working && !degraded && !l.held ? <Users /> : <Workflow />}
          {detail}
        </span>
        {l.canary > 0 && (
          <button className="undoNow" onClick={() => control('rollback')}>
            Roll back
          </button>
        )}
        <button className="respond" onClick={() => dialog.current?.showModal()}>
          <ShieldCheck />
          Response {l.speed > 1 ? '· 4×' : ''}
          <ChevronRight />
        </button>
      </section>
      <dialog
        className="responseSheet"
        ref={dialog}
        aria-label="Incident response"
        onClick={(e) => {
          if (e.target === dialog.current) close()
        }}
      >
        <div className="modal form">
          <div className="row">
            <h2>
              <Radio />
              Incident response
            </h2>
            <button className="icon" aria-label="Close response" onClick={close}>
              <X />
            </button>
          </div>
          <div className={'impactSummary ' + tone}>
            <strong>{statusLine(s, c)}</strong>
            <p>
              {l.closed
                ? 'Recovery verified across the modeled workloads.'
                : degraded
                  ? effect
                  : l.held
                    ? 'Impact is slowing. Total counts include earlier reports.'
                    : 'Counts accumulate while the simulated incident is active. The replay preserves the original evidence.'}
            </p>
          </div>
          {!l.closed && (
            <>
              <div className="row">
                <h2>Temporary mitigation</h2>
                <button
                  className="subtle"
                  onClick={() => control('speed')}
                  title="Change simulation speed"
                >
                  <Gauge /> {l.speed}× clock
                </button>
              </div>
              <div className="runbook">
                <strong>{title}</strong>
                <p>{cost}</p>
                <button disabled={!!l.canary} className="secondary" onClick={() => control('hold')}>
                  {l.held ? <Undo2 /> : <ShieldCheck />}
                  {l.held ? 'Lift restriction' : 'Apply mitigation'}
                </button>
                {l.canary > 0 ? (
                  <button className="primary" onClick={() => control('rollback')}>
                    <Undo2 />
                    Roll back · {l.canary}s
                  </button>
                ) : (
                  failed && (
                    <details>
                      <summary>Simulate a risky release</summary>
                      <p>
                        This patch failed testing. A 5% canary will degrade {downstream} until rollback,
                        for up to 20 simulated seconds.
                      </p>
                      <button className="secondary" onClick={() => control('canary')}>
                        Start 5% canary
                      </button>
                    </details>
                  )
                )}
              </div>
            </>
          )}
          <div className="row">
            <h2>
              <Bot />
              Team investigations
            </h2>
            <button className="subtle" onClick={() => control('agents')} aria-pressed={l.agents}>
              {l.agents ? 'Pause team' : 'Resume team'}
            </button>
          </div>
          <small>
            {working ||
              (!l.agents
                ? 'Autonomous checks paused.'
                : l.closed
                  ? 'Investigation complete.'
                  : l.partner
                    ? l.partner + ' will cross-check the last finding.'
                    : 'Assign a read-only check or let the team pick the next one.')}
          </small>
          {l.agents && !l.closed && (
            <div className="delegates">
              {(Object.keys(rolesAtWork) as Name[]).map((name) => (
                <button
                  key={name}
                  disabled={!!l.requested}
                  onClick={() => reactTo({ type: 'assign', by: name })}
                >
                  <Avatar who={name} />
                  <span>
                    {name}
                    <small>{rolesAtWork[name]}</small>
                  </span>
                </button>
              ))}
            </div>
          )}
          {configured && (
            <label className="aiOption">
              <input type="checkbox" checked={l.ai} onChange={() => control('ai')} />
              Let Sarvam choose investigations and ask follow-ups
            </label>
          )}
          <small>
            Automatic checks use simulated records and test results. AI planning sends recent activity
            and findings to Sarvam and may use credits.
          </small>
          {!!l.tasks.length && (
            <div className="findings">
              {l.tasks
                .slice()
                .reverse()
                .map((t, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      close()
                      go(t.link)
                    }}
                  >
                    <Avatar who={t.by as Name} />
                    <span>
                      <strong>
                        {t.by} · {t.label}
                      </strong>
                      <small>{t.fact}</small>
                      <small>
                        {time(t.at)} · {t.ai ? 'AI' : 'Local'} · {t.link}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ))}
            </div>
          )}
          <button className="primary" onClick={close}>
            <Headphones />
            Back to incident
          </button>
        </div>
      </dialog>
    </>
  )
}
