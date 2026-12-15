# Startlijst oefeningen genereren

Dit script maakte `src/data/exercises.seed.json`. Je hoeft het normaal niet opnieuw te draaien.

- `extras.py`: de eigen calisthenics-aanvulling (planche, L-sit, front lever, pistol squat, ...). Hier voeg je oefeningen toe.
- `build.py`: combineert de Free Exercise DB (zonder stretching), de aanvulling en de Nederlandse aliassen.

Bron van de lijst: [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) (Unlicense, vrij te gebruiken).
Download `dist/exercises.json` ervan als `free-exercise-db.json` in deze map en run `python build.py`.
Kopieer het resultaat naar `src/data/exercises.seed.json` en verhoog `SEED_VERSION` in `src/db.js`.

De Nederlandse aliassen zijn automatisch vertaald (ruw), behalve ~80 veelgebruikte oefeningen die handmatig zijn gedaan (`OVERRIDES` in `build.py`).
