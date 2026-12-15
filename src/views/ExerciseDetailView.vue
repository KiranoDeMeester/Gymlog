<script setup>
import { useRoute } from 'vue-router'
import { db, setArchived, resetToOriginal } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { MUSCLES, EQUIPMENT, TYPES, MEASURES } from '../labels.js'

const route = useRoute()
const { data: ex, loaded } = useLiveQuery(() => db.exercises.get(route.params.id), null)

async function reset() {
  if (confirm('Deze oefening terugzetten naar het origineel? Je aanpassingen gaan verloren.')) {
    await resetToOriginal(route.params.id)
  }
}
</script>

<template>
  <section class="max-w-2xl">
    <RouterLink :to="{ name: 'oefeningen' }" class="text-sm text-zinc-400 hover:text-zinc-200">← Alle oefeningen</RouterLink>

    <p v-if="loaded && !ex" class="mt-6 text-zinc-400">Deze oefening bestaat niet (meer).</p>

    <template v-if="ex">
      <h1 class="mt-3 text-2xl font-bold">{{ ex.name }}</h1>
      <p v-if="ex.archived" class="mt-1 text-sm text-zinc-500">Deze oefening is verborgen.</p>

      <div class="mt-3 flex flex-wrap gap-1">
        <span class="chip bg-zinc-800 text-zinc-200">{{ TYPES[ex.type] }}</span>
        <span class="chip bg-zinc-800 text-zinc-200">{{ EQUIPMENT[ex.equipment] ?? ex.equipment }}</span>
        <span class="chip bg-zinc-800 text-zinc-200">{{ MEASURES[ex.measure] }}</span>
        <span v-if="ex.custom" class="chip bg-orange-900/50 text-orange-300">Eigen oefening</span>
        <span v-else-if="ex.modified" class="chip bg-orange-900/50 text-orange-300">Aangepast</span>
      </div>

      <dl class="mt-5 space-y-4 text-sm">
        <div v-if="ex.aliases.length">
          <dt class="text-zinc-400">Ook bekend als</dt>
          <dd class="mt-1">{{ ex.aliases.join(', ') }}</dd>
        </div>
        <div>
          <dt class="text-zinc-400">Hoofdspieren</dt>
          <dd class="mt-1 flex flex-wrap gap-1">
            <span v-for="m in ex.primary" :key="m" class="chip bg-orange-900/50 text-orange-300">{{ MUSCLES[m] ?? m }}</span>
          </dd>
        </div>
        <div v-if="ex.secondary.length">
          <dt class="text-zinc-400">Secundaire spieren</dt>
          <dd class="mt-1 flex flex-wrap gap-1">
            <span v-for="m in ex.secondary" :key="m" class="chip bg-zinc-800 text-zinc-300">{{ MUSCLES[m] ?? m }}</span>
          </dd>
        </div>
        <div v-if="ex.instructions.length">
          <dt class="text-zinc-400">Uitleg</dt>
          <dd>
            <ol class="mt-1 list-decimal space-y-1 pl-5">
              <li v-for="(step, i) in ex.instructions" :key="i">{{ step }}</li>
            </ol>
          </dd>
        </div>
        <div v-if="ex.notes">
          <dt class="text-zinc-400">Notities</dt>
          <dd class="mt-1 whitespace-pre-line">{{ ex.notes }}</dd>
        </div>
      </dl>

      <div class="mt-6 flex flex-wrap gap-2">
        <RouterLink :to="{ name: 'oefening-bewerken', params: { id: ex.id } }" class="btn btn-primary">Bewerken</RouterLink>
        <button class="btn btn-secondary" @click="setArchived(ex.id, !ex.archived)">
          {{ ex.archived ? 'Weer tonen' : 'Verbergen' }}
        </button>
        <button v-if="!ex.custom && ex.modified" class="btn btn-secondary" @click="reset">Terug naar origineel</button>
      </div>
    </template>
  </section>
</template>
