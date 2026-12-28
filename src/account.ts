type Snapshot = Record<string, string>
type Profile = { name: string; token: string; version: number; snapshot: Snapshot; base: Snapshot }
const key = 'proddown:account'
let user: Profile | null = null
try {
  user = JSON.parse(sessionStorage.getItem(key) || 'null')
} catch {}
const keep = () => sessionStorage.setItem(key, JSON.stringify(user))
const suffix = (key: string) => key.slice('proddown:'.length)
export function getEntry(key: string) {
  return user ? (user.snapshot[suffix(key)] ?? null) : localStorage.getItem(key)
}
export function setEntry(key: string, value: string) {
  if (!user) {
    localStorage.setItem(key, value)
    return
  }
  if (user.snapshot[suffix(key)] === value) return
  user.snapshot[suffix(key)] = value
  keep()
  schedule()
}
export function accountName() {
  return user?.name
}
let message = user ? 'Saved in this tab' : 'Guest'
let conflict = false
let working: Promise<void> | null = null
let timer = 0
const listeners = new Set<() => void>()
export const watch = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export const state = () => message
export const conflicted = () => conflict
function announce(text: string) {
  message = text
  listeners.forEach((l) => l())
}
async function api(body: object) {
  const r = await fetch('/api/account', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-ProdDown': '1',
      ...(user ? { Authorization: 'Bearer ' + user.token } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Profile unavailable.')
  return data
}
export async function login(action: string, name: string, password: string, copy: boolean) {
  const data = await api({ action, name: name.trim().toLowerCase(), password })
  const snapshot = { ...data.snapshot }
  if (action === 'create' && copy) {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!
      if (/^proddown:(run:\d{3}:[0-3]|role|name|selected|lang|bookmarks)$/.test(k))
        snapshot[suffix(k)] = localStorage.getItem(k)
    }
  }
  user = { ...data, snapshot, base: data.snapshot }
  keep()
  if (copy && action === 'create') await sync()
  location.reload()
}
function schedule() {
  if (!timer && !conflict)
    timer = window.setTimeout(() => {
      timer = 0
      void sync()
    }, 12000)
}
export function sync(resolve?: 'server' | 'tab') {
  if (!user || working) return working || Promise.resolve()
  const profile = user
  working = (async () => {
    announce('Syncing…')
    const other = await api({ action: 'read' })
    if (profile !== user) return
    let both = false,
      changed = false
    const merged = { ...profile.snapshot }
    for (const k of Object.keys(other.snapshot)) {
      if (other.snapshot[k] === profile.base[k] || other.snapshot[k] === merged[k]) continue
      if (merged[k] !== profile.base[k]) {
        if (!resolve) {
          both = true
          break
        }
        if (resolve === 'tab') continue
      }
      merged[k] = other.snapshot[k]
      changed = true
    }
    if (both || (changed && location.hash.startsWith('#run/'))) {
      conflict = both
      announce(
        both ? 'Two versions saved. Choose which to keep.' : 'Remote changes · return to dashboard',
      )
      return
    }
    const dirty = Object.keys(merged).some((k) => merged[k] !== other.snapshot[k])
    const result = dirty
      ? await api({ action: 'save', snapshot: merged, version: other.version })
      : other
    if (profile !== user) return
    // A run can change during the request. Preserve any newer local edits.
    if (changed)
      for (const k of Object.keys(other.snapshot))
        if (
          merged[k] === other.snapshot[k] &&
          (resolve === 'server' || profile.snapshot[k] === profile.base[k])
        )
          profile.snapshot[k] = merged[k]
    profile.base = merged
    profile.version = result.version
    conflict = false
    keep()
    announce('Synced · ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
    if (changed && !location.hash.startsWith('#run/')) location.reload()
  })()
    .catch((e) => announce(e.message || 'Sync failed. Try again.'))
    .finally(() => {
      working = null
    })
  return working
}
export async function logout() {
  if (working) await working
  if (!user) return
  if (
    Object.keys(user.snapshot).some((k) => user!.snapshot[k] !== user!.base[k]) &&
    !window.confirm('Unsynced changes in this tab will be lost. Sign out anyway?')
  )
    return
  try {
    await api({ action: 'logout' })
  } catch {
    /* Always allow local sign-out. */
  }
  sessionStorage.removeItem(key)
  user = null
  location.reload()
}
