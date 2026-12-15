<script setup>
import { ref, computed, watch } from 'vue'
import { db, seedState } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { MUSCLES, EQUIPMENT, TYPES } from '../labels.js'
import { prepare, searchPrepared } from '../search.js'

const { data: all, loaded } = useLiveQuery(() => db.exercises.toArray(), [])

const query = ref('')
const type = ref('')
const muscle = ref('')
const equipment = ref('')
const showArchived = ref(false)
const PAGE = 60
const limit = ref(PAGE)

watch([query, type, muscle, equipment, showArchived], () => (limit.value = PAGE))

const prepared = computed(() => prepare(all.value))

const results = computed(() => {
  let found = searchPrepared(prepared.value, query.value)
  found = found.filter(({ e }) => {
    if (!showArchived.value && e.archived) return false
    if (type.value && e.type !== type.value) return false
    if (equipment.value && e.equipment !== equipment.value) return false
    if (muscle.value && !e.primary.includes(muscle.value) && !e.secondary.includes(muscle.value)) return false
    return true
  })
  if (muscle.value) {
    // oefeningen waar de gekozen spier de hoofdspier is, komen eerst
    found = [...found].sort((a, b) => {
      const pa = a.e.primary.includes(muscle.value) ? 0 : 1
      const pb = b.e.primary.includes(muscle.value) ? 0 : 1
      return a.score - b.score || pa - pb || a.e.name.localeCompare(b.e.name)
    })
  }
  return found
})

const visible = computed(() => results.value.slice(0, limit.value))
const loading = computed(() => !loaded.value || (all.value.length === 0 && !seedState.done))
const newLink = computed(() => ({ name: 'oefening-nieuw', query: query.value.trim() ? { naam: query.value.trim() } : {} }))
const typeColor = { calisthenics: 'bg-emerald-900/60 text-emerald-300', bodybuilding: 'bg-sky-900/60 text-sky-300' }
</script>

<template>
  <section class="max-w-3xl">
    <div class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Oefeningen</h1>
      <RouterLink :to="{ name: 'oefening-nieuw' }" class="btn btn-primary">+ Nieuw</RouterLink>
    </div>

    <input
      v-model="query"
      type="search"
      class="input mt-4"
      placeholder="Zoek (bv. pompen, squat)"
      aria-label="Zoeken"
    />

    <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      <select v-model="type" class="input" aria-label="Type">
        <option value="">Alle types</option>
        <option v-for="(label, key) in TYPES" :key="key" :value="key">{{ label }}</option>
      </select>
      <select v-model="muscle" class="input" aria-label="Spiergroep">
        <option value="">Alle spieren</option>
        <option v-for="(label, key) in MUSCLES" :key="key" :value="key">{{ label }}</option>
      </select>
      <select v-model="equipment" class="input" aria-label="Materiaal">
        <option value="">Al het materiaal</option>
        <option v-for="(label, key) in EQUIPMENT" :key="key" :value="key">{{ label }}</option>
      </select>
    </div>

    <label class="mt-3 flex items-center gap-2 text-sm text-zinc-400">
      <input v-model="showArchived" type="checkbox" class="accent-orange-500" />
      Verborgen oefeningen tonen
    </label>

    <p v-if="loading" class="mt-6 text-zinc-400">Oefeningen worden ingeladen…</p>
    <p v-else-if="seedState.error" class="mt-6 text-red-400">Er ging iets mis bij het inladen: {{ seedState.error }}</p>

    <template v-else>
      <p class="mt-4 text-sm text-zinc-500" data-testid="count">{{ results.length }} oefeningen</p>

      <ul class="mt-2 space-y-2">
        <li v-for="{ e, via } in visible" :key="e.id">
          <RouterLink
            :to="{ name: 'oefening', params: { id: e.id } }"
            class="block rounded-xl border border-zinc-800 bg-zinc-900 p-3 hover:border-zinc-600"
            :class="{ 'opacity-50': e.archived }"
          >
            <div class="flex items-start justify-between gap-2">
              <span class="font-medium">{{ e.name }}</span>
              <span class="chip shrink-0" :class="typeColor[e.type]">{{ TYPES[e.type] }}</span>
            </div>
            <p v-if="via" class="mt-0.5 text-xs text-orange-400">Gevonden als: {{ via }}</p>
            <div class="mt-2 flex flex-wrap gap-1">
              <span class="chip bg-zinc-800 text-zinc-300">{{ EQUIPMENT[e.equipment] ?? e.equipment }}</span>
              <span v-for="m in e.primary" :key="'p' + m" class="chip bg-orange-900/50 text-orange-300">{{ MUSCLES[m] ?? m }}</span>
              <span v-for="m in e.secondary" :key="'s' + m" class="chip bg-zinc-800 text-zinc-400">{{ MUSCLES[m] ?? m }}</span>
              <span v-if="e.archived" class="chip bg-zinc-800 text-zinc-400">verborgen</span>
            </div>
          </RouterLink>
        </li>
      </ul>

      <div v-if="!results.length" class="mt-6 rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-400">
        Geen oefeningen gevonden.
        <RouterLink :to="newLink" class="text-orange-400 underline">Maak een nieuwe oefening</RouterLink>
        {{ query.trim() ? `met de naam "${query.trim()}"` : '' }}.
      </div>

      <button v-if="results.length > limit" class="btn btn-secondary mt-4 w-full" @click="limit += PAGE">
        Toon meer ({{ results.length - limit }} resterend)
      </button>
    </template>
  </section>
</template>
