# GymLog (workout tracker): plan

Status: **v6**. Bouwen gebeurt per fase; bij twijfel tijdens het coderen wordt eerst een vraag gesteld.

## 1. Doel

Een persoonlijke trainingsapp om per oefening gewicht, reps en sets bij te houden, met trainingsschema's, progressiegrafieken en persoonlijke records. Bruikbaar op pc en gsm, en ook in de gym zonder internet. Gebruikers: jij en je papa (beide Android), later misschien anderen.

## 2. Beslissingen die al vaststaan

| Onderwerp | Keuze |
|---|---|
| Gebruikers | Jij en je papa, later misschien anderen. Elk met een eigen Google-account en eigen data |
| Opslag | Google Drive van de gebruiker (verborgen app-map), geen eigen server. De opslaglaag is vervangbaar, zodat we later kunnen overschakelen op een Laravel-API |
| Offline | Ja: loggen in de gym zonder bereik, daarna synchroniseren met Drive |
| Naam | GymLog (map blijft `workout-tracker`) |
| Type app | Webapp die je installeert (PWA), voor Android en pc |
| Taal en eenheid | Nederlands en alleen kilogram |
| Hosting | Gratis, statisch, via GitHub Pages |
| Taal van de code | JavaScript (geen TypeScript) |
| Toestellen | Android (gsm) en pc |
| Oefeningen | Voorgevulde startlijst, je kunt ze aanpassen en zelf oefeningen toevoegen. Bron: Free Exercise DB (Unlicense, vrij te gebruiken), zonder de 123 stretching-oefeningen, aangevuld met een eigen set calisthenics-skills |
| Oefeningsgegevens | Naam (Engels), alternatieve namen/aliassen (Nederlands en andere), type, hoofdspieren, secundaire spieren, materiaal, uitleg in tekst. Geen afbeeldingen in versie 1 |
| Zoeken | Zoeken werkt op de naam én op alle aliassen, zonder hoofdletters of accenten |
| Type afleiden | Standaard `calisthenics` bij materiaal "body only", anders `bodybuilding`. Aanpasbaar per oefening |
| Oefeningstype | Elke oefening is `calisthenics` of `bodybuilding` |
| Calisthenics | Reps, met optioneel extra gewicht |
| Bodybuilding | Gewicht × reps |
| Schema's | Een schema heeft dagen (bv. Push, Pull, Legs). Er zijn geen vaste weekdagen: je kiest per training welke dag je doet |
| Tijdens training | Toont de vorige sessie (gewicht × reps) en het doel uit het schema |
| Per set | Reps, gewicht, RPE (1-10), notitie, en een markering voor opwarmset |
| Opwarmsets | Zichtbaar in de training, maar tellen niet mee voor records en grafieken |
| Afwijken van het schema | Oefening vervangen, extra oefening toevoegen, of een oefening overslaan en er later in dezelfde training op terugkomen als het toestel vrij is |
| Resultaten | Grafieken van progressie en persoonlijke records |
| Tijdsoefeningen | Oefeningen met meting `time` (plank, L-sit, planche, front lever) worden in seconden gelogd in plaats van reps. Optioneel extra gewicht blijft mogelijk |
| Niet in versie 1 | Rusttimer, lichaamsgewicht, afbeeldingen bij oefeningen, voedingslog |

## 3. Datamodel (voorlopig)

Alle records hebben een `uuid` die de app zelf maakt, en `updated_at`. Dat is nodig voor synchronisatie en om later op een server over te kunnen stappen.

- **exercises**: `name`, `aliases[]` (andere namen, ook Nederlands, om op te zoeken), `type` (calisthenics | bodybuilding), `primary_muscles[]`, `secondary_muscles[]`, `equipment`, `instructions[]`, `notes`, `measure` (reps | time), `category`, `level`, `custom` (eigen oefening), `modified` (startlijst-oefening aangepast), `archived` (verbergen i.p.v. verwijderen). Het `id` van een startlijst-oefening is het id uit de lijst, bij eigen oefeningen een UUID.
- **plans** (schema's): één document per schema: `name`, `description`, `days[]`. Elke dag heeft `id`, `name` en `exercises[]`, en elke oefening daarin heeft `id`, `exerciseId`, `targetSets`, `targetMin`, `targetMax` (reps, of seconden bij `measure = time`) en `notes`. De volgorde van dagen en oefeningen is de volgorde in de lijst. Dit is bewust één document en geen losse tabellen: een schema wordt altijd in zijn geheel bewerkt, het past in één Drive-bestand, en een training bewaart zelf een kopie van wat er gedaan is.
- **workouts** (een gedane training): ook één document per training, met de oefeningen en sets erin: `planId`, `planName`, `dayId`, `dayName`, `startedAt`, `endedAt` (leeg = bezig), `notes` en `exercises[]`. Elke oefening in de training bewaart een kopie van `name`, `type` en `measure` (zodat de geschiedenis klopt als je de oefening later aanpast), `status` (pending | done | skipped), `replacesExerciseId` (nullable, als je een geplande oefening vervangt), `target` (`{sets, min, max}` of leeg) en `sets[]`.
- **sets** (in de training): `weightKg` (nullable: bij calisthenics is dit extra gewicht), `reps` (leeg bij tijdsoefeningen), `seconds` (alleen bij tijdsoefeningen), `rpe` (nullable), `note`, `isWarmup`, `done`. Bij het afronden verdwijnen sets die niet afgevinkt zijn.
- **measurements** (lichaamsmetingen): één document per datum, `id` = `m-JJJJ-MM-DD`, met `date`, `values` (sleutel naar getal, bv. `weight`, `waist`, `bicepL`, of `custom:<id>`) en `note`. Je vult alleen in wat je gemeten hebt. Opnieuw opslaan op dezelfde datum vervangt de waarden. Vaste lijst: gewicht (kg), vetpercentage, nek, schouders, borst, taille, buik, heupen, biceps links en rechts (gespannen), onderarm, bovenbeen en kuit (links en rechts), alles in cm.
- **metrics** (eigen metingen): `id`, `name`, `unit` (cm, mm, kg of %), `archived`. Verbergen in plaats van verwijderen, zodat oude waarden en grafieken blijven bestaan.
- **deleted** (grafstenen): `key` (`plans:<id>`), `collection`, `id`, `updatedAt`. Nodig zodat een verwijdering ook op het andere toestel aankomt.

Persoonlijke records worden berekend uit `sets`, niet apart opgeslagen.

## 4. Persoonlijke records en grafieken

Per oefening (opwarmsets tellen niet mee):
- **Bodybuilding:** zwaarste gewicht, beste geschatte 1RM (formule van Epley: `gewicht × (1 + reps/30)`), meeste volume in één set.
- **Calisthenics:** meeste reps zonder extra gewicht, zwaarste extra gewicht, meeste reps bij hetzelfde extra gewicht.
- **Tijdsoefeningen:** langste tijd, en langste tijd bij hetzelfde extra gewicht.
- **Grafieken:** per oefening de beste set per training over tijd (gewicht, geschatte 1RM, reps, of seconden bij tijdsoefeningen), en totaal volume per training.

## 5. Schermen

1. Inloggen met profiel en wachtwoord
2. Start: kies schema en dag, en bekijk recente trainingen
3. Actieve training: per oefening de vorige sessie en het doel, sets invullen, afvinken; oefening overslaan, vervangen of toevoegen
4. Schema's: aanmaken en bewerken (dagen en oefeningen met doel-sets/reps)
5. Oefeningen: aanmaken en bewerken (naam, type, spiergroep)
6. Geschiedenis: lijst van trainingen met details
7. Voortgang: grafieken en persoonlijke records per oefening
8. Instellingen: uitloggen, synchronisatiestatus en knop, back-up downloaden

## 6. Techniek (zo is het gebouwd)

- **App:** Vue 3 als PWA, met Tailwind en Chart.js voor grafieken, JavaScript (geen TypeScript). Statisch gehost op GitHub Pages.
- **Lokaal eerst:** alles staat in een lokale database in de browser (IndexedDB, via Dexie), ook offline. Elk profiel heeft een eigen database (`gymlog` voor Kirano, `gymlog-nico` voor Nico).
- **Login:** een simpel wachtwoord per persoon, gecontroleerd door het Apps Script (zie hieronder). Het wachtwoord staat alleen in het script in Kirano's eigen Google-account en nooit op GitHub. Na 8 foute pogingen is de persoon 15 minuten geblokkeerd.
- **Opslag in Google Drive via een Google Apps Script** (`apps-script/Code.gs`). Een statische site kan niet rechtstreeks in iemands Drive schrijven, daarom draait er een klein script als Kirano dat de mappen `GymLog/Kirano` en `GymLog/Nico` beheert. De app stuurt (als gewone tekst, zodat de browser geen voorafgaande controle doet) `{action, user, password, since, push}` en krijgt de wijzigingen terug.
- **Bestanden in Drive:** per persoon `library.json` (oefeningen die je zelf aanpaste, schema's, grafstenen en een index) en per maand een bundel `workouts/JJJJ-MM.json`. Een bundel per maand houdt het aantal bestanden klein en maakt het ophalen snel.
- **Synchronisatie:** de app stuurt alles wat sinds de vorige keer veranderd is en krijgt alles terug wat op de server nieuwer is (cursor op de serverklok). Per record wint de laatst gewijzigde versie (`updatedAt`). Trainingen die nog bezig zijn, gaan pas mee na het afronden. Sync loopt bij het openen, kort na een wijziging, wanneer je weer online komt, bij terugkeren naar de app en via de knop in Instellingen.
- **Beperking:** alle gegevens worden in de browser geladen en daar berekend. Prima voor enkele gebruikers en jaren aan trainingen.
- **Beveiliging:** bewust eenvoudig, de site is alleen voor Kirano en Nico. Het webadres van het script staat in de publieke code, dus iemand kan wachtwoorden proberen. De blokkering na foute pogingen beperkt dat. Er staat geen gevoelige data in, alleen trainingen.
- **Tests:** `npm test` test de berekening van records en trainingen en het echte `Code.gs` met nagebootste Google-diensten (samenvoegen, verwijderen, blokkeren, gescheiden mappen). De hele app is daarnaast met een browsertest doorlopen tegen een nagebootste server (`tools/mock-drive-server.mjs`).

## 7. Fasen

0. **Klaar:** Opzet: Vue, PWA-skelet
1. **Klaar:** lokale database en opslaglaag, de startlijst oefeningen inladen en oefeningen beheren (zoeken, filteren, toevoegen, aanpassen, verbergen)
2. **Klaar:** schema's en dagen beheren (aanmaken, bewerken, dupliceren, verwijderen; volgorde met pijltjes)
3. **Klaar:** Training loggen (inclusief overslaan, vervangen en toevoegen, en loggen op tijd), offline-geschikt
4. **Klaar:** Geschiedenis, vorige sessie en doelen tonen
5. **Klaar:** Synchronisatie met Google Drive (Apps Script), profielen en wachtwoord
6. **Klaar:** Persoonlijke records en grafieken
7. **Klaar:** Afwerking, tests en online zetten
8. **Klaar:** Lichaam-tabblad: snelle weging (met gemiddelde over 7 dagen in de grafiek), alle omtrekken, eigen metingen, grafiek per meting met periodekeuze, synchronisatie en back-up. Bewust zonder uitleg over meten en zonder foto's. (zie docs/DRIVE-INSTELLEN.md)

## 8. Open punten voor later

1. **Het script moet door Kirano zelf ingesteld worden** (eenmalig, zie docs/DRIVE-INSTELLEN.md). Het draait onder zijn Google-account.
2. **Aliassen:** de Nederlandse namen in de startlijst zijn automatisch vertaald en dus ruwweg. Dialectwoorden zitten er niet in; die voeg je zelf toe bij de aliassen van een oefening.
3. **Cardio:** de startlijst bevat 14 cardio-oefeningen die niet goed bij sets en reps passen. Ze kunnen verborgen worden.
