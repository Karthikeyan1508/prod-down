import { simulate } from './engine.mjs'
import { runSuite } from './workloads.mjs'
import { book, rank, statusLine, logLive } from './live.mjs'

export const rolesAtWork = {
  Arjun: 'Trace requests',
  Priya: 'Check reports',
  Ananya: 'Run diagnostics',
  Meera: 'Review impact',
}
// Named requests can dispatch only read-only checks, never a release or rollback.
export function routeRequest(message, fallback) {
  const names = {
    Ananya: /\bananya\b|ಅನನ್ಯ|अनन्या|அனன்யா/i,
    Arjun: /\barjun\b|ಅರ್ಜುನ್|अर्जुन|அர்ஜு/i,
    Priya: /\bpriya\b|ಪ್ರಿಯಾ|प्रिया|பிரியா/i,
    Meera: /\bmeera\b|\bmira\b|ಮೀರಾ|मीरा|மீரா/i,
  }
  const by = Object.keys(names).find((n) => names[n].test(message.slice(0, 48))) || fallback
  const tasks = {
    Ananya:
      /\b(run|rerun|replay|verify|retest)\b.{0,40}\b(test|tests|suite|patch|regressions|diagnostics|workloads)\b|ಟೆಸ್ಟ್ ಮಾಡಿ|टेस्ट करो|சோதனை செய்/i,
    Arjun:
      /\b(trace|investigate|inspect|check)\b.{0,40}\b(requests?|traces?|logs?|failure)\b|ಲಾಗ್ ಪರಿಶೀಲಿಸಿ|लॉग देखो|பதிவுகளை பார்/i,
    Priya:
      /\b(check|review|count|triage)\b.{0,40}\b(reports?|complaints?|customers?|tickets?)\b|ದೂರುಗಳನ್ನು ಪರಿಶೀಲಿಸಿ|शिकायतें देखो|புகார்களை பார்/i,
    Meera:
      /\b(check|review|assess|estimate)\b.{0,40}\b(impact|risk|mitigation|blast radius)\b|ಪರಿಣಾಮ ಪರಿಶೀಲಿಸಿ|असर देखो|பாதிப்பை பார்/i,
  }
  const assign = tasks[by]?.test(message) && !/\b(don't|not|stop|never|avoid)\b/i.test(message)
  return { by, assign }
}
export function crewKey(s) {
  const l = s.live
  return [
    l.agents,
    l.ai,
    l.requested,
    l.partner,
    s.stage,
    s.tries,
    s.patch,
    s.mail,
    l.closed,
    rank(l),
    l.held,
    !!l.canary,
    l.updates,
  ].join('|')
}
export function candidates(s, c) {
  const l = s.live,
    ticket = c.kind === 'tickets'
  const assigned = l.requested || l.partner
  const notes = []
  const [control, cost, downstream] = book(c, s)
  const degraded = rank(l) >= 2
  const condition = degraded
    ? downstream + ' is degraded.'
    : l.held
      ? cost
      : 'No secondary service has paged yet.'
  function offer(by, tool, label, fact, question, link) {
    const key = by + ':' + tool + ':' + s.stage
    if (assigned && assigned !== by) return
    if (!assigned && l.tasks.some((t) => t.key === key)) return
    notes.push({ by, tool, key, label, fact, question, link })
  }
  if (l.canary || degraded || l.held) {
    offer(
      'Meera',
      'risk' + rank(l) + l.held + !!l.canary,
      'Blast radius',
      statusLine(s, c) + '. ' + condition,
      l.canary
        ? 'Can we roll back the canary?'
        : l.held
          ? 'What must pass before we lift the restriction?'
          : 'Can we use the runbook to limit impact?',
      'Simulator',
    )
  }
  if (assigned === 'Ananya' || s.tries) {
    try {
      const runs = ticket ? simulate(s.patch, s.mail) : runSuite(c, s.patch)
      const broken = runs.filter((r) => !(s.stage === 2 ? r.emails : r.ok))
      const first = broken[0]
      const fact =
        broken.length +
        ' of ' +
        runs.length +
        ' checks failed on my independent replay.' +
        (first
          ? ' First failure · ' +
            (ticket
              ? first.order +
                ' produced ' +
                first.rows.length +
                ' ticket(s) and ' +
                first.mail.length +
                ' email(s).'
              : first.title + ' returned ' + first.observed + ' against ' + first.expected + '.')
          : '')
      offer(
        'Ananya',
        'run' + s.tries,
        'Independent replay',
        fact,
        first
          ? 'Which input separates this case from a passing one?'
          : 'Can you verify the patch in the lab?',
        'Patch lab',
      )
    } catch {
      offer(
        'Ananya',
        'syntax' + s.tries,
        'Patch validation',
        'I couldn’t replay the current draft. It failed validation.',
        'Can you check the editor?',
        'Patch lab',
      )
    }
  }
  const observed = ticket
    ? s.stage === 2
      ? 'Both handlers send mail, even when the booking fails.'
      : 'In ABAB, A and B both read available before either write.'
    : runSuite(c).find((r) => !r.ok)
  const trace = ticket ? observed : observed?.events.find((e) => e.bad)?.values.join(' → ') || c.clue
  offer(
    'Arjun',
    'trace',
    'First failing trace',
    ticket ? trace : observed.title + ' · ' + trace + '.',
    'Does that line up with what you see in the original replay?',
    'Simulator',
  )
  offer(
    'Priya',
    'inbox' + Math.min(3, Math.floor(l.age / 60)),
    'Support queue',
    l.cases +
      (l.cases === 1 ? ' report covering ' : ' reports covering ') +
      l.affected +
      ' ' +
      book(c, s)[4] +
      '. ' +
      (s.stage === 2 ? 'We’re checking confirmation delivery.' : c.impact),
    'What can I safely tell the next caller?',
    'Evidence',
  )
  offer(
    'Ananya',
    'guard',
    'Regression scope',
    c.guard,
    'What would break that rule under load?',
    'Patch lab',
  )
  offer(
    'Meera',
    'plan',
    'Containment review',
    l.held ? cost : control + ' is available. ' + cost,
    'What’s the trade-off for customers?',
    'Simulator',
  )
  if (!ticket)
    offer(
      'Arjun',
      'audit',
      'Record comparison',
      c.artifacts.map((a) => a[0] + ' · ' + a[1]).join(' / '),
      'Where do the two records diverge?',
      'Evidence',
    )
  // An explicit order must use the named tool. Free planning applies to unassigned work.
  return assigned ? notes.slice(0, 1) : notes
}
export function finishTask(s, task, key) {
  if (!s.live.agents || s.live.closed || crewKey(s) !== key) return s
  const l = s.live
  const seq = s.seq + 1
  const item = { ...task, at: s.elapsed }
  // Only one follow-up per investigation. Manual assignments take priority.
  const suggested =
    task.partner || { Arjun: 'Ananya', Ananya: 'Arjun', Priya: 'Meera', Meera: 'Priya' }[task.by]
  const partner =
    !l.partner &&
    !l.requested &&
    l.tasks.length < 11 &&
    Object.hasOwn(rolesAtWork, suggested) &&
    suggested !== task.by &&
    !l.tasks.slice(-2).some((t) => t.by === suggested)
      ? suggested
      : ''
  const live = {
    ...l,
    tasks: [...l.tasks.slice(-19), item],
    requested: '',
    partner,
    nextTask: s.elapsed + (partner ? 9 : l.speed === 4 ? 48 : 27),
  }
  const last = l.tasks.at(-1)
  const intro = l.partner && last ? last.by + ', I checked. ' : ''
  const ask = partner ? ' ' + partner + ', could you ' + rolesAtWork[partner].toLowerCase() + '?' : ''
  const msg = {
    by: task.by,
    id: seq,
    text: intro + task.fact + ' ' + task.question + ask,
    topic: 'agent',
    assigned: !!l.requested,
    agent: task.ai ? 'AI' : 'Local',
    link: task.link,
  }
  const backlog = s.pending.filter((m) => !['idle', 'intro'].includes(m.topic))
  const pending = l.requested ? [msg, ...backlog.slice(-3)] : [...backlog.slice(-3), msg]
  return logLive(
    { ...s, live, seq, pending },
    task.by + ' · ' + task.label + ' · ' + task.fact + (partner ? ' · Requested ' + partner : ''),
  )
}
