import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { library, levels, roleTitles } from '../src/incidents.mjs'
import { runSuite } from '../src/workloads.mjs'
import { fixes } from './policies.mjs'
const base = process.env.BASE_URL || 'http://127.0.0.1:4173'
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
})
const out = '.data/review/'
await mkdir(out, { recursive: true })
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    colorScheme: 'dark',
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(4000)
  const errors = []
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  const shot = async (name, fullPage = false) => {
    await p.evaluate(() => document.fonts.ready)
    await p.screenshot({ path: out + name + '.png', fullPage, animations: 'disabled' })
  }
  const click = async (name) => p.getByRole('button', { name, exact: true }).first().click()
  const nav = (name) => p.locator('nav button').filter({ hasText: name }).click()
  const fit = async () =>
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
      'page too wide',
    )
  await p.goto(base, { waitUntil: 'networkidle' })
  await p.locator('.roleChoice').first().waitFor()
  await shot('hub')
  await click('Switch to light mode')
  await shot('hubLight', true)
  await click('Switch to dark mode')
  await p.setViewportSize({ width: 390, height: 844 })
  await shot('hubMobile', true)
  await fit()
  await p.locator('.incidentRow').first().click()
  await shot('hubSheet')
  await click('Close preview')
  await p.evaluate(() => scrollTo(0, 0))
  for (const [width, height] of [
    [320, 680],
    [768, 900],
    [960, 720],
    [1280, 720],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height })
    await fit()
    if (width === 1366) await shot('hubLaptop')
    if (width >= 1280) {
      const rect = await p.locator('.launch').boundingBox()
      assert.ok(rect.y + rect.height <= height, 'Start button outside ' + width + ' by ' + height)
    }
  }
  for (let i = 0; i < roleTitles.length; i++) {
    await click(roleTitles[i])
    const recommended = library.find((c) => c.role === i)
    assert.equal(await p.locator('.brief h2').innerText(), recommended.title)
    assert.equal(await p.locator('.goal p').innerText(), recommended.objective)
    if (i === 1) await shot('hubBooking')
  }
  await click(roleTitles[0])
  for (const c of library) {
    await p.locator('.incidentRow').filter({ hasText: c.title }).click()
    await p.locator('.brief h2').getByText(c.title, { exact: true }).waitFor()
    await p
      .locator('.poster')
      .screenshot({ path: out + 'cover-' + c.kind + '.png', animations: 'disabled' })
  }
  await p.evaluate(() => scrollTo(0, 0))
  for (const lvl of levels) {
    await click(lvl)
    assert.equal(await p.locator('.incidentRow').count(), 3)
  }
  await click('All levels')
  await p.getByLabel('Search incidents').fill('payment')
  assert.equal(await p.locator('.incidentRow').count(), 1)
  await p.getByTitle('Clear search').click()
  await p.getByTitle('Bookmark incident', { exact: true }).click()
  await p.getByTitle('Show bookmarks').click()
  assert.equal(await p.locator('.incidentRow').count(), 1)
  await p.getByTitle('Show all incidents').click()
  assert.equal(await p.locator('.clock').count(), 0)
  await p.route('**/api/assess', (r) => r.fulfill({ json: { scores: [85, 42, 52, 90, 80] } }))
  for (const c of library.filter((x) => x.fields.length)) {
    await click(roleTitles[c.role])
    await p.locator('.incidentRow').filter({ hasText: c.title }).click()
    await click('Start simulation')
    await p.locator('.nodes').waitFor()
    assert.equal(await p.locator('h1').textContent(), c.title)
    if (c.kind === 'payments') await shot('charges')
    await p.getByTitle('Rewind to start').click()
    await p.getByTitle('Next event (→)').click()
    await click('Service state')
    await nav('Evidence')
    await p.getByText(c.artifacts[0][0], { exact: true }).waitFor()
    if (c.kind === 'payments') await shot('chargesEvidence')
    await nav('Patch lab')
    if (c.kind === 'payments') {
      await click('Edit JSON')
      await p.locator('.cm-content').waitFor()
      await p.locator('.cm-content').press('Control+a')
      await p.keyboard.insertText('{"key": "missing"}')
      await click('Run 6 tests')
      await p.getByRole('alert').waitFor()
      await click('Reset')
      await click('Settings')
    }
    const run = 'Run ' + runSuite(c).length + ' tests'
    await click(run)
    assert.ok((await p.locator('td.red').count()) >= 1)
    for (const value of Object.values(fixes[c.kind])) {
      await p
        .locator('.choiceSet button')
        .filter({ hasText: new RegExp('^' + value + '$') })
        .first()
        .click()
    }
    await click(run)
    await p.getByText('All workloads verified').waitFor()
    if (c.kind === 'stream') await shot('queueLab', true)
    await p.getByText('Inspect', { exact: true }).first().click()
    await p
      .locator('.timelineTitle')
      .getByText(/Verified · /)
      .waitFor()
    await p.getByLabel('Replay source').selectOption('original')
    await p
      .locator('.timelineTitle')
      .getByText(/Check failed/)
      .waitFor()
    await p.getByLabel('Replay source').selectOption('patched')
    await nav('Report')
    await p.getByLabel('Incident explanation').fill(c.cause + ' ' + c.fix)
    await click('Assess response')
    await p.getByText('Incident resolved').waitFor()
    await p.getByTitle('Return to dashboard').click()
    await p.locator('.library').waitFor()
    console.log(c.id, c.title, 'passed')
  }
  await nav('My sessions')
  await p.locator('.history .run').first().waitFor()
  assert.equal(await p.locator('.run').count(), 8)
  await shot('history', true)
  await p.locator('.run').last().click()
  await p.getByText('Incident resolved').waitFor()
  await p.getByTitle('Return to dashboard').click()
  await click(roleTitles[3])
  await p.locator('.incidentRow').filter({ hasText: library[0].title }).click()
  await click('Start simulation')
  await p.getByRole('heading', { name: library[0].title }).waitFor()
  assert.equal(await p.locator('.clock').textContent(), '00:00')
  for (const width of [320, 390, 768, 1024, 1180]) {
    await p.setViewportSize({ width, height: 844 })
    await fit()
    if (width === 390) await shot('mobileCharges', true)
  }
  await p.getByTitle('Return to dashboard').click()
  await p.locator('.roleChoice').first().waitFor()
  await click('Resume simulation')
  await p.getByRole('heading', { name: library[0].title }).waitFor()
  await p.locator('.clock').waitFor()
  await p.getByTitle('Return to dashboard').click()
  await click(roleTitles[0])
  await click('Review simulation')
  await p.getByText('Incident resolved').waitFor()
  await p.getByTitle('Return to dashboard').click()
  await p.locator('.roleChoice').first().waitFor()
  await fit()
  await p.setViewportSize({ width: 390, height: 844 })
  await click(roleTitles[2])
  await click('Advanced')
  await p.locator('.incidentRow').filter({ hasText: 'Cascading gateway failure' }).click()
  await click('Review simulation')
  await p.getByText('Incident resolved').waitFor()
  await p.getByTitle('Return to dashboard').click()
  // Start the same incident under a role that hasn't completed it.
  await click(roleTitles[1])
  await click('Advanced')
  await p.locator('.incidentRow').filter({ hasText: 'Cascading gateway failure' }).click()
  await click('Start simulation')
  await p.locator('.nodes').waitFor()
  await fit()
  await nav('Patch lab')
  await click('Run 8 tests')
  await fit()
  await p.getByText('Inspect', { exact: true }).first().click()
  await p.getByLabel('Replay source').waitFor()
  await fit()
  await shot('retryPhone', true)
  await p.getByTitle('Return to dashboard').click()
  await p.locator('.roleChoice').first().waitFor()
  await fit()
  assert.deepEqual(errors, [])
  console.log(
    'Passed role isolation, history, filters, bookmarks, 8 complete exercises and 5 layout sizes.',
  )
} finally {
  await browser.close()
}
