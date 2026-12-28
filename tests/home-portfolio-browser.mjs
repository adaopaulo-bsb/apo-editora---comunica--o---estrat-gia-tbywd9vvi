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
  for (const width of [320,375,640,1024,1280,1366]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block' })
    await context.route('**/*', route => new URL(route.request().url()).origin === new URL(base).origin
      ? route.continue() : route.abort())
    const page = await context.newPage()
    await page.goto(base, { waitUntil: 'networkidle' })
    await page.locator('#inicio').waitFor()
    assert.doesNotMatch(await page.locator('main').innerText(), /Anuário da Advocacia Pública/i)
    assert.equal(await page.locator('img[src*="anuario"], img[alt*="Anuário"], main svg.flutua').count(), 0)
    assert.equal(await page.locator('header').getByRole('link',{name:'Editora Livr, página inicial'}).count(), 1)
    const motion=page.getByRole('switch',{name:'Animações',exact:true})
    assert.equal(await motion.count(),1)
    assert.equal(await motion.getAttribute('aria-checked'),'false')
    assert.equal(await motion.getAttribute('aria-disabled'),'true')
    const control=await motion.boundingBox()
    assert.ok(control && control.width>=44 && control.height>=44,'Alvo de 44px')
    const brand=page.locator('header').getByRole('link',{name:'Editora Livr, página inicial'})
    const logo=await brand.locator('img').boundingBox()
    const nav=await page.getByRole('navigation',{name:'Principal'}).boundingBox()
    assert.ok(logo && nav && Math.abs(logo.width/logo.height-336/126)<0.03,'Logo sem deformação')
    assert.ok(logo.width >= (width>=1280 ? 360 : width>=1024 ? 340 : width>=640 ? 285 : 220),'Logo ampliada')
    assert.ok(logo.x+logo.width<=nav.x || logo.y+logo.height<=nav.y || nav.y+nav.height<=logo.y,'Sem sobreposição logo/menu')
    if(width>=1024)assert.ok(logo.x+logo.width<=nav.x,'Logo e menu lado a lado em notebook/desktop')
    assert.match(await page.locator('header').innerText(), /Para ler\. Para ouvir\. Para todos\./)
    assert.equal(await brand.locator('img').getAttribute('src'),'/logo/livr.svg')
    const rodape=page.locator('footer').getByRole('img',{name:'Editora Livr'})
    assert.equal(await rodape.getAttribute('src'),'/logo/livr-negativo.svg')
    const fb=await rodape.boundingBox()
    assert.ok(fb && Math.abs(fb.width/fb.height-336/126)<0.03 && fb.width>=240)
    for (const [selector,expected] of [
      ['#inicio [data-livr-inline]','rgb(20, 20, 20)'],
      ['#audiolivros [data-livr-inline]','rgb(255, 199, 39)'],
      ['#equipe > div > p [data-livr-inline]','rgb(255, 199, 39)'],
      ['footer [data-livr-inline]','rgb(255, 199, 39)'],
    ]) {
      const mark=page.locator(selector).first()
      assert.equal(await mark.count(),1,selector)
      assert.equal(await mark.locator('svg path').last().evaluate(el=>getComputedStyle(el).stroke),expected,selector)
    }
    await motion.focus()
    await page.keyboard.press('Space')
    assert.equal(await motion.getAttribute('aria-checked'),'false','Sistema tem prioridade')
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
    await page.getByRole('switch',{name:'Animações',exact:true,checked:true}).waitFor()
    const estadoVisual=()=>motion.evaluate(el=>{
      const track=el.querySelector('span')
      const thumb=track.querySelector('span')
      const t=track.getBoundingClientRect(),h=thumb.getBoundingClientRect()
      return {cor:getComputedStyle(track).backgroundColor,lado:h.left+h.width/2>t.left+t.width/2?'direita':'esquerda'}
    })
    assert.deepEqual(await estadoVisual(),{cor:'rgb(8, 120, 62)',lado:'direita'})
    const ondas=page.locator('.ondas-sonoras > span').first()
    assert.ok(parseFloat(await ondas.evaluate(el=>getComputedStyle(el).animationDuration))>0.001)
    await motion.focus()
    assert.equal(await motion.evaluate(el=>el.matches(':focus-visible')),true)
    assert.equal(await motion.evaluate(el=>getComputedStyle(el).outlineWidth),'3px')
    await page.keyboard.press('Space')
    await page.getByRole('switch',{name:'Animações',exact:true,checked:false}).waitFor()
    await page.waitForFunction(()=>document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('[role=switch] > span')).backgroundColor==='rgb(98, 103, 109)')
    assert.deepEqual(await estadoVisual(),{cor:'rgb(98, 103, 109)',lado:'esquerda'})
    assert.ok(parseFloat(await ondas.evaluate(el=>getComputedStyle(el).animationDuration))<=0.00001)
    const lombada=page.locator('.lombada').first()
    await lombada.hover()
    await page.waitForFunction(()=>/^(none|0px(?: 0px)?)$/.test(getComputedStyle(document.querySelector('.lombada')).translate))
    assert.match(await lombada.evaluate(el=>getComputedStyle(el).translate),/^(none|0px(?: 0px)?)$/)
    await page.reload()
    await page.getByRole('switch',{name:'Animações',exact:true,checked:false}).waitFor()
    assert.equal(await page.evaluate(()=>localStorage.getItem('apo-reduzir-movimento')),'1')
    await motion.focus()
    await page.keyboard.press('Enter')
    await page.getByRole('switch',{name:'Animações',exact:true,checked:true}).waitFor()
    await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
    await page.waitForFunction(()=>document.querySelector('#inicio img.flutua')?.getAnimations().length>0)
    for (const time of [0,1250,2500,3750]) {
      await covers.evaluateAll((nodes,t)=>nodes.forEach(node=>node.getAnimations().forEach(anim=>{anim.pause();anim.currentTime=t})),time)
      await assertBounds()
    }
    await page.emulateMedia({reducedMotion:'reduce'})
    await page.getByRole('switch',{name:'Animações',exact:true,checked:false}).waitFor()
    assert.equal(await motion.getAttribute('aria-disabled'),'true')
    assert.equal(await page.evaluate(()=>localStorage.getItem('apo-reduzir-movimento')),'0','Preferência manual preservada')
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
    if (process.env.APO_HOME_PREVIEW_DIR && [375,1024,1280,1366].includes(width)) {
      const dir=process.env.APO_HOME_PREVIEW_DIR
      await page.evaluate(()=>document.fonts.ready)
      await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))
      await page.waitForFunction(()=>window.scrollY===0)
      await page.getByRole('link',{name:'Menu, voltar ao início da página'}).waitFor({state:'hidden'})
      // Captura a escolha manual, sem simular preferências de sistema no mockup.
      await page.emulateMedia({reducedMotion:'no-preference'})
      await page.getByRole('switch',{name:'Animações',exact:true,checked:true}).waitFor()
      await page.setViewportSize({width,height:768})
      await page.screenshot({path:join(dir,`Livr_Cabecalho_${width}x768.png`),animations:'disabled'})
      await motion.focus()
      await page.keyboard.press('Space')
      await page.getByRole('switch',{name:'Animações',exact:true,checked:false}).waitFor()
      await page.locator('header').screenshot({path:join(dir,`Livr_Animacoes_Desligadas_${width}.png`),animations:'disabled'})
      await motion.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('switch',{name:'Animações',exact:true,checked:true}).waitFor()
      await page.evaluate(()=>document.activeElement?.blur())
      const heroEnd=await page.locator('#inicio').evaluate(el=>Math.ceil(el.getBoundingClientRect().bottom+window.scrollY))
      await page.setViewportSize({width,height:heroEnd+2})
      await page.screenshot({path:join(dir,`Livr_Home_${width}.png`),animations:'disabled'})
      await page.locator('#inicio').screenshot({path:join(dir,`Livr_Mosaico_${width}.png`),animations:'disabled'})
      await page.locator('#obras').screenshot({path:join(dir,`Livr_Portfolio_${width}.png`),animations:'disabled'})
      await page.locator('footer').screenshot({path:join(dir,`Livr_Rodape_${width}.png`),animations:'disabled'})
    }
    console.log(`Home e filtros verificados: ${width}px.`)
    await context.close()
  }
} finally {
  await browser.close()
}
