<script setup>
import { computed, ref } from 'vue'
import { db } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { workoutSummary } from '../workout.js'
import { formatDate, formatDuration } from '../format.js'

const { data: workouts, loaded } = useLiveQuery(() => db.workouts.toArray(), [])
const filter = ref('')

const finished = computed(() =>
  workouts.value
    .filter((w) => w.endedAt)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .filter((w) => !filter.value || w.dayName.toLowerCase().includes(filter.value.toLowerCase()) || w.exercises.some((e) => e.name.toLowerCase().includes(filter.value.toLowerCase()))),
)

// Groeperen per maand
const groups = computed(() => {
  const m = new Map()
  for (const w of finished.value) {
    const key = formatDate(w.startedAt, { month: 'long', year: 'numeric' })
    if (!m.has(key)) m.set(key, [])
    m.get(key).push(w)
  }
  return [...m.entries()]
})
</script>

<template>
  <section class="max-w-2xl">
    <h1 class="text-2xl font-bold">Geschiedenis</h1>
    <input v-model="filter" class="input mt-4" placeholder="Zoek op dag of oefening…" aria-label="Zoeken in trainingen" />

    <p v-if="loaded && !finished.length" class="mt-6 text-sm text-zinc-400">
      {{ filter ? 'Niets gevonden.' : 'Nog geen afgeronde trainingen. Start er een op de startpagina.' }}
    </p>

    <div v-for="[month, list] in groups" :key="month" class="mt-6">
      <h2 class="text-sm font-semibold uppercase tracking-wide text-zinc-500">{{ month }}</h2>
      <ul class="mt-2 space-y-2">
        <li v-for="w in list" :key="w.id">
          <RouterLink
            :to="{ name: 'geschiedenis-detail', params: { id: w.id } }"
            class="block rounded-xl border border-zinc-800 bg-zinc-900 p-3 hover:border-zinc-600"
            data-testid="history-item"
          >
            <div class="flex items-baseline justify-between gap-2">
              <span class="font-medium">{{ w.dayName }}</span>
              <span class="text-sm text-zinc-500">{{ formatDate(w.startedAt, { weekday: 'short', day: 'numeric', month: 'short' }) }}</span>
            </div>
            <div class="mt-1 text-xs text-zinc-400">
              {{ workoutSummary(w).exercises }} oefeningen · {{ workoutSummary(w).sets }} sets
              <template v-if="workoutSummary(w).volume"> · {{ workoutSummary(w).volume.toLocaleString('nl-BE') }} kg volume</template>
              · {{ formatDuration(workoutSummary(w).minutes) }}
            </div>
          </RouterLink>
        </li>
      </ul>
    </div>
  </section>
</template>
