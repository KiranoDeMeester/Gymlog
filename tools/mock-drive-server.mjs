// Lokale nabootsing van het Apps Script, om de hele app te testen zonder Google.
// Gebruik: node tools/mock-drive-server.mjs [poort]   (wachtwoorden: pw-k en pw-n)
import http from 'node:http'
import { makeEnv } from '../tests/helpers/gas-env.js'

const { call } = makeEnv()
const port = Number(process.argv[2] || 8787)
let offline = false
let oldScript = false // doet alsof het Drive-script nog de oude versie is

http
  .createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Headers', '*')
    if (req.method === 'OPTIONS') return res.writeHead(204).end()
    if (req.url === '/__offline') { offline = true; return res.end('offline') }
    if (req.url === '/__online') { offline = false; return res.end('online') }
    if (req.url === '/__oldscript') { oldScript = true; return res.end('old') }
    if (req.url === '/__newscript') { oldScript = false; return res.end('new') }
    if (req.url === '/__state') return res.end('{}')
    if (offline) return res.destroy()
    let body = ''
    req.on('data', (c) => (body += c))
    req.on('end', () => {
      let out
      try { out = call(JSON.parse(body)) } catch (e) { out = { ok: false, error: 'server' } }
      if (oldScript) delete out.v
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify(out))
    })
  })
  .listen(port, () => console.log(`mock-drive op http://localhost:${port}`))
