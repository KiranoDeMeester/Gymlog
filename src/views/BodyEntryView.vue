<script setup>
import { computed, reactive, ref, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db, saveMeasurement, deleteMeasurement, saveMetric, measurementId } from '../db.js'
import { useLiveQuery } from '../composables/useLiveQuery.js'
import { GROUPS, CUSTOM_UNITS, allDefs, seriesOf, cleanValues, parseNum, validateValue, todayStr, isDateStr, fmt } from '../body.js'

const route = useRoute()
const router = useRouter()
const routeDate = route.params.date && route.params.date !== 'nieuw' ? route.params.date : null

const { data: entries } = useLiveQuery(() => db.measurements.toArray(), [])
const { data: customMetrics } = useLiveQuery(() => db.metrics.toArray(), [])

const date = ref(routeDate ?? todayStr())
const note = ref('')
const raw = reactive({}) // key -> tekst in het invulveld
const errors = reactive({})
const formError = ref('')
const original = ref(null) // de meting die je bewerkt
const ready = ref(false)

const defs = computed(() => allDefs(customMetrics.value))
const grouped = computed(() => GROUPS.map((g) => ({ ...g, defs: defs.value.filter((d) => d.group === g.id) })).filter((g) => g.defs.length || g.id === 'eigen'))

function load(e) {
  for (const k of Object.keys(raw)) delete raw[k]
  for (const [k, v] of Object.entries(e?.values ?? {})) raw[k] = v
  note.value = e?.note ?? ''
}

onMounted(async () => {
  if (routeDate) {
    original.value = (await db.measurements.get(measurementId(routeDate))) ?? null
    load(original.value)
  }
  ready.value = true
})

// Een andere datum kiezen waarvoor al een meting bestaat, laadt die meting.
watch(date, async (d) => {
  if (!ready.value || !isDateStr(d)) return
  const existing = await db.measurements.get(measurementId(d))
  if (existing) load(existing)
})

// Laatste bekende waarde, als hulp in het invulveld.
const lastValue = (key) => {
  const s = seriesOf(entries.value.filter((e) => e.date !== date.value), key)
  return s.length ? s[s.length - 1].value : null
}

async function save() {
  formError.value = ''
  for (const k of Object.keys(errors)) delete errors[k]
  if (!isDateStr(date.value) || date.value > todayStr()) {
    formError.value = 'Kies een datum tot en met vandaag.'
    return
  }
  const values = cleanValues(raw)
  let bad = false
  for (const d of allDefs(customMetrics.value, { includeArchived: true })) {
    if (raw[d.key] !== undefined && raw[d.key] !== '' && raw[d.key] !== null) {
      const err = validateValue(d, raw[d.key])
      if (err) {
        errors[d.key] = err
        bad = true
      }
    }
  }
  if (bad) return
  if (!Object.keys(values).length) {
    formError.value = 'Vul minstens één meting in.'
    return
  }
  await saveMeasurement({ date: date.value, values, note: note.value })
  // De datum van een bestaande meting aangepast? Dan verhuist ze, de oude datum verdwijnt.
  if (original.value && original.value.date !== date.value) await deleteMeasurement(original.value.id)
  router.replace({ name: 'lichaam' })
}

async function remove() {
  if (!original.value || !confirm(`De meting van ${original.value.date} verwijderen?`)) return
  await deleteMeasurement(original.value.id)
  router.replace({ name: 'lichaam' })
}

// ---- eigen metingen
const newName = ref('')
const newUnit = ref('cm')
const customError = ref('')
async function addCustom() {
  customError.value = ''
  const name = newName.value.trim()
  if (!name) {
    customError.value = 'Geef de meting een naam.'
    return
  }
  const taken = allDefs(customMetrics.value, { includeArchived: true }).some((d) => d.label.toLowerCase() === name.toLowerCase())
  if (taken) {
    customError.value = 'Die naam bestaat al.'
    return
  }
  await saveMetric({ name, unit: newUnit.value })
  newName.value = ''
}
async function hideCustom(d) {
  const m = customMetrics.value.find((x) => x.id === d.id)
  if (m && confirm(`"${d.label}" verbergen? Je oude waarden blijven bewaard en in de grafieken staan.`)) await saveMetric({ ...m, archived: true })
}
</script>

<template>
  <section class="max-w-xl pb-4">
    <RouterLink :to="{ name: 'lichaam' }" class="text-sm text-zinc-400 hover:text-zinc-200">← Lichaam</RouterLink>
    <h1 class="mt-2 text-2xl font-bold">{{ original ? 'Meting bewerken' : 'Nieuwe meting' }}</h1>
    <p class="mt-1 text-sm text-zinc-400">Vul alleen in wat je gemeten hebt. Een leeg veld wordt overgeslagen.</p>

    <form v-if="ready" class="mt-4" novalidate @submit.prevent="save">
      <label class="label" for="mdate">Datum</label>
      <input id="mdate" v-model="date" type="date" :max="todayStr()" class="input" data-testid="entry-date" />

      <fieldset v-for="g in grouped" :key="g.id" class="mt-5">
        <legend class="text-sm font-semibold uppercase tracking-wide text-zinc-500">{{ g.title }}</legend>
        <div v-if="g.defs.length" class="mt-2 grid grid-cols-2 gap-3">
          <div v-for="d in g.defs" :key="d.key">
            <label :for="`f-${d.key}`" class="text-xs text-zinc-400">
              {{ d.label }} <span class="text-zinc-600">({{ d.unit }})</span>
              <span v-if="d.hint" class="block text-[10px] text-zinc-600">{{ d.hint }}</span>
            </label>
            <input
              :id="`f-${d.key}`"
              v-model="raw[d.key]"
              type="number"
              inputmode="decimal"
              step="any"
              min="0"
              class="input mt-1"
              :class="{ '!border-red-500': errors[d.key] }"
              :placeholder="lastValue(d.key) !== null ? `vorige: ${fmt(lastValue(d.key))}` : ''"
              :data-field="d.key"
            />
            <p v-if="errors[d.key]" class="mt-1 text-xs text-red-400">{{ errors[d.key] }}</p>
            <button v-if="d.custom" type="button" class="mt-1 text-[11px] text-zinc-500 hover:text-zinc-300" @click="hideCustom(d)">verbergen</button>
          </div>
        </div>

        <div v-if="g.id === 'eigen'" class="mt-3 rounded-lg border border-dashed border-zinc-700 p-3">
          <p class="text-xs text-zinc-400">Eigen meting toevoegen, bv. huidplooi buik of pols.</p>
          <div class="mt-2 grid grid-cols-[1fr_5rem_auto] gap-2">
            <input v-model="newName" class="input" placeholder="Naam" aria-label="Naam van de eigen meting" data-testid="custom-name" @keydown.enter.prevent="addCustom" />
            <select v-model="newUnit" class="input !px-2" aria-label="Eenheid">
              <option v-for="u in CUSTOM_UNITS" :key="u" :value="u">{{ u }}</option>
            </select>
            <button type="button" class="btn btn-secondary" data-testid="custom-add" @click="addCustom">Toevoegen</button>
          </div>
          <p v-if="customError" class="mt-1 text-xs text-red-400">{{ customError }}</p>
        </div>
      </fieldset>

      <label class="label mt-5" for="mnote">Notitie</label>
      <input id="mnote" v-model="note" class="input" placeholder="bv. nuchter, na de training…" />

      <p v-if="formError" class="mt-4 text-sm text-red-400" role="alert">{{ formError }}</p>
      <div class="mt-5 flex items-center gap-3">
        <button type="submit" class="btn btn-primary" data-testid="entry-save">Opslaan</button>
        <RouterLink :to="{ name: 'lichaam' }" class="btn btn-secondary">Annuleren</RouterLink>
        <button v-if="original" type="button" class="ml-auto text-sm text-red-400" data-action="delete-entry" @click="remove">Verwijderen</button>
      </div>
    </form>
  </section>
</template>
