<script setup>
import { computed } from 'vue'
import { db } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'

const { data: plans, loaded } = useLiveQuery(() => db.plans.toArray(), [])
const sorted = computed(() => [...plans.value].sort((a, b) => a.name.localeCompare(b.name)))
const count = (p) => p.days.reduce((n, d) => n + d.exercises.length, 0)
</script>

<template>
  <section class="max-w-3xl">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Schema's</h1>
      <RouterLink :to="{ name: 'schema-nieuw' }" class="btn btn-primary">+ Nieuw</RouterLink>
    </div>

    <p v-if="loaded && !sorted.length" class="mt-6 rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-400">
      Je hebt nog geen schema's. Maak er een met dagen (bv. Push, Pull, Legs) en kies per dag je oefeningen.
    </p>

    <ul class="mt-4 space-y-2">
      <li v-for="p in sorted" :key="p.id">
        <RouterLink
          :to="{ name: 'schema', params: { id: p.id } }"
          class="block rounded-xl border border-zinc-800 bg-zinc-900 p-3 hover:border-zinc-600"
        >
          <span class="font-medium">{{ p.name }}</span>
          <span class="mt-0.5 block text-xs text-zinc-500">
            {{ p.days.length }} {{ p.days.length === 1 ? 'dag' : 'dagen' }} · {{ count(p) }} oefeningen
          </span>
          <span v-if="p.description" class="mt-1 block text-sm text-zinc-400">{{ p.description }}</span>
          <span class="mt-2 flex flex-wrap gap-1">
            <span v-for="d in p.days" :key="d.id" class="chip bg-zinc-800 text-zinc-300">{{ d.name }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>
