// Draait het echte apps-script/Code.gs met nagebootste Google-diensten (Drive in het geheugen, Cache, Lock).
import fs from 'node:fs'
import vm from 'node:vm'

export function makeEnv() {
  const root = { folders: {}, files: {} } // map-structuur in het geheugen
  const mkFolder = (node) => ({
    getFoldersByName: (n) => iter(node.folders[n] ? [mkFolder(node.folders[n])] : []),
    createFolder: (n) => (node.folders[n] = { folders: {}, files: {} }) && mkFolder(node.folders[n]),
    getFilesByName: (n) => iter(node.files[n] !== undefined ? [mkFile(node, n)] : []),
    createFile: (n, text) => { node.files[n] = text },
  })
  const mkFile = (node, n) => ({ getBlob: () => ({ getDataAsString: () => node.files[n] }), setContent: (t) => { node.files[n] = t } })
  const iter = (arr) => { let i = 0; return { hasNext: () => i < arr.length, next: () => arr[i++] } }
  const folders = { F_K: { folders: {}, files: {} }, F_N: { folders: {}, files: {} } }
  const store = new Map()
  const ctx = {
    DriveApp: { getFolderById: (id) => mkFolder(folders[id]) },
    CacheService: { getScriptCache: () => ({ get: (k) => store.get(k) ?? null, put: (k, v) => store.set(k, v), remove: (k) => store.delete(k) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this } }) },
    console,
  }
  vm.createContext(ctx)
  let src = fs.readFileSync(new URL('../../apps-script/Code.gs', import.meta.url), 'utf8')
  src = src.replace(/var USERS = \{[\s\S]*?\n\};/, "var USERS = { kirano: { password: 'pw-k', folderId: 'F_K' }, nico: { password: 'pw-n', folderId: 'F_N' } };")
  vm.runInContext(src, ctx)
  const run = (body) => JSON.parse(vm.runInContext('doPost', ctx)({ postData: { contents: JSON.stringify(body) } }).text)
  const call = (body) => { const t = Date.now(); while (Date.now() - t < 2); return run(body) }
  return { call, folders }
}

