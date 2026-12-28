import { test } from 'node:test'
import assert from 'node:assert/strict'
import { simulate, broken, atomic, guarded, quiet } from '../src/engine.mjs'
test('enumerates all six valid schedules with four baseline collisions', () => {
  const runs = simulate()
  assert.equal(new Set(runs.map((r) => r.order)).size, 6)
  assert.deepEqual(
    runs.filter((r) => r.ok).map((r) => r.order),
    ['AABB', 'BBAA'],
  )
  assert.deepEqual(
    runs[1].events.map((e) => e.rows.length),
    [0, 0, 1, 2],
  )
})
test('atomic and prechecked inserts are safe but do not fix downstream events', () => {
  for (const source of [atomic, guarded]) {
    assert.ok(simulate(source).every((r) => r.ok && !r.emails))
    assert.ok(simulate(source, quiet).every((r) => r.emails))
  }
})
test('no credit for rejecting everyone, lying, or suppressing all email', () => {
  assert.ok(simulate('function book(seat, passenger){return false}').every((r) => !r.ok))
  assert.ok(
    simulate('function book(seat, passenger){ db.insertUnique(seat,passenger); return true }').every(
      (r) => !r.ok,
    ),
  )
  assert.ok(simulate(atomic, 'function afterBooking(booked, passenger){}').every((r) => !r.emails))
})
test('interprets control flow, rejects untrusted code and validates dead branches', () => {
  assert.ok(
    simulate(
      'function book(seat, passenger){ const open=db.available(seat); return open && db.insertUnique(seat,passenger) }',
      quiet,
    ).every((r) => r.emails),
  )
  for (const extra of [
    'while(true) {}',
    'if(false) fetch("x")',
    'db.constructor(seat,passenger)',
    'return this',
    'return db.insert(passenger,seat)',
  ]) {
    assert.throws(() => simulate(broken.replace('// Save a confirmed ticket', extra)))
  }
})
