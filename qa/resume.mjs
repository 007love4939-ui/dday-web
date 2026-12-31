import assert from 'node:assert/strict'
import { withServer, chromium, watch, shot, save } from './fixture.mjs'

await withServer(async ({ url }) => {
  const browser = await chromium()
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const issues = await watch(page)
  const press = selector => page.locator(selector).click({ timeout: 40000 })
  const ready = async () => {
    await page.waitForSelector('#hud #timer')
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 60000 })
  }
  try {
    await page.goto(url)
    await press('[data-size="3"]')
    await press('[data-rules="fast"]')
    await press('[data-team="0"]')
    await press('#start')
    await ready()
    await press('#auto')
    assert.equal(await page.locator('#speed').count(),0)
    await page.waitForFunction(() => {
      const [m,s] = document.querySelector('#timer').textContent.split(':').map(Number)
      return m*60+s >= 16
    }, null, {timeout:120000})
    const scene = await shot(page, 'solo-combat')
    await press('#menu')
    await press('#save')
    const read = () => page.evaluate(() => {
      const {slot,state} = JSON.parse(localStorage.getItem('dday8:solo'))
      const me = state.units.find(u=>u.slot === slot && u.kind==='hero')
      return {slot, seed:state.seed, time:state.time, wave:state.wave, hero:me.code, gold:me.gold, items:me.items}
    })
    const before = await read()
    assert(before.time>=16 && before.wave>=2)
    await page.reload()
    await press('#resume')
    await ready()
    await page.waitForFunction(min => {
      const [m,s]=document.querySelector('#timer').textContent.split(':').map(Number)
      return m*60+s>min
    },before.time,{timeout:45000})
    await press('#menu')
    await press('#save')
    const after = await read()
    assert.equal(before.seed, after.seed)
    assert.equal(before.hero, after.hero)
    assert.equal(before.slot, after.slot)
    assert(after.time>before.time && after.wave>=before.wave)
    assert.deepEqual(issues,[])
    await save('solo-resume',{before,after,scene,issues})
    console.log('Saved and resumed',before,after)
  } finally { await browser.close() }
})
