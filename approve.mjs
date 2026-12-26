#!/usr/bin/env node
// Watch the npm staged packages page. Click "approve" when it is
// enabled, then click the passkey button. Stop with Ctrl-C, or close
// the browser window.

import { chromium } from 'playwright'

import { spawnSync } from 'node:child_process'

const whoami = async () => {
  const result = spawnSync('bash', ['-c', 'npm whoami'], { encoding: 'utf8' })
  // die like the whoami if it fails
  const { status, signal } = result
  if (status || signal !== null) {
    process.stderr.write(result.stderr)
    process.stdout.write(result.stdout)
    console.error({ status, signal })
    if (status) {
      process.exit(status)
    } else if (signal) {
      process.kill(process.pid, signal)
      await new Promise(() => setTimeout(() => process.exit(1), 500))
    }
  }
  return result.stdout.trim()
}

// Edit these if npmjs.com changes its layout.
const PAGE = `https://www.npmjs.com/settings/${
  await whoami()
}/staged-packages`
const APPROVE = /approve/i
const PASSKEY = /security key|passkey/i
const INTERVAL = 60_000
const SETTLE = 5_000

const log = msg => console.log(new Date().toLocaleTimeString(), msg)

// Use the installed Chrome, because it can use Touch ID. The profile
// folder keeps the npm login between runs.
const browser = await chromium.launchPersistentContext(
  new URL('.chrome-profile', import.meta.url).pathname,
  { channel: 'chrome', chromiumSandbox: true, headless: false, viewport: null },
)
const page = browser.pages()[0] ?? (await browser.newPage())
await page.goto(PAGE)

let approved = false
while (true) {
  if (!page.url().startsWith(PAGE)) {
    log(`on ${page.url()}, log in to continue`)
    await page.waitForURL(u => u.href.startsWith(PAGE), { timeout: 0 })
  }
  await page.waitForLoadState('networkidle')
  // The page shows a stale enabled button for a short time after an
  // approval.
  await page.waitForTimeout(SETTLE)

  const approve = page
    .getByRole('button', { name: APPROVE, disabled: false })
    .first()

  if (await approve.count()) {
    log('clicking approve')
    await approve.click()
    approved = true
    const passkey = page.getByRole('button', { name: PASSKEY }).first()
    // npm can skip the passkey step soon after a previous one.
    if (await passkey.waitFor({ timeout: 10_000 }).then(() => true, () => false)) {
      log('clicking passkey button')
      await passkey.click()
      // Do not reload while the Touch ID prompt is open.
      await passkey.waitFor({ state: 'hidden', timeout: 0 })
      log('passkey step done')
    } else {
      log('no passkey button')
    }
  } else if (approved) {
    log('no enabled approve button left, done')
    break
  } else {
    log('no enabled approve button')
    await page.waitForTimeout(INTERVAL)
  }

  await page.goto(PAGE)
}

await browser.close()
