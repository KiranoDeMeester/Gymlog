// Test het echte Code.gs met nagebootste Google-diensten (Drive, Cache, Lock).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeEnv } from './helpers/gas-env.js'

const T = (n) => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`
const plan = (id, n, name = 'PPL') => ({ id, name, days: [], updatedAt: T(n) })
const workout = (id, n, month = '2026-12') => ({ id, startedAt: `${month}-10T10:00:00.000Z`, endedAt: `${month}-10T11:00:00.000Z`, exercises: [], updatedAt: T(n) })
const login = (user, password) => ({ action: 'login', user, password })
const sync = (push = {}, since = '', user = 'kirano', password = 'pw-k') => ({ action: 'sync', user, password, since, push })

test('inloggen: juist en fout wachtwoord, onbekende gebruiker', () => {
  const { call } = makeEnv()
  assert.equal(call(login('kirano', 'pw-k')).ok, true)
  assert.equal(call(login('kirano', 'nope')).error, 'auth')
  assert.equal(call(login('piet', 'pw-k')).error, 'auth')
  assert.equal(call(login('nico', 'pw-k')).error, 'auth') // wachtwoord van de ander
})

test('te veel foute pogingen blokkeert, ook met het juiste wachtwoord', () => {
  const { call } = makeEnv()
  for (let i = 0; i < 8; i++) assert.equal(call(login('kirano', 'x')).error, 'auth')
  assert.equal(call(login('kirano', 'pw-k')).error, 'locked')
  assert.equal(call(login('nico', 'pw-n')).ok, true) // de ander blijft werken
})

test('push en pull tussen twee toestellen', () => {
  const { call } = makeEnv()
  const a = call(sync({ plans: [plan('p1', 1)], workouts: [workout('w1', 1)] }))
  assert.equal(a.ok, true)
  const b = call(sync({}, '')) // nieuw toestel
  assert.deepEqual(b.plans.map((p) => p.id), ['p1'])
  assert.deepEqual(b.workouts.map((w) => w.id), ['w1'])
  assert.equal(b.plans[0]._s, undefined) // interne velden worden niet teruggestuurd
  // daarna alleen nieuwe wijzigingen
  const c = call(sync({}, b.cursor))
  assert.equal(c.plans.length + c.workouts.length, 0)
  call(sync({ plans: [plan('p2', 2, 'Upper')] }, ''))
  const d = call(sync({}, b.cursor))
  assert.deepEqual(d.plans.map((p) => p.id), ['p2'])
})

test('nieuwste wijziging wint, oudere wordt genegeerd', () => {
  const { call } = makeEnv()
  call(sync({ plans: [plan('p1', 5, 'Nieuw')] }))
  call(sync({ plans: [plan('p1', 3, 'Oud')] }))
  assert.equal(call(sync({}, '')).plans[0].name, 'Nieuw')
  call(sync({ plans: [plan('p1', 9, 'Nog nieuwer')] }))
  assert.equal(call(sync({}, '')).plans[0].name, 'Nog nieuwer')
})

test('verwijderen gaat naar andere toestellen en komt niet terug', () => {
  const { call } = makeEnv()
  call(sync({ plans: [plan('p1', 1)], workouts: [workout('w1', 1)] }))
  const first = call(sync({}, ''))
  call(sync({ deleted: [{ key: 'plans:p1', collection: 'plans', id: 'p1', updatedAt: T(2) }, { key: 'workouts:w1', collection: 'workouts', id: 'w1', updatedAt: T(2) }] }))
  const r = call(sync({}, first.cursor))
  assert.deepEqual(r.deleted.map((d) => d.key).sort(), ['plans:p1', 'workouts:w1'])
  const fresh = call(sync({}, ''))
  assert.equal(fresh.plans.length + fresh.workouts.length, 0)
  // een oud toestel dat nog de oude versie stuurt, brengt het niet terug
  call(sync({ plans: [plan('p1', 1)], workouts: [workout('w1', 1)] }))
  const after = call(sync({}, ''))
  assert.equal(after.plans.length + after.workouts.length, 0)
  // maar een nieuwere versie wel
  call(sync({ plans: [plan('p1', 5, 'Terug')] }))
  assert.equal(call(sync({}, '')).plans[0].name, 'Terug')
})

test('trainingen komen in maandbundels, en alleen gewijzigde maanden worden teruggestuurd', () => {
  const { call, folders } = makeEnv()
  call(sync({ workouts: [workout('w1', 1, '2026-11'), workout('w2', 1, '2026-12')] }))
  const dir = folders.F_K.folders.workouts
  assert.deepEqual(Object.keys(dir.files).sort(), ['2026-11.json', '2026-12.json'])
  assert.deepEqual(Object.keys(JSON.parse(dir.files['2026-11.json']).workouts), ['w1'])
  const first = call(sync({}, ''))
  assert.equal(first.workouts.length, 2)
  call(sync({ workouts: [workout('w2', 4, '2026-12')] }))
  const r = call(sync({}, first.cursor))
  assert.deepEqual(r.workouts.map((w) => w.id), ['w2'])
})

test('mappen van Kirano en Nico zijn gescheiden', () => {
  const { call, folders } = makeEnv()
  call(sync({ plans: [plan('p1', 1)] }))
  assert.equal(call(sync({}, '', 'nico', 'pw-n')).plans.length, 0)
  assert.ok(folders.F_K.files['library.json'])
  assert.equal(folders.F_N.files['library.json'], undefined)
})

const meas = (date, n, values = { weight: 82 }) => ({ id: `m-${date}`, date, values, note: '', updatedAt: T(n) })

test('lichaamsmetingen en eigen metingen synchroniseren, met versienummer 2', () => {
  const { call } = makeEnv()
  const a = call(sync({ measurements: [meas('2026-12-01', 1)], metrics: [{ id: 'c1', name: 'Huidplooi', unit: 'mm', updatedAt: T(1) }] }))
  assert.equal(a.v, 2)
  const b = call(sync({}, ''))
  assert.deepEqual(b.measurements.map((m) => m.id), ['m-2026-12-01'])
  assert.deepEqual(b.metrics.map((m) => m.name), ['Huidplooi'])
  // nieuwste wint
  call(sync({ measurements: [meas('2026-12-01', 5, { weight: 81 })] }))
  call(sync({ measurements: [meas('2026-12-01', 3, { weight: 90 })] }))
  assert.equal(call(sync({}, '')).measurements[0].values.weight, 81)
})

test('een verwijderde meting verdwijnt overal en kan opnieuw ingevuld worden', () => {
  const { call } = makeEnv()
  call(sync({ measurements: [meas('2026-12-01', 1)] }))
  const first = call(sync({}, ''))
  call(sync({ deleted: [{ key: 'measurements:m-2026-12-01', collection: 'measurements', id: 'm-2026-12-01', updatedAt: T(2) }] }))
  const r = call(sync({}, first.cursor))
  assert.deepEqual(r.deleted.map((d) => d.key), ['measurements:m-2026-12-01'])
  assert.equal(call(sync({}, '')).measurements.length, 0)
  call(sync({ measurements: [meas('2026-12-01', 6, { weight: 79 })] }))
  assert.equal(call(sync({}, '')).measurements[0].values.weight, 79)
})
