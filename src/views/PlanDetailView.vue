<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db, deletePlan, duplicatePlan } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { MUSCLES } from '../labels.js'
import { formatTarget } from '../format.js'

const route = useRoute()
const router = useRouter()
const { data: plan, loaded } = useLiveQuery(() => db.plans.get(route.params.id), null)
const { data: exercises } = useLiveQuery(() => db.exercises.toArray(), [])
const byId = computed(() => Object.fromEntries(exercises.value.map((e) => [e.id, e])))

// Spieren die een dag hoofdzakelijk traint
const dayMuscles = (day) => [...new Set(day.exercises.flatMap((x) => byId.value[x.exerciseId]?.primary ?? []))]

async function remove() {
  if (confirm(`Schema "${plan.value.name}" verwijderen?`)) {
    await deletePlan(plan.value.id)
    router.push({ name: 'schemas' })
  }
}
async function copy() {
  const id = await duplicatePlan(plan.value.id)
  if (id) router.push({ name: 'schema', params: { id } })
}
</script>

<template>
  <section class="max-w-2xl">
    <RouterLink :to="{ name: 'schemas' }" class="text-sm text-zinc-400 hover:text-zinc-200">← Alle schema's</RouterLink>

    <p v-if="loaded && !plan" class="mt-6 text-zinc-400">Dit schema bestaat niet (meer).</p>

    <template v-if="plan">
      <h1 class="mt-3 text-2xl font-bold">{{ plan.name }}</h1>
      <p v-if="plan.description" class="mt-1 text-zinc-400">{{ plan.description }}</p>

      <div class="mt-4 space-y-4">
        <article v-for="day in plan.days" :key="day.id" class="rounded-xl border border-zinc-800 bg-zinc-900 p-3">
          <h2 class="font-semibold">{{ day.name }}</h2>
          <div class="mt-1 flex flex-wrap gap-1">
            <span v-for="m in dayMuscles(day)" :key="m" class="chip bg-orange-900/50 text-orange-300">{{ MUSCLES[m] ?? m }}</span>
          </div>
          <ol class="mt-3 space-y-2 text-sm">
            <li v-for="x in day.exercises" :key="x.id" class="flex items-start justify-between gap-3">
              <span>
                <RouterLink
                  v-if="byId[x.exerciseId]"
                  :to="{ name: 'oefening', params: { id: x.exerciseId } }"
                  class="hover:text-orange-400"
                >
                  {{ byId[x.exerciseId].name }}
                </RouterLink>
                <span v-else class="text-zinc-500">Onbekende oefening</span>
                <span v-if="x.notes" class="block text-xs text-zinc-500">{{ x.notes }}</span>
              </span>
              <span class="shrink-0 text-zinc-300">{{ formatTarget(x, byId[x.exerciseId]) }}</span>
            </li>
          </ol>
        </article>
      </div>

      <div class="mt-6 flex flex-wrap gap-2">
        <RouterLink :to="{ name: 'schema-bewerken', params: { id: plan.id } }" class="btn btn-primary">Bewerken</RouterLink>
        <button class="btn btn-secondary" @click="copy">Dupliceren</button>
        <button class="btn btn-secondary" @click="remove">Verwijderen</button>
      </div>
    </template>
  </section>
</template>
