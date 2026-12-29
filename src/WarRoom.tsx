import { htmlLanguage } from './languages.mjs'
import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  AtSign,
  CheckCheck,
  Radio,
  Lightbulb,
  Headphones,
  Volume2,
  PhoneOff,
  Mic,
  SendHorizontal,
  Square,
  FileText,
  ArrowUpRight,
  ChevronDown,
  LoaderCircle,
  Languages,
  AudioLines,
} from 'lucide-react'
import { team, post, useSim, type Name, type Message, languages, time } from './model'
import { runSuite, policyFor } from './workloads.mjs'
import { mission } from './incidents.mjs'
import { statusLine } from './live.mjs'
import { summary } from './incidentRoom'
import { roles } from './model'
import { MicOff } from 'lucide-react'
import { routeRequest } from './crew.mjs'
import { useCall } from './useCall'
import { Avatar } from './Art'

function backup(by: Name, msg: string, stage: number) {
  if (by === 'Priya')
    return 'Compare the two tickets in Evidence. Check the bus and seat, then follow each booking ID to the request.'
  if (by === 'Ananya')
    return stage === 1
      ? 'Try both sequential and overlapping orders. Count the confirmed rows and successful responses separately.'
      : 'Even if one rider gets a 409, the email handler still runs. Who should receive a confirmation?'
  if (/fix|prevent|patch|help|hint/i.test(msg))
    return stage === 1
      ? 'One seat per trip should be a database rule. Compare insert with insertUnique in the patch reference.'
      : 'Look at the booked argument. What value would make sending a ticket safe?'
  return by === 'Arjun'
    ? 'Compare the first two reads with the first write. Can the second request see an uncommitted reservation?'
    : 'Can you trace both receipts back to the requests and explain the first moment the seat was no longer available?'
}
function Bubble({ message: m }: { message: Message }) {
  const { go, speak, speaking, preparing, stop, s, c, toast, update, checks, results } = useSim()
  const [translation, setTranslation] = useState<{ lang: string; text: string }>(),
    [busy, setBusy] = useState(false)
  const lang = m.lang || 'en-IN',
    target = s.lang === lang ? 'en-IN' : s.lang
  const translated = translation?.lang === target ? translation.text : ''
  useEffect(() => setTranslation(undefined), [target, m.id])
  const me = m.by === 'You',
    msg = translated || m.text
  const name = me ? s.name : m.by
  const active = speaking === msg
  async function translate() {
    if (translated) {
      setTranslation(undefined)
      return
    }
    setBusy(true)
    try {
      setTranslation({
        lang: target,
        text: (await post('translate', { text: m.text.slice(0, 1000), source: lang, lang: target }))
          .text,
      })
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const current = m.attempt === s.tries && (results || checks)
  function follow() {
    if (m.order !== undefined && current)
      update({ order: m.order, step: c.kind === 'tickets' ? 5 : 99, tab: 'System logs', after: true })
    if (m.link) go(m.link)
  }
  return (
    <article
      className={'bubble ' + (me ? 'self' : '') + (active ? ' talking' : '')}
      data-author={m.by}
      data-topic={m.topic}
    >
      <div className="face">
        {me ? (
          <span className="userAvatar">{s.name[0]?.toUpperCase() || 'Y'}</span>
        ) : (
          <Avatar who={m.by} />
        )}
      </div>
      <div className="words">
        <div className="who">
          {m.by === 'You' ? (
            <strong>{name}</strong>
          ) : (
            <button title={'Message ' + name} onClick={() => update({ person: m.by as Name })}>
              {name}
            </button>
          )}
          <span>{m.by === 'You' ? s.role : team[m.by]}</span>
          {m.at !== undefined && <time title="Elapsed incident time">{time(m.at)}</time>}
          {!me && (
            <button
              title={active ? 'Stop voice' : 'Play voice'}
              className={'icon sound ' + (active ? 'accent' : '')}
              onClick={() =>
                active ? stop() : speak(msg, m.by as Name, translated ? target : lang, m.tone)
              }
            >
              {active ? preparing ? <LoaderCircle className="spin" /> : <AudioLines /> : <Volume2 />}
            </button>
          )}
        </div>
        <p lang={htmlLanguage(translated ? target : lang)}>{msg}</p>
        {m.agent && (
          <small className="agentTag">
            <Radio />
            {m.assigned
              ? 'Assigned check'
              : m.agent === 'AI'
                ? 'AI investigation'
                : 'Local investigation'}
          </small>
        )}
        {m.local && <small>Offline coaching</small>}
        {!me && target !== lang && (
          <button className="link translateLine" disabled={busy} onClick={translate}>
            <Languages />
            {translated ? 'Show original' : languages[target]}
          </button>
        )}
        {m.attachment && (
          <button className="attachment" onClick={() => go('Evidence')}>
            <span className="attachIcon">
              <FileText />
            </span>
            <span>
              {c.kind === 'tickets' ? 'Booking receipts' : c.artifacts[0][0]}
              <small>{c.kind === 'tickets' ? '2 PDF files' : '+ ' + c.artifacts[1][0]}</small>
            </span>
            <ArrowUpRight />
          </button>
        )}
        {m.link && (m.order === undefined || current) && (
          <button className={'link reactLink ' + (m.positive ? 'green' : '')} onClick={follow}>
            {m.order !== undefined
              ? 'Replay failure'
              : m.link === 'Report'
                ? 'Open report'
                : m.link === 'Evidence'
                  ? 'View evidence'
                  : m.link === 'Simulator'
                    ? 'Open simulator'
                    : 'Go to patch lab'}
            <ArrowUpRight />
          </button>
        )}
      </div>
    </article>
  )
}

function Typing({ by }: { by: Name }) {
  return (
    <div className="typing" role="status">
      <Avatar who={by} />
      <span>{by} is typing</span>
      <div>
        <i />
        <i />
        <i />
      </div>
    </div>
  )
}
export function WarRoom({ onReady }: { onReady: (f: (name: Name, text: string) => void) => void }) {
  const {
    s,
    c,
    checks,
    say,
    update,
    speak,
    speaking,
    preparing,
    stop,
    toast,
    configured,
    passed,
    mark,
    reactTo,
    deliverNext,
    paused,
    drawer,
  } = useSim()
  const [draft, setDraft] = useState(''),
    [calling, call] = useState(false),
    [busy, setBusy] = useState(''),
    [recording, record] = useState(false)
  const end = useRef<HTMLDivElement>(null),
    rec = useRef<MediaRecorder | null>(null),
    live = useRef(false),
    token = useRef(0)
  const [unread, setUnread] = useState(false)
  const pinned = useRef(true)
  const pending = s.pending[0],
    last = s.messages.at(-1)
  const hands = useCall(calling, busy, recording, send)
  const free = !busy && !recording && !paused && !speaking && !hands.occupied && !s.live.requested
  useEffect(() => {
    if (!drawer && matchMedia('(max-width:1000px)').matches) hands.disable()
    if (paused && calling) abort()
  }, [drawer, paused])
  const typing = pending && free
  const field = useRef<HTMLTextAreaElement>(null)
  const scrollEnd = () => {
    const el = end.current
    if (el) el.scrollTop = el.scrollHeight
    pinned.current = true
    setUnread(false)
  }
  useEffect(() => {
    if (pinned.current || last?.by === 'You' || drawer) scrollEnd()
    else setUnread(true)
  }, [last?.id, drawer])
  useEffect(() => {
    if (pinned.current) scrollEnd()
  }, [busy, typing, pending?.id, calling])
  useEffect(() => {
    if (!pending || !free) return
    let cancelled = false
    const t = setTimeout(
      async () => {
        const by = pending.by as Name
        let translation: Pick<Message, 'lang' | 'text'> | undefined
        if (configured && s.lang !== 'en-IN') {
          try {
            const translated = await post('translate', {
              source: 'en-IN',
              lang: s.lang,
              text: pending.text,
            })
            translation = { lang: s.lang, text: translated.text }
          } catch {
            /* The original incident note is always available. */
          }
        }
        if (cancelled) return
        deliverNext(pending.id!, translation)
        if (live.current)
          void speak(translation?.text || pending.text, by, translation?.lang || 'en-IN', pending.tone)
      },
      pending.assigned
        ? 350
        : pending.topic === 'intro'
          ? 2400
          : pending.topic === 'recovery'
            ? 2200
            : 1050,
    )
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [pending?.id, free, configured, s.lang, deliverNext])
  const abort = () => {
    hands.disable()
    token.current++
    live.current = false
    call(false)
    stop()
    if (rec.current?.state === 'recording') rec.current.stop()
    record(false)
    setBusy('')
  }
  useEffect(
    () => () => {
      token.current++
      live.current = false
      if (rec.current?.state === 'recording') rec.current.stop()
    },
    [],
  )
  async function send(recipient: Name, message: string) {
    if (busy || !message.trim()) return
    const request = routeRequest(message, recipient)
    const by = request.by as Name
    const id = token.current
    mark('chat')
    if (!hands.active || message === draft) setDraft('')
    if (by !== s.person) update({ person: by })
    say({ by: 'You', text: message, lang: s.lang })
    if (request.assign && s.live.agents && !s.live.closed && !paused) {
      if (live.current) stop()
      reactTo({ type: 'assign', by })
      toast(by + ' is checking the simulation.')
      return
    }
    setBusy(by + ' is typing…')
    let response: Message
    try {
      const run = c.kind === 'tickets' ? null : (s.after && checks ? checks : runSuite(c))[s.order]
      const inspector = {
        'System logs': 'Event log',
        Database: 'Service state',
        'API requests': 'Request trace',
      }[s.tab]
      const replay = run
        ? run.title +
          ', event ' +
          Math.min(s.step, run.events.length + 1) +
          ' of ' +
          (run.events.length + 1) +
          ', ' +
          inspector +
          '. Observed ' +
          run.observed +
          ', expected ' +
          run.expected
        : 'Booking step ' + s.step + ', ' + s.tab + ', phase ' + s.stage
      const event =
        run &&
        (s.step <= run.events.length
          ? run.events[s.step - 1]
          : run.events.find((e) => e.bad) || run.events.at(-1))
      let settings = ''
      if (run) {
        try {
          settings = JSON.stringify(policyFor(c, s.patch))
        } catch {
          settings = 'Incomplete configuration'
        }
      }
      const data = await post('chat', {
        incident: c.id,
        person: by,
        lang: s.lang,
        message,
        history: s.messages.slice(-8).map((m) => ({ user: m.by === 'You', text: m.by + ': ' + m.text })),
        context: (
          statusLine(s, c) +
          '. ' +
          (s.live.tasks.at(-1)?.fact || '').slice(0, 110) +
          ' Role ' +
          s.role +
          '. Assignment: ' +
          mission(c, roles.indexOf(s.role)) +
          ' ' +
          replay +
          '. Viewing ' +
          s.page +
          ' in ' +
          (s.after ? 'patched' : 'original') +
          ' replay. ' +
          summary(s) +
          ' Shared signal: ' +
          (s.shared || 'none') +
          '. Current settings: ' +
          settings +
          '. Trace sample: ' +
          (event?.values?.join(' → ') || 'n/a') +
          '. Recent activity: ' +
          s.activity
            .slice(-4)
            .map((a) => a.event)
            .join(', ')
        ).slice(0, 945),
      })
      response = { by, text: data.text, lang: s.lang }
    } catch (e) {
      if (id !== token.current) return
      toast((e as Error).message)
      response = {
        by,
        text:
          by === 'Ananya' && s.tries
            ? summary(s) + ' ' + c.guard
            : c.kind === 'tickets'
              ? backup(by, message, s.stage)
              : by === 'Priya'
                ? c.impact
                : by === 'Ananya'
                  ? c.guard
                  : by === 'Arjun'
                    ? c.clue
                    : c.objective,
        lang: 'en-IN',
        local: true,
      }
    }
    if (id !== token.current) return
    say(response)
    setBusy('')
    if (live.current) void speak(response.text, by, response.lang!)
  }
  onReady((p, t) => {
    if (busy || hands.occupied || recording) {
      toast('Wait for the current reply.')
      return
    }
    update({ person: p })
    void send(p, t)
  })
  async function toggleMic() {
    if (hands.active) {
      hands.toggle()
      return
    }
    if (recording) {
      rec.current?.stop()
      return
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      toast('Use HTTPS or localhost in a browser with recording support.')
      return
    }
    stop()
    const id = token.current
    let stream: MediaStream | undefined
    try {
      setBusy('Waiting for microphone…')
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (token.current !== id) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      const recorder = (rec.current = new MediaRecorder(stream))
      const chunks: Blob[] = []
      recorder.ondataavailable = (e) => chunks.push(e.data)
      recorder.onstop = async () => {
        stream?.getTracks().forEach((t) => t.stop())
        if (token.current !== id) return
        record(false)
        setBusy('Transcribing…')
        try {
          const form = new FormData()
          form.append('file', new Blob(chunks, { type: recorder.mimeType }), 'voice.webm')
          form.set('lang', s.lang)
          const result = await post('listen', form)
          if (token.current !== id) return
          if (live.current) await send(s.person, result.text)
          else setDraft((d) => (d + ' ' + result.text).trim().slice(0, 1000))
        } catch (e) {
          toast((e as Error).message)
        } finally {
          if (token.current === id) setBusy('')
        }
      }
      recorder.start()
      record(true)
      setBusy('')
      setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 25000)
    } catch {
      stream?.getTracks().forEach((t) => t.stop())
      setBusy('')
      toast('Microphone unavailable. Check permission or type your message.')
    }
  }
  const contact = (n: Name) => {
    update({ person: n })
    field.current?.focus()
  }
  const activeName = speaking
    ? (s.messages
        .slice()
        .reverse()
        .find((m) => m.text === speaking)?.by ?? s.person)
    : undefined
  const canAck = !s.ack && !s.tries && !passed
  const ask = passed
    ? 'What risks should I mention in the debrief?'
    : s.tries
      ? 'Which failing test should I address next, and why?'
      : 'What should I check first in this incident? Give me one lead.'
  async function ring() {
    if (calling) {
      abort()
      return
    }
    const id = token.current
    live.current = true
    call(true)
    const line = s.messages
      .slice()
      .reverse()
      .find((m) => m.by === s.person)
    let text = line?.text || 'I’m here. What do you need me to check?'
    let lang = line?.lang || 'en-IN'
    if (configured && lang !== s.lang) {
      setBusy('Joining in ' + languages[s.lang] + '…')
      try {
        const translated = await post('translate', { text, source: lang, lang: s.lang })
        text = translated.text
        lang = s.lang
      } catch {
        if (id === token.current) toast('Translation is unavailable. Playing the original message.')
      }
      if (id !== token.current || !live.current) return
      setBusy('')
    }
    void speak(text, s.person, lang, line?.tone)
  }
  return (
    <aside className="card war" aria-label="War room">
      <div className="bar">
        <h2>
          <span className="online" />
          War room
        </h2>
        <div className="roster" aria-label="Teammates">
          {(Object.keys(team) as Name[]).map((n) => (
            <button
              key={n}
              aria-label={'Message ' + n}
              title={n + ' · ' + team[n]}
              className={activeName === n && !preparing ? 'onAir' : ''}
              disabled={recording || !!busy}
              onClick={() => contact(n)}
            >
              <Avatar who={n} />
            </button>
          ))}
        </div>
        <button
          className={'join ' + (calling ? 'hang' : '')}
          disabled={!calling && (!!busy || recording || paused)}
          onClick={ring}
        >
          {calling ? <PhoneOff /> : <Headphones />}
          {calling ? 'Leave call' : 'Join call'}
        </button>
      </div>
      {calling && (
        <div
          className={
            'calling ' +
            ((speaking && !preparing) || recording || hands.mode === 'talking' ? 'onAir' : '')
          }
        >
          <Avatar who={recording || hands.mode === 'talking' ? 'You' : activeName || s.person} />
          <div>
            <strong>{recording || hands.mode === 'talking' ? 'You' : activeName || s.person}</strong>
            <small>
              {recording
                ? 'Listening · tap stop to send'
                : preparing
                  ? 'Preparing voice…'
                  : speaking
                    ? 'Speaking in the call'
                    : busy ||
                      (hands.mode === 'connecting'
                        ? 'Connecting mic…'
                        : hands.mode === 'talking'
                          ? 'Speaking · pause to send'
                          : hands.mode === 'processing'
                            ? 'Transcribing…'
                            : hands.active
                              ? 'Listening · hands-free'
                              : hands.muted
                                ? 'Microphone muted'
                                : 'On call · mic off')}
            </small>
          </div>
          {preparing ? (
            <LoaderCircle className="spin soundWave" />
          ) : (
            <AudioLines className="soundWave" />
          )}
          {s.page !== 'Report' && (
            <button
              type="button"
              className="handsButton"
              disabled={!hands.active && (!!busy || recording || paused || !configured)}
              title={
                hands.active
                  ? 'Release microphone'
                  : 'Continuously detect speech and send each turn to Sarvam until muted'
              }
              onClick={hands.toggle}
            >
              {hands.active ? <MicOff /> : <Mic />}
              {hands.active ? 'Mute' : hands.muted ? 'Unmute' : 'Hands-free'}
            </button>
          )}
          {speaking && (
            <button className="subtle" onClick={stop}>
              Stop
            </button>
          )}
        </div>
      )}
      {calling && (
        <small className="callHint">
          {s.page === 'Report'
            ? 'Hands-free off during debrief dictation.'
            : hands.active
              ? 'Mic on · Speech goes to Sarvam after each pause. Say a teammate’s name to switch.'
              : 'AI voices · Hands-free sends each spoken turn to Sarvam. Use headphones to prevent echo.'}
        </small>
      )}
      <div
        className="thread"
        ref={end}
        role="log"
        aria-label="Incident messages"
        aria-live="polite"
        onScroll={(e) => {
          const el = e.currentTarget
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
          if (pinned.current) setUnread(false)
        }}
      >
        <div className="threadDate">
          <span />
          {configured ? '# inc-' + c.id + ' · 4 online' : '# inc-' + c.id + ' · offline practice'}
          <span />
        </div>
        {s.messages.map((m, i) => (
          <Bubble key={m.id ?? i} message={m} />
        ))}
        {busy && (
          <div className="busy">
            <LoaderCircle className="spin" />
            {busy}
          </div>
        )}
        {typing && <Typing by={pending.by as Name} />}
      </div>
      <div className="composer">
        {unread && (
          <button className="latest" onClick={scrollEnd}>
            <ArrowDown />
            New messages
          </button>
        )}
        <div className="quickActions">
          <button
            disabled={!!busy || recording}
            title={
              canAck
                ? 'Acknowledge this incident in the simulated channel'
                : 'Share the current investigation and test status'
            }
            onClick={() => reactTo({ type: canAck ? 'ack' : 'status' })}
          >
            {canAck ? <CheckCheck /> : <Radio />}
            {canAck ? 'I’m on it' : 'Post update'}
          </button>
          <button
            disabled={!!busy || recording || !!draft || hands.occupied}
            onClick={() => {
              update({ person: passed ? 'Meera' : 'Arjun' })
              void send(passed ? 'Meera' : 'Arjun', ask)
            }}
          >
            <Lightbulb />
            {passed ? 'Debrief tips' : 'Ask for a clue'}
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!recording && !hands.occupied) void send(s.person, draft)
          }}
        >
          <textarea
            ref={field}
            aria-label="Message"
            rows={2}
            maxLength={1000}
            placeholder={recording ? 'Recording up to 25s…' : 'Message ' + s.person + '…'}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (!recording && !hands.occupied) void send(s.person, draft)
              }
            }}
          />
          <div className="actions">
            <label className="recipient">
              <AtSign />
              <select
                aria-label="Choose teammate"
                value={s.person}
                onChange={(e) => update({ person: e.target.value as Name })}
                disabled={recording || !!busy}
              >
                {Object.keys(team).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </label>
            <small>{recording ? 'Tap to stop' : calling ? 'On call' : languages[s.lang]}</small>
            <button
              className={'icon mic ' + (recording ? 'record' : '')}
              type="button"
              title={hands.active ? 'Mute microphone' : recording ? 'Stop recording' : 'Record voice'}
              disabled={!hands.active && !!busy}
              onClick={toggleMic}
            >
              {hands.active ? <MicOff /> : recording ? <Square /> : <Mic />}
            </button>
            <button
              className="submit"
              title="Send message"
              disabled={!!busy || !draft.trim() || recording || hands.occupied}
            >
              <SendHorizontal />
            </button>
          </div>
        </form>
      </div>
    </aside>
  )
}
