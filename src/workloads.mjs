import { starter } from './incidents.mjs'

// Each workload computes outcomes from a policy. Tests compare observable
// behavior, never the text of the patch or the position of a menu item.
const checks = {
  payments: [
    ['Gateway timeout', 'AX AY'],
    ['Normal checkout', 'AX'],
    ['Repeat purchase', 'AX BX'],
    ['Worker retry', 'AX AX'],
    ['Retry after failover', 'AX BY AY BX'],
    ['Independent customers', 'AX CY CX AY'],
  ],
  cache: [
    ['Promotion starts', 'A B a A B'],
    ['Hot product', 'A A A'],
    ['Two updates', 'B A a b A B'],
    ['Unrelated edit', 'A b A'],
    ['New item', 'a A'],
    ['Price reversal', 'A a A a A'],
  ],
  query: [
    ['Peak merchant', 2000000, 90000],
    ['New merchant', 700, 8],
    ['Long tail', 8000000, 40],
    ['Single tenant', 1200000, 1200000],
    ['Large archive', 6000000, 320000],
  ],
  pool: [
    ['Failed batch', 'FFF S'],
    ['Quiet period', 'SS S'],
    ['Error cleanup', 'F'],
    ['Lunch peak', 'SSSS S'],
    ['Mixed traffic', 'FSF SSSS'],
    ['Rolling failures', 'FF FF SS'],
  ],
  memory: [
    ['Photo uploads', 'A28 B35 C20'],
    ['Repeated preview', 'A24 A24'],
    ['Large original', 'B8 A80 B8'],
    ['Cold eviction', 'A32 B32 A32 C20 A32'],
    ['Burst', 'A20 B20 C20 D20'],
  ],
  stream: [
    ['Worker restart', 'A A:again B:before'],
    ['Normal dispatch', 'A B'],
    ['Parcel split', 'A B C'],
    ['Broker redelivery', 'A A:again'],
    ['Mid-write crash', 'A:mid'],
    ['Offset gap', 'A:after'],
    ['Mixed recovery', 'A:after B:mid C:before'],
    ['Delayed replay', 'C A C:again B A:again'],
  ],
  pipeline: [
    ['Nightly close', 'A A B C'],
    ['On-time sale', 'A'],
    ['Gateway replay', 'A A'],
    ['Partial refund', 'B C'],
    ['Last minute sale', 'D'],
    ['Mixed days', 'A B E'],
    ['Delayed payment', 'A D D'],
    ['New day', 'E'],
  ],
  retry: [
    ['Morning surge', 4, 600],
    ['Brief outage', 1, 100],
    ['Bad request', 1, -1],
    ['Slow restart', 1, 1350],
    ['Staggered recovery', 4, 1300],
    ['Extended outage', 4, 4000],
    ['Two clients', 2, 700],
    ['Deadline pressure', 4, 1400],
  ],
}
const unique = (a) => new Set(a).size
const quantity = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's')
function evaluate(kind, policy, input, record) {
  const [raw, n] = input,
    words = typeof raw === 'string' ? raw.split(' ') : []
  if (kind === 'payments') {
    const seen = new Set(),
      debits = []
    words.forEach(([order, host], i) => {
      const customer = order === 'C' ? 'C-25' : 'C-18',
        orderId = 'O-' + (order.charCodeAt(0) + 6)
      const ref = 'req-' + (i + 1),
        worker = host === 'X' ? 'A' : 'B'
      const key = { requestId: ref, orderId, customerId: customer }[policy.key]
      const claim = (policy.scope === 'worker' ? worker + '/' : 'shared/') + key
      const duplicate = seen.has(claim)
      const inconsistent = duplicate !== debits.includes(order)
      if (!duplicate) debits.push(order)
      seen.add(claim)
      record(
        duplicate ? 'Reuse' : 'Capture',
        [
          ref + ' · ' + customer + ' · ' + orderId,
          'Worker ' + worker + ' · ' + claim,
          duplicate ? 'Existing result' : 'Debit ₹1,499',
        ],
        debits.length,
        inconsistent,
      )
    })
    const want = unique(words.map((w) => w[0]))
    return [
      debits.length === want && unique(debits) === want,
      debits.length,
      quantity(want, 'unique capture'),
    ]
  }
  if (kind === 'cache') {
    const db = { A: 899, B: 349 },
      cache = new Map(),
      valid = new Set()
    let stale = 0,
      wasted = 0
    for (const op of words) {
      const key = op.toUpperCase(),
        name = 'SKU-' + (key === 'A' ? '8' : '9')
      if (op !== key) {
        db[key] -= 200
        valid.delete(key)
        if (policy.invalidate === 'changedKey') cache.delete(key)
        if (policy.invalidate === 'allKeys') cache.clear()
        record('Update', [name + ' → ₹' + db[key], policy.invalidate, 'Commit'], stale, false)
      } else {
        const hit = cache.has(key),
          extra = !hit && valid.has(key)
        if (extra) wasted++
        if (!hit) cache.set(key, db[key])
        valid.add(key)
        const bad = cache.get(key) !== db[key]
        if (bad) stale++
        record(
          hit ? 'Hit' : 'Miss',
          [
            name + ' · ₹' + db[key],
            hit ? 'HIT' : 'MISS',
            'Shown ₹' + cache.get(key) + (extra ? ' · cold again' : ''),
          ],
          stale,
          bad || extra,
        )
      }
    }
    return [stale === 0 && wasted === 0, stale + ' stale · ' + wasted + ' extra', '0 stale · 0 extra']
  }
  if (kind === 'query') {
    const rows = Number(raw),
      count = Number(n),
      index = policy.index
    const matched = Math.min(count, 20)
    const seek = index.startsWith('shop_id'),
      sort = index === 'none' || index === 'shop_id'
    const read = sort
      ? seek
        ? count
        : rows
      : seek
        ? matched
        : Math.min(rows, Math.ceil((rows * matched) / count))
    const scanMs = 3 + read * 0.0008,
      sortMs = sort ? count * Math.log2(Math.max(count, 1)) * 0.00008 : 0
    const ms = Math.ceil(scanMs + sortMs)
    record('Request', ['GET /orders', 'shop_id = 17', rows.toLocaleString('en-US') + ' rows'], 0, false)
    record(
      'Plan',
      [
        'LIMIT 20',
        index === 'none' ? 'Full scan' : 'Use ' + index,
        seek ? 'Seek merchant' : 'Scan from start',
      ],
      3,
      false,
    )
    record(
      'Read',
      [count + ' matching', 'Filter by shop', read + ' examined'],
      Math.ceil(scanMs),
      scanMs > 50,
    )
    record(
      'Sort',
      ['Newest first', sort ? 'Sort matches' : 'Already ordered', matched + ' returned'],
      ms,
      ms > 50,
    )
    return [ms <= 50, ms + ' ms', '≤ 50 ms']
  }
  if (kind === 'pool') {
    const slots = Number(policy.slots)
    let loans = 0,
      blocked = 0
    for (const batch of words) {
      const grant = Math.min(slots - loans, batch.length)
      loans += grant
      blocked += batch.length - grant
      record(
        'Borrow',
        [quantity(batch.length, 'arrival'), loans + ' / ' + slots + ' in use', blocked + ' blocked'],
        blocked,
        blocked > 0 || slots > 4,
      )
      const failed = batch.slice(0, grant).split('F').length - 1
      const released =
        policy.release === 'always' ? grant : policy.release === 'never' ? 0 : grant - failed
      loans -= released
      record(
        'Return',
        [quantity(failed, 'failure'), loans + ' held', released + ' released'],
        blocked,
        loans > 0,
      )
    }
    return [
      slots <= 4 && blocked === 0 && loans === 0,
      slots > 4 ? 'Quota exceeded' : blocked + ' blocked · ' + loans + ' held',
      '0 blocked · 0 held',
    ]
  }
  if (kind === 'memory') {
    const retained = new Map()
    let peak = 0,
      hits = 0
    const size = () => [...retained.values()].reduce((a, b) => a + b, 0)
    for (const asset of words) {
      const key = asset[0],
        mb = Number(asset.slice(1)),
        hit = retained.has(key)
      if (hit) hits++
      retained.delete(key)
      if (policy.policy === 'lruBytes' && mb <= 64)
        while (size() + mb > 64) retained.delete(retained.keys().next().value)
      if (policy.policy === 'fourFiles' && retained.size >= 4)
        retained.delete(retained.keys().next().value)
      if (policy.policy !== 'off' && (policy.policy !== 'lruBytes' || mb <= 64)) retained.set(key, mb)
      peak = Math.max(peak, size())
      record(
        hit ? 'Reuse' : 'Decode',
        [key + ' · ' + mb + ' MB', hit ? 'Cache hit' : 'Decode buffer', size() + ' MB retained'],
        peak,
        size() > 64,
      )
    }
    const want = words.length - unique(words)
    return [
      peak <= 64 && hits === want,
      peak + ' MB · ' + quantity(hits, 'hit'),
      '≤64 MB · ' + quantity(want, 'hit'),
    ]
  }
  if (kind === 'stream') {
    const inbox = new Set(),
      jobs = []
    let delivery = 0
    for (const token of words) {
      const [parcel, crash] = token.split(':'),
        shipmentId = 'S-' + (parcel.charCodeAt(0) + 26)
      const order = parcel === 'C' ? '78' : '77'
      for (let turn = 0; turn < 2; turn++) {
        const fault = turn === 0 ? crash : null,
          early = policy.ack === 'beforeWork'
        const deliveryId = 'd' + ++delivery
        const key = { deliveryId, orderId: order, shipmentId }[policy.dedupe]
        const duplicate = inbox.has(key)
        const interrupted = fault === 'before' || fault === 'mid' || fault === 'after'
        if (!duplicate && fault !== 'before') {
          if (fault !== 'mid' || policy.commit === 'separate') inbox.add(key)
          if (fault !== 'mid') jobs.push(parcel)
        }
        const replay = interrupted && !early
        record(
          replay ? 'Crash' : duplicate ? 'Skip' : 'Consume',
          [
            shipmentId + ' · ' + deliveryId,
            interrupted ? 'Crash ' + fault : duplicate ? 'Seen ' + key : 'Stored ' + key,
            quantity(jobs.length, 'job') + ' · ' + (replay ? 'retry' : 'ACK'),
          ],
          jobs.length,
          interrupted || jobs.length > unique(jobs),
        )
        if (!replay) break
      }
    }
    const want = unique(words.map((w) => w[0]))
    return [
      jobs.length === want && unique(jobs) === want,
      quantity(jobs.length, 'job') + ' · ' + quantity(unique(jobs), 'parcel'),
      quantity(want, 'unique job'),
    ]
  }
  if (kind === 'pipeline') {
    const ledger = {
      A: [800, 0, 1, 1],
      B: [500, 3, 2, 1],
      C: [-100, 3 + 11 / 60, 2, 1],
      D: [260, 6, 3, 1],
      E: [400, 2, 4, 2],
    }
    const seen = new Set(),
      settled = new Set()
    let total = 0,
      expected = 0
    for (const key of words) {
      const [amount, hours, order, day] = ledger[key],
        tx = 'T' + (key.charCodeAt(0) - 64)
      const bucket = policy.clock === 'event' ? day : hours > 0 ? 2 : 1
      const id = policy.identity === 'orderId' ? order : tx
      if (!settled.has(tx) && day === 1) expected += amount
      settled.add(tx)
      const tooLate = hours > Number(policy.graceHours)
      const skip = seen.has(id) && policy.identity !== 'none'
      const included = bucket === 1 && !tooLate && !skip
      if (included) {
        total += amount
        seen.add(id)
      }
      record(
        'Ingest',
        [
          tx + ' · ₹' + amount,
          bucket !== 1 ? 'Next day' : tooLate ? 'Too late' : skip ? 'Repeated ID' : 'Include',
          '₹' + total,
        ],
        total,
        expected !== total,
      )
    }
    const delay = Number(policy.graceHours)
    record(
      'Publish',
      ['Close day', delay + 'h grace', '₹' + total],
      total,
      delay > 6 || total !== expected,
    )
    return [
      delay <= 6 && total === expected,
      '₹' + total + (delay > 6 ? ' · late' : ''),
      '₹' + expected + ' by 06:00',
    ]
  }
  if (kind === 'retry') {
    const clients = Number(raw),
      recovery = Number(n)
    const pending = new Set(Array.from({ length: clients }, (_, i) => i)),
      attempts = Number(policy.attempts)
    let sent = 0,
      latest = 0,
      collisions = 0
    for (let round = 0; round < attempts && pending.size > 0; round++) {
      const used = new Set()
      let accepted = 0
      for (const i of pending) {
        const slot =
          round === 0
            ? 0
            : policy.schedule === 'immediate'
              ? round
              : 7 * round + (policy.schedule === 'jittered' ? i : 0)
        latest = Math.max(latest, slot * 100)
        sent++
        if (round > 0 && used.has(slot)) collisions++
        if (recovery >= 0 && slot * 100 >= recovery && !used.has(slot)) {
          pending.delete(i)
          accepted++
        }
        used.add(slot)
      }
      record(
        round ? 'Retry' : 'Send',
        [
          sent + ' sent',
          latest + ' ms · ' + quantity(used.size, 'slot'),
          recovery < 0 ? '400 invalid' : accepted + ' accepted',
        ],
        sent,
        round >= 3 || collisions > 0,
      )
      if (recovery < 0 && policy.retryOn === 'transientOnly') break
    }
    const want = recovery < 0 ? 1 : clients * 3
    const expected = recovery < 0 || recovery > 2000 ? clients : 0
    const ok =
      pending.size === expected &&
      sent <= want &&
      latest <= 2000 &&
      collisions === 0 &&
      (recovery <= 2000 || sent === want)
    return [
      ok,
      sent + ' sent · ' + (clients - pending.size) + ' OK',
      recovery < 0
        ? '1 send only'
        : recovery > 2000
          ? '12 sent · capped'
          : clients - expected + ' OK · no overlap',
    ]
  }
  throw Error('Unknown workload.')
}

export function policyFor(c, source) {
  if (source.length > 3500) throw Error('Keep the policy under 3,500 characters.')
  let policy
  try {
    policy = JSON.parse(source)
  } catch {
    throw Error('Invalid JSON. Check commas, double quotes and braces.')
  }
  if (
    !policy ||
    typeof policy !== 'object' ||
    Array.isArray(policy) ||
    Object.keys(policy).length !== c.fields.length
  )
    throw Error('Keep exactly the settings shown in the reference.')
  for (const field of c.fields)
    if (!field.options.includes(policy[field.key]))
      throw Error('Choose ' + field.key + ' from ' + field.options.join(', ') + '.')
  return policy
}
/** @returns {{title:string,ok:boolean,observed:string,expected:string,events:{phase:string,values:string[],metric:number,bad:boolean}[]}[]} */
export function runSuite(c, source = starter(c)) {
  const policy = policyFor(c, source)
  return checks[c.kind].map(([title, ...data]) => {
    const events = []
    const record = (phase, values, metric, bad) => events.push({ phase, values, metric, bad })
    const [ok, observed, expected] = evaluate(c.kind, policy, data, record)
    return {
      title: String(title),
      ok: Boolean(ok),
      observed: String(observed),
      expected: String(expected),
      events,
    }
  })
}
