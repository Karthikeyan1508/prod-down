import { test } from 'node:test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'

test(
  'practice server works without credentials and only exposes public data',
  { timeout: 12000 },
  async (t) => {
    const child = spawn(process.execPath, ['server.mjs'], {
      windowsHide: true,
      env: { ...process.env, PORT: '0', SARVAM_API_KEY: '', HOST_BIND: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    t.after(() => child.kill())
    const [line] = await once(child.stdout, 'data')
    const url = line.toString().match(/http:\/\/127\.0\.0\.1:\d+/)[0]
    const status = await fetch(url + '/api/status')
    assert.deepEqual(await status.json(), { configured: false })
    for (const file of ['.env.local', 'server.mjs', '.data/review/sample.wav', 'src/main.tsx']) {
      const r = await fetch(url + '/' + file)
      assert.equal(r.status, 404)
    }
    const receipt = await fetch(url + '/api/receipt/0')
    assert.equal(receipt.headers.get('content-type'), 'application/pdf')
    assert.equal(
      Buffer.from(await receipt.arrayBuffer())
        .subarray(0, 4)
        .toString(),
      '%PDF',
    )
    const call = (origin) =>
      fetch(url + '/api/chat', { method: 'POST', headers: { Origin: origin, 'X-ProdDown': '1' } })
    assert.equal((await call('https://example.invalid')).status, 403)
    assert.equal((await call(url)).status, 503)
  },
)
