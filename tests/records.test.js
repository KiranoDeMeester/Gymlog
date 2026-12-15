import { test } from 'node:test'
import assert from 'node:assert/strict'
import { historyFor, computeRecords, detectPRs, seriesFor, bestsOf, epley } from '../src/records.js'

const set = (weightKg, reps, extra = {}) => ({ weightKg, reps, seconds: null, done: true, isWarmup: false, ...extra })
const tset = (seconds, weightKg = null) => ({ weightKg, reps: null, seconds, done: true, isWarmup: false })
const workout = (id, date, exerciseId, sets, ended = true) => ({
  id, startedAt: date, endedAt: ended ? date : null, exercises: [{ exerciseId, sets }],
})

const bench = { id: 'b', type: 'bodybuilding', measure: 'reps' }
const pullup = { id: 'p', type: 'calisthenics', measure: 'reps' }
const planche = { id: 'pl', type: 'calisthenics', measure: 'time' }

test('historyFor: negeert opwarmsets, niet-afgevinkte sets en lopende trainingen, en sorteert op datum', () => {
  const ws = [
    workout('2', '2026-02-01T10:00:00Z', 'b', [set(60, 8)]),
    workout('1', '2026-01-01T10:00:00Z', 'b', [set(50, 10), set(20, 12, { isWarmup: true }), set(55, 8, { done: false })]),
    workout('3', '2026-03-01T10:00:00Z', 'b', [set(70, 5)], false),
    workout('4', '2026-03-02T10:00:00Z', 'other', [set(70, 5)]),
  ]
  const h = historyFor(ws, 'b')
  assert.deepEqual(h.map((x) => x.workoutId), ['1', '2'])
  assert.equal(h[0].sets.length, 1)
})

test('epley en records voor bodybuilding', () => {
  assert.equal(Math.round(epley(100, 10) * 10) / 10, 133.3)
  const ws = [
    workout('1', '2026-01-01T10:00:00Z', 'b', [set(60, 10), set(80, 3)]),
    workout('2', '2026-01-08T10:00:00Z', 'b', [set(65, 8)]),
  ]
  const r = computeRecords(historyFor(ws, 'b'), bench)
  const get = (k) => r.items.find((i) => i.key === k)
  assert.equal(get('maxWeight').value, 80)
  assert.equal(get('maxWeight').workoutId, '1')
  assert.equal(get('volumeSet').value, 600) // 60 × 10
  assert.equal(get('e1rm').value, 88) // 80 × (1 + 3/30)
})

test('1RM telt geen sets met meer dan 12 reps', () => {
  const b = bestsOf([set(20, 30)], 'weight')
  assert.equal(b.e1rm, undefined)
  assert.equal(b.maxWeight.value, 20)
})

test('records voor calisthenics: reps zonder gewicht, extra gewicht en reps per gewicht', () => {
  const ws = [
    workout('1', '2026-01-01T10:00:00Z', 'p', [set(null, 8), set(null, 6)]),
    workout('2', '2026-01-08T10:00:00Z', 'p', [set(10, 5), set(0, 9)]),
  ]
  const r = computeRecords(historyFor(ws, 'p'), pullup)
  assert.equal(r.items.find((i) => i.key === 'repsNoWeight').value, 9)
  assert.equal(r.items.find((i) => i.key === 'maxExtra').value, 10)
  assert.deepEqual(r.byWeight.map((x) => [x.weight, x.value]), [[0, 9], [10, 5]])
})

test('records voor tijdsoefeningen', () => {
  const ws = [
    workout('1', '2026-01-01T10:00:00Z', 'pl', [tset(10), tset(12)]),
    workout('2', '2026-01-08T10:00:00Z', 'pl', [tset(8, 5)]),
  ]
  const r = computeRecords(historyFor(ws, 'pl'), planche)
  assert.equal(r.items.find((i) => i.key === 'maxSeconds').value, 12)
  assert.equal(r.items.find((i) => i.key === 'maxSecondsWeighted').value, 8)
})

test('detectPRs: alleen records als de oefening al eerder gedaan is', () => {
  const ws = [
    workout('1', '2026-01-01T10:00:00Z', 'b', [set(60, 10)]),
    workout('2', '2026-01-08T10:00:00Z', 'b', [set(62.5, 10)]),
    workout('3', '2026-01-15T10:00:00Z', 'b', [set(50, 10)]),
  ]
  const h = historyFor(ws, 'b')
  assert.deepEqual(detectPRs(h, '1', bench), []) // eerste keer: geen record
  assert.ok(detectPRs(h, '2', bench).some((p) => p.label === 'Zwaarste gewicht'))
  assert.deepEqual(detectPRs(h, '3', bench), [])
})

test('detectPRs: meer reps met hetzelfde extra gewicht', () => {
  const ws = [
    workout('1', '2026-01-01T10:00:00Z', 'p', [set(10, 5)]),
    workout('2', '2026-01-08T10:00:00Z', 'p', [set(10, 7)]),
  ]
  const prs = detectPRs(historyFor(ws, 'p'), '2', pullup)
  assert.ok(prs.some((p) => p.label === 'Meeste reps met +10 kg'))
})

test('seriesFor geeft per sessie één waarde', () => {
  const ws = [
    workout('1', '2026-01-01T10:00:00Z', 'b', [set(60, 10), set(80, 3)]),
    workout('2', '2026-01-08T10:00:00Z', 'b', [set(65, 8), set(65, 8)]),
  ]
  const h = historyFor(ws, 'b')
  assert.deepEqual(seriesFor(h, 'weight', 'maxWeight').map((p) => p.value), [80, 65])
  assert.deepEqual(seriesFor(h, 'weight', 'volume').map((p) => p.value), [840, 1040])
})
