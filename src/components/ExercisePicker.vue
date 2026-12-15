<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { db } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { MUSCLES, EQUIPMENT, TYPES } from '../labels.js'
import { prepare, searchPrepared } from '../search.js'

const emit = defineEmits(['pick', 'close'])

const { data: all } = useLiveQuery(() => db.exercises.toArray(), [])
const query = ref('')
const muscle = ref('')
const input = ref(null)

const prepared = computed(() => prepare(all.value.filter((e) => !e.archived)))
const results = computed(() =>
  searchPrepared(prepared.value, query.value)
    .filter(({ e }) => !muscle.value || e.primary.includes(muscle.value))
    .slice(0, 50),
)

function onKey(ev) {
  if (ev.key === 'Escape') emit('close')
}
onMounted(() => {
  document.addEventListener('keydown', onKey)
  input.value?.focus()
})
onUnmounted(() => document.removeEventListener('keydown', onKey))
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center"
    role="dialog"
    aria-modal="true"
    aria-label="Oefening kiezen"
    @click.self="emit('close')"
  >
    <div class="flex max-h-[85dvh] w-full max-w-xl flex-col rounded-t-2xl border border-zinc-800 bg-zinc-950 sm:rounded-2xl">
      <div class="space-y-2 border-b border-zinc-800 p-3">
        <div class="flex items-center justify-between">
          <h2 class="font-semibold">Oefening kiezen</h2>
          <button type="button" class="btn btn-secondary !px-3 !py-1" @click="emit('close')">Sluiten</button>
        </div>
        <input ref="input" v-model="query" type="search" class="input" placeholder="Zoek (bv. pompen, squat)" aria-label="Zoeken" />
        <select v-model="muscle" class="input" aria-label="Spiergroep">
          <option value="">Alle spieren</option>
          <option v-for="(label, key) in MUSCLES" :key="key" :value="key">{{ label }}</option>
        </select>
      </div>
      <ul class="overflow-y-auto p-2">
        <li v-for="{ e, via } in results" :key="e.id">
          <button type="button" class="w-full rounded-lg p-2 text-left hover:bg-zinc-900" @click="emit('pick', e)">
            <span class="block text-sm font-medium">{{ e.name }}</span>
            <span v-if="via" class="block text-xs text-orange-400">Gevonden als: {{ via }}</span>
            <span class="block text-xs text-zinc-500">
              {{ TYPES[e.type] }} · {{ EQUIPMENT[e.equipment] ?? e.equipment }} · {{ e.primary.map((m) => MUSCLES[m] ?? m).join(', ') }}
            </span>
          </button>
        </li>
        <li v-if="!results.length" class="p-3 text-sm text-zinc-400">Geen oefeningen gevonden.</li>
      </ul>
    </div>
  </div>
</template>
