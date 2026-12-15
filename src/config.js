// Adres van het Google Apps Script dat de gegevens in Drive bewaart (zie docs/DRIVE-INSTELLEN.md).
// Zolang dit leeg is, werkt de app alleen lokaal op dit toestel.
const FALLBACK_API_URL = 'https://script.google.com/macros/s/AKfycbyVQ7aJsLSpA2l7Bpc6QdVyBvirCiA43DlRiIRywt_5ztVEzjh0tuOYksco_i03Tvb0/exec'

export const API_URL = import.meta.env.VITE_API_URL || FALLBACK_API_URL
