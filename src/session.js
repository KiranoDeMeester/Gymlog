// Wie is er ingelogd? Wordt in de browser bewaard, zodat je niet elke keer opnieuw hoeft in te loggen.
// { user: 'kirano', name: 'Kirano', password: '...', local: false }
const KEY = 'gymlog.session'

export const PROFILES = [
  { id: 'kirano', name: 'Kirano' },
  { id: 'nico', name: 'Nico' },
]

export function getSession() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY))
    return s && PROFILES.some((p) => p.id === s.user) ? s : null
  } catch {
    return null
  }
}

export function setSession(session) {
  localStorage.setItem(KEY, JSON.stringify(session))
}

export function clearSession() {
  localStorage.removeItem(KEY)
}
