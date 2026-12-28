import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  openingFor,
  handleAction,
  deliver,
  policyResult,
  bookingResult,
  change,
  summary,
  latest,
} from '../src/incidentRoom.ts'
import { library, roleTitles, starter } from '../src/incidents.mjs'
import { runSuite } from '../src/workloads.mjs'
import { simulate, atomic, quiet } from '../src/engine.mjs'
import { fixes } from './policies.mjs'

const start = (c) => ({
  ...openingFor(c),
  role: roleTitles[c.role],
  name: 'You',
  elapsed: 1,
  stage: 1,
  tries: 0,
  patch: starter(c),
  mail: '',
  tested: '',
  visited: [],
})
const ship = (s) => deliver(s, s.pending[0].id)
const visit = (s, c, key) => handleAction(s, c, { type: 'visit', key })
const verify = (s, c, patch) =>
  change(
    s,
    { patch, tested: patch, tries: s.tries + 1, lastRun: policyResult(runSuite(c, patch), c.kind) },
    c,
  )

for (const c of library) {
  test('INC-' + c.id + ' team responds to the role, evidence and recovery', () => {
    let s = start(c)
    s = handleAction(s, c, { type: 'ack' })
    assert.equal(s.messages.at(-1).by, 'You')
    s = ship(s)
    assert.equal(s.messages.at(-1).by, 'Meera')
    assert.ok(s.messages.at(-1).text.includes(c.objective))
    s = ship(visit(s, c, 'Evidence'))
    assert.equal(s.messages.at(-1).by, 'Priya')
    assert.equal(visit(s, c, 'Evidence'), s)
    if (c.kind === 'tickets') {
      s = change(s, { tries: 1, lastRun: bookingResult(simulate(), 1) }, c)
      assert.match(s.pending[0].text, /2 of 6/)
      s = change(s, { tries: 2, lastRun: bookingResult(simulate(atomic), 1) }, c)
      assert.match(s.pending[0].text, /one valid booking/)
      s = change(s, { stage: 2 }, c)
      assert.equal(s.pending.length, 1)
      assert.equal(s.pending[0].topic, 'follow')
      s = change(s, { tries: 3, lastRun: bookingResult(simulate(atomic, quiet), 2) }, c)
    } else {
      s = verify(s, c, starter(c))
      const qa = s.pending[0]
      assert.equal(qa.by, 'Ananya')
      assert.ok(qa.text.includes(s.lastRun.label))
      assert.equal(
        qa.order,
        runSuite(c).findIndex((r) => !r.ok),
      )
      const valid = JSON.stringify(fixes[c.kind])
      s = change(s, { patch: valid }, c)
      assert.equal(deliver(s, qa.id), s)
      assert.equal(latest(s), null)
      s = verify(s, c, valid)
      assert.match(summary(s), /checks passed/)
    }
    assert.deepEqual(
      s.pending.map((m) => m.by),
      ['Ananya', 'Meera'],
    )
    const first = s.pending[0]
    s = ship(s)
    assert.equal(deliver(s, first.id), s)
    s = ship(JSON.parse(JSON.stringify(s)))
    assert.equal(s.pending.length, 0)
    assert.equal(s.messages.at(-1).topic, 'recovery')
    assert.equal(new Set(s.messages.map((m) => m.id)).size, s.messages.length)
  })
}
test('No unsolicited check-ins during active work or after resolution', () => {
  const c = library[0]
  let s = ship(start(c))
  assert.equal(handleAction(s, c, { type: 'idle' }), s)
  s = ship(handleAction({ ...s, elapsed: 70 }, c, { type: 'idle' }))
  assert.equal(s.messages.at(-1).topic, 'idle')
  s.elapsed = 150
  assert.equal(handleAction(s, c, { type: 'idle' }), s)
  s = ship(ship(verify(start(c), c, JSON.stringify(fixes[c.kind]))))
  s.elapsed = 120
  assert.equal(handleAction(s, c, { type: 'idle' }), s)
})
test('Cache alert distinguishes stale prices from unneeded misses', () => {
  const c = library.find((c) => c.kind === 'cache')
  const s = verify(start(c), c, starter(c))
  assert.match(s.pending[0].text, /₹699.*₹899/)
  const broad = verify(s, c, JSON.stringify({ invalidate: 'allKeys' }))
  assert.match(broad.pending[0].text, /SKU-9 didn’t change/)
})
