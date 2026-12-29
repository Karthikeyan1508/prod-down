import { finishTask } from './crew.mjs'
import { startLive, advance, command, reconcile, statusLine } from './live.mjs'
import type { CheckRun, Incident, Message, Name, Run, Session } from './model'
import { mission, roleTitles } from './incidents.mjs'

export type TestSummary = { count: number; total: number; first: number; label: string; detail: string }
export type RoomAction =
  | { type: 'assign'; by: Name }
  | { type: 'finding'; task: Record<string, unknown>; key: string }
  | { type: 'tick' }
  | { type: 'control'; action: string }
  | { type: 'ack' }
  | { type: 'status' }
  | { type: 'visit'; key: string }
  | { type: 'signal'; title: string; value: string; note: string }
  | { type: 'error'; detail: string }
  | { type: 'inspect'; node: string; value: string; index: number; workload: string }
  | { type: 'idle' }
export type ActivityItem = { at: number; event: string }

// A handoff, an observation from support and a trace lead for each page.
const handoffs: Record<string, string[]> = {
  payments: [
    'Payments just paged us. A buyer was charged twice for order O-71. Can you take point?',
    'I have both ₹1,499 debits. The customer says they only checked out once.',
    'The first capture hit a timeout. I see a second worker picking up the retry.',
  ],
  cache: [
    'We have a pricing incident. Shoppers are seeing two prices for the same item. Can you take this?',
    'One shopper sent ₹899 on the product page and ₹699 at checkout. I pulled both records.',
    'SKU-8 changed during the promotion. I’d start with the first cache hit after the write.',
  ],
  tickets: [
    'We’ve got two confirmed tickets for seat 12A. Can you take the lead on this?',
    'Rahul and Priya both sent receipts for KA-204. Their booking numbers are different.',
    'The requests overlap. Check what each passenger saw before the first write.',
  ],
  query: [
    'Order history is timing out. Can you find out why the busiest shops are hit hardest?',
    'Merchants are stuck on support calls. I’ve attached the slow query and its plan.',
    'The response is just 20 rows. How many did the database read to find them?',
  ],
  pool: [
    'Lunch traffic is climbing and orders are stalling. Can you check the API connection pool?',
    'Restaurants can’t confirm new orders. I have a pool snapshot and three failed requests.',
    'The database is barely busy, but the pool is full. Where did the borrowed slots go?',
  ],
  stream: [
    'Dispatch has duplicate labels and missing parcels. Can you trace the last consumer restart?',
    'The warehouse has two labels for S-91 and none for S-92. Both belong to order 77.',
    'I see a redelivery at offset 715. Track when the consumer records the job and acknowledges the offset.',
  ],
  memory: [
    'Image workers keep restarting during uploads. Can you take point on memory use?',
    'Users see blank previews after a large upload. I collected three files from that batch.',
    'Those three thumbnails are very different sizes. Look at what stays in memory after each decode.',
  ],
  pipeline: [
    'Finance flagged a mismatch at close. Can you reconcile yesterday’s revenue before the next report?',
    'I’ve attached the original transactions and when they reached us. One payment also has a refund.',
    'Check both timestamps on T2. We need the business date in India even when delivery is late.',
  ],
  retry: [
    'The gateway is back up, but clients still can’t connect. Can you trace the retry traffic?',
    'We’re seeing repeat failures after recovery. I pulled the edge trace and the capacity limit.',
    'All four clients retry in the same slot. Check how many requests the gateway can accept at once.',
  ],
}
export function openingFor(c: Incident) {
  const [lead, impact, trace] = handoffs[c.kind]
  return {
    live: startLive(),
    messages: [
      { by: 'Meera', text: lead, at: 0, id: 1 },
      { by: 'Priya', text: impact, attachment: true, at: 0, id: 2 },
    ] as Message[],
    pending: [{ by: 'Arjun', text: trace, topic: 'intro', id: 3 }] as Message[],
    seq: 3,
    ack: false,
    shared: '',
    lastActivity: 0,
    activity: [{ at: 0, event: 'INC-' + c.id + ' opened · ' + c.title }] as ActivityItem[],
    lastRun: null as TestSummary | null,
  }
}
function failureDetail(fail: CheckRun, kind: string) {
  const fault = fail.events.find((e) => e.bad)
  const [input, service, outcome] = fault?.values || []
  if (kind === 'cache' && fault) {
    if (outcome.includes('cold again'))
      return input.split(' · ')[0] + ' didn’t change, but the cache had to fetch it again'
    return (
      input.replace(' · ', ' is now ') +
      ' in the catalog. The page still shows ' +
      outcome.replace('Shown ', '')
    )
  }
  if (kind === 'payments' && fault) {
    const order = input.split(' · ').at(-1)
    return fault.phase === 'Reuse'
      ? order + ' got a previous result instead of a fresh capture'
      : order + ' was charged twice. The second claim came from ' + service.split(' · ')[0]
  }
  if (kind === 'query') return 'the query took ' + fail.observed + ' against a 50 ms budget'
  if (kind === 'retry' && fault)
    return (
      'the gateway saw ' +
      input.split(' ')[0] +
      ' attempts by ' +
      service.split(' · ')[0] +
      '. Check the retry slots'
    )
  if (kind === 'pool' && fail.observed === 'Quota exceeded')
    return 'the replica requested more than four database connections'
  if (kind === 'memory' && fault)
    return input.split(' · ')[0] + ' pushed the cache to ' + outcome + ' against a 64 MB budget'
  if (kind === 'stream')
    return fail.observed + ' instead of ' + fail.expected + '. Compare parcel IDs with the durable jobs'
  if (kind === 'pipeline')
    return 'the published total was ' + fail.observed + '. The ledger calls for ' + fail.expected
  return fail.observed + ' (expected ' + fail.expected + ')'
}
export function policyResult(suite: CheckRun[], kind: string): TestSummary {
  const first = suite.findIndex((r) => !r.ok),
    fail = suite[first]
  return {
    count: suite.filter((r) => r.ok).length,
    total: suite.length,
    first,
    label: fail?.title || '',
    detail: fail ? failureDetail(fail, kind) : '',
  }
}
export function bookingResult(runs: Run[], stage: number): TestSummary {
  const good = (r: Run) => (stage === 1 ? r.ok : r.emails)
  const first = runs.findIndex((r) => !good(r)),
    fail = runs[first]
  const detail = !fail
    ? ''
    : stage === 1
      ? fail.rows.length +
        ' tickets for ' +
        fail.accepted.filter(Boolean).length +
        ' accepted requests. Only the ticket holder should be accepted.'
      : fail.mail.length + ' emails for one seat. Only the confirmed passenger should get one.'
  return {
    count: runs.filter(good).length,
    total: runs.length,
    first,
    label: fail ? 'Schedule ' + fail.order : '',
    detail,
  }
}
export function latest(s: Session) {
  return s.tested === s.patch && (s.stage === 1 || s.verified === s.mail) ? s.lastRun : null
}
export function summary(s: Session) {
  const r = latest(s)
  if (!r) return s.tries ? 'The latest edits haven’t been tested.' : 'No patch tested yet.'
  return (
    r.count +
    '/' +
    r.total +
    ' checks passed.' +
    (r.first < 0 ? '' : ' ' + r.label + ' failed with ' + r.detail)
  )
}
export function postLine(s: Session, m: Message): Session {
  const seq = s.seq + 1
  return { ...s, seq, messages: [...s.messages.slice(-79), { ...m, id: seq, at: s.elapsed }] }
}
export function deliver(s: Session, id: number, translated?: Pick<Message, 'text' | 'lang'>): Session {
  const m = s.pending[0]
  if (!m || m.id !== id) return s
  return postLine({ ...s, pending: s.pending.slice(1) }, { ...m, ...translated })
}
function note(s: Session, event: string): Session {
  return {
    ...s,
    lastActivity: s.elapsed,
    activity: [...s.activity.slice(-59), { event, at: s.elapsed }],
  }
}
function enqueue(
  s: Session,
  topic: string,
  by: Name,
  text: string,
  extra: Partial<Message> = {},
): Session {
  // Drop stale instructions when the investigation has moved on.
  const keep = s.pending.filter(
    (m) => m.topic !== topic && !['intro', 'resume', 'idle', 'explore', 'edit'].includes(m.topic || ''),
  )
  const seq = s.seq + 1
  return { ...s, seq, pending: [...keep.slice(-2), { by, text, topic, id: seq, ...extra }] }
}
function oneTime(s: Session, key: string): Session {
  return s.visited.includes(key) ? s : { ...s, visited: [...s.visited, key] }
}
export function handleAction(s: Session, c: Incident, a: RoomAction): Session {
  if (a.type === 'finding') return finishTask(s, a.task, a.key)
  if (a.type === 'assign') return { ...s, live: { ...s.live, requested: a.by, partner: '' } }
  if (a.type === 'control') return command(s, c, a.action)
  if (a.type === 'tick') {
    for (let i = 0; i < s.live.speed; i++) {
      s = advance({ ...s, elapsed: s.elapsed + 1 }, c)
    }
    return handleAction(s, c, { type: 'idle' })
  }
  const r = latest(s)
  const fixed = r?.first === -1
  const follow = c.kind === 'tickets' && s.stage === 1
  const name = s.name === 'You' ? '' : ', ' + s.name.split(' ')[0]
  if (a.type === 'ack') {
    if (s.ack) return s
    const claimed = note(
      postLine(
        { ...s, ack: true, live: { ...s.live, ackAt: s.elapsed } },
        { by: 'You', text: 'I’m on it. I’ll lead the investigation.' },
      ),
      'You acknowledged the incident',
    )
    return enqueue(
      claimed,
      'ack',
      'Meera',
      'Thanks' + name + '. ' + mission(c, roleTitles.indexOf(s.role)),
    )
  }
  if (a.type === 'signal') {
    const finding = a.title + ' · ' + a.value
    const sent = note(
      postLine({ ...s, shared: finding }, { by: 'You', text: 'From the alert · ' + finding }),
      'Shared ' + finding,
    )
    return enqueue(sent, 'signal', 'Arjun', a.note, { link: 'Evidence' })
  }
  if (a.type === 'status') {
    const body = fixed
      ? follow
        ? 'Booking checks are green. I’m checking the notification path.'
        : 'The patch passed all ' + r.total + ' checks. I’m ready to debrief.'
      : r
        ? 'We can still reproduce the failure. ' + summary(s)
        : s.stage === 2
          ? 'I’m checking who gets a confirmation when a booking fails.'
          : s.tries
            ? 'I’ve changed the patch. It needs another run before we can confirm recovery.'
            : s.visited.includes('Evidence')
              ? 'I’ve reviewed the evidence. ' + c.impact + ' I’m checking the replay.'
              : 'I’m investigating INC-' +
                c.id +
                '. ' +
                c.impact +
                (s.shared ? ' The alert showed ' + s.shared + '.' : '')
    const sent = note(
      postLine(
        {
          ...s,
          live: { ...s.live, updates: s.live.updates + 1, lastPost: s.live.age },
          pending: s.pending.filter((m) => m.topic !== 'deadline'),
        },
        { by: 'You', text: body + ' ' + statusLine(s, c) + '.' },
      ),
      'Posted an incident update',
    )
    if (fixed)
      return enqueue(
        sent,
        'status',
        'Priya',
        follow
          ? 'I’ll hold the customer update until we know who received the confirmation.'
          : 'I can use that. Could you draft a short customer update with the impact and what we verified?',
        { link: 'Evidence' },
      )
    return enqueue(
      sent,
      'status',
      'Meera',
      r
        ? 'Keep the incident open. Let’s isolate “' + r.label + '” before we call this fixed.'
        : 'Got it. Please keep support posted when you have a verified result.',
    )
  }
  if (a.type === 'error') {
    return enqueue(
      note(s, 'Patch validation failed'),
      'validation',
      'Ananya',
      'I couldn’t start the tests. ' + a.detail.slice(0, 140) + ' Can you check the patch?',
    )
  }
  if (a.type === 'inspect') {
    const key = 'inspected:' + a.node
    if (s.visited.includes(key) || fixed) return s
    const viewed = note(oneTime(s, key), 'Inspected ' + a.node + ' · ' + a.workload)
    if (!a.value || s.visited.includes('node-lead')) return viewed
    const prompt =
      a.index === 0
        ? 'Can you follow that input all the way to ' + c.nodes[2] + '?'
        : a.index === 1
          ? 'Compare the input with what ' + c.nodes[2] + ' received.'
          : 'Can you trace that back to ' + c.nodes[1] + '?'
    return enqueue(
      oneTime(oneTime(viewed, 'node-lead'), 'trace-comment'),
      'explore',
      'Arjun',
      'I see “' + a.value + '” at ' + a.node + ' in the ' + a.workload + ' replay. ' + prompt,
    )
  }
  if (a.type === 'idle') {
    if (s.visited.includes('check-in') || fixed || s.pending.length || s.elapsed - s.lastActivity < 60)
      return s
    return enqueue(
      oneTime(s, 'check-in'),
      'idle',
      'Meera',
      r
        ? 'Any luck with ' + r.label + '? Post an update when you know what’s still failing.'
        : 'Quick check-in' +
            name +
            '. What have you ruled out? Arjun can walk through the trace with you.',
    )
  }
  const key = a.key
  if (s.visited.includes(key)) return s
  const seen = oneTime(s, key)
  if (key === 'Evidence') {
    const opened = note(seen, 'Opened the incident evidence')
    if (fixed)
      return enqueue(
        opened,
        'explore',
        'Priya',
        'Include what changed and what we tested. I’ll check the customer wording.',
      )
    return enqueue(
      opened,
      'explore',
      'Priya',
      c.kind === 'tickets'
        ? 'Both PDFs show the same seat, just a second apart. Can you trace the second receipt back to its write?'
        : 'I pulled the ' +
            c.artifacts[1][0].toLowerCase() +
            ' to cross-check the ' +
            c.artifacts[0][0].toLowerCase() +
            '. Does that match what you see in the replay?',
    )
  }
  if (key === 'timeline' || key === 'API requests' || key === 'Database' || key === 'System logs') {
    const detail =
      key === 'timeline'
        ? 'Stepped through the replay'
        : key === 'Database'
          ? 'Inspected service state'
          : key === 'API requests'
            ? 'Opened the request trace'
            : 'Checked the event log'
    const opened = note(seen, detail)
    if (fixed || s.visited.includes('trace-comment') || s.tries) return opened
    return enqueue(oneTime(opened, 'trace-comment'), 'explore', 'Arjun', c.clue)
  }
  if (key === 'Patch lab') {
    const opened = note(seen, 'Opened the patch lab')
    return s.tries
      ? opened
      : enqueue(opened, 'explore', 'Ananya', 'I’m ready to run the regression suite. ' + c.guard)
  }
  if (key === 'scan')
    return enqueue(
      note(seen, 'Scanned booking evidence'),
      'explore',
      'Priya',
      'Check the extracted seat and booking ID against the receipt before we rely on it.',
    )
  if (key === 'translation')
    return enqueue(
      note(seen, 'Translated a support message'),
      'explore',
      'Priya',
      'Thanks for checking the wording. Keep the customer update to facts we can verify.',
    )
  if (key === 'Report') return note(seen, 'Opened the incident report')
  if (key === 'chat') return { ...seen, lastActivity: s.elapsed }
  return seen
}

export function change(s: Session, d: Partial<Session>, c: Incident): Session {
  return reconcile(s, modify(s, d, c), c, d)
}
function modify(s: Session, d: Partial<Session>, c: Incident): Session {
  let next = { ...s, ...d }
  if (d.stage === 2 && s.stage !== 2) {
    next = note({ ...next, pending: [], lastRun: null }, 'Follow-up · duplicate confirmations')
    return enqueue(
      next,
      'follow',
      'Ananya',
      'The seat is protected now, but both passengers got a confirmation. Can you check what happens after a rejected booking?',
      { link: 'Patch lab' },
    )
  }
  if (d.lastRun && d.tries !== s.tries) {
    const r = d.lastRun
    const previous = s.lastRun
    next = note(
      { ...next, pending: [] },
      'Run ' +
        next.tries +
        ' · ' +
        r.count +
        '/' +
        r.total +
        ' passed' +
        (r.first >= 0 ? ' · ' + r.label + ' failed' : ''),
    )
    if (r.first < 0) {
      const follow = c.kind === 'tickets' && s.stage === 1
      next = enqueue(
        next,
        'tested',
        'Ananya',
        follow
          ? 'All six schedules now leave one valid booking. I’ll check confirmation emails next.'
          : s.stage === 2
            ? 'Six schedules, six correct results. Just one matching email in each replay.'
            : 'All ' +
              r.total +
              ' tests passed. I can’t reproduce the original failure anymore.',
        { positive: true, tone: 'relieved' },
      )
      return enqueue(
        next,
        'recovery',
        'Meera',
        follow
          ? 'Walk us through the race in the report before we move on to notifications.'
          : 'I’m closing the incident. What changed, and how would you catch it earlier next time?',
        { link: 'Report', tone: follow ? undefined : 'relieved' },
      )
    }
    let intro = r.count + ' of ' + r.total + ' passed. '
    if (previous) {
      const diff = r.count - previous.count
      intro =
        diff === 0
          ? 'Still at ' + r.count + ' of ' + r.total + '. '
          : diff < 0
            ? 'We lost ' + -diff + ' ' + (diff === -1 ? 'check' : 'checks') + ' on this run. '
            : diff + ' more ' + (diff === 1 ? 'check passes' : 'checks pass') + ' now. '
    }
    const finding =
      c.kind === 'tickets'
        ? r.label + ' gave me ' + r.detail
        : '“' + r.label + '” still fails. ' + r.detail[0].toUpperCase() + r.detail.slice(1) + '.'
    return enqueue(next, 'tested', 'Ananya', intro + finding, {
      link: 'Simulator',
      order: r.first,
      attempt: next.tries,
    })
  }
  if ((d.patch !== undefined && d.patch !== s.patch) || (d.mail !== undefined && d.mail !== s.mail)) {
    next = {
      ...next,
      lastActivity: s.elapsed,
      pending: s.pending.filter(
        (m) => !['tested', 'recovery', 'validation', 'idle'].includes(m.topic || ''),
      ),
    }
    const key = 'edit' + s.stage
    if (s.visited.includes(key)) return next
    const title = s.stage === 2 ? 'notifications.js' : c.file
    return enqueue(
      note(oneTime(next, key), 'Edited ' + title),
      'edit',
      'Arjun',
      s.stage === 2
        ? 'I’ll check the rejected request. Make sure a successful booking still gets its email.'
        : 'I see your change to ' + title + '. Let’s run the full suite so we catch regressions too.',
    )
  }
  if (d.scores?.length) {
    const grade = [
      'the root cause',
      'the system constraint',
      'evidence from the replay',
      'the reasoning behind your fix',
      'the customer impact',
    ]
    const weakest = d.scores.indexOf(Math.min(...d.scores))
    return enqueue(
      note(next, 'Reviewed the incident explanation'),
      'assessment',
      'Meera',
      d.scores[weakest] < 65
        ? 'Can you add a sentence on ' +
            grade[weakest] +
            '? That would make this easier for the next on-call engineer to follow.'
        : 'That covers the cause and the verification clearly. I’ll keep this explanation with the incident.',
    )
  }
  if (
    d.order !== undefined &&
    d.order !== s.order &&
    s.page === 'Simulator' &&
    !s.visited.includes('compare') &&
    !s.tries
  ) {
    return enqueue(
      note(oneTime(next, 'compare'), 'Changed the replay workload'),
      'explore',
      'Ananya',
      'Compare this replay with the first failure. Does the same rule hold in both? ' + c.guard,
    )
  }
  return next
}
