<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { db, saveWorkout } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { createWorkout } from '../workout.js'
import { formatDate } from '../format.js'
import { PROFILES, getSession } from '../session.js'

const router = useRouter()
const session = getSession()
const { data: plans } = useLiveQuery(() => db.plans.toArray(), [])
const { data: workouts } = useLiveQuery(() => db.workouts.toArray(), [])
const { data: exercises } = useLiveQuery(() => db.exercises.toArray(), [])

const sortedPlans = computed(() => [...plans.value].sort((a, b) => a.name.localeCompare(b.name)))
const active = computed(() => workouts.value.find((w) => !w.endedAt) ?? null)
const finished = computed(() => workouts.value.filter((w) => w.endedAt).sort((a, b) => b.startedAt.localeCompare(a.startedAt)))
const recent = computed(() => finished.value.slice(0, 5))
const greeting = computed(() => PROFILES.find((p) => p.id === session?.user)?.name ?? '')

// Wanneer deed je elke dag voor het laatst? Handig om te kiezen wat aan de beurt is.
const lastDone = computed(() => {
  const m = {}
  for (const w of finished.value) if (w.dayId && !m[w.dayId]) m[w.dayId] = w.startedAt
  return m
})

async function start(plan, day) {
  const exercisesById = Object.fromEntries(exercises.value.map((e) => [e.id, e]))
  const w = createWorkout({ plan, day, exercisesById, workouts: finished.value })
  await saveWorkout(w)
  router.push({ name: 'training', params: { id: w.id } })
}

async function startEmpty() {
  const w = createWorkout({ workouts: finished.value })
  await saveWorkout(w)
  router.push({ name: 'training', params: { id: w.id } })
}
</script>

<template>
  <section class="max-w-2xl">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Hey {{ greeting }}</h1>
      <RouterLink :to="{ name: 'instellingen' }" class="md:hidden text-xl" aria-label="Instellingen">⚙️</RouterLink>
    </div>

    <RouterLink
      v-if="active"
      :to="{ name: 'training', params: { id: active.id } }"
      class="mt-4 block rounded-xl border border-orange-700 bg-orange-950/40 p-4"
    >
      <span class="block text-sm text-orange-300">Training bezig</span>
      <span class="block text-lg font-semibold">{{ active.dayName }}</span>
      <span class="mt-1 block text-sm text-zinc-400">Gestart op {{ formatDate(active.startedAt, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }}. Tik om verder te gaan.</span>
    </RouterLink>

    <template v-else>
      <h2 class="mt-6 text-lg font-semibold">Wat ga je doen?</h2>

      <p v-if="!sortedPlans.length" class="mt-3 rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-400">
        Je hebt nog geen schema's.
        <RouterLink :to="{ name: 'schema-nieuw' }" class="text-orange-400 underline">Maak een schema</RouterLink>
        of start gewoon een lege training.
      </p>

      <div v-for="p in sortedPlans" :key="p.id" class="mt-3 rounded-xl border border-zinc-800 bg-zinc-900 p-3">
        <div class="font-medium">{{ p.name }}</div>
        <ul class="mt-2 space-y-2">
          <li v-for="d in p.days" :key="d.id">
            <button
              type="button"
              class="flex w-full items-center justify-between gap-3 rounded-lg bg-zinc-950 px-3 py-3 text-left hover:bg-zinc-800"
              @click="start(p, d)"
            >
              <span>
                <span class="block font-medium">{{ d.name }}</span>
                <span class="block text-xs text-zinc-500">
                  {{ d.exercises.length }} oefeningen ·
                  {{ lastDone[d.id] ? `laatst op ${formatDate(lastDone[d.id], { day: 'numeric', month: 'short' })}` : 'nog niet gedaan' }}
                </span>
              </span>
              <span class="chip bg-orange-600 text-white">Start</span>
            </button>
          </li>
        </ul>
      </div>

      <button type="button" class="btn btn-secondary mt-3 w-full" @click="startEmpty">Lege training starten</button>
    </template>

    <template v-if="recent.length">
      <h2 class="mt-8 text-lg font-semibold">Laatste trainingen</h2>
      <ul class="mt-2 space-y-2">
        <li v-for="w in recent" :key="w.id">
          <RouterLink
            :to="{ name: 'geschiedenis-detail', params: { id: w.id } }"
            class="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 p-3 hover:border-zinc-600"
          >
            <span class="font-medium">{{ w.dayName }}</span>
            <span class="text-sm text-zinc-500">{{ formatDate(w.startedAt, { weekday: 'short', day: 'numeric', month: 'short' }) }}</span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </section>
</template>
