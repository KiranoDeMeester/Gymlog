<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, reactive } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { db, saveWorkout, deleteWorkout } from '../db.js'
import { blankSet, buildEntry, replaceEntry, finishWorkout, openEntries, lastSession } from '../workout.js'
import { formatSet, formatTarget, formatDate } from '../format.js'
import ExercisePicker from '../components/ExercisePicker.vue'

const route = useRoute()
const router = useRouter()
const id = route.params.id

const workout = ref(null)
const missing = ref(false)
const finished = ref([]) // afgeronde trainingen, voor "vorige keer"
const picker = ref(null) // { mode: 'add' | 'replace', index }
const openSets = reactive({}) // set-id -> details open
const setErrors = reactive({})
const entryMenu = reactive({}) // entry-id -> acties open
const message = ref('')
const now = ref(Date.now())
let tick = null
let saveTimer = null
let leaving = false

onMounted(async () => {
  const w = await db.workouts.get(id)
  if (!w) {
    missing.value = true
    return
  }
  if (w.endedAt) return router.replace({ name: 'geschiedenis-detail', params: { id } })
  workout.value = w
  finished.value = (await db.workouts.toArray()).filter((x) => x.endedAt && x.id !== id)
  tick = setInterval(() => (now.value = Date.now()), 1000)
})

onBeforeUnmount(async () => {
  clearInterval(tick)
  clearTimeout(saveTimer)
  if (workout.value && !leaving) await persist()
})

// Lege invulvelden ('') worden null, en alles wordt een getal.
function clean(w) {
  const copy = JSON.parse(JSON.stringify(w))
  const n = (v) => (v === '' || v === null || v === undefined || Number.isNaN(Number(v)) ? null : Number(v))
  for (const e of copy.exercises) {
    for (const s of e.sets) {
      s.weightKg = n(s.weightKg)
      s.reps = n(s.reps)
      s.seconds = n(s.seconds)
      s.rpe = n(s.rpe)
    }
  }
  return copy
}

async function persist() {
  if (workout.value) await saveWorkout(clean(workout.value))
}

// Alles wordt automatisch bewaard, een halve seconde nadat je gestopt bent met typen.
watch(
  workout,
  () => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(persist, 500)
  },
  { deep: true },
)

const elapsed = computed(() => {
  if (!workout.value) return ''
  const s = Math.max(0, Math.floor((now.value - new Date(workout.value.startedAt)) / 1000))
  const h = Math.floor(s / 3600)
  const m = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0')
  const sec = String(s % 60).padStart(2, '0')
  return h ? `${h}:${m}:${sec}` : `${m}:${sec}`
})

const doneCount = computed(() => (workout.value ? workout.value.exercises.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0) : 0))

// De vorige keer per oefening. Wordt opnieuw berekend als de lijst oefeningen of de geschiedenis verandert.
const prevByExercise = computed(() => {
  const m = {}
  for (const e of workout.value?.exercises ?? []) {
    if (!(e.exerciseId in m)) m[e.exerciseId] = lastSession(finished.value, e.exerciseId)
  }
  return m
})
const prev = (entry) => prevByExercise.value[entry.exerciseId] ?? null

const hasValue = (s, entry) => (entry.measure === 'time' ? Number(s.seconds) > 0 : Number(s.reps) > 0)

function toggleDone(entry, s) {
  if (!s.done && !hasValue(s, entry)) {
    setErrors[s.id] = true
    return
  }
  setErrors[s.id] = false
  s.done = !s.done
  message.value = ''
}

function addSet(entry) {
  const last = entry.sets[entry.sets.length - 1]
  entry.sets.push(blankSet({ weightKg: last?.weightKg ?? null, reps: entry.measure === 'reps' ? (last?.reps ?? null) : null, seconds: entry.measure === 'time' ? (last?.seconds ?? null) : null }))
}

function removeSet(entry, si) {
  entry.sets.splice(si, 1)
}

function move(i, dir) {
  const list = workout.value.exercises
  const j = i + dir
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
}

function removeEntry(i) {
  const e = workout.value.exercises[i]
  if (e.sets.some((s) => s.done) && !confirm(`${e.name} verwijderen? Je afgevinkte sets gaan verloren.`)) return
  workout.value.exercises.splice(i, 1)
}

function onPick(ex) {
  const p = picker.value
  picker.value = null
  if (p.mode === 'add') workout.value.exercises.push(buildEntry(ex, { workouts: finished.value }))
  else workout.value.exercises[p.index] = replaceEntry(workout.value.exercises[p.index], ex, finished.value)
}

const unitLabel = (entry) => (entry.measure === 'time' ? 'Sec' : 'Reps')
const weightLabel = (entry) => (entry.type === 'calisthenics' ? '+Kg' : 'Kg')

async function finish() {
  message.value = ''
  if (doneCount.value === 0) {
    message.value = 'Vink eerst minstens één set af, of verwerp de training.'
    return
  }
  const open = openEntries(workout.value)
  if (open.length && !confirm(`${open.length} oefening${open.length > 1 ? 'en' : ''} zonder afgevinkte sets worden als overgeslagen bewaard. Training afronden?`)) return
  leaving = true
  clearTimeout(saveTimer)
  await saveWorkout(finishWorkout(clean(workout.value)))
  router.replace({ name: 'geschiedenis-detail', params: { id }, query: { klaar: '1' } })
}

async function discard() {
  if (!confirm('Deze training verwerpen? Alles wat je ingevuld hebt, gaat verloren.')) return
  leaving = true
  clearTimeout(saveTimer)
  await deleteWorkout(id)
  router.replace({ name: 'start' })
}
</script>

<template>
  <section class="max-w-2xl pb-4">
    <p v-if="missing" class="text-zinc-400">Deze training bestaat niet (meer).</p>

    <template v-if="workout">
      <div class="sticky top-0 z-10 -mx-4 mb-4 flex items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8">
        <div>
          <h1 class="text-lg font-bold leading-tight">{{ workout.dayName }}</h1>
          <p class="text-xs text-zinc-400"><span data-testid="elapsed">{{ elapsed }}</span> · {{ doneCount }} sets gedaan</p>
        </div>
        <button type="button" class="btn btn-primary" data-testid="finish" @click="finish">Afronden</button>
      </div>

      <p v-if="message" class="mb-3 rounded-lg border border-orange-800 bg-orange-950/40 p-3 text-sm text-orange-200" role="alert">{{ message }}</p>

      <p v-if="!workout.exercises.length" class="rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-400">
        Nog geen oefeningen. Voeg er een toe om te beginnen.
      </p>

      <div class="space-y-4">
        <article
          v-for="(entry, ei) in workout.exercises"
          :key="entry.id"
          class="rounded-xl border border-zinc-800 bg-zinc-900 p-3"
          data-testid="entry"
        >
          <!-- Overgeslagen oefening: ingeklapt, met de kans om er later op terug te komen -->
          <div v-if="entry.status === 'skipped'" class="flex items-center justify-between gap-2">
            <div>
              <span class="font-medium text-zinc-400">{{ entry.name }}</span>
              <span class="block text-xs text-zinc-500">Overgeslagen</span>
            </div>
            <button type="button" class="btn btn-secondary" @click="entry.status = 'pending'">Alsnog doen</button>
          </div>

          <template v-else>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h2 class="font-semibold leading-tight">{{ entry.name }}</h2>
                <p v-if="entry.replacesExerciseId" class="text-xs text-orange-400">Vervangt een geplande oefening</p>
                <p v-if="entry.target" class="mt-0.5 text-xs text-zinc-400">Doel: {{ formatTarget({ targetSets: entry.target.sets, targetMin: entry.target.min, targetMax: entry.target.max }, entry) }}</p>
                <p v-if="prev(entry)" class="mt-0.5 text-xs text-zinc-500" data-testid="previous">
                  Vorige keer ({{ formatDate(prev(entry).date, { day: 'numeric', month: 'short' }) }}):
                  {{ prev(entry).sets.slice(0, 6).map((s) => formatSet(s, entry)).join(' · ') }}
                </p>
                <p v-else class="mt-0.5 text-xs text-zinc-600">Nog niet eerder gedaan</p>
                <p v-if="entry.notes" class="mt-0.5 text-xs text-zinc-400">{{ entry.notes }}</p>
              </div>
              <button type="button" class="btn btn-secondary !px-3 !py-1" :aria-label="`Opties voor ${entry.name}`" @click="entryMenu[entry.id] = !entryMenu[entry.id]">⋯</button>
            </div>

            <div v-if="entryMenu[entry.id]" class="mt-2 flex flex-wrap gap-2">
              <button type="button" class="btn btn-secondary !py-1" :disabled="ei === 0" @click="move(ei, -1)">↑ Omhoog</button>
              <button type="button" class="btn btn-secondary !py-1" :disabled="ei === workout.exercises.length - 1" @click="move(ei, 1)">↓ Omlaag</button>
              <button type="button" class="btn btn-secondary !py-1" data-action="skip" @click="entry.status = 'skipped'; entryMenu[entry.id] = false">Overslaan</button>
              <button type="button" class="btn btn-secondary !py-1" data-action="replace" @click="picker = { mode: 'replace', index: ei }; entryMenu[entry.id] = false">Vervangen</button>
              <button type="button" class="btn btn-secondary !py-1" @click="removeEntry(ei)">Verwijderen</button>
            </div>

            <div class="mt-3 grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2rem] items-center gap-2 text-xs text-zinc-500">
              <span>#</span><span>{{ weightLabel(entry) }}</span><span>{{ unitLabel(entry) }}</span><span class="text-center">✓</span><span></span>
            </div>

            <div v-for="(s, si) in entry.sets" :key="s.id" class="mt-1" data-testid="set">
              <div class="grid grid-cols-[1.5rem_1fr_1fr_2.5rem_2rem] items-center gap-2">
                <span class="text-sm" :class="s.isWarmup ? 'text-orange-400' : 'text-zinc-400'">{{ s.isWarmup ? 'W' : entry.sets.slice(0, si + 1).filter((x) => !x.isWarmup).length }}</span>
                <input
                  v-model.number="s.weightKg"
                  type="number"
                  inputmode="decimal"
                  step="any"
                  min="0"
                  class="input !px-2 text-center"
                  :class="{ 'opacity-60': s.done }"
                  :placeholder="entry.type === 'calisthenics' ? '0' : ''"
                  :aria-label="`${entry.name}, set ${si + 1}, gewicht`"
                  data-field="weight"
                />
                <input
                  v-if="entry.measure === 'time'"
                  v-model.number="s.seconds"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  class="input !px-2 text-center"
                  :class="{ 'opacity-60': s.done, '!border-red-500': setErrors[s.id] }"
                  :aria-label="`${entry.name}, set ${si + 1}, seconden`"
                  data-field="seconds"
                />
                <input
                  v-else
                  v-model.number="s.reps"
                  type="number"
                  inputmode="numeric"
                  min="0"
                  class="input !px-2 text-center"
                  :class="{ 'opacity-60': s.done, '!border-red-500': setErrors[s.id] }"
                  :aria-label="`${entry.name}, set ${si + 1}, herhalingen`"
                  data-field="reps"
                />
                <button
                  type="button"
                  class="btn !px-0 !py-2"
                  :class="s.done ? 'bg-emerald-600 text-white' : 'border border-zinc-700 bg-zinc-950 text-zinc-500'"
                  :aria-label="s.done ? 'Set ongedaan maken' : 'Set afvinken'"
                  :aria-pressed="s.done"
                  data-action="done"
                  @click="toggleDone(entry, s)"
                >✓</button>
                <button type="button" class="text-zinc-500 hover:text-zinc-200" aria-label="Meer opties voor deze set" @click="openSets[s.id] = !openSets[s.id]">⋯</button>
              </div>
              <p v-if="setErrors[s.id]" class="ml-8 mt-1 text-xs text-red-400">Vul eerst {{ entry.measure === 'time' ? 'het aantal seconden' : 'de reps' }} in.</p>

              <div v-if="openSets[s.id]" class="ml-8 mt-2 space-y-2 rounded-lg bg-zinc-950 p-2">
                <div class="grid grid-cols-2 gap-2">
                  <label class="text-xs text-zinc-400">RPE (1-10)
                    <input v-model.number="s.rpe" type="number" inputmode="decimal" min="1" max="10" step="0.5" class="input mt-1" data-field="rpe" />
                  </label>
                  <label class="flex items-end gap-2 pb-2 text-sm text-zinc-300">
                    <input v-model="s.isWarmup" type="checkbox" class="accent-orange-500" data-field="warmup" /> Opwarmset
                  </label>
                </div>
                <input v-model="s.note" class="input" placeholder="Notitie bij deze set" :aria-label="`Notitie set ${si + 1}`" />
                <button type="button" class="text-sm text-red-400" @click="removeSet(entry, si)">Set verwijderen</button>
              </div>
            </div>

            <button type="button" class="btn btn-secondary mt-3 w-full !py-2" data-action="add-set" @click="addSet(entry)">+ Set</button>
          </template>
        </article>
      </div>

      <button type="button" class="btn btn-secondary mt-4 w-full" data-action="add-exercise" @click="picker = { mode: 'add' }">+ Oefening toevoegen</button>

      <label class="label mt-6" for="wnotes">Notities bij deze training</label>
      <textarea id="wnotes" v-model="workout.notes" rows="2" class="input"></textarea>

      <button type="button" class="mt-6 text-sm text-red-400" @click="discard">Training verwerpen</button>

      <ExercisePicker v-if="picker" @pick="onPick" @close="picker = null" />
    </template>
  </section>
</template>
