import { EQUIPMENT } from './labels.js'

// Zoeken zonder hoofdletters, accenten en leestekens: "pull-up", "pull up" en "pullup" vinden hetzelfde.
export function normalize(s) {
  return String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const compact = (n) => n.replace(/ /g, '')

// Eenmalig voorbereiden zodat zoeken tijdens het typen snel blijft.
export function prepare(list) {
  return list.map((e) => {
    const nameN = normalize(e.name)
    const equipN = normalize(`${e.equipment} ${EQUIPMENT[e.equipment] ?? ''}`)
    return {
      e,
      nameN,
      nameC: compact(nameN),
      equipN,
      aliases: (e.aliases ?? []).map((raw) => {
        const n = normalize(raw)
        return { raw, n, c: compact(n) }
      }),
    }
  })
}

const hit = (n, c, t) => n.includes(t) || c.includes(t)

// Volgorde van de resultaten (laagste eerst):
// 0 = de zoekterm is precies de naam of een andere naam ("squat" -> Barbell Squat)
// 1 = de naam begint met de zoekterm
// 2 = alle woorden zitten in de naam (of het materiaal)
// 3 = gevonden via een andere naam
// Binnen dezelfde groep komen kortere namen eerst, want dat zijn meestal de gewone oefeningen.
export function searchPrepared(prepared, query) {
  const tokens = normalize(query).split(' ').filter(Boolean)
  if (!tokens.length) {
    return prepared.map((p) => ({ e: p.e, via: null, score: 0 })).sort((a, b) => a.e.name.localeCompare(b.e.name))
  }
  const qn = tokens.join(' ')

  const out = []
  for (const p of prepared) {
    let via = null
    let ok = true
    let allInName = true
    for (const t of tokens) {
      if (hit(p.nameN, p.nameC, t) || p.equipN.includes(t)) continue
      allInName = false
      const a = p.aliases.find((al) => hit(al.n, al.c, t))
      if (!a) {
        ok = false
        break
      }
      via = via ?? a.raw
    }
    if (!ok) continue

    let score
    if (p.nameN === qn || p.aliases.some((a) => a.n === qn)) score = 0
    else if (allInName && p.nameN.startsWith(tokens[0])) score = 1
    else if (allInName) score = 2
    else score = 3
    if (allInName) via = null
    out.push({ e: p.e, via, score })
  }
  out.sort((a, b) => a.score - b.score || a.e.name.length - b.e.name.length || a.e.name.localeCompare(b.e.name))
  return out
}
