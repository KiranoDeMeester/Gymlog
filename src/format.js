// Doel van een oefening in een schema, bv. "3 × 8-10" of "3 × 20-30 s" (bij tijdsoefeningen).
export function formatTarget(entry, exercise) {
  const range = entry.targetMin === entry.targetMax ? `${entry.targetMin}` : `${entry.targetMin}-${entry.targetMax}`
  const unit = exercise?.measure === 'time' ? ' s' : ''
  return `${entry.targetSets} × ${range}${unit}`
}

const fmtKg = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', ',')

// Eén set leesbaar, bv. "60 kg × 10", "+10 kg × 8", "12 reps" of "40 s".
export function formatSet(set, { type, measure } = {}) {
  const w = Number(set.weightKg) || 0
  const base = measure === 'time' ? `${set.seconds ?? 0} s` : `${set.reps ?? 0}`
  if (measure === 'time') return w > 0 ? `${base} (+${fmtKg(w)} kg)` : base
  if (type === 'calisthenics') return w > 0 ? `+${fmtKg(w)} kg × ${base}` : `${base} reps`
  return w > 0 ? `${fmtKg(w)} kg × ${base}` : `${base} reps`
}

export function formatDate(iso, opts = { day: 'numeric', month: 'short', year: 'numeric' }) {
  return new Date(iso).toLocaleDateString('nl-BE', opts)
}

export function formatDuration(minutes) {
  if (minutes == null) return ''
  return minutes >= 60 ? `${Math.floor(minutes / 60)} u ${minutes % 60} min` : `${minutes} min`
}
