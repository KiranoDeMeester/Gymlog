<script setup>
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db, saveWorkout, deleteWorkout } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { workoutSummary } from '../workout.js'
import { historyFor, detectPRs } from '../records.js'
import { formatSet, formatDate, formatDuration } from '../format.js'

const route = useRoute()
const router = useRouter()
const id = route.params.id

const { data: workouts, loaded } = useLiveQuery(() => db.workouts.toArray(), [])
const { data: exercises } = useLiveQuery(() => db.exercises.toArray(), [])
const error = ref('')

const workout = computed(() => workouts.value.find((w) => w.id === id) ?? null)
const summary = computed(() => (workout.value ? workoutSummary(workout.value) : null))
const justFinished = route.query.klaar === '1'

// Per oefening: welke records zijn in deze training gebroken?
const prsByEntry = computed(() => {
  const out = {}
  if (!workout.value) return out
  const finished = workouts.value.filter((w) => w.endedAt)
  for (const e of workout.value.exercises) {
    const ex = exercises.value.find((x) => x.id === e.exerciseId) ?? { id: e.exerciseId, type: e.type, measure: e.measure }
    out[e.id] = detectPRs(historyFor(finished, e.exerciseId), id, ex)
  }
  return out
})
const totalPRs = computed(() => Object.values(prsByEntry.value).reduce((n, l) => n + l.length, 0))

async function remove() {
  if (!confirm('Deze training verwijderen? Dit kan niet ongedaan gemaakt worden.')) return
  await deleteWorkout(id)
  router.replace({ name: 'geschiedenis' })
}

async function reopen() {
  error.value = ''
  if (workouts.value.some((w) => !w.endedAt)) {
    error.value = 'Er is al een training bezig. Rond die eerst af of verwerp ze.'
    return
  }
  await saveWorkout({ ...workout.value, endedAt: null })
  router.replace({ name: 'training', params: { id } })
}
</script>

<template>
  <section class="max-w-2xl">
    <RouterLink :to="{ name: 'geschiedenis' }" class="text-sm text-zinc-400 hover:text-zinc-200">← Geschiedenis</RouterLink>

    <p v-if="loaded && !workout" class="mt-4 text-zinc-400">Deze training bestaat niet (meer).</p>

    <template v-if="workout">
      <p v-if="justFinished" class="mt-3 rounded-lg border border-emerald-800 bg-emerald-950/40 p-3 text-sm text-emerald-200" data-testid="done-banner">
        Training afgerond, goed bezig!
      </p>

      <h1 class="mt-3 text-2xl font-bold">{{ workout.dayName }}</h1>
      <p class="text-sm text-zinc-400">
        {{ workout.planName ? workout.planName + ' · ' : '' }}{{ formatDate(workout.startedAt, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }}
      </p>

      <dl class="mt-4 grid grid-cols-4 gap-2 text-center">
        <div class="rounded-lg bg-zinc-900 p-2"><dt class="text-xs text-zinc-500">Oefeningen</dt><dd class="font-semibold">{{ summary.exercises }}</dd></div>
        <div class="rounded-lg bg-zinc-900 p-2"><dt class="text-xs text-zinc-500">Sets</dt><dd class="font-semibold">{{ summary.sets }}</dd></div>
        <div class="rounded-lg bg-zinc-900 p-2"><dt class="text-xs text-zinc-500">Volume</dt><dd class="font-semibold">{{ summary.volume.toLocaleString('nl-BE') }}</dd></div>
        <div class="rounded-lg bg-zinc-900 p-2"><dt class="text-xs text-zinc-500">Duur</dt><dd class="font-semibold">{{ formatDuration(summary.minutes) || '-' }}</dd></div>
      </dl>

      <p v-if="totalPRs" class="mt-3 text-sm text-amber-300" data-testid="pr-count">🏆 {{ totalPRs }} nieuw{{ totalPRs > 1 ? 'e' : '' }} record{{ totalPRs > 1 ? 's' : '' }} in deze training</p>

      <div class="mt-4 space-y-3">
        <article v-for="e in workout.exercises" :key="e.id" class="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
          <div class="flex items-start justify-between gap-2">
            <RouterLink :to="{ name: 'oefening', params: { id: e.exerciseId } }" class="font-semibold hover:text-orange-400">{{ e.name }}</RouterLink>
            <span v-if="e.status === 'skipped'" class="chip bg-zinc-800 text-zinc-400">Overgeslagen</span>
          </div>
          <p v-if="e.replacesExerciseId" class="text-xs text-orange-400">Vervangt een geplande oefening</p>
          <ul v-if="e.sets.length" class="mt-2 space-y-1 text-sm">
            <li v-for="(s, i) in e.sets" :key="s.id" class="flex flex-wrap items-baseline gap-x-2">
              <span class="w-6 text-zinc-500">{{ s.isWarmup ? 'W' : e.sets.slice(0, i + 1).filter((x) => !x.isWarmup).length }}</span>
              <span :class="s.isWarmup ? 'text-zinc-500' : ''">{{ formatSet(s, e) }}</span>
              <span v-if="s.rpe" class="text-xs text-zinc-500">RPE {{ s.rpe }}</span>
              <span v-if="s.note" class="text-xs text-zinc-500">“{{ s.note }}”</span>
            </li>
          </ul>
          <ul v-if="prsByEntry[e.id]?.length" class="mt-2 flex flex-wrap gap-1" data-testid="prs">
            <li v-for="p in prsByEntry[e.id]" :key="p.label" class="chip bg-amber-900/50 text-amber-200">🏆 {{ p.label }}: {{ p.value }} {{ p.unit }}</li>
          </ul>
          <p v-if="e.notes" class="mt-2 text-xs text-zinc-400">{{ e.notes }}</p>
        </article>
      </div>

      <p v-if="workout.notes" class="mt-4 rounded-lg bg-zinc-900 p-3 text-sm text-zinc-300">{{ workout.notes }}</p>

      <p v-if="error" class="mt-4 text-sm text-red-400" role="alert">{{ error }}</p>
      <div class="mt-6 flex gap-2">
        <button type="button" class="btn btn-secondary" data-action="reopen" @click="reopen">Heropenen</button>
        <button type="button" class="btn btn-secondary !text-red-400" data-action="delete" @click="remove">Verwijderen</button>
      </div>
    </template>
  </section>
</template>
