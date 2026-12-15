<script setup>
import { ref } from 'vue'
import { PROFILES, setSession } from '../session.js'
import { API_URL } from '../config.js'
import { callApi } from '../api.js'

const user = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const configured = !!API_URL

function enter(session) {
  setSession(session)
  location.reload() // de database is per profiel, dus de app start opnieuw met het gekozen profiel
}

async function submit() {
  error.value = ''
  if (!user.value) return (error.value = 'Kies wie je bent.')
  const profile = PROFILES.find((p) => p.id === user.value)

  if (!configured) return enter({ user: profile.id, name: profile.name, local: true })

  if (!password.value) return (error.value = 'Vul je wachtwoord in.')
  busy.value = true
  try {
    const res = await callApi({ action: 'login', user: profile.id, password: password.value })
    if (res.ok) return enter({ user: profile.id, name: profile.name, password: password.value, local: false })
    error.value = res.error === 'locked' ? 'Te veel pogingen. Probeer het over een kwartier opnieuw.' : 'Dat wachtwoord klopt niet.'
  } catch {
    error.value = 'Geen verbinding met de opslag. Controleer je internet en probeer opnieuw.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="min-h-dvh flex items-center justify-center bg-zinc-950 p-4 text-zinc-100">
    <form class="w-full max-w-sm space-y-5" @submit.prevent="submit">
      <div class="text-center">
        <div class="text-3xl font-bold text-orange-500">GymLog</div>
        <p class="mt-1 text-sm text-zinc-400">Wie ben je?</p>
      </div>

      <div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Profiel">
        <button
          v-for="p in PROFILES"
          :key="p.id"
          type="button"
          role="radio"
          :aria-checked="user === p.id"
          class="btn border py-3 text-base"
          :class="user === p.id ? 'border-orange-500 bg-orange-600 text-white' : 'border-zinc-700 bg-zinc-900 text-zinc-200'"
          @click="user = p.id"
        >
          {{ p.name }}
        </button>
      </div>

      <div v-if="configured">
        <label class="label" for="pw">Wachtwoord</label>
        <input id="pw" v-model="password" type="password" autocomplete="current-password" class="input" />
      </div>
      <p v-else class="rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-sm text-zinc-400">
        Opslag in Google Drive is nog niet ingesteld. Je gebruikt de app voorlopig alleen op dit toestel.
      </p>

      <p v-if="error" class="rounded-lg border border-red-900 bg-red-950/50 p-3 text-sm text-red-300" role="alert">{{ error }}</p>

      <button type="submit" class="btn btn-primary w-full py-3" :disabled="busy">
        {{ busy ? 'Even geduld…' : configured ? 'Inloggen' : 'Doorgaan' }}
      </button>
    </form>
  </div>
</template>
