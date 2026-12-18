# Drive koppelen en online zetten

Dit doe je één keer, ongeveer 10 minuten. De mappen **GymLog / Kirano** en **GymLog / Nico** bestaan al in je Google Drive.

## 1. Het script plaatsen

1. Ga naar <https://script.google.com> (met je eigen Google-account) en klik **Nieuw project**.
2. Geef het project de naam `GymLog`.
3. Verwijder alle code in het bestand `Code.gs` en plak de volledige inhoud van `apps-script/Code.gs` uit deze map.
4. Bovenaan staat dit stuk. Vervang beide wachtwoorden door je eigen, en laat de `folderId`'s staan:

   ```js
   var USERS = {
     kirano: { password: 'VERANDER-MIJ-KIRANO', folderId: '…' },
     nico:   { password: 'VERANDER-MIJ-NICO',   folderId: '…' }
   };
   ```

   Het wachtwoord staat alleen hier, in jouw script. Zet het nooit in GitHub.
5. Klik op het diskette-icoon (opslaan).

## 2. Als webapp publiceren

1. Klik rechtsboven op **Implementeren** → **Nieuwe implementatie**.
2. Kies het tandwiel naast "Type selecteren" → **Web-app**.
3. Vul in:
   - Beschrijving: `GymLog`
   - **Uitvoeren als: Ik** (jouw account)
   - **Wie heeft toegang: Iedereen**
4. Klik **Implementeren**. Google vraagt toestemming voor Drive: kies je account, **Geavanceerd** → **Naar GymLog (onveilig)** → **Toestaan**. Dat "onveilig" staat er omdat het je eigen, niet-gecontroleerde script is.
5. Kopieer het **Web-app-URL** (begint met `https://script.google.com/macros/s/…/exec`).

> Pas je het script later aan, dan moet je opnieuw **Implementeren → Implementaties beheren → bewerken → Nieuwe versie**. Anders blijft de oude versie draaien. Het adres blijft dan hetzelfde.

## Het script bijwerken (na een nieuwe versie van de app)

Soms verandert `apps-script/Code.gs`, bv. voor de lichaamsmetingen (versie 2). De app meldt in **Instellingen** dat het script verouderd is. Zo werk je het bij:

1. Open het script op script.google.com, selecteer alle code en vervang ze door de nieuwe `Code.gs`.
2. Zet je twee wachtwoorden opnieuw bovenaan (de `folderId`'s blijven gelijk).
3. **Implementeren → Implementaties beheren →** potlood **→ Versie: Nieuwe versie → Implementeren**. Het adres blijft hetzelfde.

## 3. Het adres in de app zetten

Open `src/config.js` en plak het adres tussen de aanhalingstekens:

```js
const FALLBACK_API_URL = 'https://script.google.com/macros/s/…/exec'
```

Het adres is geen geheim. Het wachtwoord beschermt je data.

## 4. Online zetten (GitHub Pages)

1. Maak op GitHub een **publieke** repository, bv. `Gymlog` (Pages is gratis voor publieke repo's).
2. De publicatie-instructie voor GitHub staat in `docs/deploy.yml`. Kopieer dat bestand naar `.github/workflows/deploy.yml` (maak die mappen aan). Dat kon ik zelf niet op je pc zetten, die map is beveiligd.
3. Zet de code erin:

   ```powershell
   git init
   git add .
   git commit -m "GymLog"
   git branch -M main
   git remote add origin https://github.com/<jouw-naam>/Gymlog.git
   git push -u origin main
   ```
4. Ga in de repo naar **Settings → Pages** en kies bij **Source**: **GitHub Actions**.
5. Bij elke push bouwt `.github/workflows/deploy.yml` de site. Daarna staat ze op `https://<jouw-naam>.github.io/Gymlog/`.

> Heet je repo anders dan `Gymlog`? Pas dan `VITE_BASE` aan in dat bestand.

## 5. Op je gsm installeren

Open het adres in Chrome op Android, log in, en kies het menu (⋮) → **App installeren** (of **Toevoegen aan startscherm**). Je papa doet hetzelfde en kiest bij het inloggen **Nico**.

## Als het niet lukt

- **"Geen verbinding met de opslag"** bij het inloggen: controleer het adres in `src/config.js` en of "Wie heeft toegang" op **Iedereen** staat.
- **"Dat wachtwoord klopt niet"**: staat het wachtwoord exact zo in het script? Na 8 foute pogingen is het 15 minuten geblokkeerd.
- **Wijziging aan het script doet niets**: maak een **nieuwe versie** van de implementatie (zie het blokje bij stap 2).
- Data kwijt op één toestel? **Instellingen → Alles opnieuw vergelijken**.
- Een back-up maak je altijd via **Instellingen → Back-up downloaden**.
