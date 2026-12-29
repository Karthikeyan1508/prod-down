import { TeamLanguage } from './TeamLanguage'
import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { setEntry, accountName } from './account'
import { createRoot } from 'react-dom/client'
import {
  LayoutGrid,
  Moon,
  Sun,
  Activity,
  BookOpen,
  SquareCode,
  FileStack,
  ChartNoAxesColumn,
  Timer,
  History,
  ArrowRight,
  ArrowUpRight,
  Check,
  TriangleAlert,
  Pause,
  Play,
  RotateCcw,
  X,
  MessageSquare,
  Radio,
  UserRound,
  CheckCircle2,
} from 'lucide-react'
import '@fontsource-variable/inter/index.css'
import '@fontsource-variable/jetbrains-mono/index.css'
import './style.css'
import './hub.css'
import './incident.css'
import { change, deliver, handleAction, postLine, type RoomAction } from './incidentRoom'
import './live.css'
import './learning.css'
import { Bridge } from './Bridge'
import { severity, phase } from './live.mjs'
import { TeamPeek, Trail } from './Telemetry'
import { Dashboard } from './Dashboard'
import { library, levels, mission } from './incidents.mjs'
import { runSuite } from './workloads.mjs'
import { Operations, PolicyLab } from './Operations'
import {
  Ctx,
  fresh,
  post,
  readState,
  sessionKey,
  save,
  retrieve,
  migrateBooking,
  type Incident,
  languages,
  useClock,
  time,
  type Lang,
  type Page,
  type Session,
  type Name,
  type Message,
  type Panel,
} from './model'
import { simulate } from './engine.mjs'
import { Simulator } from './Simulator'
import { WarRoom } from './WarRoom'
import { Evidence } from './Evidence'
import { Lab } from './Lab'
import { Report } from './Report'

const pages: Page[] = ['Simulator', 'Evidence', 'Patch lab', 'Report']
const navIcons = [Activity, FileStack, SquareCode, ChartNoAxesColumn]
const pageViews = [Simulator, Evidence, Lab, Report]
const content = [
  [
    'Seat double booking',
    'Two passengers received confirmed tickets for seat 12A on bus KA-204.',
    'Open patch lab',
    'Patch lab',
  ],
  [
    'Evidence room',
    'Compare the receipts and trace each booking back to the database.',
    'Back to replay',
    'Simulator',
  ],
  [
    'Patch lab',
    'Edit the booking handler and replay every possible transaction order.',
    'View report',
    'Report',
  ],
  [
    'Incident report',
    'Review your results and explain the cause to the incident team.',
    'View evidence',
    'Evidence',
  ],
]

migrateBooking()
function App() {
  const [hash, route] = useState(location.hash)
  const [light, setLight] = useState(document.documentElement.dataset.theme === 'light')
  const switchTheme = () => {
    const mode = light ? 'dark' : 'light'
    document.documentElement.dataset.theme = mode
    document.documentElement.style.colorScheme = mode
    setLight(!light)
    try {
      localStorage.setItem('proddown:theme', mode)
    } catch {}
  }
  useEffect(() => {
    function onRoute() {
      route(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onRoute)
    return () => window.removeEventListener('hashchange', onRoute)
  }, [])
  const match = hash.match(/^#run\/(\d{3})\/([0-3])$/)
  const c = library.find((x) => x.id === match?.[1])
  if (c && match)
    return (
      <Workspace key={hash} c={c} index={Number(match[2])} light={light} switchTheme={switchTheme} />
    )
  return (
    <Dashboard
      insights={hash === '#insights'}
      historyPage={hash === '#sessions'}
      light={light}
      switchTheme={switchTheme}
    />
  )
}

function Workspace({
  c,
  index,
  light,
  switchTheme,
}: {
  c: Incident
  index: number
  light: boolean
  switchTheme: () => void
}) {
  const booking = c.kind === 'tickets'
  const storeKey = sessionKey(c, index)
  const [s, set] = useState(() => {
    const run = readState(c, index)
    return {
      ...run,
      page: run.finished ? ('Report' as Page) : run.page,
      name: retrieve('proddown:name', run.name),
      lang: retrieve('proddown:lang', run.lang),
    }
  })
  const home = () => {
    location.hash = 'dashboard'
  }
  const [paused, pause] = useState(false),
    [configured, configure] = useState(false),
    [info, modal] = useState(''),
    [playing, play] = useState(false)
  const [focus, select] = useState(-1),
    [notice, notify] = useState(''),
    [speaking, voice] = useState(''),
    [preparing, prepare] = useState(false),
    [drawer, show] = useState(false),
    [epoch, reset] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null),
    timer = useRef(0),
    audio = useRef<HTMLAudioElement | null>(null),
    pendingSpeech = useRef<AbortController | null>(null),
    seq = useRef(0),
    sending = useRef<(p: Name, t: string) => void>(() => {})
  const update = useCallback((d: Partial<Session>) => set((old) => change(old, d, c)), [c])
  const reactTo = useCallback((action: RoomAction) => set((old) => handleAction(old, c, action)), [c])
  const mark = (key: string) => reactTo({ type: 'visit', key })
  const say = (m: Message) => set((old) => postLine({ ...old, lastActivity: old.elapsed }, m))
  const deliverNext = useCallback(
    (id: number, translation?: Pick<Message, 'text' | 'lang'>) =>
      set((old) => deliver(old, id, translation)),
    [],
  )
  const toast = (str: string) => {
    notify(str)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => notify(''), 3200)
  }
  const page = pages.indexOf(s.page),
    View = !booking && page === 0 ? Operations : !booking && page === 2 ? PolicyLab : pageViews[page]
  const results = useMemo(() => {
    if (!booking || s.tested !== s.patch || s.verified !== s.mail) return null
    try {
      return simulate(s.patch, s.mail)
    } catch {
      return null
    }
  }, [s.tested, s.verified, s.patch, s.mail])
  const checks = useMemo(() => {
    if (booking || s.tested !== s.patch) return null
    try {
      return runSuite(c, s.patch)
    } catch {
      return null
    }
  }, [c, s.patch, s.tested])
  const passed = !booking
    ? !!checks?.every((r) => r.ok)
    : !!results?.every((r) => (s.stage === 1 ? r.ok : r.emails))
  const done = passed && (!booking || s.stage === 2)
  const tick = useCallback(() => {
    if (!document.hidden) set((prev) => handleAction(prev, c, { type: 'tick' }))
  }, [c])
  useClock(!paused && !done, tick)
  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((x) => configure(x.configured))
      .catch(() => configure(false))
  }, [])
  const saveFailed = useRef(false)
  useEffect(() => {
    try {
      setEntry(storeKey, JSON.stringify({ ...s, updated: Date.now(), finished: done }))
    } catch {
      if (!saveFailed.current) {
        toast('Session storage unavailable. Export your report before leaving.')
        saveFailed.current = true
      }
    }
  }, [s, done, storeKey])
  useEffect(() => {
    save('proddown:name', s.name)
    save('proddown:lang', s.lang)
  }, [s.name, s.lang])
  useEffect(
    () => () => {
      seq.current++
      pendingSpeech.current?.abort()
      if (audio.current) {
        audio.current.pause()
        URL.revokeObjectURL(audio.current.src)
      }
    },
    [],
  )
  useEffect(() => {
    if (info) dialog.current?.showModal()
    else dialog.current?.close()
  }, [info])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  function go(p: Page) {
    notify('')
    update({ page: p })
    mark(p)
    select(-1)
    play(false)
    show(false)
    modal('')
    window.scrollTo(0, 0)
  }
  function jump(step: number, tab: Panel, i = -1) {
    go('Simulator')
    update({ step, tab, after: false, order: 1 })
    select(i)
    mark(tab)
    mark('timeline')
    setTimeout(() => document.querySelector('.inspector')?.scrollIntoView({ block: 'nearest' }), 100)
  }
  function stop() {
    seq.current++
    pendingSpeech.current?.abort()
    pendingSpeech.current = null
    prepare(false)
    if (audio.current) {
      audio.current.pause()
      URL.revokeObjectURL(audio.current.src)
      audio.current = null
    }
    voice('')
  }
  async function speak(t: string, person: Name, lang: Lang, tone?: Message['tone']) {
    stop()
    const id = seq.current
    const controller = new AbortController()
    pendingSpeech.current = controller
    prepare(true)
    voice(t)
    try {
      const blob = await post('speak', { text: t, person, lang, tone }, controller.signal)
      if (id !== seq.current) return
      pendingSpeech.current = null
      const player = (audio.current = new Audio(URL.createObjectURL(blob)))
      player.onended = () => {
        if (seq.current === id) stop()
      }
      player.onerror = () => {
        if (seq.current === id) {
          stop()
          toast('Playback failed. Try again.')
        }
      }
      await player.play()
      if (seq.current === id) prepare(false)
    } catch (e) {
      if (seq.current === id) {
        stop()
        toast((e as Error).message)
      }
    }
  }
  const isNew = s.stage === 2 && !done
  const [title, desc, action, next] = content[page]
  const brief = mission(c, index)
  const guide = booking
    ? null
    : [
        'Replay each event and compare the three services.',
        'Read the two records and locate the failure.',
        'Change the policy and test it against every workload.',
        'Review your results and explain the failure.',
      ]
  const initials =
    s.name === 'You'
      ? 'Y'
      : s.name
          .split(/\s+/)
          .slice(0, 2)
          .map((t) => t[0])
          .join('')
          .toUpperCase()
  return (
    <Ctx.Provider
      value={{
        s,
        c,
        checks,
        light,
        update,
        go,
        mark,
        say,
        reactTo,
        deliverNext,
        paused: paused && !done,
        drawer,
        toast,
        modal,
        configured,
        passed,
        done,
        results,
        jump,
        select,
        focus,
        play,
        playing,
        speak,
        stop,
        speaking,
        preparing,
        sendTo: (p, t) => {
          show(true)
          sending.current(p, t)
        },
      }}
    >
      <div className="incident">
        <header>
          <div className="shell top">
            <button className="brand" title="Back to dashboard" onClick={home}>
              <img src="/pulse.svg" alt="" />
              ProdDown
            </button>
            <button className="backHub" title="Return to dashboard" onClick={home}>
              <LayoutGrid />
              <span>Dashboard</span>
            </button>
            <nav>
              {pages.map((name, i) => {
                const Icon = navIcons[i]
                return (
                  <button
                    key={name}
                    onClick={() => go(name)}
                    className={i === page ? 'current' : ''}
                    aria-current={i === page ? 'page' : undefined}
                  >
                    <Icon />
                    {name}
                    {i === 1 && <em>2</em>}
                  </button>
                )
              })}
            </nav>
            <div className="tools">
              <button className="subtle" title="Quick guide" onClick={() => modal('guide')}>
                <BookOpen />
                <span>Guide</span>
              </button>
              <i />
              <TeamLanguage
                value={s.lang}
                onChange={(code) => {
                  stop()
                  update({ lang: code })
                  toast('Teammate replies will use ' + languages[code] + '.')
                }}
              />
              <button
                className="icon themeToggle"
                title={light ? 'Switch to dark mode' : 'Switch to light mode'}
                onClick={switchTheme}
              >
                {light ? <Moon /> : <Sun />}
              </button>
              <button
                className="profile"
                title="Engineer profile & settings"
                onClick={() => modal('profile')}
              >
                {initials}
              </button>
            </div>
          </div>
        </header>
        <main className="shell">
          <div className="intro">
            <div>
              <div className="title">
                <h1>{isNew && page === 0 ? 'Duplicate notifications' : page === 0 ? c.title : title}</h1>
                {done ? (
                  <span className="sev solved">
                    <Check />
                    Resolved
                  </span>
                ) : (
                  <span className="sev">
                    <TriangleAlert />
                    SEV {severity(c, s.live)}
                  </span>
                )}
                {!done && (
                  <span className={'phase ' + (passed ? 'monitor' : '')}>
                    <i className="dot" />
                    {paused ? 'Paused' : passed ? 'Monitoring' : phase(s.live)}
                  </span>
                )}
                <span className="id">INC-{c.id}</span>
              </div>
              <p>
                {isNew && page === 0
                  ? 'One booking survived, but two confirmation emails were sent.'
                  : isNew && page === 2
                    ? 'Fix the email handler without changing the booking patch.'
                    : page === 0
                      ? c.summary
                      : !booking && page === 1
                        ? 'Compare the two records with your replay and draft a customer update.'
                        : !booking && page === 2
                          ? c.objective
                          : desc}
              </p>
            </div>
            <div className="row ctas">
              <div className="clockBox">
                <button className="icon" title="Incident timeline" onClick={() => modal('trail')}>
                  <History />
                </button>
                <button
                  className="clock"
                  title={
                    done ? 'Resolution time' : paused ? 'Resume session timer' : 'Pause session timer'
                  }
                  disabled={done}
                  onClick={() => pause(!paused)}
                >
                  <Timer />
                  {time(s.elapsed)}
                  {!done && (paused ? <Play /> : <Pause />)}
                </button>
              </div>
              <button
                className={'mobileWar secondary ' + (drawer ? 'mobileClose' : '')}
                onClick={() => show(!drawer)}
              >
                {drawer ? <X /> : <MessageSquare />} {drawer ? 'Close' : 'War room'}
              </button>
              <button className="primary" onClick={() => go(next as Page)}>
                {action}
                <ArrowRight />
              </button>
            </div>
          </div>
          <Bridge key={'bridge' + epoch} />
          <TeamPeek open={() => show(true)} />
          <div className="workspace">
            <View key={epoch} />
            <div className={'side ' + (drawer ? 'reveal' : '')}>
              <WarRoom key={epoch} onReady={(fn) => (sending.current = fn)} />
            </div>
          </div>

          <footer>
            <span>
              <Radio />
              {configured ? 'Powered by Sarvam AI' : 'Offline practice'} <b>·</b> Simulated environment
            </span>
            <button onClick={() => modal('profile')}>
              <UserRound />
              {s.role}
            </button>
          </footer>
        </main>
        {notice && (
          <button className="toast" role="status" onClick={() => notify('')}>
            {notice}
            <X />
          </button>
        )}
        <dialog
          ref={dialog}
          onCancel={() => modal('')}
          onClick={(e) => {
            if (e.target === dialog.current) modal('')
          }}
        >
          <div className="modal form">
            <div className="row">
              <h2>
                {info === 'trail'
                  ? 'Incident timeline'
                  : info === 'guide'
                    ? 'Investigate INC-' + c.id
                    : info === 'reset'
                      ? 'Restart this incident?'
                      : 'Engineer profile'}
              </h2>
              <button className="icon" title="Close" onClick={() => modal('')}>
                <X />
              </button>
            </div>
            {info === 'trail' ? (
              <Trail />
            ) : info === 'guide' ? (
              <>
                <p>
                  {s.role} · {levels[c.level]} · {brief}
                </p>
                {(
                  guide ?? [
                    'Replay both requests. Use Space to play and the arrow keys to step.',
                    'Compare tickets and follow a booking ID to its write.',
                    'Edit the handler. Run all six schedules. Expand the reference for example patches.',
                    'Explain the failure to unlock the notification challenge.',
                  ]
                ).map((t, i) => (
                  <button key={i} className="guideItem" onClick={() => go(pages[i])}>
                    {[
                      s.visited.includes('timeline'),
                      s.visited.includes('Evidence'),
                      passed || s.stage === 2,
                      !!s.scores.length,
                    ][i] ? (
                      <CheckCircle2 className="green" />
                    ) : (
                      <b>{i + 1}</b>
                    )}
                    <span>{t}</span>
                    <ArrowUpRight />
                  </button>
                ))}
                <p>
                  The simulated team reacts to the evidence and your tests. Acknowledge the page, share a
                  signal or post a status update in the war room. Join a call to hear the team. Enable
                  hands-free to send speech after a pause. You can still record a single turn.
                </p>
                <p>
                  Charts update every five simulated seconds. Open Response to contain impact, change
                  pace or manage the team. The clock history button opens your activity timeline.
                </p>
                <small>
                  Use synthetic data. AI features send chat, session context, submitted audio, scans and
                  debriefs to Sarvam. Other languages use translation for new team updates. This browser
                  saves the session.
                </small>
              </>
            ) : info === 'reset' ? (
              <>
                <p>
                  This clears your local replay, chat, assessment, and patches. Export the report first
                  if you want a copy.
                </p>
                <div className="row">
                  <button className="secondary" onClick={() => modal('profile')}>
                    Cancel
                  </button>
                  <button
                    className="primary"
                    onClick={() => {
                      stop()
                      play(false)
                      pause(false)
                      select(-1)
                      reset(epoch + 1)
                      set({ ...fresh(c, index), name: s.name, lang: s.lang, role: s.role })
                      modal('')
                      window.scrollTo(0, 0)
                    }}
                  >
                    Restart simulation
                  </button>
                </div>
              </>
            ) : (
              <>
                <label>
                  Display name
                  <input
                    defaultValue={s.name}
                    key={info}
                    maxLength={28}
                    onBlur={(e) => update({ name: e.target.value.trim() || 'You' })}
                  />
                </label>
                <div className="row">
                  <strong>{s.role}</strong>
                  <button className="link" onClick={home}>
                    Change role <ArrowUpRight />
                  </button>
                </div>
                <p>{brief}</p>
                <button className="link" onClick={() => modal('trail')}>
                  <History />
                  View incident timeline
                </button>
                <small>
                  {configured ? 'Sarvam key configured' : 'No key configured · offline coaching only'} ·
                  {accountName() ? 'Sync enabled for ' + accountName() : 'Progress saved on this device'}
                </small>
                <div className="row">
                  <button className="subtle" onClick={() => modal('reset')}>
                    <RotateCcw />
                    Restart incident
                  </button>
                  <button className="primary" onClick={() => modal('')}>
                    Done <Check />
                  </button>
                </div>
              </>
            )}
          </div>
        </dialog>
      </div>
    </Ctx.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
