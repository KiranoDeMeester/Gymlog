/**
 * GymLog – opslag in Google Drive.
 *
 * Dit script draait in JOUW Google-account en bewaart de data van Kirano en Nico in de mappen
 * GymLog/Kirano en GymLog/Nico. De website praat er via een webadres mee.
 *
 * BELANGRIJK: de wachtwoorden hieronder zet je alleen hier, in je eigen script. Zet ze nooit op GitHub.
 * Uitleg stap voor stap: docs/DRIVE-INSTELLEN.md
 */

// ====== INSTELLEN ======
var USERS = {
  kirano: { password: 'VERANDER-MIJ-KIRANO', folderId: '199QF_VGTAJsJm9Ili86lIpzf1cgv-hBa' },
  nico:   { password: 'VERANDER-MIJ-NICO',   folderId: '15GMt2T62ozF3eKLAWp-fX_fpVL6SVw_h' }
};
var MAX_FAILS = 8;          // zoveel foute pogingen...
var LOCK_SECONDS = 900;     // ...dan 15 minuten geblokkeerd
// =======================

var LIBRARY = 'library.json';
var API_VERSION = 2;        // versie 2: ook lichaamsmetingen
var COLLECTIONS = ['exercises', 'plans', 'measurements', 'metrics'];

function doGet() {
  return json_({ ok: true, app: 'GymLog' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var req;
    try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: 'bad-request' }); }

    var user = String(req.user || '').toLowerCase();
    var cfg = Object.prototype.hasOwnProperty.call(USERS, user) ? USERS[user] : null;

    var cache = CacheService.getScriptCache();
    var failKey = 'fails_' + (cfg ? user : 'unknown');
    if (Number(cache.get(failKey) || 0) >= MAX_FAILS) return json_({ ok: false, error: 'locked' });

    if (!cfg || !safeEqual_(String(req.password || ''), cfg.password)) {
      cache.put(failKey, String(Number(cache.get(failKey) || 0) + 1), LOCK_SECONDS);
      return json_({ ok: false, error: 'auth' });
    }
    cache.remove(failKey);

    if (req.action === 'login') return json_({ ok: true, user: user });
    if (req.action !== 'sync') return json_({ ok: false, error: 'bad-action' });

    lock.waitLock(25000);
    return json_(sync_(cfg.folderId, req.since || '', req.push || {}));
  } catch (err) {
    return json_({ ok: false, error: 'server', detail: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// ---------- Synchroniseren ----------

function sync_(folderId, since, push) {
  var folder = DriveApp.getFolderById(folderId);
  var lib = readJson_(folder, LIBRARY, null) || {};
  COLLECTIONS.forEach(function (name) { lib[name] = lib[name] || {}; });
  lib.deleted = lib.deleted || {};
  lib.workoutIndex = lib.workoutIndex || {}; // workoutId -> 'JJJJ-MM'
  lib.bundles = lib.bundles || {};           // 'JJJJ-MM' -> laatste wijziging (serverklok)
  var libChanged = false;
  // Eén tijdstip voor deze aanvraag: het is zowel de 'serverklok' van wat hier geschreven wordt als de
  // cursor die de app onthoudt. Het loopt altijd vooruit, ook als twee aanvragen in dezelfde milliseconde vallen.
  var now = new Date().toISOString();
  if (lib.lastS && now <= lib.lastS) now = new Date(Date.parse(lib.lastS) + 1).toISOString();
  var cursor = now;

  // 1. wat de app stuurt, samenvoegen: de nieuwste wijziging wint (op updatedAt)
  var tombstones = push.deleted || [];
  var tombMap = lib.deleted;
  var isDeleted = function (collection, id, updatedAt) {
    var t = tombMap[collection + ':' + id];
    return !!t && t.updatedAt >= updatedAt;
  };

  COLLECTIONS.forEach(function (name) {
    (push[name] || []).forEach(function (rec) {
      if (!rec || !rec.id || !rec.updatedAt) return;
      if (isDeleted(name, rec.id, rec.updatedAt)) return;
      var cur = lib[name][rec.id];
      if (cur && cur.updatedAt >= rec.updatedAt) return;
      rec._s = now;
      lib[name][rec.id] = rec;
      delete tombMap[name + ':' + rec.id];
      libChanged = true;
    });
  });

  var bundleCache = {};
  var loadBundle = function (month) {
    if (!bundleCache[month]) bundleCache[month] = { data: readJson_(folder, 'workouts/' + month + '.json', null) || { workouts: {} }, dirty: false };
    return bundleCache[month];
  };

  (push.workouts || []).forEach(function (rec) {
    if (!rec || !rec.id || !rec.updatedAt || !rec.startedAt) return;
    if (isDeleted('workouts', rec.id, rec.updatedAt)) return;
    var month = String(rec.startedAt).slice(0, 7);
    var oldMonth = lib.workoutIndex[rec.id];
    var cur = oldMonth ? loadBundle(oldMonth).data.workouts[rec.id] : null;
    if (cur && cur.updatedAt >= rec.updatedAt) return;
    if (oldMonth && oldMonth !== month) {
      var ob = loadBundle(oldMonth);
      delete ob.data.workouts[rec.id];
      ob.dirty = true;
      lib.bundles[oldMonth] = now;
    }
    var b = loadBundle(month);
    rec._s = now;
    b.data.workouts[rec.id] = rec;
    b.dirty = true;
    lib.bundles[month] = now;
    lib.workoutIndex[rec.id] = month;
    delete tombMap['workouts:' + rec.id];
    libChanged = true;
  });

  tombstones.forEach(function (t) {
    if (!t || !t.id || !t.collection || !t.updatedAt) return;
    var key = t.collection + ':' + t.id;
    var existingTomb = tombMap[key];
    if (existingTomb && existingTomb.updatedAt >= t.updatedAt) return;
    var removed = false;
    if (t.collection === 'workouts') {
      var m = lib.workoutIndex[t.id];
      if (m) {
        var wb = loadBundle(m);
        var w = wb.data.workouts[t.id];
        if (w && w.updatedAt > t.updatedAt) return; // de server heeft een nieuwere versie
        delete wb.data.workouts[t.id];
        wb.dirty = true;
        lib.bundles[m] = now;
        delete lib.workoutIndex[t.id];
        removed = true;
      }
    } else if (COLLECTIONS.indexOf(t.collection) >= 0) {
      var c = lib[t.collection][t.id];
      if (c && c.updatedAt > t.updatedAt) return;
      delete lib[t.collection][t.id];
      removed = true;
    } else {
      return;
    }
    tombMap[key] = { key: key, collection: t.collection, id: t.id, updatedAt: t.updatedAt, _s: now };
    libChanged = true;
  });

  // 2. wegschrijven
  if (libChanged) lib.lastS = now;
  Object.keys(bundleCache).forEach(function (month) {
    if (bundleCache[month].dirty) writeJson_(folder, 'workouts/' + month + '.json', bundleCache[month].data);
  });
  if (libChanged) writeJson_(folder, LIBRARY, lib);

  // 3. wat de app nog niet heeft, terugsturen
  var newer = function (r) { return !since || (r._s || '') > since; };
  var strip = function (r) { var c = {}; for (var k in r) if (k !== '_s') c[k] = r[k]; return c; };
  var out = { ok: true, v: API_VERSION, cursor: cursor, workouts: [], deleted: [] };
  COLLECTIONS.forEach(function (name) { out[name] = []; });
  COLLECTIONS.forEach(function (name) {
    Object.keys(lib[name]).forEach(function (id) { if (newer(lib[name][id])) out[name].push(strip(lib[name][id])); });
  });
  Object.keys(tombMap).forEach(function (k) { if (newer(tombMap[k])) out.deleted.push(strip(tombMap[k])); });
  Object.keys(lib.bundles).forEach(function (month) {
    if (since && lib.bundles[month] <= since) return;
    var data = loadBundle(month).data;
    Object.keys(data.workouts).forEach(function (id) { if (newer(data.workouts[id])) out.workouts.push(strip(data.workouts[id])); });
  });
  return out;
}

// ---------- Hulpfuncties ----------

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function safeEqual_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Pad zoals 'workouts/2026-12.json': de submap wordt aangemaakt als ze nog niet bestaat.
function resolve_(folder, path, create) {
  var parts = path.split('/');
  var name = parts.pop();
  var dir = folder;
  for (var i = 0; i < parts.length; i++) {
    var it = dir.getFoldersByName(parts[i]);
    if (it.hasNext()) dir = it.next();
    else if (create) dir = dir.createFolder(parts[i]);
    else return { dir: null, name: name };
  }
  return { dir: dir, name: name };
}

function readJson_(folder, path, fallback) {
  var r = resolve_(folder, path, false);
  if (!r.dir) return fallback;
  var files = r.dir.getFilesByName(r.name);
  if (!files.hasNext()) return fallback;
  return JSON.parse(files.next().getBlob().getDataAsString());
}

function writeJson_(folder, path, data) {
  var r = resolve_(folder, path, true);
  var text = JSON.stringify(data);
  var files = r.dir.getFilesByName(r.name);
  if (files.hasNext()) files.next().setContent(text);
  else r.dir.createFile(r.name, text, 'application/json');
}
