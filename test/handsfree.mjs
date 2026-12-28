import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import ffmpeg from '@ffmpeg-installer/ffmpeg'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const out = resolve('.data/review')
await mkdir(out, { recursive: true })
const sample = out + '/capture-simulated.wav'
const r = await fetch(base + '/api/speak', {
  method: 'POST',
  headers: { 'X-ProdDown': '1', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: 'Arjun, which price did the customer see on the product page?',
    person: 'Priya',
    lang: 'en-IN',
  }),
})
assert.equal(r.status, 200)
await writeFile(out + '/turn-original.wav', new Uint8Array(await r.arrayBuffer()))
execFileSync(
  ffmpeg.path,
  [
    '-loglevel',
    'error',
    '-y',
    '-i',
    out + '/turn-original.wav',
    '-af',
    'adelay=1600,apad=pad_len=160000',
    '-ac',
    '1',
    '-ar',
    '48000',
    sample,
  ],
  { windowsHide: true },
)
const qa = await fetch(base + '/api/speak', {
  method: 'POST',
  headers: { 'X-ProdDown': '1', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: 'Ananya, can you run the tests please?',
    person: 'Priya',
    lang: 'en-IN',
  }),
})
assert.equal(qa.status, 200)
await writeFile(out + '/turn-qa.wav', new Uint8Array(await qa.arrayBuffer()))
const turns = out + '/two-turns.wav'
execFileSync(
  ffmpeg.path,
  [
    '-loglevel',
    'error',
    '-y',
    '-i',
    sample,
    '-i',
    out + '/turn-qa.wav',
    '-filter_complex',
    '[0:a]aresample=48000[a];[1:a]aresample=48000,apad=pad_len=280000[b];[a][b]concat=n=2:v=0:a=1',
    '-ac',
    '1',
    '-ar',
    '48000',
    turns,
  ],
  { windowsHide: true },
)
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--use-file-for-fake-audio-capture=' + turns,
  ],
})
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })
try {
  p.setDefaultTimeout(42000)
  const errors = [],
    events = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', (r) => {
    if (r.url().includes('/api/')) {
      const route = r.url().split('/').at(-1)
      console.log(route, r.status())
      events.push([route, r.status()])
    }
  })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  await p.goto(base + '/#run/056/0', { waitUntil: 'networkidle' })
  await click('Join call')
  await click('Hands-free')
  await p.getByText('Mic on', { exact: false }).waitFor()
  await p.waitForFunction(() => document.querySelectorAll('.bubble.self').length >= 1)
  await p.screenshot({ path: out + '/bridgeVoice.png' })
  await p.waitForFunction(() => document.querySelectorAll('.bubble.self').length >= 2)
  const requestedAt = Date.now()
  await click('Mute')
  await p.waitForFunction(
    () => document.querySelectorAll('.bubble.self').length === 2 && !document.querySelector('.busy'),
  )
  await p
    .locator('[data-author=Ananya][data-topic=agent]')
    .filter({ hasText: 'Assigned check' })
    .filter({ hasText: /independent replay/ })
    .first()
    .waitFor()
  console.log('Voice-to-result delay after transcription (ms)', Date.now() - requestedAt)
  await p.screenshot({ path: out + '/qaAssignment.png' })
  await click('Leave call')
  await p.locator('[data-topic="agent"]').first().waitFor()
  assert.ok(events.filter(([x, n]) => x === 'listen' && n === 200).length >= 2)
  assert.ok(events.filter(([x, n]) => x === 'chat' && n === 200).length >= 1)
  if (!events.some(([x, n]) => x === 'crew' && n === 200))
    await p.waitForResponse((r) => r.url().endsWith('/api/crew') && r.status() === 200, {
      timeout: 65000,
    })
  assert.ok(events.some(([x, n]) => x === 'crew' && n === 200))
  assert.deepEqual(errors, [])
  console.log('Two automatic voice turns, autonomous planning and hang-up passed')
} catch (e) {
  await p.screenshot({ path: out + '/failedVoice.png' })
  throw e
} finally {
  await browser.close()
}
