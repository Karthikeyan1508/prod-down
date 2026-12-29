import { simulate } from './engine.mjs'
import { runSuite } from './workloads.mjs'
import { book, rank, statusLine, logLive } from './live.mjs'

export const rolesAtWork = {
  Arjun: 'Trace requests',
  Priya: 'Check reports',
  Ananya: 'Run diagnostics',
  Meera: 'Review impact',
}
// Recognize teammate names in both native and code-mixed transcripts.
const names = {
  Ananya: /\bananya\b|ಅನನ್ಯ|अनन्या|அனன்யா|অনন্যা|అనన్య|അനന്യ|અનન્યા|ਅਨੰਨਿਆ|ਅਨਨਿਆ|ଅନନ୍ୟା/i,
  Arjun: /\barjun\b|ಅರ್ಜುನ್|अर्जुन|அர்ஜு|অর্জুন|అర్జున్|അർജുൻ|അര്‍ജുന്‍|અર્જુન|ਅਰਜੁਨ|ଅର୍ଜୁନ/i,
  Priya: /\bpriya\b|ಪ್ರಿಯಾ|प्रिया|பிரியா|প্রিয়া|প্রিয়া|ప్రియా|പ്രിയ|પ્રિયા|ਪ੍ਰਿਆ|ପ੍ਰੀਆ|ପ୍ରିୟା/i,
  Meera: /\b(meera|mira)\b|ಮೀರಾ|मीरा|மீரா|মীরা|మీరా|മീര|મીરા|ਮੀਰਾ|ମୀରା/i,
}
// An assignment needs an action and an object. Merely mentioning a test
// or a customer in a question should still produce a conversational reply.
const tasks = {
  Ananya:
    /\b(tests?|suite|patch|regressions|diagnostics|workloads)\b|ಟೆಸ್ಟ್|ಪರೀಕ್ಷೆ|टेस्ट|परीक्षण|चाचण|சோதனை|டெஸ்ட்|পরীক্ষা|টেস্ট|టెస్ట్|పరీక్ష|ടെസ്റ്റ്|പരിശോധന|ટેસ્ટ|પરીક્ષણ|ਟੈਸਟ|ਜਾਂਚਾਂ|ଟେଷ୍ଟ|ପରୀକ୍ଷା/i,
  Arjun:
    /\b(requests?|traces?|logs?|failure)\b|ಲಾಗ್|ಲೋಗ್|लॉग|अनुरोध|विनंती|பதிவு|லாக்|লগ|অনুরোধ|లాగ్|అభ్యర్థన|ലോഗ്|ലോഗു|લોગ|લૉગ|ਲੌਗ|ਲਾਗ|ଲଗ୍|ଲଗଗୁଡ଼ିକ/i,
  Priya:
    /\b(reports?|complaints?|customers?|tickets?)\b|ದೂರು|शिकायत|तक्रार|புகார்|অভিযোগ|ఫిర్యాదు|പരാതി|ફરિયાદ|ਸ਼ਿਕਾਇਤ|ਸ਼ਿਕਾਇਤ|ଅଭିଯୋଗ/i,
  Meera:
    /\b(impact|risk|mitigation|blast radius)\b|ಪರಿಣಾಮ|असर|प्रभाव|परिणाम|பாதிப்ப|প্রভাব|ప్రభావ|ആഘാതം|പ്രഭാവം|અસર|ਅਸਰ|ਪ੍ਰਭਾਵ|ପ୍ରଭାବ/i,
}
const actions = {
  Ananya: /\b(run|rerun|replay|verify|retest)\b/i,
  Arjun: /\b(trace|investigate|inspect|check)\b/i,
  Priya: /\b(check|review|count|triage)\b/i,
  Meera: /\b(check|review|assess|estimate)\b/i,
}
const nativeActions = [
  /ಮಾಡಿ|ಓಡಿಸಿ|ಚಲಾಯಿಸಿ|ಪರಿಶೀಲಿಸಿ/,
  /करो|करें|चला[ओइ]|देखो|देखें|जाँचो|जांचें|करा|चालवा|तपासा|पहा/,
  /செய்|நடத்து|இயக்கு|பார்|சரிபார்/,
  /করুন|করো|চালান|চালাও|দেখুন|দেখো/,
  /చేయండి|చూడు|చూడండి|తనిఖీ చేయి|నడపండి|పరిశీలించండి/,
  /ചെയ്യൂ|ചെയ്യുക|നടത്തൂ|നടത്തുക|പരിശോധിക്കൂ|പരിശോധിക്കുക|നോക്കൂ/,
  /કરો|ચલાવો|તપાસો|જુઓ/,
  /ਕਰੋ|ਚਲਾਓ|ਦੇਖੋ|ਜਾਂਚੋ|ਵੇਖੋ/,
  /କରନ୍ତୁ|ଚଲାନ୍ତୁ|ଦେଖନ୍ତୁ|ଯାଞ୍ଚ କର/,
]
const negative =
  /\b(don't|don’t|do not|not|stop|never|avoid)\b|ಬೇಡ|ಬೇಡಿ|मत |नहीं|नका|नको|வேண்டாம்|வேண்டா|ாதே|করবেন না|করো না|চালাবেন না|দেখবেন না|వద్దు|కండి|വേണ്ട|രുത്|નહીં|ન કરો|ન ચલાવો|ન તપાસો|ਨਾ ਕਰੋ|ਨਾ ਚਲਾਓ|ਨਾ ਦੇਖੋ|ਨਾ ਵੇਖੋ|କରନ୍ତୁ ନାହିଁ|ନାହିଁ/i

// Named requests can dispatch only read-only checks, never a release or rollback.
export function routeRequest(message, fallback) {
  const line = message.normalize('NFC').replace(/\s+/g, ' ')
  const by = Object.keys(names).find((n) => names[n].test(line.slice(0, 48))) || fallback
  const assign =
    Object.hasOwn(tasks, by) &&
    !negative.test(line) &&
    tasks[by].test(line) &&
    (actions[by].test(line) || nativeActions.some((re) => re.test(line)))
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
