<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db, saveExercise } from '../db.js'
import { MUSCLES, EQUIPMENT, TYPES, MEASURES } from '../labels.js'
import { normalize } from '../search.js'

const route = useRoute()
const router = useRouter()
const editingId = route.params.id ?? null

const form = reactive({
  id: editingId,
  name: String(route.query.naam ?? ''),
  aliasesText: '',
  type: 'bodybuilding',
  measure: 'reps',
  primary: [],
  secondary: [],
  equipment: 'other',
  instructionsText: '',
  notes: '',
})

const loading = ref(!!editingId)
const notFound = ref(false)
const errors = ref([])
const saving = ref(false)

onMounted(async () => {
  if (!editingId) return
  const ex = await db.exercises.get(editingId)
  if (!ex) {
    notFound.value = true
  } else {
    Object.assign(form, {
      name: ex.name,
      aliasesText: ex.aliases.join('\n'),
      type: ex.type,
      measure: ex.measure,
      primary: [...ex.primary],
      secondary: [...ex.secondary],
      equipment: ex.equipment,
      instructionsText: ex.instructions.join('\n'),
      notes: ex.notes ?? '',
    })
  }
  loading.value = false
})

function toggle(list, other, key) {
  const i = form[list].indexOf(key)
  if (i >= 0) {
    form[list].splice(i, 1)
  } else {
    form[list].push(key)
    const j = form[other].indexOf(key)
    if (j >= 0) form[other].splice(j, 1) // een spier is hoofdspier of secundair, niet allebei
  }
}

const lines = (t) => t.split('\n').map((s) => s.trim()).filter(Boolean)

async function submit() {
  errors.value = []
  const name = form.name.trim()
  if (!name) errors.value.push('Geef de oefening een naam.')
  if (!form.primary.length) errors.value.push('Kies minstens één hoofdspier.')
  if (name) {
    const same = (await db.exercises.toArray()).find((e) => e.id !== form.id && normalize(e.name) === normalize(name))
    if (same) errors.value.push('Er bestaat al een oefening met deze naam.')
  }
  if (errors.value.length) return

  saving.value = true
  const id = await saveExercise({
    id: form.id,
    name,
    aliases: lines(form.aliasesText),
    type: form.type,
    measure: form.measure,
    primary: form.primary,
    secondary: form.secondary,
    equipment: form.equipment,
    instructions: lines(form.instructionsText),
    notes: form.notes,
  })
  router.push({ name: 'oefening', params: { id } })
}

const title = computed(() => (editingId ? 'Oefening bewerken' : 'Nieuwe oefening'))
const backTo = computed(() => (editingId ? { name: 'oefening', params: { id: editingId } } : { name: 'oefeningen' }))
</script>

<template>
  <section class="max-w-2xl">
    <RouterLink :to="backTo" class="text-sm text-zinc-400 hover:text-zinc-200">← Annuleren</RouterLink>
    <h1 class="mt-3 text-2xl font-bold">{{ title }}</h1>

    <p v-if="loading" class="mt-6 text-zinc-400">Laden…</p>
    <p v-else-if="notFound" class="mt-6 text-zinc-400">Deze oefening bestaat niet (meer).</p>

    <form v-else class="mt-5 space-y-5" @submit.prevent="submit">
      <div>
        <label class="label" for="name">Naam</label>
        <input id="name" v-model="form.name" class="input" placeholder="Bv. Bench Press" />
      </div>

      <div>
        <label class="label" for="aliases">Andere namen (één per regel)</label>
        <textarea id="aliases" v-model="form.aliasesText" rows="3" class="input" placeholder="bankdrukken&#10;borstpress"></textarea>
        <p class="mt-1 text-xs text-zinc-500">Je vindt de oefening ook als je op een van deze namen zoekt.</p>
      </div>

      <fieldset>
        <legend class="label">Type</legend>
        <div class="flex gap-4 text-sm">
          <label v-for="(label, key) in TYPES" :key="key" class="flex items-center gap-2">
            <input v-model="form.type" type="radio" name="type" :value="key" class="accent-orange-500" /> {{ label }}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend class="label">Wat meet je?</legend>
        <div class="flex gap-4 text-sm">
          <label v-for="(label, key) in MEASURES" :key="key" class="flex items-center gap-2">
            <input v-model="form.measure" type="radio" name="measure" :value="key" class="accent-orange-500" /> {{ label }}
          </label>
        </div>
        <p class="mt-1 text-xs text-zinc-500">Loggen op tijd (bv. plank) wordt later ondersteund. De keuze wordt al bewaard.</p>
      </fieldset>

      <div>
        <label class="label" for="equipment">Materiaal</label>
        <select id="equipment" v-model="form.equipment" class="input">
          <option v-for="(label, key) in EQUIPMENT" :key="key" :value="key">{{ label }}</option>
        </select>
      </div>

      <fieldset>
        <legend class="label">Hoofdspieren</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="(label, key) in MUSCLES"
            :key="key"
            type="button"
            class="chip border px-3 py-1"
            :class="form.primary.includes(key) ? 'border-orange-500 bg-orange-600 text-white' : 'border-zinc-700 text-zinc-300'"
            @click="toggle('primary', 'secondary', key)"
          >
            {{ label }}
          </button>
        </div>
      </fieldset>

      <fieldset>
        <legend class="label">Secundaire spieren (optioneel)</legend>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="(label, key) in MUSCLES"
            :key="key"
            type="button"
            class="chip border px-3 py-1"
            :class="form.secondary.includes(key) ? 'border-zinc-400 bg-zinc-700 text-white' : 'border-zinc-700 text-zinc-300'"
            @click="toggle('secondary', 'primary', key)"
          >
            {{ label }}
          </button>
        </div>
      </fieldset>

      <div>
        <label class="label" for="instructions">Uitleg (één stap per regel, optioneel)</label>
        <textarea id="instructions" v-model="form.instructionsText" rows="4" class="input"></textarea>
      </div>

      <div>
        <label class="label" for="notes">Notities (optioneel)</label>
        <textarea id="notes" v-model="form.notes" rows="2" class="input"></textarea>
      </div>

      <ul v-if="errors.length" class="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300" role="alert">
        <li v-for="e in errors" :key="e">{{ e }}</li>
      </ul>

      <div class="flex gap-2">
        <button type="submit" class="btn btn-primary" :disabled="saving">Opslaan</button>
        <RouterLink :to="backTo" class="btn btn-secondary">Annuleren</RouterLink>
      </div>
    </form>
  </section>
</template>
