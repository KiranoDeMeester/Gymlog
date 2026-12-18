# GymLog (workout tracker)

Trainingsapp om schema's, oefeningen, sets, reps en gewicht te loggen. Werkt op pc en gsm als installeerbare webapp (PWA), ook offline in de gym.

- **Categorie:** web
- **Aangemaakt:** 2026-11-01
- **Status:** klaar, nog te koppelen aan Google Drive (zie docs/DRIVE-INSTELLEN.md)

## Plan

Zie [docs/PLAN.md](docs/PLAN.md).

## Starten

Vereist Node.js. Open PowerShell in deze map:

```powershell
npm install
npm run dev
```

Open daarna het adres dat in de terminal verschijnt (meestal http://localhost:5173).

Zonder Drive-koppeling (`src/config.js` leeg) werkt de app lokaal: je kiest je profiel en doorgaan zonder wachtwoord. De data blijft dan op dat toestel.

## Tests

```powershell
npm test
```

Test de berekening van records en trainingen en het Apps Script. Voor een volledige test met een nagebootste Drive: `node tools/mock-drive-server.mjs` (wachtwoorden `pw-k` en `pw-n` zijn alleen voor de test in `tests/helpers/gas-env.js`) en bouw met `VITE_API_URL=http://localhost:8787/`.

## Bouwen voor online zetten

```powershell
npm run build
npm run preview
```

De gebouwde app staat dan in `dist/`.

## Online zetten en Drive koppelen

Stap voor stap in [docs/DRIVE-INSTELLEN.md](docs/DRIVE-INSTELLEN.md). De site wordt met GitHub Pages gepubliceerd door `.github/workflows/deploy.yml`.

## Techniek

Vue 3, Vite, Tailwind CSS, Vue Router, Dexie (lokale opslag), Chart.js, vite-plugin-pwa en een Google Apps Script voor de opslag in Drive.

## Voortgang

Alle fasen (0 tot 8) zijn klaar: oefeningen, schema's, training loggen (ook op tijd), geschiedenis, records en grafieken, Drive-synchronisatie, profielen met wachtwoord en lichaamsmetingen (gewicht, omtrekken, eigen metingen).
