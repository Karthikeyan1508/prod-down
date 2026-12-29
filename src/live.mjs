// Synthetic impact model. Only runbook actions affect production exposure.
// The learner's local test runs cannot cause an outage.
export const playbooks = {
  cache: [
    'Bypass price cache',
    'Catalog reads double while the cache is bypassed.',
    'Checkout reconciliation',
    'Customers see one price on the product page and another at checkout.',
    'shoppers',
    12,
  ],
  payments: [
    'Hold automatic retries',
    'Timed-out purchases wait in manual review.',
    'Reconciliation queue',
    'The ledger is falling behind on repeat captures.',
    'buyers',
    7,
  ],
  tickets: [
    'Serialize seat requests',
    'Seat selection takes longer during peak traffic.',
    'Boarding desk',
    'Boarding agents are manually checking seat assignments.',
    'passengers',
    5,
  ],
  query: [
    'Serve recent orders only',
    'Older purchases disappear from the default history view.',
    'Support console',
    'Support lookups are competing for the same database.',
    'merchants',
    10,
  ],
  pool: [
    'Limit order intake',
    'Some new orders must wait at the edge.',
    'Kitchen dispatch',
    'Restaurants are seeing late dispatch alerts.',
    'restaurants',
    8,
  ],
  stream: [
    'Quarantine redeliveries',
    'Held parcels will need a separate replay.',
    'Packing stations',
    'Duplicate labels are blocking the dispatch line.',
    'parcels',
    11,
  ],
  memory: [
    'Defer large previews',
    'Large uploads keep their placeholder until the queue drains.',
    'Upload queue',
    'The backlog is delaying previews for small files too.',
    'uploads',
    15,
  ],
  pipeline: [
    'Freeze publication',
    'Finance sees the last verified snapshot until the next refresh.',
    'Finance exports',
    'Regional reports now include unverified totals.',
    'reports',
    3,
  ],
  retry: [
    'Open the circuit breaker',
    'Clients get a fast unavailable response during the cooldown.',
    'Identity service',
    'The retry wave is now delaying sign-in requests.',
    'clients',
    20,
  ],
  notifications: [
    'Queue outbound mail',
    'Successful bookings also wait for their confirmations.',
    'Support inbox',
    'Passengers are asking which receipts are valid.',
    'passengers',
    4,
  ],
}
export function book(c, s) {
  return playbooks[s.stage === 2 ? 'notifications' : c.kind]
}
export function startLive() {
  return {
    age: 0,
    pressure: 0,
    affected: 2,
    cases: 1,
    peak: 0,
    held: false,
    canary: 0,
    history: /** @type {ReturnType<typeof snapshot>[]} */ ([]),
    closed: false,
    containedAt: /** @type {number|null} */ (null),
    speed: 1,
    ackAt: /** @type {number|null} */ (null),
    updates: 0,
    interventions: 0,
    regressions: 0,
    lastPost: 0,
    tasks:
      /** @type {{at:number,by:string,label:string,fact:string,link:'Evidence'|'Simulator'|'Patch lab',ai:boolean,key:string}[]} */ ([]),
    requested: '',
    partner: '',
    nextTask: 10,
    agents: true,
    ai: true,
  }
}
export function rank(l) {
  return l.closed
    ? 0
    : l.canary
      ? 3
      : l.pressure >= 96
        ? 3
        : l.pressure >= 58
          ? 2
          : l.pressure >= 25
            ? 1
            : 0
}
export const phases = ['Investigating', 'Spreading', 'Escalated', 'Cascading']
export function severity(c, l) {
  return rank(l) >= 2 ? 1 : c.severity
}
export function phase(l) {
  return l.closed ? 'Recovered' : l.canary ? 'Canary failing' : l.held ? 'Containing' : phases[rank(l)]
}
export function snapshot(l) {
  return { age: l.age, risk: l.pressure, held: l.held, canary: l.canary > 0, closed: l.closed }
}
function sample(l, force = false) {
  if (force || l.age % 5 === 0) {
    l.history = [...l.history.filter((a) => a.age !== l.age).slice(-14), snapshot(l)]
  }
  l.peak = Math.max(l.peak, rank(l))
  return l
}
export function logLive(s, event) {
  return { ...s, activity: [...s.activity.slice(-79), { at: s.elapsed, event }] }
}
function ping(s, by, text, topic = 'impact', tone) {
  const seq = s.seq + 1
  const keep = s.pending.filter(
    (m) => m.topic !== topic && !['idle', 'intro', 'resume', 'explore', 'edit'].includes(m.topic),
  )
  return { ...s, seq, pending: [...keep.slice(-3), { id: seq, by, text, topic, tone }] }
}
function invalidate(s, l) {
  return {
    ...s,
    live: { ...l, partner: '' },
    pending: s.pending.filter(
      (m) => m.assigned || !['impact', 'action', 'agent', 'deadline'].includes(m.topic),
    ),
  }
}
export function advance(s, c) {
  const before = s.live
  if (before.closed) return s
  const l = { ...before, age: before.age + 1 }
  const [, , downstream, effect, unit, rate] = book(c, s)
  l.pressure = Math.max(
    0,
    Math.min(125, l.pressure + (l.canary ? 3 : l.held ? -2.7 : 1 + c.level * 0.27)),
  )
  if (l.age % 5 === 0) {
    l.affected += Math.max(1, Math.round(rate * (l.held && !l.canary ? 0.15 : 1 + rank(l) * 0.6)))
    if (!l.held || l.canary || l.age % 20 === 0) l.cases += 1 + rank(l)
  }
  if (l.canary > 0) l.canary--
  if (before.canary && l.canary === 0) {
    l.pressure = Math.max(0, before.pressure - 48)
    l.nextTask = s.elapsed + 3
    return ping(
      logLive(
        invalidate(s, sample(l, true)),
        'Canary stopped automatically · original version restored',
      ),
      'Arjun',
      'The canary tripped its 20-second safety limit. I’ve routed traffic back to the previous version. The original issue is still open.',
      'action',
    )
  }
  const next = { ...s, live: sample(l) }
  const r = rank(l)
  if (r !== rank(before)) {
    l.nextTask = s.elapsed + 3
    const status = r < rank(before) ? (r === 0 ? 'Impact contained' : 'Pressure easing') : phases[r]
    const detail = r >= 2 ? downstream + ' · ' + effect : l.affected + ' ' + unit + ' affected'
    const changed = logLive(invalidate(s, l), status + ' · ' + detail)
    if (r < rank(before))
      return r === 0
        ? ping(
            changed,
            'Priya',
            'New reports have slowed down. We still need a verified fix before we lift the temporary restriction.',
          )
        : changed
    if (r === 1)
      return ping(
        changed,
        'Priya',
        'We’re seeing this spread. ' +
          l.cases +
          ' reports so far, covering ' +
          l.affected +
          ' ' +
          unit +
          '. Can you contain the impact?',
      )
    if (r === 2)
      return ping(
        changed,
        'Meera',
        (c.severity === 2 ? 'I’m raising this to SEV 1. ' : 'I’m paging the next on-call engineer. ') +
          effect +
          ' What’s the containment plan?',
        'impact',
        'urgent',
      )
    return ping(
      changed,
      'Arjun',
      downstream + ' is now degraded. ' + effect + ' Can we apply the runbook while we test?',
      'impact',
      'urgent',
    )
  }
  if (!l.held && !l.canary && l.age - l.lastPost >= 90 && l.age % 90 === 0 && l.age <= 360)
    return ping(
      logLive(next, 'Status update requested by incident lead'),
      'Meera',
      'We have ' +
        l.cases +
        ' reports. Support needs a status update with what we know and what’s still unverified.',
      'deadline',
    )
  return next
}
export function command(s, c, action) {
  const l = { ...s.live, partner: '' }
  const [title, cost, downstream] = book(c, s)
  if (action === 'speed') return { ...s, live: { ...l, speed: l.speed === 1 ? 4 : 1 } }
  if (action === 'agents' || action === 'ai')
    return {
      ...s,
      live: { ...l, [action]: !l[action], requested: '', partner: '', nextTask: s.elapsed + 3 },
      pending: s.pending.filter((m) => m.topic !== 'agent'),
    }
  if (l.closed) return s
  if (action === 'hold' && !l.canary) {
    l.held = !l.held
    if (l.held) {
      l.containedAt ??= s.elapsed
      l.interventions++
    }
    l.nextTask = s.elapsed + 3
    return ping(
      logLive(invalidate(s, sample(l, true)), (l.held ? 'Applied · ' : 'Lifted · ') + title),
      'Arjun',
      l.held
        ? title + ' is in effect. ' + cost + ' I’ll watch the next samples.'
        : 'Normal traffic is back. We’re exposed to the original failure again.',
      'action',
    )
  }
  if (
    action === 'canary' &&
    !l.canary &&
    s.lastRun?.first >= 0 &&
    s.patch === s.tested &&
    (s.stage !== 2 || s.verified === s.mail)
  ) {
    l.canary = 20
    l.regressions++
    return ping(
      logLive(
        invalidate(s, sample(l, true)),
        '5% canary · ' + s.lastRun.label + ' failed · ' + downstream + ' degraded',
      ),
      'Ananya',
      'The 5% canary reproduced “' +
        s.lastRun.label +
        '”. ' +
        downstream +
        ' is degrading. Roll back now or the guard will stop it in 20 seconds.',
      'action',
      'urgent',
    )
  }
  if (action === 'rollback' && l.canary) {
    l.canary = 0
    l.pressure = Math.max(0, l.pressure - 48)
    return ping(
      logLive(invalidate(s, sample(l, true)), 'Canary rolled back by engineer'),
      'Arjun',
      'The original version has all traffic again. I’ll keep watching the initial failure.',
      'action',
    )
  }
  return s
}
export function reconcile(old, s, c, patch) {
  if (patch.stage === 2 && old.stage !== 2) {
    const l = {
      ...s.live,
      closed: false,
      age: 0,
      history: [],
      pressure: 0,
      held: false,
      canary: 0,
      nextTask: s.elapsed + 6,
      requested: '',
      partner: '',
      lastPost: 0,
    }
    return { ...s, live: l }
  }
  const original = s.live
  const tested = s.tested === s.patch && (s.stage === 1 || s.verified === s.mail)
  const clean = !!(tested && s.lastRun?.first === -1)
  if (clean && !original.closed) {
    const l = {
      ...original,
      closed: true,
      canary: 0,
      held: false,
      pressure: 0,
      requested: '',
      partner: '',
    }
    return logLive(
      { ...s, live: sample(l, true) },
      (original.canary ? 'Canary stopped · ' : '') +
        'Checks passed · normal traffic restored · ' +
        l.affected +
        ' ' +
        book(c, s)[4] +
        ' affected',
    )
  }
  if (!clean && original.closed) {
    return logLive(
      { ...s, live: sample({ ...original, closed: false, nextTask: s.elapsed + 6 }, true) },
      'Practice resumed · verification pending',
    )
  }
  if (patch.lastRun || patch.patch !== undefined || patch.mail !== undefined)
    return {
      ...s,
      live: { ...original, nextTask: s.elapsed + 5, partner: '' },
      pending: s.pending.filter((m) => m.topic !== 'agent'),
    }
  return s
}
export function statusLine(s, c) {
  const l = s.live,
    b = book(c, s)
  return [
    phase(l),
    l.affected + ' ' + b[4] + ' affected',
    l.cases + (l.cases === 1 ? ' report' : ' reports'),
    l.held ? b[0] : '',
    rank(l) >= 2 ? b[2] + ' degraded' : '',
    l.canary ? '5% canary' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
// Project the rolling readings from the saved exposure samples. Each metric has a
// separate healthy target. A case-specific constant stays constant (e.g. SKU-8).
const healthy = {
  cache: [0, 0, 94],
  payments: [0, 145, 2],
  tickets: [0, 120, 390],
  query: [0, 24, 0.01],
  pool: [0, 34, 17],
  stream: [0, 12, 0],
  memory: [46, 0, 18],
  pipeline: [0, 2, 0],
  retry: [1, 80, 1],
  notifications: [0, 150, 390],
}
export function readings(c, s, base, i, unit) {
  const kind = s.stage === 2 ? 'notifications' : c.kind
  const start = base.at(-1),
    target = healthy[kind][i]
  const live = s.live.history.map((a) => {
    if (a.closed) return target
    if (kind === 'cache' && i === 1) return a.held ? 0 : 200
    if (kind === 'cache' && i === 2)
      return a.held ? 0 : +Math.min(99.8, 98.4 + Math.sin(a.age) * 1.1).toFixed(1)
    const load = (a.held && !a.canary ? 0.16 : 1) + a.risk / 130 + (a.canary ? 0.65 : 0)
    const val = target + (start - target) * load * (1 + 0.066 * Math.cos(a.age * 1.8 + i))
    const bounded = Math.max(0, Math.min(unit === '%' ? 100 : Infinity, val))
    return unit === '%' || unit === '×' || unit === 'M' ? +bounded.toFixed(1) : Math.round(bounded)
  })
  return [...base, ...live].slice(-16)
}
