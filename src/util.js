// Kleine hulpfuncties zonder afhankelijkheden (ook bruikbaar in tests).
export const nowIso = () => new Date().toISOString()

export function uuid() {
  // crypto.randomUUID bestaat niet op een gewoon http-adres (bv. testen via wifi), dus een eigen versie.
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = [...b].map((x) => x.toString(16).padStart(2, '0'))
  return `${h.slice(0, 4).join('')}-${h.slice(4, 6).join('')}-${h.slice(6, 8).join('')}-${h.slice(8, 10).join('')}-${h.slice(10).join('')}`
}
