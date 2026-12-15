import { API_URL } from './config.js'

// Praat met het Apps Script. We sturen gewone tekst (geen JSON-header) zodat de browser geen
// voorafgaande controle-aanvraag doet, die Apps Script niet beantwoordt.
export async function callApi(body, timeoutMs = 45000) {
  if (!API_URL) throw new Error('not-configured')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      signal: ctrl.signal,
    })
    if (!res.ok) throw new Error(`http-${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}
