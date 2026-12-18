import { test, expect, type Page } from '@playwright/test'
import * as XLSX from 'xlsx'
import { mkdirSync, readFileSync } from 'node:fs'

const visualDir = 'test-results/visual'
mkdirSync(visualDir, { recursive: true })

function watchErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()) })
  page.on('response', (response) => { if (response.status() === 404) errors.push(`404 ${response.url()}`) })
  return errors
}

async function mockEmptyGithub(page: Page) {
  await page.route('https://api.github.com/repos/garyprojects/racingCar', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ size: 0, default_branch: 'main' }),
  }))
}

async function unlockManager(page: Page) {
  await expect(page.getByRole('heading', { name: 'Manager access', exact: true })).toBeVisible()
  await page.getByLabel('Password', { exact: true }).fill('C331abc')
  await page.getByRole('button', { name: 'Unlock manager' }).click()
  await expect(page.getByRole('heading', { name: 'Manage dashboard data' })).toBeVisible()
}

test('public views render workbook data without console or network errors', async ({ page }) => {
  const errors = watchErrors(page)
  await mockEmptyGithub(page)
  await page.goto('/#live')
  await expect(page.getByRole('heading', { name: 'Final Race', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Pause automatic rotation' }).click()
  await expect(page.locator('.results-table tbody tr')).toHaveCount(16)
  await expect(page.locator('.results-table tbody tr').first()).toContainText('Leung Sin Hong')
  await expect(page.locator('.results-table tbody tr').first()).toContainText('聖三一堂中學')
  await page.screenshot({ path: `${visualDir}/desktop-live.png`, fullPage: true })

  await page.getByRole('button', { name: 'Next race' }).click()
  await expect(page.getByRole('heading', { name: 'First Round Result', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'All Races', exact: true }).click()
  await expect(page.locator('.race-card')).toHaveCount(11)
  await expect(page.getByText('新秀組')).toHaveCount(0)
  await expect(page.getByText('挑戰組')).toHaveCount(0)
  await expect(page.getByText('Team Standings')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /First Round Result/ }).first()).toBeVisible()
  await page.screenshot({ path: `${visualDir}/desktop-races.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('game and result edits persist and export to a valid workbook', async ({ page }) => {
  const errors = watchErrors(page)
  await mockEmptyGithub(page)
  await page.goto('/#manage')
  await unlockManager(page)
  await expect(page.locator('.games-editor tbody tr')).toHaveCount(20)
  const showFirstRound = page.getByRole('checkbox', { name: 'Show First Round Result', exact: true })
  await showFirstRound.uncheck()
  await expect(page.getByText('Saved in this browser')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Show First Round Result', exact: true })).not.toBeChecked()

  await page.getByRole('button', { name: 'Add game' }).click()
  await expect(page.locator('.games-editor tbody tr')).toHaveCount(21)
  const addedRow = page.locator('.games-editor tbody tr').last()
  await addedRow.locator('input[aria-label="Race title"]').fill('Race No.19 Test')
  await addedRow.getByRole('button', { name: 'Delete Race No.19 Test' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.locator('.games-editor tbody tr')).toHaveCount(20)

  await page.getByRole('tab', { name: /Race results/ }).click()
  await expect(page.locator('.results-editor tbody tr')).toHaveCount(16)
  await page.locator('input[aria-label="Completed laps"]').first().fill('19')
  await page.getByRole('button', { name: 'Add result row' }).click()
  const newResult = page.locator('.results-editor tbody tr').last()
  await newResult.locator('input[aria-label="Driver name"]').fill('黃曉東')
  await expect(newResult.locator('input[aria-label="School"]')).toHaveValue('獅子會蔣翠琼中學')
  await newResult.getByRole('button', { name: 'Delete result for 黃曉東' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.locator('.results-editor tbody tr')).toHaveCount(16)
  await page.screenshot({ path: `${visualDir}/desktop-manager.png`, fullPage: true })

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export Excel' }).click()
  const download = await downloadPromise
  const path = await download.path()
  expect(path).toBeTruthy()
  const workbook = XLSX.read(readFileSync(path!), { type: 'buffer' })
  const finalRows = XLSX.utils.sheet_to_json(workbook.Sheets['Final Race Result'], { header: 1 }) as unknown[][]
  expect(finalRows[1][2]).toBe(19)
  expect(workbook.SheetNames).toEqual(['metadata', 'drivers', 'First Round Result', 'Final Race Result', 'Qualify', 'Final'])
  expect(errors).toEqual([])
})

test('Excel upload replaces the active browser dataset', async ({ page }) => {
  const errors = watchErrors(page)
  await mockEmptyGithub(page)
  await page.goto('/#manage')
  await unlockManager(page)
  await page.locator('input[type=file]').setInputFiles('public/data.xlsx')
  await expect(page.getByText(/data\.xlsx loaded/)).toBeVisible()
  await expect(page.locator('.upload-zone strong')).toHaveText('data.xlsx')
  await expect(page.locator('.games-editor tbody tr')).toHaveCount(20)
  expect(errors).toEqual([])
})

test('mobile views stay within the viewport and controls remain usable', async ({ page }) => {
  const errors = watchErrors(page)
  await mockEmptyGithub(page)
  await page.setViewportSize({ width: 375, height: 812 })
  for (const view of ['live', 'races', 'manage']) {
    await page.goto(`/#${view}`)
    await expect(page.getByRole('heading', { name: 'Christmas Cup Inter-school RC Car Competition 2026' })).toBeVisible()
    if (view === 'live') await page.getByRole('button', { name: 'Pause automatic rotation' }).click()
    if (view === 'manage') {
      await unlockManager(page)
      await expect(page.locator('.games-editor tbody tr')).toHaveCount(20)
    }
    const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, viewport: window.innerWidth }))
    expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport)
    await page.screenshot({ path: `${visualDir}/mobile-${view}.png`, fullPage: true })
  }
  expect(errors).toEqual([])
})


test('manager requires the password, remembers the tab, and locks on demand', async ({ page }) => {
  const errors = watchErrors(page)
  await mockEmptyGithub(page)
  await page.goto('/#manage')
  await expect(page.getByRole('heading', { name: 'Manager access', exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Manage dashboard data' })).toHaveCount(0)

  await page.getByLabel('Password', { exact: true }).fill('incorrect')
  await page.getByRole('button', { name: 'Unlock manager' }).click()
  await expect(page.getByRole('alert')).toContainText('Incorrect password')
  await unlockManager(page)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Manage dashboard data' })).toBeVisible()
  await page.getByRole('button', { name: 'Lock manager' }).click()
  await expect(page.getByRole('heading', { name: 'Manager access', exact: true })).toBeVisible()
  await page.screenshot({ path: `${visualDir}/desktop-password.png`, fullPage: true })
  expect(errors).toEqual([])
})

test('GitHub workbook is preferred when the repository provides data.xlsx', async ({ page }) => {
  const errors = watchErrors(page)
  await page.route('https://api.github.com/repos/garyprojects/racingCar', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ size: 1, default_branch: 'main' }),
  }))
  await page.route('https://api.github.com/repos/garyprojects/racingCar/git/trees/main?recursive=1', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ tree: [{ path: 'data.xlsx', type: 'blob' }] }),
  }))
  await page.route('https://raw.githubusercontent.com/garyprojects/racingCar/main/data.xlsx', (route) => route.fulfill({
    status: 200,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    body: readFileSync('public/data.xlsx'),
  }))
  await page.goto('/#live')
  await expect(page.getByRole('heading', { name: 'Final Race', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Manage data' }).click()
  await unlockManager(page)
  await expect(page.getByText('GitHub workbook', { exact: true })).toBeVisible()
  await expect(page.locator('.upload-zone strong')).toHaveText('data.xlsx · GitHub')
  expect(errors).toEqual([])
})
