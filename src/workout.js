// Een training opbouwen, aanpassen en afronden. Puur rekenwerk, zonder database.
import { uuid, nowIso } from './util.js'
import { historyFor, kindOf } from './records.js'

export function blankSet(values = {}) {
  return { id: uuid(), weightKg: null, reps: null, seconds: null, rpe: null, note: '', isWarmup: false, done: false, ...values }
}

const snapshot = (ex) => ({ exerciseId: ex.id, name: ex.name, type: ex.type, measure: ex.measure })

// De laatste keer dat je deze oefening deed (alleen de echte sets), of null.
export function lastSession(workouts, exerciseId) {
  const h = historyFor(workouts, exerciseId)
  return h.length ? h[h.length - 1] : null
}

// Lege sets voor een oefening, vooringevuld met de vorige keer (zodat je alleen hoeft af te vinken).
export function prefilledSets(measure, count, previousSets) {
  const prev = previousSets ?? []
  const out = []
  for (let i = 0; i < count; i++) {
    const src = prev[i] ?? prev[prev.length - 1]
    out.push(
      blankSet({
        weightKg: src?.weightKg ?? null,
        reps: measure === 'reps' ? (src?.reps ?? null) : null,
        seconds: measure === 'time' ? (src?.seconds ?? null) : null,
      }),
    )
  }
  return out
}

// Eén oefening in een training. target = { sets, min, max } of null.
export function buildEntry(exercise, { target = null, workouts = [], replacesExerciseId = null } = {}) {
  const prev = lastSession(workouts, exercise.id)
  const count = target?.sets ?? prev?.sets.length ?? 3
  return {
    id: uuid(),
    ...snapshot(exercise),
    status: 'pending',
    replacesExerciseId,
    target,
    notes: '',
    sets: prefilledSets(exercise.measure, Math.min(Math.max(count, 1), 12), prev?.sets),
  }
}

export function createWorkout({ plan = null, day = null, exercisesById = {}, workouts = [] } = {}) {
  const exercises = []
  for (const x of day?.exercises ?? []) {
    const ex = exercisesById[x.exerciseId]
    if (!ex) continue
    exercises.push(buildEntry(ex, { target: { sets: x.targetSets, min: x.targetMin, max: x.targetMax }, workouts }))
    const last = exercises[exercises.length - 1]
    if (x.notes) last.notes = x.notes
  }
  return {
    id: uuid(),
    planId: plan?.id ?? null,
    planName: plan?.name ?? '',
    dayId: day?.id ?? null,
    dayName: day?.name ?? 'Vrije training',
    startedAt: nowIso(),
    endedAt: null,
    notes: '',
    exercises,
    updatedAt: nowIso(),
  }
}

// Vervang een oefening in de training door een andere (bv. omdat het toestel bezet is).
export function replaceEntry(entry, exercise, workouts) {
  const sameMeasure = entry.measure === exercise.measure
  const fresh = buildEntry(exercise, {
    target: sameMeasure ? entry.target : null,
    workouts,
    replacesExerciseId: entry.replacesExerciseId ?? entry.exerciseId,
  })
  return { ...fresh, id: entry.id, notes: entry.notes }
}

// Afronden: sets die niet afgevinkt zijn verdwijnen, oefeningen zonder sets tellen als overgeslagen.
export function finishWorkout(w, at = nowIso()) {
  const copy = JSON.parse(JSON.stringify(w))
  for (const e of copy.exercises) {
    e.sets = e.sets.filter((s) => s.done)
    e.status = e.sets.length ? 'done' : 'skipped'
  }
  copy.endedAt = at
  return copy
}

export function openEntries(w) {
  return w.exercises.filter((e) => !e.sets.some((s) => s.done))
}

export function workoutSummary(w) {
  let sets = 0
  let volume = 0
  let exercises = 0
  for (const e of w.exercises) {
    const done = e.sets.filter((s) => s.done && !s.isWarmup)
    if (done.length) exercises++
    sets += done.length
    for (const s of done) volume += (Number(s.weightKg) || 0) * (Number(s.reps) || 0)
  }
  const minutes = w.endedAt ? Math.max(1, Math.round((new Date(w.endedAt) - new Date(w.startedAt)) / 60000)) : null
  return { sets, volume: Math.round(volume), exercises, minutes }
}

export { kindOf }
