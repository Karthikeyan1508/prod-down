import { supportedLanguage } from './src/languages.mjs'
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { library } from './src/incidents.mjs'

const derive = promisify(scrypt)
const digest = (value) => createHash('sha256').update(value).digest('hex')
const ttl = 7 * 24 * 3600000
function valid(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false
  for (const [key, v] of Object.entries(data)) {
    if (typeof v !== 'string' || v.length > 160000) return false
    let item
    try {
      item = JSON.parse(v)
    } catch {
      return false
    }
    if (
      key === 'bookmarks' &&
      Array.isArray(item) &&
      item.every((id) => library.some((c) => c.id === id))
    )
      continue
    if (key === 'role' && [0, 1, 2, 3].includes(item)) continue
    if (key === 'lang' && supportedLanguage(item)) continue
    if (key === 'name' && typeof item === 'string' && item.length <= 28) continue
    if (key === 'selected' && library.some((c) => c.id === item)) continue
    if (!/^run:\d{3}:[0-3]$/.test(key) || !library.some((c) => key.split(':')[1] === c.id)) return false
    if (
      !item ||
      !Number.isFinite(item.elapsed) ||
      !Array.isArray(item.messages) ||
      !Array.isArray(item.visited) ||
      !Array.isArray(item.scores) ||
      !['Evidence', 'Patch lab', 'Simulator', 'Report'].includes(item.page) ||
      typeof item.patch !== 'string'
    )
      return false
  }
  return true
}
export function accounts(app, bad) {
  let db
  function init() {
    if (db) return
    mkdirSync('.data', { recursive: true })
    db = new DatabaseSync(
      process.env.PRODDOWN_TEST_MEMORY === '1' ? ':memory:' : '.data/practice.sqlite',
    )
    db.exec(`CREATE TABLE IF NOT EXISTS profiles (
    name TEXT PRIMARY KEY, salt BLOB NOT NULL, verifier BLOB NOT NULL,
    version INTEGER DEFAULT 0, snapshot TEXT NOT NULL DEFAULT '{}'
   );
   CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, name TEXT NOT NULL, expires INTEGER NOT NULL);`)
  }
  app.post('/api/account', async (req, res) => {
    init()
    const { action, name, password, version, snapshot } = req.body || {}
    const now = Date.now()
    db.prepare('DELETE FROM sessions WHERE expires<=?').run(now)
    if (action === 'create' || action === 'login') {
      if (
        typeof name !== 'string' ||
        !/^[a-z0-9_-]{3,28}$/.test(name) ||
        typeof password !== 'string' ||
        password.length < 12 ||
        password.length > 128
      )
        throw bad('Choose a 3–28 character username and a 12–128 character passphrase.')
      const user = db.prepare('SELECT salt,verifier FROM profiles WHERE name=?').get(name)
      const salt = user?.salt || randomBytes(16)
      const verifier = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 67108864 })
      if (action === 'create') {
        if (
          !db
            .prepare('INSERT OR IGNORE INTO profiles(name,salt,verifier) VALUES(?,?,?)')
            .run(name, salt, verifier).changes
        )
          throw bad('Choose a different username.', 409)
      } else if (!user || !timingSafeEqual(verifier, user.verifier))
        throw bad('Username or passphrase did not match.', 401)
      const token = randomBytes(32).toString('hex')
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), name, Date.now() + ttl)
      const row = db.prepare('SELECT version,snapshot FROM profiles WHERE name=?').get(name)
      return res.json({ token, name, version: row.version, snapshot: JSON.parse(row.snapshot) })
    }
    const hash = digest(req.get('authorization')?.replace(/^Bearer /, '') || '')
    const session = db.prepare('SELECT name FROM sessions WHERE hash=? AND expires>?').get(hash, now)
    if (!session) throw bad('Sign in again to sync. Your practice is still in this tab.', 401)
    if (action === 'logout') {
      db.prepare('DELETE FROM sessions WHERE hash=?').run(hash)
      return res.json({ ok: true })
    }
    if (action === 'save') {
      if (!Number.isInteger(version) || !valid(snapshot)) throw bad('Could not validate practice data.')
      const changed = db
        .prepare('UPDATE profiles SET version=version+1,snapshot=? WHERE name=? AND version=?')
        .run(JSON.stringify(snapshot), session.name, version)
      if (!changed.changes)
        throw bad('Another tab has newer practice data. Review the conflict in your profile.', 409)
      return res.json({ version: version + 1 })
    }
    if (action !== 'read') throw bad('Unknown account action.')
    const row = db.prepare('SELECT version,snapshot FROM profiles WHERE name=?').get(session.name)
    res.json({ version: row.version, snapshot: JSON.parse(row.snapshot) })
  })
}
