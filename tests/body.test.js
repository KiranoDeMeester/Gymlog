import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseNum, validateValue, cleanValues, seriesOf, movingAverage, summary, filterRange, allDefs, BASE_METRICS, todayStr, isDateStr, fmt, fmtDiff } from '../src/body.js'

const entry = (date, values) => ({ date, values })

test('getallen met komma worden begrepen, leeg of onzin wordt null', () => {
  assert.equal(parseNum('82,4'), 82.4)
  assert.equal(parseNum(' 82.45 '), 82.45)
  assert.equal(parseNum(''), null)
  assert.equal(parseNum(null), null)
  assert.equal(parseNum('abc'), null)
  assert.equal(parseNum(0), 0)
})

test('validatie per eenheid', () => {
  const w = BASE_METRICS.find((m) => m.key === 'weight')
  const c = BASE_METRICS.find((m) => m.key === 'waist')
  assert.equal(validateValue(w, '82,4'), null)
  assert.match(validateValue(w, '8'), /tussen/)
  assert.match(validateValue(w, 'x'), /geen getal/)
  assert.equal(validateValue(c, 95), null)
  assert.match(validateValue(c, 0), /tussen/)
  assert.match(validateValue({ unit: '%' }, 95), /tussen/)
})

test('cleanValues houdt alleen ingevulde waarden over', () => {
  assert.deepEqual(cleanValues({ weight: '82,4', waist: '', neck: null, chest: 101 }), { weight: 82.4, chest: 101 })
})

test('seriesOf sorteert op datum en slaat lege waarden over', () => {
  const es = [entry('2026-03-02', { weight: 81 }), entry('2026-03-01', { weight: 82 }), entry('2026-03-03', { waist: 90 })]
  assert.deepEqual(seriesOf(es, 'weight'), [{ date: '2026-03-01', value: 82 }, { date: '2026-03-02', value: 81 }])
})

test('voortschrijdend gemiddelde over 7 dagen', () => {
  const s = [
    { date: '2026-03-01', value: 80 },
    { date: '2026-03-02', value: 82 },
    { date: '2026-03-04', value: 81 },
    { date: '2026-03-09', value: 79 }, // venster = die dag en de 6 dagen ervoor: 2 maart valt er net buiten
  ]
  const avg = movingAverage(s).map((p) => p.value)
  assert.deepEqual(avg, [80, 81, 81, 80]) // op 9 maart: (81 + 79) / 2
})

test('samenvatting: laatste, verschil met vorige en eerste', () => {
  assert.equal(summary([]), null)
  assert.deepEqual(summary([{ date: '2026-01-01', value: 90 }]), { last: { date: '2026-01-01', value: 90 }, sincePrev: null, sinceFirst: null, count: 1 })
  const s = summary([{ date: '2026-01-01', value: 90 }, { date: '2026-02-01', value: 88.5 }, { date: '2026-03-01', value: 87.2 }])
  assert.equal(s.sincePrev, -1.3)
  assert.equal(s.sinceFirst, -2.8)
})

test('periodefilter', () => {
  const s = [{ date: '2025-01-01', value: 1 }, { date: '2026-01-20', value: 2 }, { date: '2026-03-10', value: 3 }]
  assert.equal(filterRange(s, 'all', '2026-03-15').length, 3)
  assert.equal(filterRange(s, '1m', '2026-03-15').length, 1)
  assert.equal(filterRange(s, '3m', '2026-03-15').length, 2)
})

test('eigen metingen komen achter de vaste lijst, verborgen metingen niet', () => {
  const custom = [{ id: 'a1', name: 'Huidplooi buik', unit: 'mm' }, { id: 'b2', name: 'Oud', unit: 'cm', archived: true }]
  const defs = allDefs(custom)
  assert.equal(defs.length, BASE_METRICS.length + 1)
  assert.equal(defs.at(-1).key, 'custom:a1')
  assert.equal(allDefs(custom, { includeArchived: true }).length, BASE_METRICS.length + 2)
})

test('datums en opmaak', () => {
  assert.equal(todayStr(new Date(2026, 11, 5)), '2026-12-05')
  assert.ok(isDateStr('2026-12-05'))
  assert.ok(!isDateStr('05-12-2026'))
  assert.ok(!isDateStr('2026-13-40'))
  assert.equal(fmt(82.44), '82,4')
  assert.equal(fmtDiff(-1.3), '−1,3')
  assert.equal(fmtDiff(0), '±0')
  assert.equal(fmtDiff(2), '+2')
})
