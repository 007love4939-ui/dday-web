import assert from 'node:assert/strict'
import { withServer, save, chromium, watch, shot } from './fixture.mjs'
const mobile = { viewport:{width:915,height:412}, deviceScaleFactor:1, isMobile:true, hasTouch:true }
const desktop = { viewport:{width:1366,height:768} }
const report = []
async function exercise(browser, url, isMobile) {
  const tag = isMobile ? 'mobile' : 'desktop'
  const page = await browser.newPage(isMobile ? mobile : desktop)
  const issues = await watch(page)
  const images = []
  const entry = { tag, images, issues }
  report.push(entry)
  const get = selector => page.locator(selector).first()
  const click = selector => isMobile ? get(selector).tap() : get(selector).click()
  try {
    await page.goto(url)
    await get('#solo').waitFor({state:'visible'})
    await click('#solo')
    const size = isMobile ? 1 : 3
    await click('[data-size="' + size + '"]')
    await click('[data-team="' + Number(!isMobile) + '"]')
    if (await get('#roster').isVisible()) await click('#roster')
    await page.locator('[data-hero]:visible').first().click()
    await page.evaluate(() => document.fonts.ready)
    images.push(await shot(page,tag+'-lobby'))
    await click('#start')
    await get('#hud').waitFor({state:'visible',timeout:50000})
    await get('#minimap').waitFor({state:'visible'})
    await get('#auto').waitFor({state:'visible'})
    await click('#auto')
    await page.waitForFunction(() => {
      const c = [...document.querySelectorAll('canvas')].find(el => el.clientWidth > innerWidth*.65)
      return c && c.width > 0 && c.height > 0
    })
    await page.waitForLoadState('networkidle',{timeout:15000}).catch(()=>{})
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    images.push(await shot(page, tag+'-battle'))
    if (!isMobile) {
      await page.keyboard.press('Space')
      await page.keyboard.press('KeyX')
      await page.mouse.click(710,312,{button:'right'})
      await page.keyboard.press('KeyQ')
      await page.keyboard.press('Escape')
    }
    if (await get('#resume').isVisible()) await click('#resume')
    await click('#shop')
    images.push(await shot(page, tag+'-shop'))
    await page.keyboard.press('Escape')
    if (await get('#resume').isVisible()) await click('#resume')
    await click('#menu')
    await get('#resume').waitFor()
    images.push(await shot(page, tag+'-pause'))
    if (await get('#save').isVisible()) await click('#save')
    if (await get('#resume').isVisible()) await click('#resume')
    entry.pass = issues.length===0
    assert.deepEqual(issues,[])
  } catch (e) {
    entry.error = String(e)
    await shot(page,tag+'-failure').catch(()=>{})
    console.error(tag, e.message, issues, (await page.locator('body').innerText()).slice(0,900))
  } finally {
    await page.close()
  }
}
await withServer(async ({url}) => {
  const browser = await chromium()
  try {
    for (const mode of [false,true]) await exercise(browser,url,mode)
  } finally { await browser.close() }
})
await save('browser',report)
console.log(JSON.stringify(report))
assert(report.length===2 && report.every(r=>r.pass))
