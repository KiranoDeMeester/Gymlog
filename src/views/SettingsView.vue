<script setup>
import { onMounted, ref } from 'vue'
import { syncState, syncNow, logout, countPending, resetSyncCursors } from '../sync.js'
import { exportAll } from '../db.js'
import { getSession } from '../session.js'
import { API_URL } from '../config.js'
import { formatDate } from '../format.js'

const session = getSession()
const busy = ref(false)
onMounted(async () => { syncState.pending = await countPending() })

async function manual() {
  busy.value = true
  await syncNow()
  busy.value = false
}

async function fullResync() {
  if (!confirm('Alles opnieuw met Drive vergelijken? Dit kan even duren, er gaat niets verloren.')) return
  resetSyncCursors()
  await manual()
}

async function download() {
  const data = JSON.stringify(await exportAll(), null, 2)
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `gymlog-${session.user}-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const statusText = {
  off: 'Staat uit',
  idle: 'Nog niet gesynchroniseerd',
  syncing: 'Bezig met synchroniseren…',
  ok: 'Alles is gesynchroniseerd',
  offline: 'Offline',
  error: 'Fout',
}
</script>

<template>
  <section class="max-w-xl">
    <h1 class="text-2xl font-bold">Instellingen</h1>

    <div class="mt-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <div class="text-sm text-zinc-400">Ingelogd als</div>
      <div class="text-lg font-semibold" data-testid="profile-name">{{ session.name }}</div>
      <button type="button" class="btn btn-secondary mt-3" data-action="logout" @click="logout">Uitloggen</button>
      <p class="mt-2 text-xs text-zinc-500">Je data blijft op dit toestel staan. Als je terug inlogt, is alles er nog.</p>
    </div>

    <div class="mt-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <h2 class="font-semibold">Google Drive</h2>
      <template v-if="syncState.enabled">
        <p class="mt-1 text-sm" :class="syncState.status === 'error' ? 'text-red-400' : 'text-zinc-300'" data-testid="sync-status">
          {{ statusText[syncState.status] }}
        </p>
        <p v-if="syncState.error" class="mt-1 text-sm text-red-400" role="alert">{{ syncState.error }}</p>
        <p class="mt-1 text-xs text-zinc-500">
          <template v-if="syncState.lastSync">Laatst: {{ formatDate(syncState.lastSync, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }} · </template>
          {{ syncState.pending }} wijziging{{ syncState.pending === 1 ? '' : 'en' }} te versturen
        </p>
        <div class="mt-3 flex flex-wrap gap-2">
          <button type="button" class="btn btn-primary" :disabled="busy || syncState.status === 'syncing'" data-action="sync" @click="manual">Nu synchroniseren</button>
          <button type="button" class="btn btn-secondary" @click="fullResync">Alles opnieuw vergelijken</button>
        </div>
      </template>
      <p v-else class="mt-1 text-sm text-zinc-400">
        {{ API_URL ? 'Je werkt zonder account op dit toestel, er wordt niets naar Drive gestuurd.' : 'De Drive-koppeling is nog niet ingesteld (zie docs/DRIVE-INSTELLEN.md). Je data blijft voorlopig alleen op dit toestel.' }}
      </p>
    </div>

    <div class="mt-4 rounded-xl border border-zinc-800 bg-zinc-900 p-4">
      <h2 class="font-semibold">Back-up</h2>
      <p class="mt-1 text-sm text-zinc-400">Download al je schema's, trainingen en eigen oefeningen als één bestand.</p>
      <button type="button" class="btn btn-secondary mt-3" data-action="export" @click="download">Back-up downloaden</button>
    </div>
  </section>
</template>
