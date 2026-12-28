import test from 'node:test'
import assert from 'node:assert/strict'
import { library, levels, roleTitles, mission, starter } from '../src/incidents.mjs'
import { policyFor, runSuite } from '../src/workloads.mjs'
import { fixes } from './policies.mjs'

test('All nine incidents have a distinct brief for each role and a balanced level distribution', () => {
  assert.equal(new Set(library.map((c) => c.id)).size, 9)
  assert.deepEqual(
    levels.map((_, i) => library.filter((c) => c.level === i).length),
    [3, 3, 3],
  )
  for (const c of library) {
    const briefs = roleTitles.map((_, i) => mission(c, i))
    assert.equal(briefs[c.role], c.objective)
    assert.equal(new Set(briefs).size, 4)
    assert.ok(briefs.every((b) => b.length > 40))
  }
})

for (const c of library.filter((c) => c.fields.length)) {
  test(
    'INC-' + c.id + ' reproduces the reported failure, isolates incorrect settings and can be resolved',
    () => {
      const baseline = runSuite(c)
      assert.ok(!baseline[0].ok)
      assert.ok(baseline.some((r) => r.ok))
      assert.deepEqual(runSuite(c, starter(c)), baseline)
      const reference = fixes[c.kind]
      let variants = [{}]
      for (const f of c.fields)
        variants = variants.flatMap((p) => f.options.map((o) => ({ ...p, [f.key]: o })))
      const winners = []
      for (const p of variants) {
        const results = runSuite(c, JSON.stringify(p))
        assert.equal(results.length, baseline.length)
        for (const r of results) {
          assert.ok(r.events.length > 0)
          for (const e of r.events) {
            assert.equal(e.values.length, 3)
            assert.ok(Number.isFinite(e.metric))
          }
        }
        if (results.every((r) => r.ok)) winners.push(p)
      }
      assert.deepEqual(winners, [reference])
      assert.deepEqual(runSuite(c), baseline)
    },
  )
  test('INC-' + c.id + ' rejects malformed or incomplete policies', () => {
    const fixed = fixes[c.kind]
    for (const bad of [
      '[]',
      '{}',
      'null',
      '{',
      ' '.repeat(3501),
      JSON.stringify({ ...fixed, extra: 1 }),
      JSON.stringify({ ...fixed, [c.fields[0].key]: 'invalid' }),
    ]) {
      assert.throws(() => policyFor(c, bad))
    }
  })
}
