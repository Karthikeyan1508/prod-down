import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const out = '.data/review/'
await mkdir(out, { recursive: true })
const sample = resolve(out + 'sample.wav')
const wav = await fetch(base + '/api/speak', {
  method: 'POST',
  headers: { 'X-ProdDown': '1', 'Content-Type': 'application/json' },
  body: JSON.stringify({
    text: 'Which seat did the two passengers book?',
    person: 'Priya',
    lang: 'en-IN',
  }),
})
assert.ok(wav.ok)
await writeFile(sample, new Uint8Array(await wav.arrayBuffer()))
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--use-file-for-fake-audio-capture=' + sample,
  ],
})
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(37000)
  const track = []
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.url().includes('/api/')) {
      track.push([r.url().split('/').at(-1), r.status()])
      console.log(track.at(-1))
    }
  })
  const waitFor = (route) => page.waitForResponse((r) => r.url().endsWith('/api/' + route))
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.incidentRow').filter({ hasText: 'Seat double booking' }).click()
  await page.getByRole('button', { name: 'Start simulation' }).click()
  await page.locator('.canvas').waitFor()
  await page.screenshot({ path: out + 'laptop.png' })
  await page.getByLabel('Team language').selectOption('kn-IN')
  const first = waitFor('speak')
  await page.getByText('Join call', { exact: true }).click()
  const greeting = await first
  assert.equal(greeting.status(), 200)
  assert.equal(greeting.request().postDataJSON().lang, 'kn-IN')
  await page.getByTitle('Record voice').click()
  await page.getByTitle('Stop recording').waitFor()
  await page.waitForTimeout(4100)
  const second = waitFor('speak')
  second.catch(() => {})
  const trans = waitFor('listen')
  await page.getByTitle('Stop recording').click()
  const rt = await trans
  assert.equal(rt.status(), 200)
  console.log('Generated mic sample:', (await rt.json()).text)
  assert.equal((await second).status(), 200)
  await page.screenshot({ path: out + 'call.png' })
  await page.getByText('Leave call').click()
  // Joining the bridge makes the next real QA result audible in the selected language.
  await page.getByText('Join call', { exact: true }).click()
  await page.locator('nav button:nth-child(3)').click()
  const fromQA = page.waitForResponse(
    (r) => r.url().endsWith('/api/speak') && r.request().postDataJSON().person === 'Ananya',
  )
  fromQA.catch(() => {})
  await page.getByRole('button', { name: 'Run 6 tests' }).click()
  const spokenQA = await fromQA
  assert.equal(spokenQA.status(), 200)
  assert.equal(spokenQA.request().postDataJSON().lang, 'kn-IN')
  await page.locator('.bubble[data-topic=tested]').waitFor()
  await page.screenshot({ path: out + 'teamCall.png' })
  await page.getByText('Leave call').click()
  await page.locator('nav button:nth-child(2)').click()
  const ocr = waitFor('parse')
  await page.getByText('Scan with Document AI').last().click()
  assert.equal((await ocr).status(), 200)
  await page.getByText('OCR text 2').click()
  await page.getByText('Translate to English').click()
  await page
    .getByText(/booked my seat|my seat.*booked/i)
    .first()
    .waitFor()
  await page.locator('nav button:nth-child(4)').click()
  await page.getByText('Dictate', { exact: true }).click()
  await page.getByText('Stop recording', { exact: true }).waitFor()
  await page.waitForTimeout(3300)
  const dictation = waitFor('listen')
  await page.getByText('Stop recording', { exact: true }).click()
  assert.equal((await dictation).status(), 200)
  await page.waitForFunction(() => document.querySelector('.form textarea').value.length > 0)
  await page
    .locator('.form textarea')
    .fill(
      'Both requests read seat 12A as available before either write. A unique constraint per trip and seat rejects the second passenger. Six replays verify that exactly one ticket is confirmed.',
    )
  await page.getByText('Assess response').click()
  await page.locator('.skills').waitFor()
  assert.ok(track.every(([, code]) => code === 200))
  assert.deepEqual(errors, [])
  console.log('Passed live browser workflow')
} finally {
  await browser.close()
}
