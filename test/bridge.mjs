import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const out = '.data/review/'
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' })
const errors = []
p.on('pageerror', (e) => {
  console.log(e)
  errors.push(e.message)
})
p.setDefaultTimeout(12000)
const click = (name, page = p) => page.getByRole('button', { name, exact: true }).click()
const shot = (name) => p.screenshot({ path: out + name + '.png', animations: 'disabled' })
const fit = async () =>
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true)
const credentials = { name: 'demo_' + randomUUID().slice(0, 10), password: randomUUID() }
async function log(page, create = false) {
  await page.getByTitle('Engineer profile', { exact: true }).click()
  await page.locator('.profileSync summary').click()
  if (create) await click('New account', page)
  await page.locator('[name=user]').fill(credentials.name)
  await page.locator('[name=password]').fill(credentials.password)
  if (create) await page.locator('[name=copy]').check()
  await click(create ? 'Create account' : 'Sign in', page)
  await page.locator('main>.local').filter({ hasText: 'Synced' }).waitFor()
}
try {
  await p.route('**/api/crew', (r) =>
    r.fulfill({ json: { index: 0, question: 'How should we verify this finding?' } }),
  )
  await p.goto(base + '/#run/056/0')
  await click('I’m on it')
  await click('Response')
  await p.locator('.delegates button').filter({ hasText: 'Ananya' }).click()
  await p
    .locator('.findings')
    .getByText(/Independent replay/)
    .waitFor()
  await click('1× clock')
  await shot('response')
  await click('Back to incident')
  await p.locator('[data-topic=agent]').first().waitFor()
  await p.locator('.bridge.hot').waitFor({ timeout: 19000 })
  assert.match(await p.locator('.title .sev').innerText(), /SEV 1/)
  await shot('escalation')
  await p.getByTitle('Pause session timer').click()
  const t = await p.locator('.clock').innerText()
  await p.waitForTimeout(1200)
  assert.equal(t, await p.locator('.clock').innerText())
  await p.getByTitle('Resume session timer').click()
  await click('Response · 4×')
  await click('Apply mitigation')
  await click('Back to incident')
  await p.locator('.bridge.calm').waitFor()
  await p.locator('nav button').filter({ hasText: 'Patch lab' }).click()
  await click('Run 6 tests')
  await click('Response · 4×')
  await p.locator('.runbook summary').click()
  await click('Start 5% canary')
  await p.locator('.runbook .primary').click()
  await click('Back to incident')
  await click('changedKey')
  await click('Run 6 tests')
  await p.getByText('All workloads verified').waitFor()
  await p.getByTitle('Return to dashboard').click()
  await click('Insights')
  await p.locator('.learnGrid').waitFor()
  await shot('insights')
  await click('Switch to light mode')
  await shot('learnDay')
  for (const width of [320, 390, 740, 768, 820, 930, 1024, 1440]) {
    await p.setViewportSize({ width, height: 900 })
    await fit()
    if (width === 390) await shot('insightsPhone')
  }
  await log(p, true)
  await p.locator('.reviewRow').waitFor()
  await click('Dashboard')
  await p.locator('.incidentRow').filter({ hasText: 'Image worker crashes' }).click()
  await click('Start simulation')
  await p.getByRole('heading', { name: 'Image worker crashes' }).waitFor()
  await p.getByTitle('Return to dashboard').click()
  await p.locator('main>.local').filter({ hasText: 'Synced' }).waitFor()
  const other = await browser.newPage()
  await other.goto(base)
  await log(other)
  await other.locator('nav button').filter({ hasText: 'My sessions' }).click()
  await other.locator('.run').first().waitFor()
  assert.equal(await other.locator('.run').count(), 2)
  await other.getByTitle('Engineer profile', { exact: true }).click()
  await click('Sign out', other)
  await other.getByText('No sessions yet').waitFor()
  assert.deepEqual(errors, [])
  console.log(
    'Escalation, assignments, containment, rollback, insights, browser sync and sign-out passed.',
  )
} catch (e) {
  await shot('bridgeFailure')
  throw e
} finally {
  await browser.close()
}
