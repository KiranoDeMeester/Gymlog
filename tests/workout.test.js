import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWorkout, replaceEntry, finishWorkout, openEntries, workoutSummary, prefilledSets, buildEntry } from '../src/workout.js'

const bench = { id: 'b', name: 'Bench Press', type: 'bodybuilding', measure: 'reps' }
const planche = { id: 'pl', name: 'Planche Lean', type: 'calisthenics', measure: 'time' }
const squat = { id: 's', name: 'Squat', type: 'bodybuilding', measure: 'reps' }

const done = (w, r) => ({ id: Math.random().toString(), weightKg: w, reps: r, seconds: null, rpe: null, note: '', isWarmup: false, done: true })
const past = {
  id: 'old', startedAt: '2026-01-01T10:00:00Z', endedAt: '2026-01-01T11:00:00Z',
  exercises: [{ exerciseId: 'b', sets: [done(60, 10), done(60, 9), done(57.5, 8)] }],
}

test('een training uit een schema-dag neemt het doel en de vorige sessie over', () => {
  const plan = { id: 'p1', name: 'PPL' }
  const day = { id: 'd1', name: 'Push', exercises: [{ exerciseId: 'b', targetSets: 3, targetMin: 8, targetMax: 10, notes: 'langzaam' }, { exerciseId: 'pl', targetSets: 2, targetMin: 20, targetMax: 30, notes: '' }, { exerciseId: 'weg', targetSets: 3, targetMin: 8, targetMax: 8, notes: '' }] }
  const w = createWorkout({ plan, day, exercisesById: { b: bench, pl: planche }, workouts: [past] })
  assert.equal(w.dayName, 'Push')
  assert.equal(w.exercises.length, 2) // onbekende oefening wordt overgeslagen
  const e = w.exercises[0]
  assert.deepEqual(e.target, { sets: 3, min: 8, max: 10 })
  assert.deepEqual(e.sets.map((s) => [s.weightKg, s.reps, s.done]), [[60, 10, false], [60, 9, false], [57.5, 8, false]])
  assert.equal(e.notes, 'langzaam')
  const t = w.exercises[1]
  assert.equal(t.sets.length, 2)
  assert.equal(t.sets[0].reps, null)
})

test('vooringevulde sets: extra sets nemen de laatste set van vorige keer over', () => {
  const sets = prefilledSets('reps', 5, [done(60, 10), done(55, 8)])
  assert.deepEqual(sets.map((s) => [s.weightKg, s.reps]), [[60, 10], [55, 8], [55, 8], [55, 8], [55, 8]])
})

test('zonder vorige sessie krijg je lege sets', () => {
  const e = buildEntry(squat, { target: null, workouts: [] })
  assert.equal(e.sets.length, 3)
  assert.equal(e.sets[0].weightKg, null)
})

test('vervangen: onthoudt de geplande oefening en behoudt het doel bij dezelfde meting', () => {
  const e = buildEntry(bench, { target: { sets: 3, min: 8, max: 10 }, workouts: [] })
  const r = replaceEntry(e, squat, [])
  assert.equal(r.exerciseId, 's')
  assert.equal(r.replacesExerciseId, 'b')
  assert.deepEqual(r.target, { sets: 3, min: 8, max: 10 })
  assert.equal(r.id, e.id)
  const r2 = replaceEntry(r, planche, [])
  assert.equal(r2.replacesExerciseId, 'b') // blijft de oorspronkelijke
  assert.equal(r2.target, null) // andere meting: geen doel
})

test('afronden: alleen afgevinkte sets blijven, lege oefeningen zijn overgeslagen', () => {
  const w = createWorkout({ exercisesById: { b: bench, s: squat }, day: { id: 'd', name: 'X', exercises: [{ exerciseId: 'b', targetSets: 2, targetMin: 5, targetMax: 5 }, { exerciseId: 's', targetSets: 2, targetMin: 5, targetMax: 5 }] } })
  w.exercises[0].sets[0].weightKg = 100
  w.exercises[0].sets[0].reps = 5
  w.exercises[0].sets[0].done = true
  assert.equal(openEntries(w).length, 1)
  const f = finishWorkout(w, '2026-02-01T12:00:00Z')
  assert.equal(f.exercises[0].sets.length, 1)
  assert.equal(f.exercises[0].status, 'done')
  assert.equal(f.exercises[1].status, 'skipped')
  assert.equal(f.endedAt, '2026-02-01T12:00:00Z')
  assert.equal(w.endedAt, null) // het origineel is niet aangepast
})

test('samenvatting telt opwarmsets niet mee', () => {
  const w = { startedAt: '2026-01-01T10:00:00Z', endedAt: '2026-01-01T11:05:00Z', exercises: [{ sets: [{ ...done(100, 5), isWarmup: true }, done(100, 5), done(100, 4)] }, { sets: [] }] }
  assert.deepEqual(workoutSummary(w), { sets: 2, volume: 900, exercises: 1, minutes: 65 })
})
