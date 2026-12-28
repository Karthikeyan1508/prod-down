import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
})
const out = '.data/review/'
await mkdir(out, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })
  page.setDefaultTimeout(5400)
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: out + name + '.png', fullPage: true, animations: 'disabled' })
  }
  const click = async (t) => page.getByText(t, { exact: true }).first().click()
  const nav = async (t) => page.locator('nav button').filter({ hasText: t }).click()
  await page.goto(base, { waitUntil: 'networkidle' })
  await page.locator('.incidentRow').filter({ hasText: 'Seat double booking' }).click()
  await page.getByRole('button', { name: 'Start simulation' }).click()
  await page.locator('.canvas').waitFor()
  await shot('main')
  await page.getByTitle('Switch to light mode').click()
  await shot('day')
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByTitle('Switch to dark mode').waitFor()
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('phone')
  await page.getByTitle('Switch to dark mode').click()
  await shot('phone-dark')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  await page.locator('.mobileWar').click()
  await page.getByText('Join call').waitFor()
  await page.locator('.mobileWar').click()
  await page.setViewportSize({ width: 1300, height: 780 })
  await page.getByTitle('Rewind to start').click()
  await page.getByTitle('Next event (→)').click()
  await click('Database')
  await page.getByText(/No tickets written/).waitFor()
  await nav('Evidence')
  await shot('evidence')
  await click('BK10294')
  await page.locator('.selected').first().waitFor()
  await nav('Patch lab')
  await page.locator('.cm-content').waitFor()
  await click('Run 6 tests')
  await page.getByText('2 / 6 passed', { exact: true }).waitFor()
  await click('Patch reference & examples')
  await click('Load atomic insert')
  await click('Run 6 tests')
  await page.getByText('6 / 6 passed', { exact: true }).waitFor()
  await page.getByTitle('Switch to light mode').click()
  await shot('patch')
  await click('Inspect')
  await page.getByText('One booking', { exact: true }).waitFor()
  await nav('Report')
  await shot('debrief')
  await page
    .locator('.form textarea')
    .fill(
      'Both requests read seat 12A as free before either write. A unique atomic insert rejects the losing passenger. All six orders confirm one ticket.',
    )
  await page.route('**/api/assess', (route) => route.fulfill({ json: { scores: [89, 90, 76, 94, 65] } }))
  await click('Assess response')
  if (await page.locator('.toast').isVisible()) await page.locator('.toast').click()
  await shot('review')
  await page.getByTitle('Switch to dark mode').click()
  await shot('review-night')
  await click('Investigate notifications')
  await click('Patch reference & examples')
  await click('Load conditional notification')
  await click('Run 6 tests')
  await click('Review incident')
  await page.getByText('Incident resolved').waitFor()
  await shot('done')
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByText('Incident resolved').waitFor()
  const dl = page.waitForEvent('download')
  await click('Export')
  assert.equal((await dl).suggestedFilename(), 'INC-042-review.md')
  await page.getByTitle('Engineer profile & settings').click()
  await click('Restart incident')
  await click('Restart simulation')
  await page.getByText('Conflict detected').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Passed: mobile, rewind, evidence, both patches, replay, assessment UI (stub), persistence, export and reset.',
  )
} finally {
  await browser.close()
}
