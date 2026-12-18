// Lichaamsmetingen: definities en berekeningen. Puur rekenwerk, zonder database.

export const GROUPS = [
  { id: 'basis', title: 'Gewicht' },
  { id: 'romp', title: 'Romp' },
  { id: 'armen', title: 'Armen' },
  { id: 'benen', title: 'Benen' },
  { id: 'eigen', title: 'Eigen metingen' },
]

const cm = (key, label, group, hint = '') => ({ key, label, group, unit: 'cm', hint })

export const BASE_METRICS = [
  { key: 'weight', label: 'Gewicht', group: 'basis', unit: 'kg', hint: '' },
  { key: 'bodyFat', label: 'Vetpercentage', group: 'basis', unit: '%', hint: '' },
  cm('neck', 'Nek', 'romp'),
  cm('shoulders', 'Schouders', 'romp', 'breedste omtrek'),
  cm('chest', 'Borst', 'romp'),
  cm('waist', 'Taille', 'romp', 'smalste punt'),
  cm('abdomen', 'Buik', 'romp', 'ter hoogte van de navel'),
  cm('hips', 'Heupen', 'romp'),
  cm('bicepL', 'Biceps links', 'armen', 'gespannen'),
  cm('bicepR', 'Biceps rechts', 'armen', 'gespannen'),
  cm('forearmL', 'Onderarm links', 'armen'),
  cm('forearmR', 'Onderarm rechts', 'armen'),
  cm('thighL', 'Bovenbeen links', 'benen'),
  cm('thighR', 'Bovenbeen rechts', 'benen'),
  cm('calfL', 'Kuit links', 'benen'),
  cm('calfR', 'Kuit rechts', 'benen'),
]

export const CUSTOM_UNITS = ['cm', 'mm', 'kg', '%']

const RANGES = { kg: [20, 400], '%': [1, 80], cm: [1, 300], mm: [1, 100] }

// Alle metingen: de vaste lijst plus je eigen. Eigen metingen die je verborgen hebt, tellen alleen mee voor de grafieken.
export function allDefs(customMetrics = [], { includeArchived = false } = {}) {
  const custom = customMetrics
    .filter((m) => includeArchived || !m.archived)
    .map((m) => ({ key: `custom:${m.id}`, label: m.name, group: 'eigen', unit: m.unit, hint: '', custom: true, id: m.id }))
    .sort((a, b) => a.label.localeCompare(b.label))
  return [...BASE_METRICS, ...custom]
}

// Accepteert ook een komma als decimaal teken. Leeg of ongeldig geeft null.
export function parseNum(v) {
  if (v === null || v === undefined || v === '') return null
  const n = typeof v === 'number' ? v : Number(String(v).trim().replace(',', '.'))
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null
}

export function validateValue(def, v) {
  const n = parseNum(v)
  if (n === null) return 'Dit is geen getal.'
  const [min, max] = RANGES[def.unit] ?? [0, 1000]
  if (n < min || n > max) return `Vul een waarde in tussen ${min} en ${max} ${def.unit}.`
  return null
}

// Houd alleen ingevulde waarden over, als getal.
export function cleanValues(raw) {
  const out = {}
  for (const [k, v] of Object.entries(raw ?? {})) {
    const n = parseNum(v)
    if (n !== null) out[k] = n
  }
  return out
}

const pad = (n) => String(n).padStart(2, '0')
export function todayStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export const dayNumber = (date) => {
  const [y, m, d] = date.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86400000)
}
export const isDateStr = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))

// Waarden van één meting in de tijd, oudste eerst.
export function seriesOf(entries, key) {
  return entries
    .filter((e) => e.values && Number.isFinite(e.values[key]))
    .map((e) => ({ date: e.date, value: e.values[key] }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

// Gemiddelde van de laatste `days` dagen (op elke datum inclusief die dag). Haalt de dagelijkse schommelingen eruit.
export function movingAverage(series, days = 7) {
  return series.map((p, i) => {
    const end = dayNumber(p.date)
    let sum = 0
    let n = 0
    for (let j = i; j >= 0; j--) {
      if (end - dayNumber(series[j].date) >= days) break
      sum += series[j].value
      n++
    }
    return { date: p.date, value: Math.round((sum / n) * 100) / 100 }
  })
}

// Laatste waarde en het verschil met de vorige en met de eerste keer.
export function summary(series) {
  if (!series.length) return null
  const last = series[series.length - 1]
  const prev = series.length > 1 ? series[series.length - 2] : null
  const first = series[0]
  const round = (x) => Math.round(x * 100) / 100
  return {
    last,
    sincePrev: prev ? round(last.value - prev.value) : null,
    sinceFirst: series.length > 1 ? round(last.value - first.value) : null,
    count: series.length,
  }
}

export const RANGE_OPTIONS = [
  { id: '1m', label: '1 maand', days: 31 },
  { id: '3m', label: '3 maanden', days: 92 },
  { id: '1y', label: '1 jaar', days: 366 },
  { id: 'all', label: 'Alles', days: null },
]

export function filterRange(series, rangeId, today = todayStr()) {
  const r = RANGE_OPTIONS.find((x) => x.id === rangeId)
  if (!r || !r.days) return series
  const from = dayNumber(today) - r.days
  return series.filter((p) => dayNumber(p.date) >= from)
}

// 82.4 -> "82,4"
export function fmt(n, digits = 1) {
  if (n === null || n === undefined) return ''
  return (Math.round(n * 10 ** digits) / 10 ** digits).toLocaleString('nl-BE', { minimumFractionDigits: 0, maximumFractionDigits: digits })
}

export function fmtDiff(n, digits = 1) {
  if (n === null || n === undefined) return ''
  if (n === 0) return '±0'
  return (n > 0 ? '+' : '−') + fmt(Math.abs(n), digits)
}
