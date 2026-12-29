import { test } from 'node:test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
test(
  'Account sync rejects stale writes, isolates profiles and invalidates logout',
  { timeout: 20000 },
  async (t) => {
    const child = spawn(process.execPath, ['server.mjs'], {
      windowsHide: true,
      env: {
        ...process.env,
        PORT: '0',
        HOST_BIND: '127.0.0.1',
        PRODDOWN_TEST_MEMORY: '1',
        SARVAM_API_KEY: '',
      },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    t.after(() => child.kill())
    const [line] = await once(child.stdout, 'data')
    const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+/)[0]
    async function call(body, token = '', status = 200) {
      const r = await fetch(url + '/api/account', {
        method: 'POST',
        headers: {
          'X-ProdDown': '1',
          Authorization: 'Bearer ' + token,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })
      assert.equal(r.status, status)
      return r.json()
    }
    const info = { name: 'trainee', password: randomUUID() }
    const first = await call({ ...info, action: 'create' })
    assert.equal(first.version, 0)
    const payload = {
      action: 'save',
      snapshot: { bookmarks: '["042"]', lang: JSON.stringify('od-IN') },
      version: 0,
    }
    await call(payload, '', 401)
    await call(payload, first.token)
    await call(payload, first.token, 409)
    const login = await call({ ...info, action: 'login' })
    assert.deepEqual(login.snapshot, payload.snapshot)
    const second = await call({ ...info, name: 'trainee2', action: 'create' })
    assert.deepEqual(second.snapshot, {})
    await call({ ...payload, snapshot: { lang: JSON.stringify('xx-IN') } }, second.token, 400)
    await call({ ...payload, snapshot: { bad: 'true' } }, second.token, 400)
    await call({ action: 'logout' }, first.token)
    await call({ action: 'read' }, first.token, 401)
    assert.equal((await call({ action: 'read' }, login.token)).version, 1)
  },
)
