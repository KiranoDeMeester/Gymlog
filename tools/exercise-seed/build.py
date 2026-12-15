import json, re, sys, collections
from extras import EXTRAS, B, O

SRC = 'free-exercise-db.json'  # download: https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json
src = [x for x in json.load(open(SRC)) if x['category'] != 'stretching']

# ---------- Handmatige aliassen voor veelvoorkomende oefeningen (vervangen de automatische vertaling) ----------
OVERRIDES = {
 "Pullups": ["optrekken","pull-up","optrekstang","rekstok optrekken"],
 "Chin-Up": ["chin-up","optrekken onderhandse greep"],
 "Pushups": ["opdrukken","push-up","pompen","armpompen"],
 "Barbell Bench Press - Medium Grip": ["bankdrukken","bench press","borstpress met stang"],
 "Barbell Squat": ["squat","kniebuiging","squatten","back squat"],
 "Barbell Full Squat": ["diepe squat","full squat","squat"],
 "Front Barbell Squat": ["front squat","voorwaartse squat"],
 "Barbell Deadlift": ["deadlift","optillen van de grond","rechtop heffen"],
 "Romanian Deadlift": ["Roemeense deadlift","RDL"],
 "Sumo Deadlift": ["sumo deadlift","sumo optillen"],
 "Bent Over Barbell Row": ["roeien met stang","voorovergebogen roeien","barbell row"],
 "Barbell Shoulder Press": ["schouderpress met stang","overhead press","schouderdrukken"],
 "Standing Military Press": ["military press","staand schouderdrukken","overhead press"],
 "Dumbbell Shoulder Press": ["schouderpress met dumbbells","dumbbell schouderdrukken"],
 "Barbell Curl": ["curl met stang","bicepscurl","barbell curl"],
 "Hammer Curls": ["hamercurl","hammer curl","neutrale greep curl"],
 "Triceps Pushdown": ["triceps pushdown","triceps strekken aan kabel"],
 "Wide-Grip Lat Pulldown": ["lat pulldown","brede lat pulldown","lattrekken","trekken aan de kabel"],
 "Leg Press": ["beenpers","leg press"],
 "Leg Extensions": ["beenextensie","leg extension","beenstrekken"],
 "Lying Leg Curls": ["leg curl liggend","beencurl","hamstring curl"],
 "Seated Leg Curl": ["leg curl zittend","beencurl zittend"],
 "Standing Calf Raises": ["kuitheffen staand","calf raise"],
 "Seated Calf Raise": ["kuitheffen zittend"],
 "Dumbbell Flyes": ["fly","dumbbell fly","vlinderen"],
 "Butterfly": ["pec deck","vlinder","butterfly machine","borstvlinder"],
 "Face Pull": ["face pull","gezichtstrekken"],
 "Dumbbell Bench Press": ["bankdrukken met dumbbells","dumbbell bench"],
 "Incline Dumbbell Press": ["schuin bankdrukken met dumbbells","incline press"],
 "Barbell Incline Bench Press - Medium Grip": ["schuin bankdrukken","incline bench press"],
 "Dips - Chest Version": ["dips borst","dips"],
 "Dips - Triceps Version": ["dips triceps","dips"],
 "Parallel Bar Dip": ["dips","dips op de brug","parallelle stangen dips"],
 "Bench Dips": ["bankdips","tricepsdips op bank","dips op bank"],
 "Crunches": ["crunch","buikspieren","buikspieroefening"],
 "Sit-Up": ["sit-up","buikspieroefening"],
 "Hanging Leg Raise": ["beenheffen hangend","leg raise","hangend benen heffen"],
 "Inverted Row": ["omgekeerd roeien","Australian pull-up","inverted row"],
 "Single-Arm Push-Up": ["eenarmige opdrukken","one-arm push-up","eenarmig pompen"],
 "Plyo Push-up": ["clap push-up","klapopdrukken","explosief opdrukken"],
 "Push-Ups - Close Triceps Position": ["diamond push-up","diamant opdrukken","smalle opdrukken"],
 "Handstand Push-Ups": ["handstand push-up","handstand opdrukken","HSPU"],
 "Muscle Up": ["muscle-up","bar muscle-up","muscle up"],
 "Plank": ["plank","onderarmsteun","planken"],
 "Side Bridge": ["zijwaartse plank","side plank"],
 "Mountain Climbers": ["bergbeklimmers","mountain climber"],
 "Bodyweight Squat": ["lichaamsgewicht squat","air squat","kniebuiging zonder gewicht"],
 "Goblet Squat": ["goblet squat","bekersquat"],
 "Barbell Lunge": ["lunge met stang","uitvalspas met stang"],
 "Barbell Walking Lunge": ["wandelende lunge","walking lunge"],
 "Barbell Hip Thrust": ["hip thrust","heupstoot","billenbrug met stang"],
 "Single Leg Glute Bridge": ["eenbenige billenbrug"],
 "Butt Lift (Bridge)": ["glute bridge","billenbrug","heupbrug"],
 "Farmer's Walk": ["boerenwandeling","farmer walk"],
 "Russian Twist": ["Russische draai","russian twist"],
 "Ab Roller": ["ab wheel","buikwiel","rollout"],
 "Side Lateral Raise": ["zijwaarts heffen","lateral raise"],
 "Front Dumbbell Raise": ["voorwaarts heffen","front raise"],
 "Barbell Shrug": ["schouderophalen met stang","shrug"],
 "Dumbbell Shrug": ["schouderophalen met dumbbells","shrug"],
 "Upright Barbell Row": ["rechtopstaand roeien","upright row"],
 "One-Arm Dumbbell Row": ["eenarmig roeien met dumbbell","dumbbell row"],
 "Seated Cable Rows": ["zittend roeien aan kabel","kabelroeien","low row"],
 "Cable Crossover": ["kabel kruisen","cable fly","crossover"],
 "Preacher Curl": ["preacher curl","curl op predikantenbank"],
 "Concentration Curls": ["concentratiecurl","concentration curl"],
 "EZ-Bar Curl": ["curl met EZ-stang","ez curl"],
 "EZ-Bar Skullcrusher": ["skullcrusher","french press","tricepsstrekking liggend"],
 "Good Morning": ["good morning","goedemorgen"],
 "Hyperextensions (Back Extensions)": ["rugextensie","hyperextension","rugstrekker"],
 "Rope Jumping": ["touwtjespringen","springtouw"],
 "Rowing, Stationary": ["roeimachine","roeitoestel"],
 "Bicycling, Stationary": ["hometrainer","fietsen"],
 "Elliptical Trainer": ["crosstrainer","elliptical"],
 "Stairmaster": ["trappenmachine"],
 "Weighted Pull Ups": ["gewogen optrekken","optrekken met gewicht"],
 "One-Arm Kettlebell Swings": ["eenarmige kettlebell swing"],
 "Scapular Pull-Up": ["schouderbladen optrekken","scapula pull-up"],
 "Kettlebell Turkish Get-Up (Squat style)": ["Turkse get-up"],
 "Kettlebell Turkish Get-Up (Lunge style)": ["Turkse get-up lunge"],
}
missing = [k for k in OVERRIDES if k not in {x['name'] for x in src}]
if missing: print('WAARSCHUWING overrides zonder match:', missing, file=sys.stderr)


# ---------- Extra aliassen: gangbare namen van gymtoestellen en varianten (o.a. Basic-Fit) ----------
ADD_ALIASES = {
 "Leg Press": ["seated leg press","leg press machine","beenpers machine"],
 "Leg Extensions": ["leg extension machine","kniestrekker","knie extensie"],
 "Seated Leg Curl": ["leg curl machine","seated hamstring curl","hamstring curl machine"],
 "Lying Leg Curls": ["lying leg curl machine","liggende beencurl"],
 "Machine Bench Press": ["seated chest press","chest press machine","borstpress machine","chest press"],
 "Leverage Chest Press": ["chest press machine","borstpress machine"],
 "Leverage Incline Chest Press": ["incline chest press machine","schuine borstpress machine"],
 "Butterfly": ["pec fly","pec fly machine","pec deck machine"],
 "Reverse Machine Flyes": ["rear delt machine","reverse pec deck","achterste schouder machine","rear delt fly machine"],
 "Machine Shoulder (Military) Press": ["shoulder press machine","schouderpress machine"],
 "Leverage Shoulder Press": ["shoulder press machine","schouderpress machine"],
 "Wide-Grip Lat Pulldown": ["lat pulldown machine"],
 "Seated Cable Rows": ["seated row","seated row machine","low row","cable row"],
 "Ab Crunch Machine": ["abdominal crunch machine","buikspiermachine","crunch machine"],
 "Thigh Abductor": ["hip abduction machine","abductor machine","hip abduction","buitenkant bovenbeen machine"],
 "Thigh Adductor": ["hip adduction machine","adductor machine","hip adduction","binnenkant bovenbeen machine"],
 "Hyperextensions (Back Extensions)": ["back extension machine","rugstrekker machine","lower back machine"],
 "Machine Bicep Curl": ["biceps curl machine","bicepsmachine"],
 "Machine Triceps Extension": ["triceps extension machine","tricepsmachine"],
 "Seated Calf Raise": ["calf raise machine","kuitmachine"],
 "Smith Machine Squat": ["smith squat","smithmachine squat"],
 "Hack Squat": ["hack squat machine"],
 "Side Lateral Raise": ["dumbbell lateral raise","lateral raise dumbbell"],
 "Front Dumbbell Raise": ["dumbbell front raise"],
 "Machine Preacher Curls": ["preacher curl machine"],
 "Smith Machine Bench Press": ["smith bench press","bankdrukken smithmachine"],
 "Smith Machine Overhead Shoulder Press": ["smith shoulder press","schouderpress smithmachine"],
}
missing = [k for k in ADD_ALIASES if k not in {x['name'] for x in src}]
if missing: print('WAARSCHUWING ADD_ALIASES zonder match:', missing, file=sys.stderr)

# ---------- Automatische vertaling (ruw) ----------
PHRASES = [
 ("bench press","bankdrukken"),("shoulder press","schouderpress"),("military press","military press"),
 ("leg press","beenpers"),("chest press","borstpress"),("push press","push press"),("push-ups","opdrukken"),
 ("pushups","opdrukken"),("push-up","opdrukken"),("pull-ups","optrekken"),("pull-up","optrekken"),("pullups","optrekken"),
 ("chin-up","chin-up"),("pulldown","pulldown"),("pushdown","pushdown"),("lat pulldown","lat pulldown"),
 ("sit-ups","sit-ups"),("calf raises","kuitheffen"),("calf raise","kuitheffen"),("lateral raise","zijwaarts heffen"),
 ("side lateral","zijwaarts heffen"),("front raise","voorwaarts heffen"),("raises","heffen"),("raise","heffen"),
 ("skull crusher","skullcrusher"),("kickback","kickback"),("lunges","lunges"),("lunge","uitvalspas"),
 ("squats","squats"),("squat","squat"),("deadlifts","deadlifts"),("deadlift","deadlift"),
 ("curls","curls"),("curl","curl"),("extensions","extensies"),("extension","extensie"),
 ("rows","roeien"),("row","roeien"),("flyes","flys"),("flye","fly"),("shrugs","schouderophalen"),("shrug","schouderophalen"),
 ("crunches","crunches"),("twists","draaien"),("twist","draai"),("rotation","rotatie"),("rotations","rotaties"),
 ("bridge","brug"),("plank","plank"),("jump","sprong"),("jumps","sprongen"),("hops","hoppen"),("hop","hop"),
 ("kicks","trappen"),("kick","trap"),("throw","worp"),("slam","slam"),("swing","zwaai"),("swings","zwaaien"),
 ("walk","wandeling"),("sprint","sprint"),("dips","dips"),("dip","dip"),("step ups","step-ups"),("step-ups","step-ups"),
 ("pullover","pullover"),("climb","klim"),("carry","dragen"),("drag","slepen"),("pull","trekken"),("push","duwen"),
 ("dumbbell","dumbbell"),("barbell","stang"),("kettlebell","kettlebell"),("cable","kabel"),("machine","machine"),
 ("smith machine","smithmachine"),("bands","elastiek"),("band","elastiek"),("with chains","met kettingen"),
 ("medicine ball","medicijnbal"),("exercise ball","oefenbal"),("ball","bal"),("rope","touw"),("bar","stang"),
 ("seated","zittend"),("standing","staand"),("lying","liggend"),("kneeling","knielend"),("hanging","hangend"),
 ("incline","schuin omhoog"),("decline","schuin omlaag"),("flat","vlak"),("bent over","voorovergebogen"),("bent-over","voorovergebogen"),
 ("single-leg","eenbenig"),("one-leg","eenbenig"),("one-legged","eenbenig"),("single leg","eenbenig"),
 ("one-arm","eenarmig"),("one arm","eenarmig"),("single-arm","eenarmig"),("two-arm","tweearmig"),
 ("alternating","afwisselend"),("alternate","afwisselend"),("close-grip","smalle greep"),("close grip","smalle greep"),
 ("wide-grip","brede greep"),("wide grip","brede greep"),("medium grip","gemiddelde greep"),("narrow stance","smalle stand"),
 ("wide stance","brede stand"),("reverse","omgekeerd"),("overhead","boven het hoofd"),("front","voor"),("rear","achter"),
 ("side","zij"),("weighted","met gewicht"),("assisted","met hulp"),("jumping","springend"),("with","met"),
 ("behind the back","achter de rug"),("behind the neck","achter de nek"),("behind neck","achter de nek"),
 ("neck","nek"),("wrist","pols"),("back","rug"),("leg","been"),("legs","benen"),("arm","arm"),("hip","heup"),
 ("palms-up","handpalmen omhoog"),("palms-down","handpalmen omlaag"),("palms in","handpalmen naar binnen"),
 ("lat","lat"),("triceps","triceps"),("biceps","biceps"),("bicep","biceps"),("tricep","triceps"),
 ("romanian","Roemeense"),("stiff-legged","rechte benen"),("stiff leg","rechte benen"),("high","hoog"),("low","laag"),
 ("full","volledig"),("half","half"),("power","power"),("hang","hang"),("clean","clean"),("snatch","snatch"),("jerk","jerk"),
]
PHRASES.sort(key=lambda p: -len(p[0]))
pat = re.compile(r'(?<![a-z])(' + '|'.join(re.escape(p[0]) for p in PHRASES) + r')(?![a-z])')
mp = dict(PHRASES)
def auto_alias(name):
    low = name.lower()
    out = pat.sub(lambda m: mp[m.group(1)], low)
    out = re.sub(r'\s+', ' ', out).strip()
    return out if out != low else None

# ---------- Type afleiden ----------
CALI_NAMES = {"Chin-Up","Pullups","Dips - Chest Version","Dips - Triceps Version","Parallel Bar Dip","Muscle Up","Kipping Muscle Up",
 "Hanging Leg Raise","Inverted Row","Ring Dips","Mountain Climbers","Hanging Pike","V-Bar Pullup","Wide-Grip Rear Pull-Up","Mixed Grip Chin",
 "Scapular Pull-Up","Rope Climb","Side To Side Chins","Gironda Sternum Chins","Suspended Push-Up","Suspended Row","Bench Dips",
 "Single-Arm Push-Up","One Arm Chin-Up","Weighted Pull Ups","Weighted Bench Dip","Plank","Side Bridge","Pushups","Handstand Push-Ups",
 "Plyo Push-up","Body-Up","Bodyweight Flyes","Bodyweight Mid Row","Bodyweight Squat","Bodyweight Walking Lunge","Push-Ups With Feet Elevated",
 "Knee/Hip Raise On Parallel Bars","Band Assisted Pull-Up","Rocky Pull-Ups/Pulldowns","Dead Bug","Flutter Kicks","Reverse Crunch","Sit-Up","Crunches"}
def derive_type(x):
    return 'calisthenics' if (x['equipment']=='body only' or x['name'] in CALI_NAMES) else 'bodybuilding'

EQUIP = {'body only':'body only','barbell':'barbell','dumbbell':'dumbbell','cable':'cable','machine':'machine','kettlebells':'kettlebell',
 'bands':'bands','medicine ball':'medicine ball','exercise ball':'exercise ball','e-z curl bar':'ez bar','foam roll':'foam roll','other':'other',None:'other'}

out = []
for x in src:
    aliases = OVERRIDES.get(x['name'])
    if aliases is None:
        a = auto_alias(x['name'])
        aliases = [a] if a else []
    for a in ADD_ALIASES.get(x['name'], []):
        if a not in aliases: aliases = aliases + [a]
    out.append({
        'id': x['id'], 'name': x['name'], 'aliases': aliases, 'type': derive_type(x),
        'measure': 'time' if x.get('force')=='static' else 'reps',
        'primary': x['primaryMuscles'], 'secondary': x['secondaryMuscles'],
        'equipment': EQUIP[x['equipment']], 'category': x['category'], 'level': x.get('level'),
        'instructions': x['instructions'], 'custom': False,
    })

existing = {o['name'].lower() for o in out}
for n, al, pm, sm, eq, meas, ins in EXTRAS:
    assert n.lower() not in existing, n
    out.append({'id': 'x-' + re.sub(r'[^a-z0-9]+','-',n.lower()).strip('-'), 'name': n, 'aliases': al, 'type': 'calisthenics' if eq in (B, O) else 'bodybuilding',
      'measure': meas, 'primary': pm, 'secondary': sm, 'equipment': EQUIP[eq], 'category': 'strength', 'level': None,
      'instructions': ins, 'custom': False})

out.sort(key=lambda o: o['name'].lower())
json.dump(out, open('exercises.seed.json','w',encoding='utf-8'), ensure_ascii=False, separators=(',',':'))
print('totaal', len(out), 'bytes', len(json.dumps(out, ensure_ascii=False)))
print(collections.Counter(o['type'] for o in out), collections.Counter(o['measure'] for o in out))
print(collections.Counter(o['equipment'] for o in out))
print('zonder alias:', sum(1 for o in out if not o['aliases']))
import random; random.seed(3)
for o in random.sample([o for o in out if o['id'] and not o['id'].startswith('x-') and o['name'] not in OVERRIDES], 25):
    print(o['name'], '->', o['aliases'])
