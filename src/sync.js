// Synchroniseren met je Google Drive (via het Apps Script).
// De lokale database blijft de baas: de app werkt altijd offline, en sync haalt/brengt alleen wijzigingen.
import { reactive } from 'vue'
import { db, nowIso } from './db.js'
import { callApi } from './api.js'
import { API_URL } from './config.js'
import { getSession, clearSession } from './session.js'

const session = getSession()
const active = !!(API_URL && session && !session.local)

export const syncState = reactive({
  enabled: active,
  status: active ? 'idle' : 'off', // off | idle | syncing | ok | offline | error
  error: '',
  lastSync: null,
  pending: 0,
})

const K_SERVER = `gymlog.sync.server.${session?.user}` // cursor van de server
const K_LOCAL = `gymlog.sync.local.${session?.user}` // tot wanneer alles van hier verstuurd is
const K_LAST = `gymlog.sync.last.${session?.user}`
const get = (k) => localStorage.getItem(k) || ''
syncState.lastSync = get(K_LAST) || null

let applying = false
let running = null
let timer = null

// Wat moet er nog naar de server? (Trainingen die bezig zijn, gaan pas mee na het afronden.)
async function collectChanges() {
  const since = get(K_LOCAL)
  const newer = (r) => !since || (r.updatedAt ?? '') > since
  const [exercises, plans, workouts, deleted, measurements, metrics] = await Promise.all([
    db.exercises.toArray(),
    db.plans.toArray(),
    db.workouts.toArray(),
    db.deleted.toArray(),
    db.measurements.toArray(),
    db.metrics.toArray(),
  ])
  return {
    measurements: measurements.filter(newer),
    metrics: metrics.filter(newer),
    exercises: exercises.filter((e) => e.userChanged && newer(e)),
    plans: plans.filter(newer),
    workouts: workouts.filter((w) => w.endedAt && newer(w)),
    deleted: deleted.filter(newer),
  }
}

export async function countPending() {
  const c = await collectChanges()
  return c.exercises.length + c.plans.length + c.workouts.length + c.deleted.length + c.measurements.length + c.metrics.length
}

// Wijzigingen van de server toepassen. Nieuwste wijziging wint (op updatedAt).
export async function applyRemote(res) {
  applying = true
  try {
    await db.transaction('rw', db.exercises, db.plans, db.workouts, db.measurements, db.metrics, db.deleted, async () => {
      const tomb = new Map((await db.deleted.toArray()).map((d) => [d.key, d]))
      const tables = { exercises: db.exercises, plans: db.plans, workouts: db.workouts, measurements: db.measurements, metrics: db.metrics }

      for (const d of res.deleted ?? []) {
        const table = tables[d.collection]
        if (!table) continue
        const local = await table.get(d.id)
        if (!local || (local.updatedAt ?? '') <= d.updatedAt) {
          if (local) await table.delete(d.id)
          const mine = tomb.get(d.key)
          if (!mine || mine.updatedAt < d.updatedAt) await db.deleted.put({ key: d.key, collection: d.collection, id: d.id, updatedAt: d.updatedAt })
        }
      }

      for (const name of ['exercises', 'plans', 'workouts', 'measurements', 'metrics']) {
        for (const r of res[name] ?? []) {
          const local = await tables[name].get(r.id)
          const t = tomb.get(`${name}:${r.id}`)
          if (t && t.updatedAt >= r.updatedAt) continue // lokaal verwijderd, nieuwer dan dit
          if (local && (local.updatedAt ?? '') >= r.updatedAt) continue // lokaal is nieuwer of gelijk
          if (t) await db.deleted.delete(t.key) // teruggezet door een nieuwere versie
          await tables[name].put(name === 'exercises' ? { ...r, userChanged: true } : r)
        }
      }
    })
  } finally {
    applying = false
  }
}

async function doSync() {
  const startedLocal = nowIso()
  const push = await collectChanges()
  const res = await callApi({
    action: 'sync',
    user: session.user,
    password: session.password,
    since: get(K_SERVER),
    push,
  })
  if (!res || res.ok !== true) {
    const e = new Error(res?.error || 'server')
    e.code = res?.error || 'server'
    throw e
  }
  await applyRemote(res)
  localStorage.setItem(K_SERVER, res.cursor)
  // Een verouderd Drive-script kent de lichaamsmetingen niet en negeert ze. Dan blijven ze 'te versturen'.
  if ((res.v ?? 1) < 2) {
    const e = new Error('old-script')
    e.code = 'old-script'
    throw e
  }
  localStorage.setItem(K_LOCAL, startedLocal)
  const last = nowIso()
  localStorage.setItem(K_LAST, last)
  syncState.lastSync = last
}

async function runOnce() {
  syncState.status = 'syncing'
  syncState.error = ''
  try {
    if (!navigator.onLine) throw Object.assign(new Error('offline'), { code: 'offline' })
    await doSync()
    syncState.status = 'ok'
    return true
  } catch (e) {
    const code = e.code || e.message
    if (code === 'offline' || e.name === 'TypeError' || e.name === 'AbortError' || /^http-/.test(String(code))) {
      syncState.status = 'offline'
      syncState.error = 'Geen verbinding met Drive. Het wordt later opnieuw geprobeerd.'
    } else if (code === 'auth') {
      syncState.status = 'error'
      syncState.error = 'Het wachtwoord klopt niet meer. Log opnieuw in.'
    } else if (code === 'old-script') {
      syncState.status = 'error'
      syncState.error = 'Het Drive-script is verouderd, lichaamsmetingen worden nog niet bewaard in Drive. Plak de nieuwe Code.gs (zie docs/DRIVE-INSTELLEN.md).'
    } else if (code === 'locked') {
      syncState.status = 'error'
      syncState.error = 'Te veel foute pogingen. Probeer het over een kwartier opnieuw.'
    } else {
      syncState.status = 'error'
      syncState.error = `Synchroniseren mislukt (${code}).`
    }
    return false
  } finally {
    syncState.pending = await countPending().catch(() => 0)
  }
}

// Eén sync tegelijk. Als er tijdens een sync nog iets verandert of gevraagd wordt, volgt er meteen een tweede ronde.
// Geeft true terug als het gelukt is.
let queued = false
export function syncNow() {
  if (!active) return Promise.resolve(false)
  if (running) {
    queued = true
    return running
  }
  running = (async () => {
    let ok
    do {
      queued = false
      ok = await runOnce()
    } while (queued && ok)
    return ok
  })().finally(() => {
    running = null
  })
  return running
}

function schedule(ms = 5000) {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    if ((await countPending()) > 0) syncNow()
  }, ms)
}

// Start de automatische synchronisatie: bij opstarten, bij wijzigingen, bij weer online en bij terugkeren naar de app.
export function startSync() {
  if (!active) return
  syncNow()
  for (const t of [db.exercises, db.plans, db.workouts, db.measurements, db.metrics, db.deleted]) {
    for (const ev of ['creating', 'updating', 'deleting']) t.hook(ev, () => { if (!applying) setTimeout(schedule, 0) })
  }
  window.addEventListener('online', () => syncNow())
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') syncNow()
  })
}

export function logout() {
  clearSession()
  location.reload()
}

export function resetSyncCursors() {
  localStorage.removeItem(K_SERVER)
  localStorage.removeItem(K_LOCAL)
}
