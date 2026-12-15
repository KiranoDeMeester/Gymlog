<script setup>
import { ref, computed, watch, onBeforeUnmount, nextTick } from 'vue'
import { db } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { historyFor, computeRecords, seriesFor, METRICS, kindOf } from '../records.js'
import { formatDate } from '../format.js'
import { Chart, LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler } from 'chart.js'

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler)

const { data: workouts, loaded } = useLiveQuery(() => db.workouts.toArray(), [])
const { data: exercises } = useLiveQuery(() => db.exercises.toArray(), [])

const finished = computed(() => workouts.value.filter((w) => w.endedAt))

// Oefeningen waar je al sets van gelogd hebt, meest recent eerst
const done = computed(() => {
  const last = new Map()
  for (const w of finished.value) {
    for (const e of w.exercises) {
      if (e.sets.some((s) => s.done && !s.isWarmup)) {
        if (!last.has(e.exerciseId) || last.get(e.exerciseId).date < w.startedAt) last.set(e.exerciseId, { date: w.startedAt, name: e.name, type: e.type, measure: e.measure })
      }
    }
  }
  return [...last.entries()]
    .map(([id, v]) => {
      const ex = exercises.value.find((x) => x.id === id)
      return { id, name: ex?.name ?? v.name, type: ex?.type ?? v.type, measure: ex?.measure ?? v.measure, date: v.date }
    })
    .sort((a, b) => b.date.localeCompare(a.date))
})

const selectedId = ref('')
const metric = ref('')
const search = ref('')

const shown = computed(() => done.value.filter((e) => !search.value || e.name.toLowerCase().includes(search.value.toLowerCase())))
watch(done, (list) => { if (!selectedId.value && list.length) selectedId.value = list[0].id }, { immediate: true })

const selected = computed(() => done.value.find((e) => e.id === selectedId.value) ?? null)
const kind = computed(() => (selected.value ? kindOf(selected.value) : 'weight'))
const metrics = computed(() => METRICS[kind.value])
watch(kind, () => { metric.value = metrics.value[0].id }, { immediate: true })

const history = computed(() => (selected.value ? historyFor(finished.value, selected.value.id) : []))
const records = computed(() => (selected.value ? computeRecords(history.value, selected.value) : { items: [], byWeight: [] }))
const series = computed(() => (selected.value ? seriesFor(history.value, kind.value, metric.value) : []))
const metricInfo = computed(() => metrics.value.find((m) => m.id === metric.value) ?? metrics.value[0])

const canvas = ref(null)
let chart = null

async function draw() {
  await nextTick()
  if (chart) { chart.destroy(); chart = null }
  if (!canvas.value || series.value.length < 1) return
  const info = metricInfo.value
  chart = new Chart(canvas.value, {
    type: 'line',
    data: {
      labels: series.value.map((p) => formatDate(p.date, { day: 'numeric', month: 'short' })),
      datasets: [{
        data: series.value.map((p) => p.value),
        borderColor: '#f97316',
        backgroundColor: 'rgba(249,115,22,0.12)',
        pointBackgroundColor: '#f97316',
        pointRadius: 4,
        tension: 0.25,
        fill: true,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (c) => `${c.parsed.y} ${info.unit}` } },
      },
      scales: {
        x: { ticks: { color: '#a1a1aa', maxRotation: 0, autoSkip: true }, grid: { display: false } },
        y: { ticks: { color: '#a1a1aa' }, grid: { color: '#27272a' }, title: { display: true, text: info.unit, color: '#a1a1aa' } },
      },
    },
  })
}
watch([series, canvas], draw, { immediate: true })
onBeforeUnmount(() => chart?.destroy())

const unitLabel = (u) => (u === 's' ? ' s' : ' ' + u)
</script>

<template>
  <section class="max-w-2xl">
    <h1 class="text-2xl font-bold">Voortgang</h1>

    <p v-if="loaded && !done.length" class="mt-4 text-sm text-zinc-400">
      Zodra je een training afrondt, zie je hier je records en grafieken per oefening.
    </p>

    <template v-if="done.length">
      <input v-model="search" class="input mt-4" placeholder="Zoek een oefening…" aria-label="Oefening zoeken" />
      <label class="label mt-3" for="ex">Oefening</label>
      <select id="ex" v-model="selectedId" class="input" data-testid="exercise-select">
        <option v-for="e in shown" :key="e.id" :value="e.id">{{ e.name }}</option>
      </select>

      <template v-if="selected">
        <h2 class="mt-6 text-lg font-semibold">Records</h2>
        <ul class="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2" data-testid="records">
          <li v-for="r in records.items" :key="r.key" class="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
            <div class="text-xs text-zinc-500">{{ r.label }}</div>
            <div class="text-xl font-bold text-amber-300">{{ r.value }}{{ unitLabel(r.unit) }}</div>
            <RouterLink :to="{ name: 'geschiedenis-detail', params: { id: r.workoutId } }" class="text-xs text-zinc-500 hover:text-zinc-300">{{ formatDate(r.date) }}</RouterLink>
          </li>
        </ul>

        <template v-if="kind !== 'weight' && records.byWeight.length > 1">
          <h3 class="mt-4 text-sm font-semibold text-zinc-300">Beste per extra gewicht</h3>
          <ul class="mt-1 text-sm">
            <li v-for="b in records.byWeight" :key="b.weight" class="flex justify-between border-b border-zinc-800 py-1">
              <span>{{ b.weight > 0 ? `+${b.weight} kg` : 'Lichaamsgewicht' }}</span>
              <span class="text-zinc-300">{{ b.value }}{{ kind === 'time' ? ' s' : ' reps' }}</span>
            </li>
          </ul>
        </template>

        <h2 class="mt-6 text-lg font-semibold">Grafiek</h2>
        <div class="mt-2 flex flex-wrap gap-2" role="group" aria-label="Wat toon je?">
          <button
            v-for="m in metrics"
            :key="m.id"
            type="button"
            class="btn !py-1"
            :class="metric === m.id ? 'bg-orange-600 text-white' : 'btn-secondary'"
            :aria-pressed="metric === m.id"
            @click="metric = m.id"
          >{{ m.label }}</button>
        </div>
        <div class="mt-3 h-64 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
          <canvas ref="canvas" role="img" :aria-label="`Grafiek van ${metricInfo.label} voor ${selected.name}`" data-testid="chart"></canvas>
        </div>
        <p class="mt-1 text-xs text-zinc-500">{{ series.length }} {{ series.length === 1 ? 'training' : 'trainingen' }} met deze oefening.</p>
      </template>
    </template>
  </section>
</template>
