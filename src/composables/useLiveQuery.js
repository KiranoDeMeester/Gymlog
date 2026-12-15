import { ref, onUnmounted } from 'vue'
import { liveQuery } from 'dexie'

// Houdt een Vue-variabele automatisch bij met het resultaat van een Dexie-query.
export function useLiveQuery(querier, initial = null) {
  const data = ref(initial)
  const loaded = ref(false)
  const sub = liveQuery(querier).subscribe({
    next: (v) => {
      data.value = v
      loaded.value = true
    },
    error: (e) => console.error(e),
  })
  onUnmounted(() => sub.unsubscribe())
  return { data, loaded }
}
