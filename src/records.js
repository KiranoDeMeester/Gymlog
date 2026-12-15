// Persoonlijke records en voortgang. Alles hier is puur rekenwerk op de trainingen, zonder database.
// Opwarmsets en sets die niet afgevinkt zijn, tellen nooit mee.

export const epley = (weight, reps) => weight * (1 + reps / 30)

const num = (v) => (v === null || v === undefined || v === '' ? null : Number(v))
const hasValue = (s) => (num(s.reps) ?? 0) > 0 || (num(s.seconds) ?? 0) > 0
export const countsAsSet = (s) => !!s.done && !s.isWarmup && hasValue(s)

// 'weight' = gewicht × reps, 'calisthenics' = reps met optioneel extra gewicht, 'time' = seconden
export function kindOf(exercise) {
  if (exercise.measure === 'time') return 'time'
  return exercise.type === 'calisthenics' ? 'calisthenics' : 'weight'
}

// Alle afgeronde sessies van één oefening, oudste eerst: [{ workoutId, date, sets }]
export function historyFor(workouts, exerciseId) {
  const out = []
  for (const w of workouts) {
    if (!w.endedAt) continue
    const sets = (w.exercises ?? []).filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter(countsAsSet))
    if (sets.length) out.push({ workoutId: w.id, date: w.startedAt, sets })
  }
  return out.sort((a, b) => a.date.localeCompare(b.date))
}

// De beste waarden binnen één groep sets.
export function bestsOf(sets, kind) {
  const b = { byWeight: new Map() }
  const upd = (key, value, extra = {}) => {
    if (value === null || value === undefined) return
    if (b[key] === undefined || value > b[key].value) b[key] = { value, ...extra }
  }
  for (const s of sets) {
    const w = num(s.weightKg) ?? 0
    const reps = num(s.reps) ?? 0
    const sec = num(s.seconds) ?? 0
    if (kind === 'weight') {
      if (w > 0 && reps >= 1) {
        upd('maxWeight', w, { reps })
        if (reps <= 12) upd('e1rm', Math.round(epley(w, reps) * 10) / 10, { weight: w, reps })
        upd('volumeSet', w * reps, { weight: w, reps })
      }
    } else if (kind === 'calisthenics') {
      if (w > 0) upd('maxExtra', w, { reps })
      else upd('repsNoWeight', reps)
      const prev = b.byWeight.get(w)
      if (prev === undefined || reps > prev) b.byWeight.set(w, reps)
    } else {
      upd('maxSeconds', sec)
      if (w > 0) upd('maxSecondsWeighted', sec, { weight: w })
      const prev = b.byWeight.get(w)
      if (prev === undefined || sec > prev) b.byWeight.set(w, sec)
    }
  }
  return b
}

const ITEMS = {
  weight: [
    { key: 'maxWeight', label: 'Zwaarste gewicht', unit: 'kg' },
    { key: 'e1rm', label: 'Geschatte 1RM', unit: 'kg' },
    { key: 'volumeSet', label: 'Meeste volume in één set', unit: 'kg' },
  ],
  calisthenics: [
    { key: 'repsNoWeight', label: 'Meeste reps zonder extra gewicht', unit: 'reps' },
    { key: 'maxExtra', label: 'Zwaarste extra gewicht', unit: 'kg' },
  ],
  time: [
    { key: 'maxSeconds', label: 'Langste tijd', unit: 's' },
    { key: 'maxSecondsWeighted', label: 'Langste tijd met extra gewicht', unit: 's' },
  ],
}

// Records van een oefening over alle sessies: { kind, items: [{ key, label, unit, value, date, workoutId, extra }], byWeight }
export function computeRecords(history, exercise) {
  const kind = kindOf(exercise)
  const best = {}
  const byWeight = new Map() // gewicht -> { value, date, workoutId }
  for (const session of history) {
    const b = bestsOf(session.sets, kind)
    for (const item of ITEMS[kind]) {
      const cand = b[item.key]
      if (cand && (best[item.key] === undefined || cand.value > best[item.key].value)) {
        best[item.key] = { ...cand, date: session.date, workoutId: session.workoutId }
      }
    }
    for (const [w, v] of b.byWeight) {
      const cur = byWeight.get(w)
      if (!cur || v > cur.value) byWeight.set(w, { value: v, date: session.date, workoutId: session.workoutId })
    }
  }
  const items = ITEMS[kind].filter((i) => best[i.key]).map((i) => ({ ...i, ...best[i.key] }))
  const weights = [...byWeight.entries()].sort((a, b) => a[0] - b[0]).map(([weight, r]) => ({ weight, ...r }))
  return { kind, items, byWeight: weights }
}

// Welke records zijn gebroken in één bepaalde training? Alleen als de oefening al eerder gedaan is.
export function detectPRs(history, workoutId, exercise) {
  const kind = kindOf(exercise)
  const idx = history.findIndex((h) => h.workoutId === workoutId)
  if (idx <= 0) return []
  const before = bestsFold(history.slice(0, idx), kind)
  const now = bestsOf(history[idx].sets, kind)
  const prs = []
  for (const item of ITEMS[kind]) {
    const a = now[item.key]
    const p = before[item.key]
    if (a && p && a.value > p.value) prs.push({ label: item.label, value: a.value, unit: item.unit, extra: a })
  }
  // Meer reps (of een langere tijd) bij een extra gewicht waarmee je dit eerder deed.
  for (const [w, v] of now.byWeight) {
    const p = before.byWeight.get(w)
    if (w > 0 && p !== undefined && v > p) {
      prs.push({ label: `${kind === 'time' ? 'Langste tijd' : 'Meeste reps'} met +${w} kg`, value: v, unit: kind === 'time' ? 's' : 'reps', extra: { weight: w } })
    }
  }
  // dubbele meldingen vermijden (bv. 'Langste tijd' komt uit zowel de lijst als de gewichtstabel)
  const seen = new Set()
  return prs.filter((p) => (seen.has(p.label) ? false : seen.add(p.label)))
}

function bestsFold(sessions, kind) {
  const out = { byWeight: new Map() }
  for (const s of sessions) {
    const b = bestsOf(s.sets, kind)
    for (const key of Object.keys(b)) {
      if (key === 'byWeight') continue
      if (out[key] === undefined || b[key].value > out[key].value) out[key] = b[key]
    }
    for (const [w, v] of b.byWeight) {
      const cur = out.byWeight.get(w)
      if (cur === undefined || v > cur) out.byWeight.set(w, v)
    }
  }
  return out
}

// Grafiek: per sessie één waarde.
export const METRICS = {
  weight: [
    { id: 'maxWeight', label: 'Zwaarste gewicht', unit: 'kg' },
    { id: 'e1rm', label: 'Geschatte 1RM', unit: 'kg' },
    { id: 'volume', label: 'Totaal volume', unit: 'kg' },
  ],
  calisthenics: [
    { id: 'maxReps', label: 'Meeste reps in een set', unit: 'reps' },
    { id: 'maxExtra', label: 'Extra gewicht', unit: 'kg' },
    { id: 'totalReps', label: 'Totaal reps', unit: 'reps' },
  ],
  time: [
    { id: 'maxSeconds', label: 'Langste tijd', unit: 's' },
    { id: 'totalSeconds', label: 'Totale tijd', unit: 's' },
  ],
}

export function seriesFor(history, kind, metric) {
  const out = []
  for (const session of history) {
    const sets = session.sets
    let v = null
    const reps = (s) => num(s.reps) ?? 0
    const w = (s) => num(s.weightKg) ?? 0
    const sec = (s) => num(s.seconds) ?? 0
    switch (metric) {
      case 'maxWeight': v = Math.max(0, ...sets.filter((s) => reps(s) >= 1).map(w)) || null; break
      case 'e1rm': v = Math.max(0, ...sets.filter((s) => w(s) > 0 && reps(s) >= 1 && reps(s) <= 12).map((s) => epley(w(s), reps(s)))) || null; break
      case 'volume': v = sets.reduce((n, s) => n + w(s) * reps(s), 0) || null; break
      case 'maxReps': v = Math.max(0, ...sets.map(reps)) || null; break
      case 'maxExtra': v = Math.max(0, ...sets.map(w)) || null; break
      case 'totalReps': v = sets.reduce((n, s) => n + reps(s), 0) || null; break
      case 'maxSeconds': v = Math.max(0, ...sets.map(sec)) || null; break
      case 'totalSeconds': v = sets.reduce((n, s) => n + sec(s), 0) || null; break
    }
    if (v !== null) out.push({ date: session.date, value: Math.round(v * 10) / 10, workoutId: session.workoutId })
  }
  return out
}
