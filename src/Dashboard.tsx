import { useEffect, useMemo, useState, useRef, type CSSProperties } from 'react'
import {
  LayoutGrid,
  History,
  BookOpen,
  Globe,
  ChevronDown,
  Sun,
  Moon,
  Search,
  Check,
  Bookmark,
  Clock3,
  ArrowRight,
  CheckCircle2,
  X,
  ArrowUpRight,
  Radio,
  Target,
  TriangleAlert,
  ChevronRight,
  RotateCcw,
  Play,
  ClipboardCheck,
} from 'lucide-react'
import { ChartNoAxesCombined } from 'lucide-react'
import { Learning, ProfileSync, SyncStatus } from './Learning'
import { accountName } from './account'
import { Cover, RoleArt, symbols } from './Illustrations'
import { library, levels, mission } from './incidents.mjs'
import {
  languages,
  roles,
  retrieve,
  save,
  sessionKey,
  time,
  type Lang,
  type Session,
  type Incident,
} from './model'

const descriptions = [
  'APIs & business logic',
  'Queries & integrity',
  'Uptime & performance',
  'Pipelines & events',
]

function getSessions() {
  return library
    .flatMap((c) =>
      roles.flatMap((_, index) => {
        const s = retrieve<Session | null>(sessionKey(c, index), null)
        return s ? [{ c, index, s }] : []
      }),
    )
    .sort((a, b) => b.s.updated - a.s.updated)
}
function CaseIcon({ c }: { c: Incident }) {
  const Icon = symbols[c.kind]
  return (
    <span className="caseIcon" style={{ '--tint': c.color } as CSSProperties}>
      <Icon />
    </span>
  )
}
export function Tier({ c }: { c: Incident }) {
  return (
    <span className={'tier tier' + c.level}>
      <i />
      {levels[c.level]}
    </span>
  )
}
function Brief({
  c,
  role,
  session,
  launch,
  pinned,
  pin,
  close,
}: {
  c: Incident
  role: number
  session?: Session
  launch: () => void
  pinned: boolean
  pin: () => void
  close: () => void
}) {
  return (
    <article className="brief card" style={{ '--tint': c.color } as CSSProperties}>
      <div className="poster">
        <div className="posterTools">
          <span>INC-{c.id}</span>
          <button
            className={'icon ' + (pinned ? 'pinned' : '')}
            onClick={pin}
            aria-pressed={pinned}
            title={pinned ? 'Remove bookmark' : 'Bookmark incident'}
          >
            <Bookmark />
          </button>
          <button className="icon closeBrief" title="Close preview" onClick={close}>
            <X />
          </button>
        </div>
        <Cover c={c} />
      </div>
      <div className="briefBody">
        <div className="tags">
          <span className={'critical sev' + c.severity}>
            <TriangleAlert />
            SEV {c.severity}
          </span>
          <Tier c={c} />
          <span className="eta">
            <Clock3 />
            {c.minutes} min
          </span>
        </div>
        <h2>{c.title}</h2>
        <p>{c.summary}</p>
        <div className="goal">
          <h3>
            <Target />
            Your mission
          </h3>
          <p>{mission(c, role)}</p>
        </div>
        {session && (
          <div className="lastRun">
            <History />
            {session.finished ? 'Resolved' : 'In progress'} · {time(session.elapsed)} elapsed
          </div>
        )}
        <button className="launch primary" onClick={launch}>
          {session?.finished ? 'Review simulation' : session ? 'Resume simulation' : 'Start simulation'}
          <ArrowRight />
        </button>
      </div>
    </article>
  )
}

export function Dashboard({
  insights,
  historyPage,
  light,
  switchTheme,
}: {
  insights: boolean
  historyPage: boolean
  light: boolean
  switchTheme: () => void
}) {
  const [role, choose] = useState(() => Math.min(3, Math.max(0, retrieve('proddown:role', 0))))
  const [picked, pick] = useState(() => retrieve('proddown:selected', library[0].id))
  const [bookmarks, setBookmarks] = useState(() => retrieve<string[]>('proddown:bookmarks', []))
  const [query, search] = useState(''),
    [only, filter] = useState(false),
    [level, difficulty] = useState(-1)
  const [name, setName] = useState(() => retrieve('proddown:name', 'You')),
    [lang, language] = useState<Lang>(() => retrieve('proddown:lang', 'en-IN'))
  const [modal, open] = useState(''),
    [configured, config] = useState(false)
  const popup = useRef<HTMLDialogElement>(null)
  const sessions = useMemo(getSessions, [historyPage])
  const visible = library
    .filter(
      (c) =>
        (level === -1 || level === c.level) &&
        (!only || bookmarks.includes(c.id)) &&
        [c.title, c.domain, c.topic, c.summary, 'INC-' + c.id, levels[c.level]]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) => Number(b.role === role) - Number(a.role === role))
  const selected = visible.find((c) => c.id === picked) ?? visible[0]
  const session = (c: Incident) => sessions.find((x) => x.index === role && x.c.id === c.id)?.s
  const launch = (c: Incident, i: number) => {
    save('proddown:role', i)
    save('proddown:selected', c.id)
    location.hash = 'run/' + c.id + '/' + i
  }
  const changeRole = (index: number) => {
    choose(index)
    save('proddown:role', index)
    const suggestion = visible.find((c) => c.role === index) ?? visible[0]
    if (suggestion) {
      pick(suggestion.id)
      save('proddown:selected', suggestion.id)
    }
  }
  const togglePin = (id: string) => {
    const list = bookmarks.includes(id) ? bookmarks.filter((k) => k !== id) : [...bookmarks, id]
    setBookmarks(list)
    save('proddown:bookmarks', list)
    if (only && !list.includes(id)) open('')
  }
  const preview = selected && (
    <Brief
      key={selected.id}
      c={selected}
      role={role}
      session={session(selected)}
      pinned={bookmarks.includes(selected.id)}
      pin={() => togglePin(selected.id)}
      launch={() => launch(selected, role)}
      close={() => open('')}
    />
  )
  const home = () => {
    location.hash = 'dashboard'
  }
  useEffect(() => {
    if (modal) popup.current?.showModal()
    else popup.current?.close()
  }, [modal])
  useEffect(() => {
    fetch('/api/status')
      .then((r) => r.json())
      .then((x) => config(x.configured))
      .catch(() => config(false))
  }, [])
  useEffect(() => {
    open('')
  }, [historyPage, insights])
  const active = sessions.filter((x) => !x.s.finished).length
  const initials =
    name === 'You'
      ? 'Y'
      : name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((t) => t[0])
          .join('')
          .toUpperCase()
  return (
    <div className="hub">
      <header>
        <div className="hubShell top">
          <button className="brand" onClick={home}>
            <img src="/pulse.svg" alt="" />
            ProdDown
          </button>
          <nav>
            <button className={!historyPage && !insights ? 'current' : ''} onClick={home}>
              <LayoutGrid />
              Dashboard
            </button>
            <button
              className={historyPage ? 'current' : ''}
              onClick={() => (location.hash = 'sessions')}
            >
              <History />
              My sessions{active > 0 && <em>{active}</em>}
            </button>
            <button className={insights ? 'current' : ''} onClick={() => (location.hash = 'insights')}>
              <ChartNoAxesCombined />
              Insights
            </button>
          </nav>
          <div className="tools">
            <button className="subtle" title="Quick guide" onClick={() => open('guide')}>
              <BookOpen />
              <span>Guide</span>
            </button>
            <i />
            <label className="select">
              <Globe />
              <select
                aria-label="Team language"
                value={lang}
                onChange={(e) => {
                  language(e.target.value as Lang)
                  save('proddown:lang', e.target.value)
                }}
              >
                {Object.entries(languages).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <button
              className="icon themeToggle"
              title={light ? 'Switch to dark mode' : 'Switch to light mode'}
              onClick={switchTheme}
            >
              {light ? <Moon /> : <Sun />}
            </button>
            <button className="profile" title="Engineer profile" onClick={() => open('profile')}>
              {initials}
            </button>
          </div>
        </div>
      </header>
      <main className="hubShell">
        <SyncStatus />
        {insights ? (
          <Learning sessions={sessions} role={role} launch={launch} profile={() => open('profile')} />
        ) : historyPage ? (
          <section className="history pageIn">
            <h1>My sessions</h1>
            <p>
              {accountName()
                ? 'Synced with your account for each role and incident.'
                : 'Saved on this device for each role and incident.'}
            </p>
            {sessions.length ? (
              <div className="card runs">
                {sessions.map(({ s, c, index }) => (
                  <button className="run" key={sessionKey(c, index)} onClick={() => launch(c, index)}>
                    <CaseIcon c={c} />
                    <span>
                      <strong>{c.title}</strong>
                      <small>
                        {roles[index]} · {new Date(s.updated).toLocaleDateString()}
                      </small>
                    </span>
                    <span className={'runState ' + (s.finished ? 'green' : '')}>
                      {s.finished ? <CheckCircle2 /> : <RotateCcw />}
                      {s.finished ? 'Resolved' : 'In progress'}
                    </span>
                    <span className="eta">
                      <Clock3 />
                      {time(s.elapsed)}
                    </span>
                    <span className="goRun">
                      {s.finished ? 'Review' : 'Resume'}
                      <ArrowUpRight />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="empty card">
                <History />
                <h2>No sessions yet</h2>
                <p>Your first simulation will appear here when you start it.</p>
                <button className="primary" onClick={home}>
                  Explore incidents <ArrowRight />
                </button>
              </div>
            )}
          </section>
        ) : (
          <>
            <section className="rolesBlock">
              <div className="roleHeading">
                <h1>Choose your role</h1>
                <span className="local">
                  <Radio />
                  {configured ? 'Powered by Sarvam AI' : 'Offline practice'}
                </span>
              </div>
              <div className="roleGrid" role="group" aria-label="Practice role">
                {roles.map((r, i) => (
                  <button
                    key={r}
                    className="roleChoice"
                    aria-label={r}
                    aria-pressed={role === i}
                    onClick={() => changeRole(i)}
                  >
                    <RoleArt index={i} />
                    <span>
                      <strong>{r}</strong>
                      <small>{descriptions[i]}</small>
                    </span>
                    <i>{role === i && <Check />}</i>
                  </button>
                ))}
              </div>
            </section>
            <div className="library">
              <section className="catalog">
                <div className="libraryTop">
                  <h2>
                    Incident library <small>{visible.length}</small>
                  </h2>
                  <div className="catalogTools">
                    <label className="search">
                      <Search />
                      <input
                        type="text"
                        aria-label="Search incidents"
                        placeholder="Search incidents…"
                        value={query}
                        onChange={(e) => search(e.target.value)}
                      />
                      {query && (
                        <button title="Clear search" onClick={() => search('')}>
                          <X />
                        </button>
                      )}
                    </label>
                    <button
                      className="pinFilter"
                      aria-pressed={only}
                      title={only ? 'Show all incidents' : 'Show bookmarks'}
                      onClick={() => filter(!only)}
                    >
                      <Bookmark />
                    </button>
                  </div>
                </div>
                <div className="filters" role="group" aria-label="Difficulty">
                  {['All levels', ...levels].map((l, i) => (
                    <button key={l} aria-pressed={level === i - 1} onClick={() => difficulty(i - 1)}>
                      {l}
                    </button>
                  ))}
                </div>
                <div className="incidentList">
                  {visible.map((c) => {
                    const run = session(c)
                    return (
                      <button
                        className="incidentRow"
                        key={c.id}
                        aria-pressed={selected.id === c.id}
                        onClick={() => {
                          pick(c.id)
                          save('proddown:selected', c.id)
                          if (matchMedia('(max-width: 900px)').matches) open('case')
                        }}
                      >
                        <CaseIcon c={c} />
                        <span className="caseName">
                          <strong>
                            {c.title}
                            {bookmarks.includes(c.id) && <Bookmark className="miniPin" />}
                            {run?.finished ? (
                              <CheckCircle2 className="green" />
                            ) : run ? (
                              <Play className="accent" />
                            ) : null}
                          </strong>
                          <small>
                            {c.domain} <b>·</b> {c.topic}
                          </small>
                        </span>
                        <Tier c={c} />
                        <span className="eta">
                          <Clock3 />
                          {c.minutes} min
                        </span>
                        <ChevronRight className="rowArrow" />
                      </button>
                    )
                  })}
                  {!visible.length && (
                    <div className="empty card">
                      <Search />
                      <h2>
                        {only && !bookmarks.length ? 'No bookmarked incidents' : 'No incidents match'}
                      </h2>
                      <p>
                        {only && !bookmarks.length
                          ? 'Use the bookmark in an incident preview to save it.'
                          : 'Try a different search or difficulty.'}
                      </p>
                      <button
                        className="secondary"
                        onClick={() => {
                          difficulty(-1)
                          filter(false)
                          search('')
                        }}
                      >
                        Show all incidents
                      </button>
                    </div>
                  )}
                </div>
              </section>
              <aside className="detail">{modal !== 'case' && preview}</aside>
            </div>
          </>
        )}
      </main>
      <dialog
        ref={popup}
        className={modal === 'case' ? 'previewModal' : ''}
        onCancel={() => open('')}
        onClick={(e) => {
          if (e.target === popup.current) open('')
        }}
      >
        {modal === 'case' ? (
          preview
        ) : (
          <div className="modal form">
            <div className="row">
              <h2>{modal === 'guide' ? 'How to play' : 'Engineer profile'}</h2>
              <button className="icon" title="Close" onClick={() => open('')}>
                <X />
              </button>
            </div>
            {modal === 'guide' ? (
              <>
                <p>
                  Choose your role to bring relevant incidents to the top. Open any case to read the
                  brief, then start the simulation. Each role keeps its own work.
                </p>
                <p>
                  Beginner cases isolate one decision. Intermediate cases combine failures. Advanced
                  cases test recovery, timing and conflicting constraints.
                </p>
                <p>
                  Replay events, examine both records and test your change in the patch lab. Ask a
                  teammate for a hint or join a call and enable hands-free conversation. In Report,
                  explain the cause and export your findings.
                </p>
                <small>
                  Use synthetic data. Sarvam receives messages, investigations, recordings, scans and
                  debriefs. Open Response to switch off AI planning. Accounts sync through this server.
                  Guest sessions stay in your browser.
                </small>
              </>
            ) : (
              <>
                <label>
                  Display name
                  <input
                    maxLength={28}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      save('proddown:name', e.target.value.trim() || 'You')
                    }}
                    onBlur={() => setName(name.trim() || 'You')}
                  />
                </label>
                <p>
                  {sessions.length} sessions · {sessions.length - active} resolved
                </p>
                <button
                  className="secondary"
                  onClick={() => {
                    open('')
                    location.hash = 'sessions'
                  }}
                >
                  <ClipboardCheck />
                  View my sessions
                </button>
                <ProfileSync />
              </>
            )}
            <button className="primary" onClick={() => open('')}>
              Done
            </button>
          </div>
        )}
      </dialog>
    </div>
  )
}
