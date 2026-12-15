<script setup>
import { reactive, ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db, savePlan, uuid } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import ExercisePicker from '../components/ExercisePicker.vue'

const route = useRoute()
const router = useRouter()
const editingId = route.params.id ?? null

const newDay = (name) => ({ id: uuid(), name, exercises: [] })
const form = reactive({ id: editingId, name: '', description: '', days: editingId ? [] : [newDay('Dag 1')] })

const loading = ref(!!editingId)
const notFound = ref(false)
const errors = ref([])
const saving = ref(false)
const pickerDay = ref(null) // index van de dag waarvoor een oefening gekozen wordt

const { data: exercises } = useLiveQuery(() => db.exercises.toArray(), [])
const byId = computed(() => Object.fromEntries(exercises.value.map((e) => [e.id, e])))

onMounted(async () => {
  if (!editingId) return
  const plan = await db.plans.get(editingId)
  if (!plan) notFound.value = true
  else Object.assign(form, JSON.parse(JSON.stringify({ name: plan.name, description: plan.description, days: plan.days })))
  loading.value = false
})

function move(list, i, dir) {
  const j = i + dir
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
}

function removeDay(i) {
  const d = form.days[i]
  if (d.exercises.length && !confirm(`Dag "${d.name || i + 1}" met ${d.exercises.length} oefeningen verwijderen?`)) return
  form.days.splice(i, 1)
}

function addExercise(ex) {
  const time = ex.measure === 'time'
  form.days[pickerDay.value].exercises.push({
    id: uuid(),
    exerciseId: ex.id,
    targetSets: 3,
    targetMin: time ? 20 : 8,
    targetMax: time ? 30 : 12,
    notes: '',
  })
  pickerDay.value = null
}

const unit = (x) => (byId.value[x.exerciseId]?.measure === 'time' ? 'sec' : 'reps')
const isInt = (v) => Number.isInteger(Number(v)) && String(v).trim() !== ''

function validate() {
  const out = []
  if (!form.name.trim()) out.push('Geef het schema een naam.')
  if (!form.days.length) out.push('Voeg minstens één dag toe.')
  form.days.forEach((d, i) => {
    const label = d.name.trim() || `dag ${i + 1}`
    if (!d.name.trim()) out.push(`Geef dag ${i + 1} een naam.`)
    if (!d.exercises.length) out.push(`"${label}" heeft nog geen oefeningen.`)
    d.exercises.forEach((x) => {
      const n = byId.value[x.exerciseId]?.name ?? 'Oefening'
      const max = x.targetMax === '' || x.targetMax == null ? x.targetMin : x.targetMax
      if (!isInt(x.targetSets) || x.targetSets < 1 || x.targetSets > 20) out.push(`${n} (${label}): sets moet tussen 1 en 20 liggen.`)
      else if (!isInt(x.targetMin) || x.targetMin < 1) out.push(`${n} (${label}): vul een geldig minimum in.`)
      else if (!isInt(max) || max < x.targetMin) out.push(`${n} (${label}): het maximum mag niet lager zijn dan het minimum.`)
    })
  })
  return out
}

async function submit() {
  errors.value = validate()
  if (errors.value.length) return
  saving.value = true
  const id = await savePlan(form)
  router.push({ name: 'schema', params: { id } })
}

const title = computed(() => (editingId ? 'Schema bewerken' : 'Nieuw schema'))
const backTo = computed(() => (editingId ? { name: 'schema', params: { id: editingId } } : { name: 'schemas' }))
</script>

<template>
  <section class="max-w-2xl">
    <RouterLink :to="backTo" class="text-sm text-zinc-400 hover:text-zinc-200">← Annuleren</RouterLink>
    <h1 class="mt-3 text-2xl font-bold">{{ title }}</h1>

    <p v-if="loading" class="mt-6 text-zinc-400">Laden…</p>
    <p v-else-if="notFound" class="mt-6 text-zinc-400">Dit schema bestaat niet (meer).</p>

    <form v-else class="mt-5 space-y-5" @submit.prevent="submit">
      <div>
        <label class="label" for="name">Naam van het schema</label>
        <input id="name" v-model="form.name" class="input" placeholder="Bv. Push Pull Legs" />
      </div>
      <div>
        <label class="label" for="desc">Omschrijving (optioneel)</label>
        <input id="desc" v-model="form.description" class="input" />
      </div>

      <div class="space-y-4">
        <article v-for="(day, di) in form.days" :key="day.id" class="rounded-xl border border-zinc-800 bg-zinc-900 p-3" data-testid="day">
          <div class="flex items-center gap-2">
            <input v-model="day.name" class="input" :aria-label="`Naam van dag ${di + 1}`" placeholder="Bv. Push" />
            <button type="button" class="btn btn-secondary !px-3" :disabled="di === 0" aria-label="Dag omhoog" @click="move(form.days, di, -1)">↑</button>
            <button type="button" class="btn btn-secondary !px-3" :disabled="di === form.days.length - 1" aria-label="Dag omlaag" @click="move(form.days, di, 1)">↓</button>
            <button type="button" class="btn btn-secondary !px-3" aria-label="Dag verwijderen" @click="removeDay(di)">✕</button>
          </div>

          <ul class="mt-3 space-y-3">
            <li v-for="(x, xi) in day.exercises" :key="x.id" class="rounded-lg bg-zinc-950 p-2" data-testid="entry">
              <div class="flex items-start justify-between gap-2">
                <span class="text-sm font-medium">{{ byId[x.exerciseId]?.name ?? 'Onbekende oefening' }}</span>
                <span class="flex shrink-0 gap-1">
                  <button type="button" class="btn btn-secondary !px-2 !py-0.5" :disabled="xi === 0" aria-label="Oefening omhoog" @click="move(day.exercises, xi, -1)">↑</button>
                  <button type="button" class="btn btn-secondary !px-2 !py-0.5" :disabled="xi === day.exercises.length - 1" aria-label="Oefening omlaag" @click="move(day.exercises, xi, 1)">↓</button>
                  <button type="button" class="btn btn-secondary !px-2 !py-0.5" aria-label="Oefening verwijderen" @click="day.exercises.splice(xi, 1)">✕</button>
                </span>
              </div>
              <div class="mt-2 grid grid-cols-3 gap-2">
                <label class="text-xs text-zinc-400">Sets
                  <input v-model.number="x.targetSets" type="number" inputmode="numeric" min="1" max="20" class="input mt-1" data-field="sets" />
                </label>
                <label class="text-xs text-zinc-400">Min {{ unit(x) }}
                  <input v-model.number="x.targetMin" type="number" inputmode="numeric" min="1" class="input mt-1" data-field="min" />
                </label>
                <label class="text-xs text-zinc-400">Max {{ unit(x) }}
                  <input v-model.number="x.targetMax" type="number" inputmode="numeric" min="1" class="input mt-1" data-field="max" />
                </label>
              </div>
              <input v-model="x.notes" class="input mt-2" placeholder="Notitie (optioneel)" :aria-label="`Notitie bij ${byId[x.exerciseId]?.name ?? 'oefening'}`" />
            </li>
          </ul>

          <button type="button" class="btn btn-secondary mt-3 w-full" @click="pickerDay = di">+ Oefening toevoegen</button>
        </article>

        <button type="button" class="btn btn-secondary w-full" @click="form.days.push(newDay(`Dag ${form.days.length + 1}`))">+ Dag toevoegen</button>
      </div>

      <ul v-if="errors.length" class="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300" role="alert">
        <li v-for="e in errors" :key="e">{{ e }}</li>
      </ul>

      <div class="flex gap-2">
        <button type="submit" class="btn btn-primary" :disabled="saving">Opslaan</button>
        <RouterLink :to="backTo" class="btn btn-secondary">Annuleren</RouterLink>
      </div>
    </form>

    <ExercisePicker v-if="pickerDay !== null" @pick="addExercise" @close="pickerDay = null" />
  </section>
</template>
