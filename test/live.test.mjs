import assert from 'node:assert/strict'
import test from 'node:test'
import { command, rank, severity, readings, book } from '../src/live.mjs'
import { openingFor, handleAction, change, policyResult } from '../src/incidentRoom.ts'
import { library, starter, roleTitles } from '../src/incidents.mjs'
import { runSuite } from '../src/workloads.mjs'
import { broken, noisy } from '../src/engine.mjs'
import { routeRequest, candidates, crewKey, finishTask } from '../src/crew.mjs'
import { TurnDetector, toWave } from '../src/speech.mjs'
import { fixes } from './policies.mjs'
function fresh(c) {
  return {
    ...openingFor(c),
    stage: 1,
    elapsed: 0,
    role: roleTitles[c.role],
    name: 'You',
    patch: c.kind === 'tickets' ? broken : starter(c),
    tested: '',
    mail: noisy,
    tries: 0,
    visited: [],
  }
}
function run(s, c, n) {
  for (let i = 0; i < n; i++) s = handleAction(s, c, { type: 'tick' })
  return s
}
for (const c of library) {
  test(c.title + ' · escalation and containment affect live impact without changing evidence', () => {
    const before = fresh(c)
    const high = run(before, c, 105)
    assert.equal(rank(high.live), 3)
    assert.equal(severity(c, high.live), 1)
    assert.ok(high.activity.some((a) => a.event.includes(book(c, before)[2])))
    const held = run(command(high, c, 'hold'), c, 60)
    assert.equal(rank(held.live), 0)
    assert.ok(held.live.cases < run(high, c, 60).live.cases)
    assert.equal(before.live.history.length, 0)
    assert.equal(held.patch, before.patch)
    const history = readings(c, held, Array(16).fill(42), 0, '%')
    assert.equal(history.length, 16)
    assert.ok(history.every(Number.isFinite))
    assert.equal(rank(run(command(held, c, 'hold'), c, 65).live), 2 + (c.level === 2 ? 1 : 0))
    const choices = candidates(held, c)
    assert.equal(new Set(choices.map((t) => t.by)).size, 4)
    const requested = handleAction(held, c, { type: 'assign', by: 'Ananya' })
    assert.equal(candidates(requested, c)[0].label, 'Independent replay')
    const qa = candidates(requested, c)[0]
    const posted = finishTask(requested, qa, crewKey(requested))
    assert.equal(posted.live.tasks.length, 1)
    assert.equal(posted.pending[0].topic, 'agent')
    assert.equal(candidates(requested, c).length, 1)
    assert.ok(
      run(posted, c, 50).pending.some((m) => m.id === posted.pending[0].id),
      'An alert cannot drop a requested investigation',
    )
    assert.equal(finishTask(held, qa, crewKey(requested)), held)
    assert.ok(!posted.tested)
  })
}
test('An explicit QA replay remains queued across a new severity while the bridge is busy', () => {
  const c = library.find((c) => c.kind === 'cache')
  const assigned = handleAction(run(fresh(c), c, 57), c, { type: 'assign', by: 'Ananya' })
  const qa = candidates(assigned, c)[0]
  const posted = finishTask(assigned, qa, crewKey(assigned))
  const escalated = run(posted, c, 1)
  assert.equal(severity(c, escalated.live), 1)
  assert.equal(escalated.pending[0].id, posted.pending[0].id)
  assert.equal(escalated.pending[0].assigned, true)
  assert.match(escalated.pending[0].text, /independent replay/)
  assert.ok(escalated.pending.some((m) => m.topic === 'impact' && m.tone === 'urgent'))
})
test('Spoken and typed assignments are limited to read-only checks', () => {
  assert.deepEqual(routeRequest('Ananya, can you run the tests?', 'Meera'), {
    by: 'Ananya',
    assign: true,
  })
  assert.equal(routeRequest('Priya please check the customer reports', 'Arjun').assign, true)
  assert.equal(routeRequest('Arjun, do not trace the requests', 'Meera').assign, false)
  assert.equal(routeRequest('Meera, release the untested patch', 'Arjun').assign, false)
  assert.equal(routeRequest('ಅರ್ಜುನ್, ಏನಾಯಿತು?', 'Priya').by, 'Arjun')
})
test('A handoff invites a different specialist and stops after a single cross-check', () => {
  const c = library[1]
  let s = fresh(c)
  const arjun = candidates(s, c).find((t) => t.by === 'Arjun')
  s = finishTask(s, { ...arjun, partner: 'Ananya' }, crewKey(s))
  assert.equal(s.live.partner, 'Ananya')
  const next = candidates(s, c)[0]
  assert.equal(next.by, 'Ananya')
  assert.equal(next.label, 'Independent replay')
  s = finishTask(s, { ...next, partner: 'Arjun' }, crewKey(s))
  assert.equal(s.live.partner, '')
  assert.match(s.pending.at(-1).text, /Arjun, I checked/)
})
test('A failed test requires an explicit canary. The rollback guard always stops it.', () => {
  const c = library.find((x) => x.kind === 'cache')
  const s = fresh(c)
  assert.equal(command(s, c, 'canary'), s)
  const failed = change(s, { tries: 1, tested: s.patch, lastRun: policyResult(runSuite(c), c.kind) }, c)
  assert.equal(failed.live.canary, 0)
  const canary = command(failed, c, 'canary')
  assert.equal(rank(canary.live), 3)
  assert.equal(canary.pending.at(-1).tone, 'urgent')
  assert.equal(command(canary, c, 'rollback').live.canary, 0)
  assert.equal(run(canary, c, 19).live.canary, 1)
  assert.equal(run(canary, c, 20).live.canary, 0)
  const patch = JSON.stringify(fixes.cache)
  const done = change(
    canary,
    { tries: 2, patch, tested: patch, lastRun: policyResult(runSuite(c, patch), c.kind) },
    c,
  )
  assert.ok(done.live.closed)
  assert.equal(done.pending.find((m) => m.topic === 'recovery')?.tone, 'relieved')
  assert.equal(done.live.canary, 0)
  assert.equal(rank(done.live), 0)
  assert.equal(readings(c, done, Array(16).fill(75), 0, '%').at(-1), 0)
})
test('Speech detection can capture successive turns, ignore taps and encode PCM', async () => {
  const detector = new TurnDetector()
  const events = []
  function frames(n, level, echo = false) {
    for (let i = 0; i < n; i++) {
      const result = detector.feed(new Float32Array(960).fill(level), echo)
      if (result) events.push(result)
    }
  }
  frames(4, 0.12)
  frames(60, 0)
  frames(50, 0.04, true)
  frames(60, 0.001)
  assert.equal(events.length, 0)
  for (let i = 0; i < 2; i++) {
    frames(40, 0.15)
    frames(41, 0)
  }
  assert.equal(events.length, 4)
  assert.equal(events[0], 'start')
  const wav = toWave(events[1], 48000)
  const bytes = Buffer.from(await wav.arrayBuffer())
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF')
  assert.equal(bytes.readUInt32LE(24), 48000)
  assert.equal(bytes.readUInt32LE(40), bytes.length - 44)
})
