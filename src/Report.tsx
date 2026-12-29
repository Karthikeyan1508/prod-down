import { useState } from 'react'
import {
  ChartNoAxesColumn,
  Download,
  ArrowRight,
  Brain,
  MessageSquareText,
  Database,
  FileSearch,
  GitPullRequest,
  Search,
  PenLine,
  Mic,
  Square,
  LoaderCircle,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react'
import { useSim, post, time } from './model'
import { statusLine, phases } from './live.mjs'
import { noisy } from './engine.mjs'
import { runSuite } from './workloads.mjs'
import { useRef, useEffect } from 'react'

const originalSkills = ['Root cause', 'Database integrity', 'Evidence', 'Fix rationale', 'Communication']
const originalPraise = [
  'You explain why both reads succeeded before the seat changed.',
  'You identify the rule that protects the seat for the entire trip.',
  'Your diagnosis connects to a specific observation in the replay.',
  'You account for the second write when two requests compete.',
  'You explain the passenger impact and the response clearly.',
]
const categoryIcons = [Search, Database, FileSearch, GitPullRequest, MessageSquareText]
const originalTips = [
  'Describe the order of both reads relative to the first write.',
  'State the rule the database must enforce for each bus trip and seat.',
  'Cite a request, booking ID or a replay result.',
  'Explain what happens to the losing request and why.',
  'Summarize the passenger impact and the next step in plain language.',
]
export function Report() {
  const { s, c, checks, update, toast, mark, passed, go, results, done } = useSim()
  const booking = c.kind === 'tickets'
  const baseline = booking ? [] : runSuite(c)
  const reference = baseline.filter((r) => r.ok).length
  const tested = (checks ?? baseline).filter((r) => r.ok).length
  const skills = booking
    ? originalSkills
    : ['Root cause', 'System constraint', 'Evidence', 'Fix rationale', 'Communication']
  const tips = booking
    ? originalTips
    : [
        c.clue,
        'Explain what the system must guarantee. ' + c.guard,
        'Cite a specific trace, measurement or workload.',
        'Describe each change and the edge case it protects against.',
        'Describe the user impact and how you verified recovery.',
      ]
  const praise = booking
    ? originalPraise
    : [
        'You connect the failure to the behavior of ' + c.nodes[1] + '.',
        'You identify the required outcome. ' + c.guard,
        'Your explanation includes concrete evidence.',
        'You explain how the proposed changes prevent a repeat failure.',
        'Your update covers user impact and verification.',
      ]
  const [busy, setBusy] = useState(false)
  const [writing, setWriting] = useState(false)
  const [listening, listen] = useState(false),
    [transcribing, transcribe] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null),
    mounted = useRef(true)
  useEffect(
    () => () => {
      mounted.current = false
      if (recorder.current?.state === 'recording') recorder.current.stop()
    },
    [],
  )
  async function dictate() {
    if (listening) {
      recorder.current?.stop()
      return
    }
    let stream: MediaStream | undefined
    try {
      transcribe(true)
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const mic = (recorder.current = new MediaRecorder(stream))
      const chunks: Blob[] = []
      mic.ondataavailable = (e) => chunks.push(e.data)
      mic.onstop = async () => {
        stream?.getTracks().forEach((t) => t.stop())
        if (!mounted.current) return
        listen(false)
        transcribe(true)
        const form = new FormData()
        form.set('file', new Blob(chunks, { type: mic.mimeType }), 'response.webm')
        try {
          form.set('lang', s.lang)
          const result = await post('listen', form)
          if (mounted.current) update({ answer: (s.answer + ' ' + result.text).trim().slice(0, 2200) })
        } catch (e) {
          toast((e as Error).message)
        } finally {
          transcribe(false)
        }
      }
      mic.start()
      listen(true)
      transcribe(false)
      setTimeout(() => {
        if (mic.state === 'recording') mic.stop()
      }, 25000)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      transcribe(false)
      toast('Microphone unavailable. Check permission or type your explanation.')
    }
  }
  const valid = !!s.scores.length && s.answer === s.evaluated
  const strong = valid && s.scores[0] >= 65 && s.scores[3] >= 50
  const count = results?.filter((r) => r.ok).length ?? (s.stage === 2 ? 6 : 2)
  async function grade() {
    setBusy(true)
    const answer = s.answer.trim()
    setWriting(false)
    try {
      const { scores } = await post('assess', { answer, incident: c.id })
      update({ scores, evaluated: answer, answer, grader: 'Sarvam Prism' })
      mark('assessment')
    } catch (e) {
      toast((e as Error).message)
      const scores = !booking
        ? [
            ...[0, 2].map(
              (i) => c.terms.slice(i, i + 2).filter((t) => new RegExp(t, 'i').test(answer)).length * 50,
            ),
            /\d/.test(answer) ? 75 : 0,
            c.terms.slice(2).every((t) => new RegExp(t, 'i').test(answer)) ? 75 : 25,
            /customer|user|verify|replay|test/i.test(answer) ? 65 : 20,
          ]
        : [
            [/race|concurr|simult|both/i, /before|read|check/i],
            [/unique|constraint|atomic/i, /seat|trip|12a/i],
            [/req-|bk1029|12a/i, /six|6|10:42/i],
            [/insertUnique|atomic|constraint/i, /reject|false|declin|conflict/i],
            [/passenger|customer/i, /confirm|test|verif/i],
          ].map((pair) => pair.filter((p) => p.test(answer)).length * 50)
      update({ scores, evaluated: answer, answer, grader: 'Offline keyword check · English only' })
    } finally {
      setBusy(false)
    }
  }
  function advance() {
    update({
      stage: 2,
      mail: strong
        ? noisy
        : 'function afterBooking(booked, passenger) {\n  // Which result should stop the email?\n  if (false) return\n  notify(passenger)\n}',
      verified: '',
      step: 5,
      after: true,
      tab: 'Database',
      order: 1,
    })
    go('Patch lab')
  }
  function download() {
    const report = [
      '# ProdDown • INC-' + c.id + ' · ' + c.title,
      '',
      s.name + ' · ' + s.role + ' · ' + time(s.elapsed) + ' elapsed · ' + s.tries + ' test runs',
      '',
      ...(!booking
        ? [
            c.impact,
            'Policy checks ' +
              (checks ? tested + '/' + baseline.length : 'pending') +
              ' · baseline ' +
              reference +
              '/' +
              baseline.length,
            ...(checks ?? baseline).map(
              (r) => '- ' + r.title + ' · ' + r.observed + ' · ' + (r.ok ? 'pass' : 'fail'),
            ),
          ]
        : [
            'KA-204 / 12A — Rahul BK10293 and Priya BK10294 both received confirmations.',
            'Original bookings passed 2/6. ' +
              (results
                ? 'Current booking schedules passed ' + count + '/6.'
                : 'Current patch untested.'),
            s.stage === 2 && results
              ? 'Correct emails ' + results.filter((r) => r.emails).length + '/6.'
              : 'Follow-up pending.',
            ...(results?.map(
              (r) =>
                '- ' +
                r.order +
                ' — bookings ' +
                (r.ok ? 'pass' : 'fail') +
                (s.stage === 2 ? ' · emails ' + (r.emails ? 'pass' : 'fail') : ' '),
            ) || []),
          ]),
      '',
      '## Production impact (simulation)',
      statusLine(s, c),
      'Peak phase · ' +
        phases[s.live.peak] +
        ' · ' +
        s.live.interventions +
        ' temporary controls · ' +
        s.live.regressions +
        ' failed canaries',
      '',
      '## Team findings',
      ...s.live.tasks.map((t) => '- T+' + time(t.at) + ' ' + t.by + ' · ' + t.fact),
      '',
      '## Timeline',
      ...s.activity.map((a) => '- T+' + time(a.at) + ' ' + a.event),
      '',
      '## Diagnosis',
      s.answer || 'Pending',
      '',
      valid ? s.grader : 'Assessment pending',
      ...(valid
        ? s.scores.map((n, i) => '- ' + skills[i] + ' ' + n + '/100 ' + (n < 70 ? tips[i] : ''))
        : []),
      '',
      '## Changes',
      booking ? '~~~js' : '~~~json',
      s.patch,
      s.stage === 2 ? s.mail : '',
      '~~~',
      '',
      '## Support update',
      s.notes,
      s.translation,
    ].join('\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([report], { type: 'text/markdown' }))
    a.download = 'INC-' + c.id + '-review.md'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="stack">
      <section className="card">
        <div className="bar">
          <h2>
            <ChartNoAxesColumn />
            Resolution report
          </h2>
          <button className="subtle" onClick={download}>
            <Download />
            Export
          </button>
        </div>
        <div className="metrics">
          {!booking ? (
            <>
              <div>
                <small>Passing workloads</small>
                <strong className={passed ? 'green' : ''}>
                  {tested} / {baseline.length}
                </strong>
                <small>{checks ? 'Current policy' : 'Original policy'}</small>
              </div>
              <div>
                <small>Failures</small>
                <strong>{baseline.length - tested}</strong>
                <small>Originally {baseline.length - reference}</small>
              </div>
            </>
          ) : (
            <>
              <div>
                <small>Booking tests</small>
                <strong className={count === 6 ? 'green' : ''}>{count} / 6</strong>
                <small>{!results && s.stage === 1 ? 'Original handler' : 'Originally 2 / 6'}</small>
              </div>
              <div>
                <small>{s.stage === 1 ? 'Collisions' : 'Email tests'}</small>
                <strong>
                  {s.stage === 1
                    ? (results?.filter((r) => r.rows.length > 1).length ?? 4)
                    : results
                      ? results.filter((r) => r.emails).length + ' / 6'
                      : 'Pending'}
                </strong>
                <small>{s.stage === 1 ? 'Originally 4 / 6' : 'Originally 0 / 6'}</small>
              </div>
            </>
          )}
          <div>
            <small>Test runs</small>
            <strong>{s.tries}</strong>
            <small>{time(s.elapsed)} elapsed</small>
          </div>
        </div>
        {!passed ? (
          <div className="bar pad">
            <p>
              {booking
                ? 'Pass all six schedules to verify your fix.'
                : 'Pass every workload to verify your policy.'}
            </p>
            <button className="secondary" onClick={() => go('Patch lab')}>
              Patch lab <ArrowRight />
            </button>
          </div>
        ) : (
          <p className="success">
            <CheckCircle2 />
            {!booking
              ? c.guard
              : done
                ? 'Both the booking and notification checks pass.'
                : 'Exactly one passenger gets the seat in every order.'}
          </p>
        )}
      </section>
      <section className="card">
        <div className="bar">
          <h2>
            <Brain />
            Incident debrief
          </h2>
          <small>{valid ? s.grader : 'Sarvam Prism'}</small>
        </div>
        <div className="padded form">
          {!valid || writing ? (
            <>
              <div className="debriefTitle">
                <strong>{c.question}</strong>
                <p>Walk the team through the evidence, your fix and how you verified it.</p>
              </div>
              <div className="answerBox">
                <textarea
                  aria-label="Incident explanation"
                  rows={4}
                  disabled={busy || listening || transcribing}
                  value={s.answer}
                  maxLength={2200}
                  onChange={(e) => update({ answer: e.target.value })}
                  placeholder={booking ? 'Both requests…' : 'I traced the failure to…'}
                />
                <div className="row">
                  <button
                    className={'subtle ' + (listening ? 'red' : '')}
                    disabled={transcribing || busy}
                    onClick={dictate}
                  >
                    {listening ? <Square /> : transcribing ? <LoaderCircle className="spin" /> : <Mic />}
                    {listening ? 'Stop recording' : transcribing ? 'One moment…' : 'Dictate'}
                  </button>
                  {s.answer.length > 2000 && <small>{2200 - s.answer.length} left</small>}
                  <button
                    className="primary"
                    disabled={busy || !s.answer.trim() || listening || transcribing}
                    onClick={grade}
                  >
                    {busy && <LoaderCircle className="spin" />}
                    {busy ? 'Reviewing…' : valid ? 'Reassess' : 'Assess response'}
                    <ArrowRight />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="reviewText">
                <p>{s.answer}</p>
                <button className="subtle" onClick={() => setWriting(true)}>
                  <PenLine />
                  Revise answer
                </button>
              </div>
              <section className="skills">
                {s.scores.map((score, i) => {
                  const Icon = categoryIcons[i],
                    good = score >= 70
                  return (
                    <article className="feedback" key={i}>
                      <span className={'stampIcon ' + (good ? 'clear' : 'workOn')}>
                        <Icon />
                      </span>
                      <div>
                        <div className="row">
                          <strong>{skills[i]}</strong>
                          <span className={good ? 'green' : 'amber'}>
                            {good ? 'Strong' : score >= 40 ? 'Developing' : 'Revisit'}
                          </span>
                        </div>
                        <p>{good ? praise[i] : tips[i]}</p>
                      </div>
                    </article>
                  )
                })}
              </section>
            </>
          )}
        </div>
      </section>
      {passed && valid && (
        <section className="card padded form">
          <h2>
            <ShieldCheck />
            {done ? 'Incident resolved' : strong ? 'Advanced challenge unlocked' : 'Guided follow-up'}
          </h2>
          {done ? (
            <>
              <p>
                {booking
                  ? 'All six interleavings now produce one ticket and one matching email.'
                  : c.guard}{' '}
                Draft an update for the customer in Evidence.
              </p>
              <button className="secondary" onClick={() => go('Evidence')}>
                Practice customer update <ArrowRight />
              </button>
            </>
          ) : (
            <>
              <p>
                {strong
                  ? 'QA reports a new issue. The database is consistent, but two confirmation emails still go out.'
                  : 'The notification handler runs even after a rejected booking. Use the booked result to protect the email side effect.'}
              </p>
              <button className="primary" onClick={advance}>
                Investigate notifications <ArrowRight />
              </button>
            </>
          )}
        </section>
      )}
    </div>
  )
}
