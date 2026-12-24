import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

const deps = process.env.APO_AUDIT_DEPS
assert.ok(deps, 'Instalar playwright e axe-core em pasta isolada e informar APO_AUDIT_DEPS.')
const requireAudit = createRequire(join(deps, 'package.json'))
const { chromium } = requireAudit('playwright')
const axePath = requireAudit.resolve('axe-core/axe.min.js')
const base = process.env.APO_AUDIT_URL ?? 'http://127.0.0.1:4173'
assert.equal(new URL(base).hostname, '127.0.0.1', 'Testar apenas preview local, nunca produção.')
const browser = await chromium.launch()
const report = []
const errors = []
const routes = ['/', '/#audiolivros', '/audiolivros/como-funciona', '/raio-x', '/minha-area', '/verify-email', '/editor', '/minha-area/obra/teste-ficticio', '/editor/obra/teste-ficticio', '/pagina-inexistente']
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

try {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 320, height: 700 }]) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' })
    // Não fazer requisição a banco, fontes externas ou API de produção.
    await ctx.route('**/*', route => {
      const url = new URL(route.request().url())
      return url.origin === new URL(base).origin ? route.continue() : route.abort()
    })
    const page = await ctx.newPage()
    const audit = async (route, state = 'inicial') => {
      await page.addScriptTag({ path: axePath })
      const result = await page.evaluate(async tags => window.axe.run({runOnly:{type:'tag',values:tags}}), tags)
      const violations = result.violations.map(({id,impact,help,nodes}) => ({ id, impact, help, nodes: nodes.map(n => ({target:n.target, summary:n.failureSummary})) }))
      const incomplete = result.incomplete.map(x => ({ id: x.id, nodes: x.nodes.map(n => ({target:n.target, summary:n.failureSummary})) }))
      const layout = await page.evaluate(() => ({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth}))
      const entry = { route, width: viewport.width, state, violations, incomplete, layout }
      report.push(entry)
      console.log(JSON.stringify({route,width:viewport.width,state,violations:violations.map(x=>({id:x.id,nodes:x.nodes.length})),incomplete:entry.incomplete,layout:entry.layout}))
    }
    for (const route of routes) {
      try {
        await page.goto(base + route, { waitUntil: 'domcontentloaded' })
        await page.locator('main').first().waitFor({ state:'visible' })
        assert.equal(await page.locator('main').count(), 1, 'Um landmark principal')
        assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR')
        assert.ok(await page.title())
        await audit(route)
      } catch (error) {
        errors.push({ route, width: viewport.width, error:String(error) })
        console.error(String(error))
      }
    }
    try {
      await page.goto(base, { waitUntil:'domcontentloaded' })
      await page.locator('main').first().waitFor()
      const skip = page.getByRole('link',{ name:'Pular para o conteúdo principal' })
      await page.keyboard.press('Tab')
      assert.equal(await skip.evaluate(el=>document.activeElement===el),true,'Primeiro Tab no link de salto')
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('#conteudo-principal').evaluate(el=>document.activeElement===el),true,'Link de salto move o foco')
      const trigger = page.getByRole('navigation',{name:'Principal'}).getByRole('button',{name:'Orçamento'})
      await trigger.focus()
      await page.keyboard.press('Enter')
      await page.getByRole('dialog').waitFor()
      assert.equal(await page.getByRole('dialog').evaluate(el=>el.contains(document.activeElement)),true,'Foco no diálogo')
      await audit('/', 'orçamento aberto')
      const dialog = page.getByRole('dialog')
      for (const key of ['Tab','Shift+Tab']) {
        for (let i=0;i<12;i++) {
          await page.keyboard.press(key)
          assert.ok(await dialog.evaluate(el=>el.contains(document.activeElement)), 'Foco não sai do diálogo com '+key)
        }
      }
      const close = dialog.getByRole('button',{name:'Fechar'})
      const bounds = await close.boundingBox()
      assert.ok(bounds && bounds.width >= 44 && bounds.height >= 44,'Alvo de fechar com 44 px')
      await page.keyboard.press('Escape')
      await page.getByRole('dialog').waitFor({state:'hidden'})
      assert.equal(await trigger.evaluate(el=>document.activeElement===el),true,'Escape restaura foco')
    } catch (error) {
      errors.push({ route:'/',width:viewport.width,state:'teclado/modal',error:String(error) })
      console.error(String(error))
    }
    await ctx.close()
  }
} finally {
  await browser.close()
  writeFileSync('accessibility-audit.json', JSON.stringify({report, errors}, null, 2))
}
const count = report.reduce((total, r)=>total+r.violations.length,0)
console.log('Auditoria:',report.length,'estados; violações:',count,'erros de teste:',errors.length)
if (count || errors.length) process.exitCode = 1
