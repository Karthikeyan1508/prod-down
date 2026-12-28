import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const dir = '.data/review/'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
})
const p = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  colorScheme: 'dark',
  reducedMotion: 'reduce',
})
const errors = []
p.on('pageerror', (e) => {
  console.log(e)
  errors.push(e.message)
})
p.setDefaultTimeout(6200)
const button = (name) => p.getByRole('button', { name, exact: true })
const click = (name) => button(name).click()
const nav = (name) => p.locator('nav button').filter({ hasText: name }).click()
const line = (topic) => p.locator('[data-topic="' + topic + '"]').last()
const shot = async (name) => {
  await p.evaluate(() => document.fonts.ready)
  await p.screenshot({ path: dir + name + '.png', animations: 'disabled' })
}
const fit = async () =>
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    'Workspace extends beyond the viewport',
  )
const resize = async (width, height) => {
  await p.setViewportSize({ width, height })
  await fit()
}
let sent
try {
  await p.route('**/api/chat', (route) => {
    sent = route.request().postDataJSON()
    return route.fulfill({ json: { text: 'Look at the version returned after the promotion.' } })
  })
  await p.goto(base + '/#run/056/0')
  await p.locator('.signal').first().waitFor()
  await line('intro').waitFor()
  assert.match(await p.locator('.node0 small').innerText(), /SKU-8/)
  assert.match(await p.locator('.node2 small').innerText(), /899/)
  await shot('roomNight')
  await click('Switch to light mode')
  await shot('roomDay')
  await resize(1366, 768)
  await shot('roomLaptop')
  await resize(390, 844)
  await shot('roomPhone')
  await click('War room')
  await shot('roomChat')
  await click('I’m on it')
  await line('ack').waitFor()
  await click('Close')
  for (const w of [320, 375, 600, 760, 980, 1024, 1150, 1280, 1440]) await resize(w, 900)
  await click('Switch to dark mode')
  await p.locator('.chart1.signal').click()
  await p.getByRole('dialog', { name: 'Incident metric' }).waitFor()
  await shot('roomSignal')
  await click('Share ₹200 in war room')
  await line('signal').waitFor()
  await line('signal').getByText('View evidence').click()
  await line('explore').waitFor()
  await nav('Simulator')
  await p.getByTitle('Rewind to start').click()
  await p.getByTitle('Next event (→)').click()
  await p
    .getByRole('log')
    .getByText(/promotion is already active/)
    .waitFor()
  await nav('Patch lab')
  await click('Run 6 tests')
  await line('tested').waitFor()
  assert.match(await line('tested').innerText(), /Promotion starts/)
  await shot('roomFailed')
  await click('Replay failure')
  await p.locator('.nodes').waitFor()
  assert.equal(await p.getByLabel('Replay source').inputValue(), 'patched')
  await click('Post update')
  await line('status').waitFor()
  await click('Message Arjun')
  await p.getByLabel('Message', { exact: true }).fill('Is that price current?')
  await click('Send message')
  await p.getByRole('log').getByText('Look at the version returned after the promotion.').waitFor()
  assert.equal(sent.person, 'Arjun')
  assert.ok(sent.context.includes('Promotion starts') && sent.context.includes('₹200'))
  await nav('Patch lab')
  await click('changedKey')
  await click('Run 6 tests')
  await line('recovery').waitFor()
  await shot('roomFixed')
  assert.equal(await button('Replay failure').count(), 0)
  await p.getByTitle('Incident timeline').click()
  await p
    .locator('.audit')
    .getByText(/6\/6 passed/)
    .waitFor()
  await shot('roomTrail')
  await click('Close timeline')
  await p.reload()
  await line('recovery').waitFor()
  assert.equal(await p.locator('[data-topic="recovery"]').count(), 1)
  assert.equal(await p.locator('[data-topic="ack"]').count(), 1)
  await p.getByTitle('Engineer profile & settings').click()
  await click('Restart incident')
  await click('Restart simulation')
  await p.locator('.nodes').waitFor()
  assert.equal(await p.locator('[data-topic="tested"]').count(), 0)
  await p.getByTitle('Pause session timer').click()
  await p.getByText('Paused', { exact: true }).waitFor()
  await p.getByTitle('Resume session timer').click()
  assert.deepEqual(errors, [])
  console.log(
    'Passed crew reactions, evidence link, failure replay, team context, recovery, reset, pause, history and responsive checks.',
  )
} catch (e) {
  await shot('roomError')
  throw e
} finally {
  await browser.close()
}
