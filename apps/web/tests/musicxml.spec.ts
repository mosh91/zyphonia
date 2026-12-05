import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0"><work><work-title>Quiet Study</work-title></work>
<part-list><score-part id="P1"><part-name>Melody</part-name></score-part><score-part id="P2"><part-name>Piano</part-name></score-part></part-list>
<part id="P1"><measure number="1"><note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration></note></measure></part>
<part id="P2"><measure number="1">
<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note>
<note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration></note>
</measure></part></score-partwise>`

test('rejects a custom XML declaration, imports named parts and restores the review and original source', async ({ page }) => {
  await page.goto('/learn/songs')
  const input = page.getByLabel('Choose a MusicXML file')
  const upload = (source: string) => input.setInputFiles({
    name: 'study.musicxml', mimeType: 'application/xml', buffer: Buffer.from(source),
  })
  await upload('<!DOCTYPE score-partwise SYSTEM "https://example.invalid/partwise.dtd"><score-partwise/>')
  await expect(page.getByRole('alert')).toContainText('no custom document declarations')
  await upload(xml)
  await expect(page.getByLabel('Song title')).toHaveValue('Quiet Study')
  await page.getByRole('button', { name: 'Save MusicXML and practice' }).click()
  await page.getByLabel('Score part').selectOption({ label: 'Piano · 2 steps' })
  await page.getByRole('button', { name: 'Start exercise' }).click()
  await page.locator('[data-note="60"]').focus()
  await page.keyboard.press('a')
  await page.keyboard.press('s')
  await expect(page.getByRole('button', { name: 'Play again' })).toBeEnabled()
  await page.getByRole('link', { name: 'Practice planner' }).click()
  await page.reload()
  await page.getByRole('link', { name: 'Quiet Study · Part 2, section 1' }).last().click()
  await expect(page.getByLabel('Score part')).toHaveValue('1')
  await expect(page.getByText('Last result: 100% pitch accuracy')).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations).toEqual([])
  await page.getByRole('link', { name: 'Settings', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download backup' }).click()
  const backup = await download
  const data: Buffer[] = []
  for await (const chunk of await backup.createReadStream()) data.push(chunk)
  expect(JSON.parse(Buffer.concat(data).toString()).songs).toMatchObject([{ source: xml, musicxml: true }])
  await page.getByLabel('Choose a backup file').setInputFiles(await backup.path())
  await page.getByRole('button', { name: 'Restore backup' }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()
})
