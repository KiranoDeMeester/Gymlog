<script setup>
import { computed, ref, watch } from 'vue'
import { db, saveMeasurement } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import LineChart from '../components/LineChart.vue'
import { allDefs, seriesOf, movingAverage, summary, filterRange, RANGE_OPTIONS, todayStr, isDateStr, parseNum, validateValue, fmt, fmtDiff } from '../body.js'
import { formatDate } from '../format.js'

const { data: entries, loaded } = useLiveQuery(() => db.measurements.toArray(), [])
const { data: customMetrics } = useLiveQuery(() => db.metrics.toArray(), [])

const defs = computed(() => allDefs(customMetrics.value, { includeArchived: true }))
const defByKey = computed(() => Object.fromEntries(defs.value.map((d) => [d.key, d])))
const sorted = computed(() => [...entries.value].sort((a, b) => b.date.localeCompare(a.date)))

// ---- snelle weging
const date = ref(todayStr())
const weight = ref('')
const error = ref('')
const savedMsg = ref('')
const existingOnDate = computed(() => entries.value.find((e) => e.date === date.value))

async function quickSave() {
  error.value = ''
  savedMsg.value = ''
  if (!isDateStr(date.value) || date.value > todayStr()) {
    error.value = 'Kies een datum tot en met vandaag.'
    return
  }
  const def = defByKey.value.weight
  const err = validateValue(def, weight.value)
  if (err) {
    error.value = err
    return
  }
  const prev = existingOnDate.value
  await saveMeasurement({ date: date.value, values: { ...(prev?.values ?? {}), weight: parseNum(weight.value) }, note: prev?.note ?? '' })
  savedMsg.value = `Opgeslagen: ${fmt(parseNum(weight.value))} kg op ${formatDate(date.value)}.`
  weight.value = ''
}

// ---- overzicht en grafiek
// Alleen metingen waar je al waarden van hebt, in de volgorde van de vaste lijst.
const overviewOrdered = computed(() =>
  defs.value.map((d) => ({ def: d, s: summary(seriesOf(entries.value, d.key)) })).filter((x) => x.s),
)

const selected = ref('weight')
const range = ref('all')
watch(
  overviewOrdered,
  (list) => {
    if (list.length && !list.some((x) => x.def.key === selected.value)) selected.value = list[0].def.key
  },
  { immediate: true },
)

const selDef = computed(() => defByKey.value[selected.value])
const fullSeries = computed(() => seriesOf(entries.value, selected.value))
const shownSeries = computed(() => filterRange(fullSeries.value, range.value))
const chartSeries = computed(() => {
  const out = [{ label: selDef.value?.label ?? '', color: '#f97316', points: shownSeries.value, width: selected.value === 'weight' ? 1.5 : 2 }]
  if (selected.value === 'weight' && fullSeries.value.length > 2) {
    // gemiddelde over alle data berekend, daarna pas ingekort, zodat het begin van de periode klopt
    const avg = movingAverage(fullSeries.value, 7)
    const keep = new Set(shownSeries.value.map((p) => p.date))
    out.push({ label: 'Gemiddelde 7 dagen', color: '#e4e4e7', points: avg.filter((p) => keep.has(p.date)), width: 3, dots: false })
  }
  return out
})

const diffText = (n) => fmtDiff(n, 1)

// ---- geschiedenis
const label = (key) => defByKey.value[key]?.label ?? 'Eigen meting'
function rowText(e) {
  const keys = defs.value.map((d) => d.key).filter((k) => Number.isFinite(e.values?.[k]))
  const shown = keys.slice(0, 4).map((k) => `${k === 'weight' ? '' : label(k).toLowerCase() + ' '}${fmt(e.values[k])} ${defByKey.value[k].unit}`)
  return shown.join(' · ') + (keys.length > 4 ? ` · +${keys.length - 4}` : '')
}
</script>

<template>
  <section class="max-w-2xl">
    <h1 class="text-2xl font-bold">Lichaam</h1>

    <form class="mt-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4" novalidate @submit.prevent="quickSave">
      <h2 class="font-semibold">Snelle weging</h2>
      <div class="mt-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <label class="text-xs text-zinc-400">Datum
          <input v-model="date" type="date" :max="todayStr()" class="input mt-1" data-testid="quick-date" />
        </label>
        <label class="text-xs text-zinc-400">Gewicht (kg)
          <input v-model="weight" type="number" inputmode="decimal" step="0.1" min="0" class="input mt-1" placeholder="82,4" data-testid="quick-weight" />
        </label>
        <button type="submit" class="btn btn-primary" data-testid="quick-save">Opslaan</button>
      </div>
      <p v-if="existingOnDate?.values?.weight" class="mt-2 text-xs text-zinc-500">Op deze datum staat al {{ fmt(existingOnDate.values.weight) }} kg. Opslaan vervangt dat.</p>
      <p v-if="error" class="mt-2 text-sm text-red-400" role="alert">{{ error }}</p>
      <p v-if="savedMsg" class="mt-2 text-sm text-emerald-400" role="status" data-testid="quick-saved">{{ savedMsg }}</p>
      <RouterLink :to="{ name: 'lichaam-nieuw' }" class="btn btn-secondary mt-3 w-full text-center" data-testid="full-entry">Alle metingen invullen</RouterLink>
    </form>

    <p v-if="loaded && !entries.length" class="mt-6 text-sm text-zinc-400">Nog geen metingen. Je grafieken verschijnen hier zodra je iets opslaat.</p>

    <template v-if="overviewOrdered.length">
      <h2 class="mt-6 text-lg font-semibold">Overzicht</h2>
      <ul class="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="overview">
        <li v-for="x in overviewOrdered" :key="x.def.key">
          <button
            type="button"
            class="w-full rounded-xl border p-3 text-left"
            :class="selected === x.def.key ? 'border-orange-500 bg-zinc-900' : 'border-zinc-800 bg-zinc-900 hover:border-zinc-600'"
            :aria-pressed="selected === x.def.key"
            @click="selected = x.def.key"
          >
            <span class="block text-xs text-zinc-500">{{ x.def.label }}</span>
            <span class="block text-xl font-bold">{{ fmt(x.s.last.value) }} <span class="text-sm font-normal text-zinc-400">{{ x.def.unit }}</span></span>
            <span class="block text-xs text-zinc-400">
              <template v-if="x.s.sincePrev !== null">{{ diffText(x.s.sincePrev) }} sinds vorige</template>
              <template v-else>{{ formatDate(x.s.last.date, { day: 'numeric', month: 'short' }) }}</template>
            </span>
          </button>
        </li>
      </ul>

      <h2 class="mt-6 text-lg font-semibold">{{ selDef?.label }}</h2>
      <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Periode">
        <button
          v-for="r in RANGE_OPTIONS"
          :key="r.id"
          type="button"
          class="btn !py-1"
          :class="range === r.id ? 'bg-orange-600 text-white' : 'btn-secondary'"
          :aria-pressed="range === r.id"
          @click="range = r.id"
        >{{ r.label }}</button>
      </div>
      <div class="mt-3">
        <LineChart v-if="shownSeries.length" :series="chartSeries" :unit="selDef?.unit" :label="`Grafiek van ${selDef?.label}`" />
        <p v-else class="rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-400">Geen metingen in deze periode.</p>
      </div>
      <p v-if="selected === 'weight' && fullSeries.length > 2" class="mt-1 text-xs text-zinc-500">De dikke lijn is het gemiddelde van de laatste 7 dagen. Dat vlakt de dagelijkse schommelingen uit.</p>
    </template>

    <template v-if="sorted.length">
      <h2 class="mt-8 text-lg font-semibold">Alle metingen</h2>
      <ul class="mt-2 space-y-2" data-testid="entries">
        <li v-for="e in sorted" :key="e.id">
          <RouterLink :to="{ name: 'lichaam-datum', params: { date: e.date } }" class="block rounded-xl border border-zinc-800 bg-zinc-900 p-3 hover:border-zinc-600">
            <span class="font-medium">{{ formatDate(e.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) }}</span>
            <span class="mt-0.5 block text-xs text-zinc-400">{{ rowText(e) }}</span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </section>
</template>
