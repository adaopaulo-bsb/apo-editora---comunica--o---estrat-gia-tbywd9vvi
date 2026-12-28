import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { join } from 'node:path'

const deps = process.env.APO_AUDIT_DEPS
assert.ok(deps, 'Informar pasta isolada de dependências Playwright.')
const { chromium } = createRequire(join(deps, 'package.json'))('playwright')
const base = process.env.APO_AUDIT_URL ?? 'http://127.0.0.1:4173'
assert.equal(new URL(base).hostname, '127.0.0.1', 'Somente fixture local.')
const browser = await chromium.launch(process.env.APO_CHROMIUM_PATH
  ? { executablePath: process.env.APO_CHROMIUM_PATH, args: ['--no-sandbox'] }
  : {})
const expected = ['/capas/dv.jpg','/capas/fc1.jpg','/capas/fc2.jpg','/capas/stf.jpg','/capas/cartas.jpg'].sort()
try {
  for (const width of [320,375,640,1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin
      ? route.continue() : route.abort())
    const page = await context.newPage()
    await page.goto(base, { waitUntil: 'networkidle' })
    await page.locator('#inicio').waitFor()
    assert.doesNotMatch(await page.locator('main').innerText(), /Anuário da Advocacia Pública/i)
    assert.equal(await page.locator('img[src*="anuario"], img[alt*="Anuário"], main svg.flutua').count(), 0)
    assert.equal(await page.locator('header').getByRole('link',{name:'Editora Livr, página inicial'}).count(), 1)
    assert.equal(await page.getByRole('button',{name:'Reduzir animações'}).count(), 1)
    assert.match(await page.locator('#equipe').innerText(), /Jornalista e psicólogo/)
    assert.match(await page.locator('#equipe').innerText(), /Jornalismo/)
    const covers = page.locator('#inicio img[src^="/capas/"]')
    assert.deepEqual((await covers.evaluateAll(nodes => nodes.map(n=>n.getAttribute('src')))).sort(),expected)
    assert.deepEqual((await page.locator('#obras article img').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('src')))).sort(),expected)
    await page.waitForFunction(()=>[...document.querySelectorAll('#inicio img[src^="/capas/"]')].every(i=>i.complete&&i.naturalWidth))
    assert.ok(await covers.evaluateAll(nodes=>nodes.every(n=>!!n.alt.trim())))
    const assertBounds = async () => {
      const geometry = await covers.evaluateAll(nodes => {
        const stage=nodes[0].parentElement.parentElement.getBoundingClientRect()
        return nodes.map(n=>{
          const r=n.getBoundingClientRect()
          return {src:n.getAttribute('src'),y:r.y,inside:r.left>=stage.left && r.right<=stage.right && r.top>=stage.top && r.bottom<=stage.bottom}
        })
      })
      assert.ok(geometry.every(g=>g.inside), 'As cinco capas cabem no mosaico em '+width+': '+JSON.stringify(geometry))
    }
    await assertBounds()
    await page.emulateMedia({reducedMotion:'no-preference'})
    await page.waitForFunction(()=>document.querySelector('#inicio img.flutua')?.getAnimations().length>0)
    for (const time of [0,1250,2500,3750]) {
      await covers.evaluateAll((nodes,t)=>nodes.forEach(node=>node.getAnimations().forEach(anim=>{anim.pause();anim.currentTime=t})),time)
      await assertBounds()
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1), 'Sem rolagem horizontal em '+width)
    const filter = page.getByRole('group',{name:'Filtrar obras por área'})
    await page.getByRole('button',{name:'Ver obras de Jornalismo',exact:true}).focus()
    await page.keyboard.press('Enter')
    assert.equal(await filter.getByRole('button',{name:'Jornalismo',exact:true}).getAttribute('aria-pressed'),'true')
    assert.equal(await page.locator('#obras article').count(),0)
    const status=page.locator('#obras [role="status"]')
    assert.equal(await status.isVisible(),true)
    assert.match(await status.innerText(),/0 obras encontradas.*Nenhuma obra desta área/)
    for (const [name,count] of [['Todas',5],['Contos e crônicas',3],['Poesia',1],['Jurídico',2],['Todas',5]]) {
      const button=filter.getByRole('button',{name,exact:true})
      await button.focus()
      await page.keyboard.press('Space')
      assert.equal(await button.getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#obras article').count(),count)
      assert.match(await status.textContent(),new RegExp('^'+count+' obra'))
    }
    if (width>=768) {
      const grid=page.locator('#obras article').last().locator('..')
      const [g,c]=[await grid.boundingBox(),await page.locator('#obras article').last().boundingBox()]
      assert.ok(g&&c&&Math.abs(g.x+g.width/2-(c.x+c.width/2))<2,'Última obra centralizada, sem coluna vazia lateral isolada')
    }
    if (process.env.APO_HOME_PREVIEW_DIR && [375,1280].includes(width)) {
      const dir=process.env.APO_HOME_PREVIEW_DIR
      await page.evaluate(()=>document.fonts.ready)
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
      await page.waitForFunction(()=>window.scrollY===0)
      await page.getByRole('link',{name:'Menu, voltar ao início da página'}).waitFor({state:'hidden'})
      const heroEnd=await page.locator('#inicio').evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom+window.scrollY))
      await page.setViewportSize({width,height:heroEnd+2})
      await page.screenshot({path:join(dir,`Livr_Home_${width}.png`),animations:'disabled'})
      await page.locator('#inicio').screenshot({path:join(dir,`Livr_Mosaico_${width}.png`),animations:'disabled'})
      await page.locator('#obras').screenshot({path:join(dir,`Livr_Portfolio_${width}.png`),animations:'disabled'})
    }
    console.log(`Home e filtros verificados: ${width}px.`)
    await context.close()
  }
} finally {
  await browser.close()
}
