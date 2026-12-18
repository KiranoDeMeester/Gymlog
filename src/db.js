import Dexie from 'dexie'
import { reactive } from 'vue'
import { getSession } from './session.js'
import { uuid, nowIso } from './util.js'

export { uuid, nowIso }

// Lokale database in de browser (IndexedDB). Hier staat alles, ook offline.
// Elk profiel heeft een eigen database. Die van Kirano heet nog 'gymlog' omdat hij al bestond
// voordat er profielen waren, zo blijft zijn bestaande data behouden.
const session = getSession()
const dbName = !session ? 'gymlog-nosession' : session.user === 'kirano' ? 'gymlog' : `gymlog-${session.user}`
export const db = new Dexie(dbName)

db.version(1).stores({
  exercises: 'id, name, type, equipment',
  meta: 'key',
})

// Versie 2: trainingsschema's. Een schema is één document met de dagen en oefeningen erin:
// { id, name, description, days: [{ id, name, exercises: [{ id, exerciseId, targetSets, targetMin, targetMax, notes }] }] }
db.version(2).stores({
  exercises: 'id, name, type, equipment',
  meta: 'key',
  plans: 'id, name',
})

// Versie 3: trainingen en verwijderde items.
// - workouts: één document per training (met de oefeningen en sets erin)
// - deleted: 'grafstenen' van verwijderde schema's/trainingen, nodig zodat een verwijdering ook naar
//   andere toestellen gaat bij het synchroniseren
// Oefeningen krijgen een vlag userChanged: alleen oefeningen die jij aanmaakt of aanpast worden gesynchroniseerd.
db.version(3)
  .stores({
    workouts: 'id, startedAt',
    deleted: 'key',
  })
  .upgrade((tx) =>
    tx
      .table('exercises')
      .toCollection()
      .modify((e) => {
        e.userChanged = !!(e.custom || e.modified || e.archived)
      }),
  )

// Versie 4: lichaamsmetingen.
// - measurements: één document per datum (id = 'm-JJJJ-MM-DD') met alle waarden van die dag
// - metrics: eigen metingen die je zelf toevoegt (naam en eenheid)
db.version(4).stores({
  measurements: 'id, date',
  metrics: 'id',
})

// Verhoog dit getal als de startlijst oefeningen verandert, dan wordt ze opnieuw ingeladen.
// Oefeningen die jij aangepast hebt, worden nooit overschreven.
export const SEED_VERSION = 3

export const seedState = reactive({ running: false, done: false, error: null })

async function loadSeed() {
  // Dynamisch geladen: de grote lijst wordt maar één keer opgehaald, bij de eerste start.
  return (await import('./data/exercises.seed.json')).default
}

export async function seedIfNeeded() {
  seedState.running = true
  try {
    const current = await db.meta.get('seedVersion')
    if (current && current.value >= SEED_VERSION) return

    const seed = await loadSeed()
    const existing = await db.exercises.bulkGet(seed.map((s) => s.id))
    const now = new Date().toISOString()
    const toWrite = []
    seed.forEach((s, i) => {
      const e = existing[i]
      if (e && e.userChanged) return // jouw aanpassingen blijven staan
      toWrite.push({ ...s, archived: e ? e.archived : false, modified: false, userChanged: false, updatedAt: now })
    })

    await db.transaction('rw', db.exercises, db.meta, async () => {
      await db.exercises.bulkPut(toWrite)
      await db.meta.put({ key: 'seedVersion', value: SEED_VERSION })
    })
  } catch (err) {
    console.error(err)
    seedState.error = err.message
  } finally {
    seedState.running = false
    seedState.done = true
  }
}

// Nieuwe oefening (geen id) of bestaande bijwerken (met id).
export async function saveExercise(data) {
  const now = new Date().toISOString()
  const clean = {
    name: data.name.trim(),
    aliases: data.aliases.map((a) => a.trim()).filter(Boolean),
    type: data.type,
    measure: data.measure,
    primary: [...data.primary],
    secondary: [...data.secondary],
    equipment: data.equipment,
    instructions: data.instructions.map((a) => a.trim()).filter(Boolean),
    notes: (data.notes ?? '').trim(),
  }

  if (!data.id) {
    const record = { ...clean, id: uuid(), category: 'strength', level: null, custom: true, archived: false, modified: false, userChanged: true, updatedAt: now }
    await db.exercises.add(record)
    return record.id
  }

  const old = await db.exercises.get(data.id)
  await db.exercises.put({ ...old, ...clean, modified: old.custom ? false : true, userChanged: true, updatedAt: now })
  return data.id
}

export async function setArchived(id, archived) {
  await db.exercises.update(id, { archived, userChanged: true, updatedAt: new Date().toISOString() })
}

// Zet een aangepaste oefening uit de startlijst terug naar het origineel.
export async function resetToOriginal(id) {
  const seed = await loadSeed()
  const original = seed.find((s) => s.id === id)
  if (!original) return false
  const old = await db.exercises.get(id)
  await db.exercises.put({ ...original, archived: old?.archived ?? false, modified: false, userChanged: true, updatedAt: new Date().toISOString() })
  return true
}

// ---------- Schema's ----------

// Nieuw schema (geen id) of bestaand bijwerken (met id). Volgorde van dagen en oefeningen = volgorde in de lijst.
export async function savePlan(data) {
  const now = new Date().toISOString()
  const clean = {
    name: data.name.trim(),
    description: (data.description ?? '').trim(),
    days: data.days.map((d) => ({
      id: d.id || uuid(),
      name: d.name.trim(),
      exercises: d.exercises.map((x) => ({
        id: x.id || uuid(),
        exerciseId: x.exerciseId,
        targetSets: Number(x.targetSets),
        targetMin: Number(x.targetMin),
        targetMax: Number(x.targetMax) || Number(x.targetMin),
        notes: (x.notes ?? '').trim(),
      })),
    })),
  }

  if (!data.id) {
    const record = { ...clean, id: uuid(), createdAt: now, updatedAt: now }
    await db.plans.add(record)
    return record.id
  }
  const old = await db.plans.get(data.id)
  await db.plans.put({ ...old, ...clean, updatedAt: now })
  return data.id
}

export async function deletePlan(id) {
  await db.transaction('rw', db.plans, db.deleted, async () => {
    await db.plans.delete(id)
    await addTombstone('plans', id)
  })
}

export async function duplicatePlan(id) {
  const old = await db.plans.get(id)
  if (!old) return null
  const now = new Date().toISOString()
  const copy = {
    ...old,
    id: uuid(),
    name: `${old.name} (kopie)`,
    days: old.days.map((d) => ({ ...d, id: uuid(), exercises: d.exercises.map((x) => ({ ...x, id: uuid() })) })),
    createdAt: now,
    updatedAt: now,
  }
  await db.plans.add(copy)
  return copy.id
}

// ---------- Trainingen ----------

// Bewaar een training (nieuw of bestaand). Het hele document wordt opgeslagen.
export async function saveWorkout(w) {
  const record = { ...JSON.parse(JSON.stringify(w)), updatedAt: nowIso() }
  await db.workouts.put(record)
  return record
}

export async function deleteWorkout(id) {
  await db.transaction('rw', db.workouts, db.deleted, async () => {
    await db.workouts.delete(id)
    await addTombstone('workouts', id)
  })
}

// De training die bezig is (nog niet afgerond), als die er is.
export async function getActiveWorkout() {
  return (await db.workouts.toArray()).find((w) => !w.endedAt) ?? null
}

// ---------- Verwijderen en synchroniseren ----------

export async function addTombstone(collection, id) {
  await db.deleted.put({ key: `${collection}:${id}`, collection, id, updatedAt: nowIso() })
}

// Alles wat van jou is, als één bestand (back-up).
// Lichaamsmetingen: één document per datum. Opnieuw opslaan op dezelfde datum vervangt de waarden.
export const measurementId = (date) => `m-${date}`

export async function saveMeasurement(entry) {
  const record = {
    id: measurementId(entry.date),
    date: entry.date,
    values: { ...entry.values },
    note: entry.note ?? '',
    updatedAt: nowIso(),
  }
  await db.transaction('rw', db.measurements, db.deleted, async () => {
    await db.measurements.put(record)
    await db.deleted.delete(`measurements:${record.id}`) // eerder verwijderd en nu opnieuw ingevuld
  })
  return record
}

export async function deleteMeasurement(id) {
  await db.transaction('rw', db.measurements, db.deleted, async () => {
    await db.measurements.delete(id)
    await addTombstone('measurements', id)
  })
}

export async function saveMetric(m) {
  const record = { id: m.id ?? uuid(), name: m.name.trim(), unit: m.unit, archived: !!m.archived, updatedAt: nowIso() }
  await db.metrics.put(record)
  return record
}

export async function exportAll() {
  return {
    app: 'GymLog',
    exportedAt: nowIso(),
    profile: session?.user ?? null,
    exercises: (await db.exercises.toArray()).filter((e) => e.userChanged),
    plans: await db.plans.toArray(),
    workouts: await db.workouts.toArray(),
    measurements: await db.measurements.toArray(),
    metrics: await db.metrics.toArray(),
  }
}
