import { useState, lazy, Suspense } from 'react'
import {
  Play,
  FileCode2,
  RotateCcw,
  FlaskConical,
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  Lightbulb,
} from 'lucide-react'
import { bookingResult } from './incidentRoom'
import { useSim } from './model'
import { broken, noisy, atomic, guarded, quiet, simulate } from './engine.mjs'
const Editor = lazy(() => import('./CodeEditor'))
export function Lab() {
  const { s, results, passed, update, mark, toast, go, reactTo, sendTo } = useSim()
  const [issue, setIssue] = useState('')
  const first = s.stage === 1,
    code = first ? s.patch : s.mail
  const edit = (v: string) => {
    setIssue('')
    update(first ? { patch: v, after: false } : { mail: v, after: true })
  }
  function run() {
    try {
      const runs = simulate(s.patch, s.mail)
      const pass = runs.every((r) => (first ? r.ok : r.emails))
      setIssue('')
      const idx = runs.findIndex((r) => (first ? !r.ok : !r.emails))
      update({
        tested: s.patch,
        lastRun: bookingResult(runs, s.stage),
        verified: s.mail,
        tries: s.tries + 1,
        order: idx < 0 ? 1 : idx,
        step: 5,
        after: true,
      })
      toast(pass ? 'All 6 schedules passed.' : 'Some schedules failed. Select a row to investigate.')
      mark('lab')
    } catch (e) {
      setIssue((e as Error).message)
      reactTo({ type: 'error', detail: (e as Error).message })
    }
  }
  const total = results?.filter((r) => (first ? r.ok : r.emails)).length
  return (
    <div className="stack">
      <section className="card">
        <div className="bar">
          <h2>
            <FileCode2 />
            {first ? 'booking.js' : 'notifications.js'}
          </h2>
          <button className="subtle" onClick={() => edit(first ? broken : noisy)}>
            <RotateCcw />
            Reset code
          </button>
        </div>
        <p className="mission">
          {first
            ? 'Save exactly one booking for seat 12A. Return true only for the passenger who got the seat.'
            : 'The seat is protected, but both passengers get emails. Notify only the passenger whose booking succeeded.'}
        </p>
        <Suspense fallback={<p className="padded">Loading editor…</p>}>
          <Editor source={code} onChange={edit} />
        </Suspense>
        {issue && (
          <div role="alert" className="warning">
            {issue}
          </div>
        )}
        <div className="bar pad">
          <button
            className="subtle"
            onClick={() =>
              sendTo(
                first ? 'Arjun' : 'Ananya',
                'Give me one hint on the ' +
                  (first ? 'booking' : 'email') +
                  ' patch without showing code.',
              )
            }
          >
            <Lightbulb />
            Ask for a hint
          </button>
          <button className="primary" onClick={run}>
            <Play />
            Run 6 tests
          </button>
        </div>
        <details className="inside">
          <summary>
            <BookOpen />
            Patch reference & examples
          </summary>
          <p>
            This lab interprets a subset of JavaScript. Use const, if / else, return, booleans, !, ===,
            !==, && and ||. Each request has a read or preparation step and one write attempt.
          </p>
          {first ? (
            <>
              <p>
                <code>db.available(seat)</code> reads a snapshot. A competing request can write after
                this check.
              </p>
              <p>
                <code>db.insert(seat, passenger)</code> always writes and returns true.{' '}
                <code>db.insertUnique(seat, passenger)</code> atomically rejects a second ticket on this
                trip and returns false.
              </p>
              <div className="row wrap">
                <button className="secondary" onClick={() => edit(atomic)}>
                  Load atomic insert
                </button>
                <button className="secondary" onClick={() => edit(guarded)}>
                  Load guarded insert
                </button>
              </div>
            </>
          ) : (
            <>
              <p>
                <code>booked</code> is the accepted result. Each call to <code>notify(passenger)</code>{' '}
                sends a confirmation, even after a rejection.
              </p>
              <button className="secondary" onClick={() => edit(quiet)}>
                Load conditional notification
              </button>
            </>
          )}
        </details>
      </section>
      <section className="card">
        <div className="bar">
          <h2>
            <FlaskConical />
            Transaction orders
          </h2>
          <strong className={passed ? 'green' : ''}>{results ? total + ' / 6 passed' : 'Ready'}</strong>
        </div>
        {results ? (
          <>
            <div className="tableWrap">
              <table>
                <thead>
                  <tr>
                    <th>Schedule</th>
                    <th>Before</th>
                    <th>After</th>
                    <th>{first ? 'Tickets' : 'Emails'}</th>
                    <th>Replay</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r, i) => {
                    const ok = first ? r.ok : r.emails
                    return (
                      <tr key={i}>
                        <td>{r.order.split('').join(' · ')}</td>
                        <td>{first && (i === 0 || i === 5) ? 'Pass' : 'Fail'}</td>
                        <td className={ok ? 'green' : 'red'}>{ok ? 'Pass' : 'Fail'}</td>
                        <td>{first ? r.rows.length : r.mail.length}</td>
                        <td>
                          <button
                            className="link"
                            onClick={() => {
                              update({ order: i, after: true })
                              go('Simulator')
                            }}
                          >
                            Inspect <ArrowUpRight />
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="bar pad">
              <small>A = Rahul, B = Priya. Each appears twice.</small>
              {passed && (
                <button className="primary" onClick={() => go('Report')}>
                  Review incident <ArrowRight />
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="mission">
            The original booking handler fails 4 of 6 orders. Run your patch to compare the outcomes.
          </p>
        )}
      </section>
    </div>
  )
}
