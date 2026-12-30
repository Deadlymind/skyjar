import { chromium, firefox, webkit } from 'playwright'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { serve } from '../tools/serve.mjs'
import { shelfJourney, turnJar, zoomContrast, brokenTips } from './regression.mjs'
import { interruptedInstall } from './install.mjs'

const server = serve(0)
await once(server, 'listening')
const home = 'http://127.0.0.1:' + server.address().port + '/'
const screens = [[1440, 900], [390, 844]]
const looks = ['classic', 'new']

async function journey(engine, browser, width, height, look) {
  const context = await browser.newContext({ viewport: {width, height}, hasTouch: width < 500, reducedMotion: 'reduce', colorScheme: 'light' })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('request', r => { if (/^https?:/.test(r.url()) && !r.url().startsWith(home)) errors.push(r.url()) })
  page.setDefaultTimeout(30000)
  const scene = name => page.waitForFunction(name => window.skyjar?.now.name === name, name)
  const press = text => page.getByRole('button', {name: text, exact: true}).click()
  const start = () => page.goto(home + '?look=' + look)
  try {
    await start()
    await page.waitForFunction(() => window.ready && skyjar.now.evening.shown?.length > 0)
    assert.equal(await page.locator('html').getAttribute('data-look') || 'classic', look)
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    if (look === 'new') {
      const caption = await page.locator('#caption').textContent()
      await press('Next burst')
      assert.notEqual(await page.locator('#caption').textContent(), caption)
      await press('Previous burst')
      assert.equal(await page.locator('#caption').textContent(), caption)
    }
    await page.evaluate(turnJar)
    await page.setInputFiles('#file', {name: 'photo.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bad')})
    await scene('trouble')
    assert.match(await page.innerText('#words'), /That is a photo/)
    // Synthetic excerpt of the repository's example, for engines without H.264.
    await page.setInputFiles('#file', 'test/show.webm')
    async function readFilm() {
      await page.waitForFunction(() => ['check','tap','nothing','trouble'].includes(skyjar.now.name), null, {timeout: 80000})
      if (await page.evaluate(() => skyjar.now.name === 'tap')) { await press('Start'); await scene('check') }
    }
    await readFilm()
    if (await page.evaluate(() => skyjar.now.name !== 'check')) {
      console.log(engine.name(), 'WebM unavailable', await page.innerText('#words'))
      await page.setInputFiles('#file', 'example.mp4')
      await readFilm()
    }
    await scene('check')
    assert(await page.locator('#which').textContent())
    await press('Not a burst')
    await page.locator('#words .made button').filter({hasText: 'Put it back'}).click()
    await scene('check')
    await page.locator('#words .side .main').click()
    await page.waitForFunction(() => skyjar.now.name === 'done' || (skyjar.now.name === 'ear' && skyjar.now.ear.ready), null, {timeout: 50000})
    if (await page.evaluate(() => skyjar.now.name === 'ear')) await press('This one fits')
    await scene('done')
    const author = await page.innerText('#words .facts')
    const status = await page.textContent('#shelf-status')
    assert(status)
    await page.locator('.pane .link').first().click()
    assert.equal(await page.textContent('#shelf-status'), '')
    await page.locator('.undo button').first().click()
    assert.equal(await page.textContent('#shelf-status'), status)
    if (engine === chromium && look === 'new' && await page.getByRole('button', { name: 'How high was it?' }).count()) {
      await press('How high was it?')
      await scene('exact')
      for (const theme of ['dark', 'light']) {
        await page.locator('[data-theme-toggle]').click()
        assert.equal(await page.getAttribute('html', 'data-theme'), theme)
        for (const z of [3, 1]) {
          await page.locator('.choice input[value="' + z + '"]').check()
          assert(await page.evaluate(zoomContrast) >= 4.5, theme + ' ' + z + '× zoom')
        }
      }
      await press('Done')
      await scene('done')
    }
    await press('Give it a name')
    await page.fill('#jar-name', 'Jade 金')
    await press('Keep the name')
    await scene('done')
    assert((await page.innerText('#shelf')).includes('Jade 金'))
    await press('Change the name')
    await page.fill('#jar-name', look === 'classic' ? '' : '    ')
    await press('Keep the name')
    await scene('done')
    assert(!(await page.innerText('#shelf')).includes('Jade 金'))
    assert(await page.evaluate(async () => {
      const { shelf } = await import('/src/shelf.js')
      return !shelf.file().includes('Jade 金') && !localStorage['skyjar.shelf'].includes('Jade 金')
    }))
    await press('Give it a name')
    await page.fill('#jar-name', 'Jade 金')
    await press('Keep the name')
    await scene('done')
    await press('Send this jar')
    const offered = page.waitForEvent('download')
    await press('Save a picture')
    const image = readFileSync(await (await offered).path())
    assert.deepEqual([...image.subarray(0, 2)], [255, 216])
    assert(image.length > 15000)
    const gift = await page.evaluate(async () => (await import('/src/share.js')).linkOf(skyjar.now.evening.shown[skyjar.now.chosen]))
    assert.equal(new URL(gift).search, look === 'new' ? '?look=new' : '')
    const tab = await context.newPage()
    await tab.goto(gift)
    await tab.waitForFunction(() => window.skyjar?.now.name === 'guest')
    await tab.waitForFunction(() => window.ready)
    if (await tab.evaluate(() => !!skyjar.sill)) assert.equal(await tab.locator('.fallback').count(), 0)
    const received = await tab.innerText('#words')
    assert(received.includes('Jade 金'))
    const delay = author.match(/came ([\d.]+) seconds/)
    if (delay) assert(received.includes(delay[0]))
    await tab.goto('about:blank')
    await tab.goto(gift.slice(0, -18))
    await tab.waitForFunction(() => window.skyjar?.now.name === 'trouble')
    await tab.close()
    await page.goBack()
    await scene('done')
    await page.evaluate(() => document.querySelector('[data-switch]').focus())
    assert.equal(await page.getAttribute('[data-switch]', 'target'), '_blank')
    await page.reload()
    await page.waitForFunction(() => window.skyjar?.now.name === 'example')
    await page.waitForSelector('.pane')
    assert((await page.innerText('#shelf')).includes('Jade 金'))
    const backup = page.waitForEvent('download')
    await page.locator('#export').click()
    const file = readFileSync(await (await backup).path())
    assert(JSON.parse(file).jars.some(j => j.own === 'Jade 金'))
    await page.locator('.pane .link').first().click()
    await page.reload()
    await page.locator('.undo button').first().click()
    await page.setInputFiles('#backup', {name:'skyjar.json',mimeType:'application/json',buffer:file})
    await page.waitForFunction(() => document.querySelector('#file-status').textContent.includes('already'))
    assert.deepEqual(errors, [])
    console.log(engine.name(), width, look, 'film, correction, result, picture, gift, shelf, reload passed')
  } catch (err) {
    console.log(engine.name(), width, look, errors, await page.innerText('#words').catch(() => 'page unavailable'))
    throw err
  } finally { await context.close() }
}

try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch()
    try {
      for (const [width,height] of screens) for (const look of looks) await journey(engine, browser, width, height, look)
      if (engine === chromium) {
        const install = await browser.newPage()
        await interruptedInstall(async (url,probe) => {
          await install.goto(url)
          return install.evaluate(probe)
        })
        await install.close()
        // Hold the application module back to inspect the very first gift frame.
        const preview = await browser.newPage({ viewport: { width: 390, height: 660 }, serviceWorkers: 'block' })
        await preview.route('**/src/app.js', route => route.fulfill({ contentType: 'text/javascript', body: '' }))
        for (const look of looks) {
          await preview.goto(home + '?look=' + look + '#j=pending')
          assert(await preview.locator('.gift > svg').isVisible())
          assert(await preview.locator('#words').isHidden())
          if (look === 'classic') assert(await preview.evaluate(() => document.querySelector('#shelf').getBoundingClientRect().top >= innerHeight))
        }
        await preview.unroute('**/src/app.js')
        for (const look of looks) {
          await preview.goto(home + '?look=' + look + '&test=words')
          await preview.waitForFunction(() => window.ready)
          assert.match(await preview.title(), /^⟦.*⟧$/)
          await preview.evaluate(() => { document.documentElement.style.fontSize = '200%' })
          await preview.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
          if (look === 'classic') assert(await preview.evaluate(() => {
            const heading = document.querySelector('#words h1').getBoundingClientRect()
            const still = document.querySelector('.still img').getBoundingClientRect()
            return heading.bottom < still.top + still.height * .35
          }))
          await preview.goto(home + '?look=' + look)
          await preview.waitForFunction(() => window.ready)
          await preview.evaluate(() => { document.documentElement.style.fontSize = '200%' })
          for (const [width, height] of [[320,568],[844,390]]) {
            await preview.setViewportSize({ width, height })
            assert.deepEqual(await preview.evaluate(brokenTips), [], look + ' tips at ' + width)
          }
          await preview.setViewportSize({ width: 390, height: 660 })
        }
        await preview.close()
        const page = await browser.newPage({ viewport: { width: 844, height: 390 } })
        await page.goto(home)
        await page.waitForFunction(() => window.ready)
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%' })
        assert(await page.evaluate(() => document.querySelector('#words .main').getBoundingClientRect().bottom <= innerHeight))
        await page.evaluate(() => { document.documentElement.style.fontSize = '' })
        const result = await page.evaluate(shelfJourney)
        for (const [key, value] of Object.entries(result)) assert.ok(value, key)
        await page.close()
      }
    } finally { await browser.close() }
  }
} finally { server.close() }
