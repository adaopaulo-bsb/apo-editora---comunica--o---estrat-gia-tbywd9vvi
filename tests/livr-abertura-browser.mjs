import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const deps = process.env.APO_AUDIT_DEPS
assert.ok(deps)
const { chromium } = createRequire(join(deps, 'package.json'))('playwright')
const base = process.env.APO_AUDIT_URL ?? 'http://127.0.0.1:4173'
assert.equal(new URL(base).hostname, '127.0.0.1')
const browser = await chromium.launch()
try {
  for (const width of [375, 1366]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'no-preference', serviceWorkers: 'block' })
    await ctx.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin ? route.continue() : route.abort())
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.bringToFront()
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    const abertura = page.locator('[data-livr-abertura]')
    const rever = page.getByRole('button', { name: 'Rever abertura' })
    const pular = page.getByRole('button', { name: 'Pular abertura' })
    await abertura.waitFor({state:'attached'})
    console.log('Estado inicial V4:', await abertura.evaluate(e=>({ estado:e.dataset.estado, visibility:document.visibilityState, width:innerWidth, height:innerHeight })))
    await abertura.waitFor({state:'visible'})
    assert.equal(await abertura.getAttribute('aria-hidden'), 'true')
    assert.equal(await abertura.evaluate(e => getComputedStyle(e).pointerEvents), 'none')
    assert.equal(await abertura.locator('button,a,input,[tabindex]').count(), 0)
    const dur = await abertura.locator('.livr-abertura-marca').evaluate(e=>e.getAnimations()[0].effect.getTiming().duration)
    assert.equal(dur,4650)
    const pausada = async ms => {
      await abertura.evaluate((e,t)=>e.getAnimations({subtree:true}).forEach(a=>{a.pause();a.currentTime=t}),ms)
      return abertura.locator('.letter,.sound').evaluateAll(es=>es.map(e=>e.getAnimations()[0].effect.getComputedTiming().progress===1))
    }
    for(const [ms,n] of [[300,0],[1100,1],[1640,2],[2180,3],[2720,4],[3430,5]]) {
      if (ms!==300) { await pular.click(); await rever.click() }
      assert.deepEqual(await pausada(ms), Array.from({length:5},(_,i)=>i<n), 'Pousos ordenados')
    }
    const filter = await abertura.locator('.sound').evaluate(e=>getComputedStyle(e).filter)
    assert.match(filter,/255, 199, 39/)
    await pausada(3640)
    assert.doesNotMatch(await abertura.locator('.sound').evaluate(e=>getComputedStyle(e).filter),/255, 199, 39/)
    await pular.click()
    assert.equal(await rever.evaluate(e=>e===document.activeElement),true)
    await rever.click()
    await page.keyboard.press('Tab')
    await abertura.waitFor({state:'hidden'})
    await rever.click()
    await abertura.waitFor({state:'visible'})
    await abertura.waitFor({state:'hidden',timeout:6000})
    assert.equal(await page.locator('[data-livr-marca-em-movimento]').count(),0)
    const switchMotion=page.getByRole('switch',{name:'Animações'})
    await switchMotion.click()
    await page.reload()
    assert.equal(await abertura.isHidden(),true)
    assert.equal(await rever.isDisabled(),true)
    await switchMotion.click()
    await rever.click()
    await page.emulateMedia({reducedMotion:'reduce'})
    await abertura.waitFor({state:'hidden'})
    assert.equal(await rever.isDisabled(),true)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.goto(base+'/#audiolivros')
    assert.equal(await abertura.isHidden(),true)
    await page.goto(base+'/acessibilidade')
    assert.equal(await abertura.count(),0)
    assert.deepEqual(errors,[])
    await ctx.close()
    console.log('Abertura V4 validada: '+width+'px.')
  }
} finally { await browser.close() }
