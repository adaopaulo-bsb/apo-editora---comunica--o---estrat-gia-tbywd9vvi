import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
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
const routes = ['/', '/acessibilidade', '/#audiolivros', '/audiolivros/como-funciona', '/audiolivros/orcamento', '/raio-x', '/minha-area', '/verify-email', '/editor', '/minha-area/obra/teste-ficticio', '/editor/obra/teste-ficticio', '/pagina-inexistente']
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
async function assertMarcaInline(page) {
  const data=await page.evaluate(()=>{
    const visible=el=>el.getClientRects().length>0 && getComputedStyle(el).visibility!=='hidden' && !el.closest('[hidden],[aria-hidden="true"]')
    const raw=[]
    const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
    let n
    while(n=walker.nextNode()){
      const el=n.parentElement
      if(!el || !/\bLivr\b/.test(n.textContent||'') || el.closest('[data-livr-inline],option,textarea,script,style,svg') || !visible(el)) continue
      const range=document.createRange()
      range.selectNode(n)
      if(range.getClientRects().length)raw.push(n.textContent.trim().slice(0,100))
    }
    const marks=[...document.querySelectorAll('[data-livr-inline]')].filter(visible).map(el=>{
      const svg=el.querySelector('svg')
      const range=document.createRange()
      range.selectNode(el.firstChild)
      const text=range.getBoundingClientRect(), icon=svg?.getBoundingClientRect()
      return {
        text:el.textContent.trim(), hidden:svg?.getAttribute('aria-hidden'),
        noFocus:svg?.getAttribute('focusable'), nowrap:getComputedStyle(el).whiteSpace,
        pointer:svg && getComputedStyle(svg).pointerEvents,
        one:el.querySelectorAll('svg').length,
        aligned:!!icon && icon.width>0 && icon.height>0 && icon.left>=text.right-2 && icon.bottom>text.top && icon.top<text.bottom,
      }
    })
    return {raw,marks}
  })
  assert.deepEqual(data.raw,[],'nenhuma menção visível editorial sem símbolo')
  for(const mark of data.marks){
    assert.equal(mark.text,'Livr')
    assert.equal(mark.hidden,'true')
    assert.equal(mark.noFocus,'false')
    assert.equal(mark.nowrap,'nowrap')
    assert.equal(mark.pointer,'none')
    assert.equal(mark.one,1)
    assert.equal(mark.aligned,true,'marca e símbolo juntos na mesma linha')
  }
  return data.marks.length
}

const publicRoutes = ['/', '/acessibilidade', '/audiolivros/como-funciona', '/audiolivros/orcamento', '/raio-x']
const publicOrigin = 'https://editoralivr.com.br'
async function assertSeo(page, path) {
  const pathname = new URL(path,base).pathname.toLowerCase().replace(/\/+$/, '') || '/'
  const canonical = page.locator('head link[rel="canonical"]')
  const ogUrl = page.locator('head meta[property="og:url"]')
  if (publicRoutes.includes(pathname)) {
    // waitForURL pode concluir antes do commit do Router/useLayoutEffect.
    await page.waitForFunction(expected=>document.querySelector('link[rel="canonical"]')?.getAttribute('href')===expected,publicOrigin+pathname)
    assert.equal(await canonical.count(),1,'uma única canonical na rota pública')
    assert.equal(await canonical.getAttribute('href'),publicOrigin+pathname)
    assert.equal(await ogUrl.count(),1)
    assert.equal(await ogUrl.getAttribute('content'),publicOrigin+pathname)
    assert.equal(await page.locator('head meta[name="robots"]').count(),0,'sem noindex residual')
    assert.equal(await page.locator('head meta[property="og:image"]').getAttribute('content'),publicOrigin+'/og-image.png')
    assert.equal(await page.locator('head meta[name="twitter:image"]').getAttribute('content'),publicOrigin+'/og-image.png')
  } else {
    await page.waitForFunction(()=>document.querySelector('meta[name="robots"]')?.getAttribute('content')==='noindex, nofollow')
    assert.equal(await canonical.count(),0,'rota não pública não expõe canonical')
    assert.equal(await ogUrl.count(),0,'rota não pública não expõe URL em OG')
    assert.equal(await page.locator('head meta[name="robots"]').getAttribute('content'),'noindex, nofollow')
  }
  const metas = await page.locator('head meta, head link[rel="canonical"]').evaluateAll(nodes=>nodes.map(n=>n.outerHTML).join('\n'))
  assert.doesNotMatch(metas,/teste-ficticio|id-seo-ficticio|token-seo-ficticio|fragmento-seo-ficticio|utm_source=seo-fixture/)
}



// Dados 100% sintéticos. Nenhuma solicitação é encaminhada a um servidor PocketBase.
const date = '2026-01-01 12:00:00.000Z'
const workId = 'testeficticio01'
const work = { id:workId, titulo:'Obra fictícia de auditoria', genero:'Crônicas', estado:'parecer',
  created:date, updated:date, collectionId:'obras_teste', collectionName:'obras',
  autor_id:'autor_teste', expand:{autor_id:{name:'Autor fictício',email:'autor@example.invalid'}} }
const delivery = { id:'entregaficticia', obra:workId, titulo:'Entrega fictícia', arquivo:'exemplo.pdf',
  collectionId:'entregas_teste',collectionName:'entregas',status:'aguardando_autor',precisa_aprovacao:true,created:date }
const sampleResult = { id:'resultado_teste',obra:workId,created:date,resultado:{nota:7,resumo:'Texto exclusivamente de teste.',pontos_fortes:['Ponto de teste'],ajustes:['Ajuste de teste'],antes_depois:{antes:'Antes',depois:'Depois',motivo:'Motivo de teste'}} }
const audioEntrega = { id:'audioficticio01', obra:workId, titulo:'Capítulo fictício 01', arquivo:'teste.mp3',
  collectionId:'audio_teste',collectionName:'apo_audio_entregas',status:'aguardando_autor',created:date }
const audioEntrega2 = {...audioEntrega,id:'audioficticio02',titulo:'Capítulo fictício 02'}
const roteiroAudio = {id:'roteiroficticio01',obra:workId,titulo:'Roteiro fictício',roteiro_json:'{"blocos":[]}',reserva:500,created:date}
const quoteCatalog = [{id:'parecer-teste',codigo:'parecer_ate_60k',nome:'Parecer editorial',unidade:'fixo',cotacao:false,min:35000,max:55000,prazoMin:3,prazoMax:5},
  {id:'audio-teste',codigo:'audiolivro',nome:'Produção de audiolivro',unidade:'fixo',cotacao:true,min:null,max:null,prazoMin:0,prazoMax:0}]
const quoteContext = {palavras:100,caracteres:600,paginas:0,medicaoAutomatica:true,nota:7,raioX:sampleResult.id,contratados:[],nivelSugerido:2}
const dataset = { apo_audio_entregas:[audioEntrega,audioEntrega2], apo_audio_roteiros:[roteiroAudio], obras:[work], entregas:[delivery], raio_x:[sampleResult], recados:[{id:'recado_teste',obra:workId,texto:'Recado fictício',created:date}], config:[{id:'config_teste',valor:'10',chave:'raio_x_gratuitos_por_conta'}], pedidos:[], arquivos:[] }

async function mockAuthContext(role, viewport) {
  const ctx = await browser.newContext({viewport,reducedMotion:'reduce',serviceWorkers:'block'})
  const record = {id:'usuarioficticio',collectionId:'users_teste',collectionName:'users',name:'Pessoa fictícia',email:'teste@example.invalid',verified:true,role}
  const token = Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,id:record.id,type:'auth'})).toString('base64url')+'.ficticio'
  await ctx.addInitScript(({origin,auth}) => {
    if (location.origin === origin) localStorage.setItem('pocketbase_auth', JSON.stringify(auth))
  }, {origin:new URL(base).origin,auth:{token,record}})
  await ctx.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === new URL(base).origin) return route.continue()
    // Responder apenas no navegador, sem enviar nenhuma requisição para fora.
    if (url.origin !== 'http://127.0.0.1:8090') return route.abort()
    const cors = {'access-control-allow-origin':new URL(base).origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'}
    if (request.method() === 'OPTIONS') return route.fulfill({status:204,headers:cors})
    // Token fictício exclusivamente na interceptação local; não é uma operação real nem grava dados.
    if (url.pathname === '/api/files/token' && request.method() === 'POST')
      return route.fulfill({status:200,headers:cors,json:{token:'token-ficticio'}})
    if (url.pathname === '/backend/v1/raio-x/cota' && request.method() === 'GET')
      return route.fulfill({status:200,headers:cors,json:{limite:10,usadas:0}})
    if (url.pathname === '/backend/v1/orcamentos/'+workId+'/acao' && request.method() === 'POST') {
      const data = request.postDataJSON()
      if (data.acao === 'contexto') return route.fulfill({status:200,headers:cors,json:{contexto:quoteContext,catalogo:quoteCatalog}})
      if (data.acao === 'simular' && role === 'autor') {
        const selected = quoteCatalog.filter(i=>data.servicos.includes(i.codigo.startsWith('parecer_')?'parecer':i.codigo))
        const items = selected.map(i=>({...i,quantidade:1,subtotalMin:i.min,subtotalMax:i.max}))
        return route.fulfill({status:200,headers:cors,json:{plano:{...quoteContext,laudas:1,paginas:0,exemplares:0,itens:items,minimo:items.reduce((n,i)=>n+(i.min||0),0),maximo:items.reduce((n,i)=>n+(i.max||0),0),abate:false,pendentes:items.filter(i=>i.cotacao).length}}})
      }
      // Não simular sucesso de ações que registram dados, nem fazer chamada externa.
      return route.fulfill({status:403,headers:cors,json:{message:'Escrita desabilitada em teste.'}})
    }
    if (request.method() !== 'GET') return route.fulfill({status:403,headers:cors,json:{message:'Escrita desabilitada em teste.'}})
    // Abertura com preload=none: nenhuma mídia real é fornecida.
    if (url.pathname.startsWith('/api/files/')) return route.fulfill({status:404,headers:cors})
    const match = url.pathname.match(/^\/api\/collections\/([^/]+)\/records(?:\/([^/]+))?$/)
    if (!match) return route.fulfill({status:404,headers:cors,json:{message:'Endpoint não simulado.'}})
    let records=dataset[match[1]]??[]
    // Raio-X do autor: simular nenhuma análise consumida no fluxo de envio.
    if (match[1]==='raio_x' && request.headers()['referer']?.includes('/raio-x')) records=[]
    const rec=records.find(x=>x.id===match[2])
    return route.fulfill({status:match[2]&&!rec?404:200,headers:cors,
      json: match[2] ? (rec??{message:'Registro fictício não encontrado.'}) : {page:1,perPage:500,totalItems:records.length,totalPages:1,items:records}})
  })
  return ctx
}

try {
  for (const viewport of [{ width: 1280, height: 900 }, { width: 640, height: 720 }, { width: 320, height: 700 }]) {
    const ctx = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' })
    // Não fazer requisição a banco, fontes externas ou API de produção.
    await ctx.route('**/*', route => {
      const url = new URL(route.request().url())
      return url.origin === new URL(base).origin ? route.continue() : route.abort()
    })
    let page = await ctx.newPage()
    const audit = async (route, state = 'inicial') => {
      const marcasInline = await assertMarcaInline(page)
      await page.addScriptTag({ path: axePath })
      const result = await page.evaluate(async tags => window.axe.run({runOnly:{type:'tag',values:tags}}), tags)
      const violations = result.violations.map(({id,impact,help,nodes}) => ({ id, impact, help, nodes: nodes.map(n => ({target:n.target, summary:n.failureSummary})) }))
      const incomplete = result.incomplete.map(x => ({ id: x.id, nodes: x.nodes.map(n => ({target:n.target, summary:n.failureSummary})) }))
      const layout = await page.evaluate(() => ({viewport:document.documentElement.clientWidth,document:document.documentElement.scrollWidth}))
      // WCAG 1.4.12: aplicar os quatro valores sem alterar o projeto, aferir reflow e
      // registrar a árvore semântica. O teste não substitui a leitura assistiva humana.
      const spacing = await page.addStyleTag({content:`
        * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; }
        p { margin-bottom: 2em !important; }
      `})
      const layoutComEspacamento = await page.evaluate(() => {
        const viewport = document.documentElement.clientWidth
        const documentWidth = document.documentElement.scrollWidth
        const candidatos = documentWidth > viewport + 1 ? [...document.querySelectorAll('main *')].filter(el => {
          const r = el.getBoundingClientRect()
          return r.width > 0 && r.right > viewport + 1 && getComputedStyle(el).position !== 'absolute'
        }).slice(0,16).map(el=>({tag:el.tagName,classe:typeof el.className==='string'?el.className:'',texto:el.textContent?.slice(0,80)})) : []
        return {viewport,document:documentWidth,candidatos}
      })
      await spacing.evaluate(el=>el.remove())
      const landmarks = await page.locator('main').ariaSnapshot()
      const entry = { route, width: viewport.width, state, marcasInline, violations, incomplete, layout, layoutComEspacamento,
        arvoreSemantica:landmarks }
      if (layoutComEspacamento.document > layoutComEspacamento.viewport + 1)
        errors.push({route,width:viewport.width,state,error:'Rolagem horizontal com espaçamento de texto',layoutComEspacamento})
      report.push(entry)
      console.log(JSON.stringify({route,width:viewport.width,state,violations:violations,incomplete:entry.incomplete,layout:entry.layout,layoutComEspacamento:entry.layoutComEspacamento}))
    }
    for (const route of routes) {
      try {
        await page.goto(base + route, { waitUntil: 'domcontentloaded' })
        await page.locator('main').first().waitFor({ state:'visible' })
        assert.equal(await page.locator('main').count(), 1, 'Um landmark principal')
        assert.equal(await page.locator('html').getAttribute('lang'), 'pt-BR')
        assert.match(await page.title(), /Editora Livr/)
        await assertSeo(page,route)
        if (route !== '/pagina-inexistente') {
          const brand = page.locator('header').getByRole('link',{name:'Editora Livr, página inicial'})
          assert.equal(await brand.count(),1)
          assert.equal(await brand.locator('img').getAttribute('src'),'/logo/livr.svg')
          assert.equal(await brand.locator('img').getAttribute('aria-hidden'),'true')
          assert.ok(await brand.locator('img').evaluate(img=>img.complete && img.naturalWidth>0),'Logo carregado')
          assert.equal(await page.locator('footer').getByRole('img',{name:'Editora Livr'}).count(),1)
          assert.match(await page.locator('footer').innerText(),/Para ler\. Para ouvir\. Para todos\./)
          assert.equal(await page.locator('footer').getByRole('link',{name:'Livr Audiolivros',exact:true}).count(),1)
        }
        if (route !== '/pagina-inexistente') {
          const footer = page.locator('footer')
          assert.equal(await footer.getByRole('link', {name:'Acessibilidade e relato de barreiras'}).getAttribute('href'), '/acessibilidade')
        }
        if (route==='/raio-x' || route==='/minha-area') {
          const botao = page.locator('form button[type="submit"]')
          assert.equal(await botao.count(),1,'Envio declarado explicitamente no HTML')
          await botao.focus()
          const anel = await botao.evaluate(el=>{
            const estilo=getComputedStyle(el)
            return {visivel:el.matches(':focus-visible'),cor:estilo.outlineColor,largura:estilo.outlineWidth,offset:estilo.outlineOffset,halo:estilo.boxShadow}
          })
          assert.equal(anel.visivel,true,'Foco pelo teclado')
          assert.equal(anel.cor,'rgb(20, 20, 20)')
          assert.equal(anel.largura,'3px')
          assert.equal(anel.offset,'3px')
          assert.match(anel.halo,/rgb\(255, 246, 229\).*0px 0px 0px 3px/,'Halo claro de contraste')
          const nome = route==='/raio-x'?'Criar conta e continuar':'Entrar'
          assert.equal(await page.getByRole('button',{name:nome,exact:true}).getAttribute('type'),'submit')
          if (route==='/raio-x') {
            await page.getByRole('button',{name:'Já tenho conta',exact:true}).click()
            assert.equal(await page.getByRole('button',{name:'Entrar',exact:true}).getAttribute('type'),'submit')
            await page.getByRole('button',{name:'Ainda não tenho conta',exact:true}).click()
          } else {
            // Contexto público bloqueia todas as requisições externas inclusive PocketBase.
            // Credenciais fictícias; falha local simulada; nenhuma conta real.
            const email = page.getByRole('textbox',{name:'E-mail'})
            const senha = page.getByLabel('Senha')
            await email.fill('ficticio@example.invalid')
            await senha.fill('senha-ficticia')
            await page.getByRole('button',{name:'Entrar',exact:true}).click()
            await page.locator('#minha-area-erro-login').waitFor()
            assert.equal(await email.getAttribute('aria-describedby'),'minha-area-erro-login')
            assert.equal(await senha.getAttribute('aria-describedby'),'minha-area-erro-login')
            await audit(route,'erro de login associado, sem conta real')
            await email.fill('outro-ficticio@example.invalid')
            assert.equal(await email.getAttribute('aria-describedby'),null)
          }
        }
        await audit(route)
      } catch (error) {
        errors.push({ route, width: viewport.width, error:String(error) })
        console.error(String(error))
      }
    }
    try {
      for (const route of [
        '/audiolivros/orcamento?utm_source=seo-fixture#fragmento-seo-ficticio',
        '/minha-area/obra/id-seo-ficticio?token=token-seo-ficticio#fragmento-seo-ficticio',
        '/verificar/token-seo-ficticio?token=id-seo-ficticio',
      ]) {
        await page.goto(base+route,{waitUntil:'domcontentloaded'})
        await page.locator('main').first().waitFor({state:'visible'})
        await assertSeo(page,route)
      }
    } catch (error) {
      errors.push({route:'/seo',width:viewport.width,state:'query e token fictícios',error:String(error)})
      console.error(String(error))
    }
    try {
      await page.goto(base, { waitUntil:'domcontentloaded' })
      await page.locator('main').first().waitFor()
      const skip = page.getByRole('link',{ name:'Pular para o conteúdo principal' })
      await page.keyboard.press('Tab')
      assert.equal(await skip.evaluate(el=>document.activeElement===el),true,'Primeiro Tab no link de salto')
      await page.keyboard.press('Enter')
      assert.equal(await page.locator('#conteudo-principal').evaluate(el=>document.activeElement===el),true,'Link de salto move o foco')
      // O salto anterior altera o hash e agenda rolagem no próximo frame. Testar o
      // Menu numa navegação limpa, não contra esse efeito anterior concorrente.
      await page.goto(base, {waitUntil:'load'})
      await page.locator('main').first().waitFor()
      await page.waitForFunction(()=>location.hash==='' && window.scrollY===0)
      await page.keyboard.press('Tab')
      await page.evaluate(async ()=>{
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
        window.scrollTo({top:800,behavior:'instant'})
      })
      await page.waitForFunction(()=>window.scrollY>500)
      const menu = page.getByRole('link',{name:'Menu, voltar ao início da página'})
      await menu.waitFor({state:'visible'})
      await page.waitForFunction(()=>window.scrollY>500 && document.querySelector('a[href="#topo"]')?.isConnected)
      await menu.focus()
      await page.waitForFunction(()=>document.activeElement?.getAttribute('href')==='#topo')
      assert.equal(await menu.evaluate(el=>getComputedStyle(el).outlineColor),'rgb(20, 20, 20)')
      assert.match(await menu.evaluate(el=>getComputedStyle(el).boxShadow),/rgb\(255, 246, 229\)/)
      await page.keyboard.press('Enter')
      await page.waitForFunction(()=>document.activeElement?.id==='topo')
      await page.waitForFunction(()=>window.scrollY===0)
      await menu.waitFor({state:'hidden'})
      await page.keyboard.press('Tab')
      assert.ok(await page.getByRole('button',{name:'Reduzir animações'}).evaluate(el=>el===document.activeElement),'Tab segue do menu ao primeiro controle do cabeçalho')
      const navigation = page.getByRole('navigation',{name:'Principal'})
      assert.equal(await navigation.getByRole('link',{name:'Minha Área',exact:true}).getAttribute('href'),'/minha-area')
      assert.match(await page.locator('main').innerText(),/Literatura inclusiva\. Sua história ganha voz\./)
      assert.equal(await page.getByRole('link',{name:'Livr Audiolivros Literatura inclusiva. Sua história ganha voz.',exact:true}).count(),1)
      assert.match(await page.locator('main').innerText(),/A Editora Livr reúne/)
      assert.match(await page.locator('#audiolivros').innerText(),/em “Minha Área”/)
      assert.equal(await page.getByRole('link',{name:'Produção de audiolivros',exact:true}).getAttribute('href'),'/audiolivros/como-funciona')
      const trigger = navigation.getByRole('button',{name:'Orçamento editorial',exact:true})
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
      await page.emulateMedia({reducedMotion:'no-preference'})
      const movimento = page.getByRole('button',{name:'Reduzir animações'})
      await movimento.focus()
      await page.keyboard.press('Space')
      assert.equal(await movimento.getAttribute('aria-pressed'),'true')
      await page.waitForFunction(()=>document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
      assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).scrollBehavior),'auto')
      const duracao = await page.locator('.lombada').first().evaluate(el=>getComputedStyle(el).animationDuration)
      assert.ok(duracao.split(',').every(x=>parseFloat(x.trim())<=0.00001),'Animação interrompida pela preferência')
      await page.reload()
      await page.getByRole('button',{name:'Reduzir animações',pressed:true}).waitFor()
      await page.getByRole('button',{name:'Reduzir animações'}).click()
      await page.waitForFunction(()=>!document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
      await page.emulateMedia({reducedMotion:'reduce'})
      await audit('/','movimento reduzido pelo sistema')
      const filtroGenero = page.getByRole('button',{name:'Ver obras de Jornalismo',exact:true})
      await filtroGenero.click()
      const filtroObras = page.getByRole('group',{name:'Filtrar obras por área'})
      assert.equal(await filtroObras.getByRole('button',{name:'Jornalismo',exact:true}).getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#obras article').count(),1,'Jornalismo não deve exibir obras de outros gêneros')
      assert.match(await page.locator('#obras article').innerText(),/Anuário da Advocacia Pública do Brasil/)
      await audit('/','filtro Jornalismo')
      await filtroObras.getByRole('button',{name:'Todas',exact:true}).click()
      const botoesTrajetoria = page.getByRole('button',{name:/Ver trajetória completa de/})
      for(let i=0;i<3;i++){
        const botao=botoesTrajetoria.nth(i)
        const id=await botao.getAttribute('aria-controls')
        const painelMarca=page.locator('[id='+JSON.stringify(id)+']')
        await botao.click()
        assert.equal(await painelMarca.locator('[data-livr-inline]').count(),1)
        await assertMarcaInline(page)
        await page.locator('[aria-controls='+JSON.stringify(id)+']').click()
      }
      const trajetoria = page.getByRole('button',{name:/Ver trajetória completa de/}).first()
      const painelId = await trajetoria.getAttribute('aria-controls')
      const painel = page.locator('[id='+JSON.stringify(painelId)+']')
      assert.equal(await trajetoria.getAttribute('aria-expanded'),'false')
      assert.equal(await painel.evaluate(el=>el.hidden),true,'Painel fechado removido da árvore')
      await trajetoria.hover()
      assert.equal(await trajetoria.getAttribute('aria-expanded'),'false','Hover não altera a expansão')
      await trajetoria.focus()
      await page.keyboard.press('Enter')
      const ocultar = page.getByRole('button',{name:/Ocultar trajetória de/}).first()
      await ocultar.waitFor()
      assert.equal(await ocultar.getAttribute('aria-expanded'),'true')
      assert.equal(await painel.evaluate(el=>el.hidden),false)
      assert.ok(await ocultar.evaluate(el=>el===document.activeElement),'Foco permanece no botão')
      await audit('/','trajetória da equipe aberta pelo teclado')
      await page.keyboard.press('Space')
      await trajetoria.waitFor()
      assert.equal(await painel.evaluate(el=>el.hidden),true)
      assert.equal(await trajetoria.getAttribute('aria-expanded'),'false')
      assert.equal(await page.locator('#obras article').count(),6,'restaurar todos os títulos')

    } catch (error) {
      errors.push({ route:'/',width:viewport.width,state:'teclado/modal',error:String(error) })
      console.error(String(error))
    }
    try {
      await page.goto(base, {waitUntil:'domcontentloaded'})
      const linkAcessibilidade = page.locator('footer').getByRole('link',{name:'Acessibilidade e relato de barreiras'})
      await linkAcessibilidade.focus()
      await page.keyboard.press('Enter')
      await page.waitForURL('**/acessibilidade')
      await page.getByRole('heading',{level:1,name:'Acessibilidade'}).waitFor()
      await assertSeo(page,'/acessibilidade')
      assert.match(await page.title(), /Acessibilidade/)
      await page.waitForFunction(()=>document.activeElement?.id==='conteudo-principal')
      await page.getByRole('heading',{name:'Compromisso com a acessibilidade'}).waitFor()
      await page.getByRole('heading',{name:'Softwares leitores de tela'}).waitFor()
      const declaracao = await page.locator('main').innerText()
      assert.match(declaracao,/ABNT NBR 17225:2025/)
      assert.match(declaracao,/inclusive por meio de avaliação humana/)
      assert.doesNotMatch(declaracao,/certificad[oa]|conformidade integral|100% acessível/i)
      const irAoRelato = page.getByRole('link',{name:'Relatar uma barreira',exact:true})
      await irAoRelato.focus()
      await page.keyboard.press('Enter')
      await page.waitForURL('**/acessibilidade#relatar-barreira')
      await page.waitForFunction(()=>document.activeElement?.id==='relatar-barreira')
      await page.getByRole('heading',{name:'Encontrou uma barreira?'}).waitFor()
      const area = page.getByRole('region',{name:'Encontrou uma barreira?'})
      assert.equal(await area.getByRole('link').count(),2)
      // Conferir os destinos e mensagens, sem abrir WhatsApp, enviar mensagens ou dados reais.
      const links = await area.getByRole('link').evaluateAll(elements=>elements.map(el=>({name:el.innerText,href:el.href,target:el.target,rel:el.rel})))
      assert.equal(new Set(links.map(link=>new URL(link.href).pathname)).size,2)
      for (const contato of links) {
        const url = new URL(contato.href)
        assert.equal(url.origin,'https://wa.me')
        assert.match(url.pathname,/^\/55\d{11}$/)
        assert.match(url.searchParams.get('text'),/barreira de acessibilidade/)
        assert.match(contato.name,/nova aba/)
        assert.equal(contato.target,'_blank')
        assert.match(contato.rel,/noopener/)
      }
      assert.equal(await area.locator('form,input,textarea').count(),0)
      await audit('/acessibilidade','relato sem conta ou envio automático')
      const voltar = page.getByRole('link',{name:'Voltar à página inicial',exact:true})
      await voltar.focus()
      await page.keyboard.press('Enter')
      await page.waitForURL(base + '/')
      await assertSeo(page,'/')
      await page.waitForFunction(()=>document.activeElement?.id==='conteudo-principal')
      assert.equal(await page.locator('footer').getByRole('link',{name:'Acessibilidade e relato de barreiras'}).count(),1)
    } catch (error) {
      errors.push({route:'/acessibilidade',width:viewport.width,state:'navegação/relato',error:String(error)})
      console.error(String(error))
    }

    try {
      await page.goto(base + '/#audiolivros', {waitUntil:'domcontentloaded'})
      const link = page.getByRole('link', {name:'Orçamento audiolivro'})
      await link.focus()
      await page.keyboard.press('Enter')
      await page.waitForURL('**/audiolivros/orcamento')
      assert.match(await page.title(), /Orçamento de audiolivro/)
      const escritas = []
      const observar = req => { if (!['GET','HEAD','OPTIONS'].includes(req.method())) escritas.push(req.url()) }
      page.on('request', observar)
      const titulo = page.getByRole('textbox',{name:'Título da obra (obrigatório)'})
      const gerar = page.getByRole('button',{name:'Gerar resumo para orçamento'})
      await gerar.click()
      assert.ok(await titulo.evaluate(el=>el.validity.valueMissing), 'Título obrigatório validado nativamente')
      assert.equal(await page.getByRole('heading',{name:'Resumo para orçamento'}).count(),0,'Formulário inválido não gera resumo')
      await titulo.fill('   ')
      await gerar.click()
      await page.getByRole('alert').filter({hasText:'Informe o título da obra, não apenas espaços.'}).waitFor()
      assert.ok(await titulo.evaluate(el=>el===document.activeElement),'Foco no título com somente espaços')
      assert.equal(await titulo.getAttribute('aria-invalid'),'true')
      assert.ok(await titulo.evaluate(el=>document.getElementById(el.getAttribute('aria-describedby'))?.textContent.includes('Informe o título')))
      assert.equal(await page.getByRole('heading',{name:'Resumo para orçamento'}).count(),0,'Título espaços não gera resumo')
      await audit('/audiolivros/orcamento','título somente espaços - erro acessível')
      await titulo.fill('Obra fictícia')
      assert.equal(await titulo.getAttribute('aria-invalid'),null)

      await titulo.focus()
      await page.keyboard.press('Tab')
      const genero = page.getByRole('textbox',{name:'Gênero e idioma'})
      assert.ok(await genero.evaluate(el=>document.activeElement===el),'Tab segue ordem dos campos')
      await titulo.fill('Obra exclusivamente fictícia')
      await genero.fill('Crônicas, português do Brasil')
      await page.getByRole('spinbutton',{name:'Quantidade aproximada'}).fill('180')
      await page.getByRole('combobox',{name:'Unidade de extensão'}).selectOption('páginas impressas (aproximação)')
      await page.getByRole('checkbox',{name:'MP3 por capítulo, com índice'}).check()
      await gerar.focus()
      await page.keyboard.press('Enter')
      const heading = page.getByRole('heading',{name:'Resumo para orçamento'})
      await heading.waitFor()
      await page.waitForFunction(()=>document.activeElement?.id==='resumo-orcamento-titulo')
      const resumo = page.getByRole('textbox',{name:'Resumo do projeto (somente leitura)'})
      assert.match(await resumo.inputValue(),/Obra exclusivamente fictícia/)
      assert.match(await resumo.inputValue(),/180 páginas impressas/)
      assert.doesNotMatch(await resumo.inputValue(),/R\$\s*\d/)
      await audit('/audiolivros/orcamento','resumo gerado sem envio')
      await page.getByRole('button',{name:'Copiar resumo'}).click()
      await page.getByRole('status').filter({hasText:/Resumo copiado|Não foi possível copiar/}).waitFor()
      const downloadPendente = page.waitForEvent('download')
      await page.getByRole('button',{name:'Baixar resumo (TXT)'}).click()
      const download = await downloadPendente
      assert.equal(download.suggestedFilename(),'Livr-resumo-audiolivro.txt')
      assert.match(readFileSync(await download.path(),'utf8'),/Obra exclusivamente fictícia/)
      assert.match(readFileSync(await download.path(),'utf8'),/EDITORA LIVR/)
      assert.equal(escritas.length,0,'Geração, cópia e download não efetuam escritas em rede')
      page.off('request', observar)
    } catch (error) {
      errors.push({route:'/audiolivros/orcamento',width:viewport.width,state:'orçamento independente',error:String(error)})
      console.error(String(error))
    }
    await ctx.close()
    for (const role of ['autor','editor']) {
      const mock = await mockAuthContext(role, viewport)
      page = await mock.newPage()
      const screens = role==='autor'
        ? [['/minha-area','painel autor'],['/minha-area/obra/'+workId,'obra autor'],['/raio-x','etapa 2']]
        : [['/editor','painel editor'],['/editor/obra/'+workId,'obra editor']]
      try {
        for (const [route,state] of screens) {
          try {
            await page.goto(base+route,{waitUntil:'domcontentloaded'})
            if (state==='etapa 2') await page.locator('[aria-current="step"]').filter({hasText:'2.'}).waitFor()
            else await page.getByText(work.titulo,{exact:true}).first().waitFor({state:'visible',timeout:12000})
            await audit(route,state)
            if (state==='painel autor') {
              await page.getByRole('button',{name:'Ver o Raio-X',exact:true}).click()
              const baixar = page.getByRole('button',{name:'Baixar HTML acessível'})
              await baixar.waitFor()
              const escritas=[]
              const observar=req=>{if(!['GET','HEAD','OPTIONS'].includes(req.method())) escritas.push(req.url())}
              page.on('request',observar)
              await baixar.focus()
              const pendente=page.waitForEvent('download')
              await page.keyboard.press('Enter')
              const arquivo=await pendente
              assert.match(arquivo.suggestedFilename(),/\.html$/)
              const html=readFileSync(await arquivo.path(),'utf8')
              const estrutura=await page.evaluate(texto=>{
                const d=new DOMParser().parseFromString(texto,'text/html')
                return {lang:d.documentElement.lang,main:d.querySelectorAll('main').length,h1:d.querySelector('h1')?.textContent,corpo:d.body.textContent,ativos:d.querySelectorAll('script,iframe,img,link,form,object,embed').length}
              },html)
              assert.equal(estrutura.lang,'pt-BR')
              assert.equal(estrutura.main,1)
              assert.match(estrutura.h1,/Obra fictícia de auditoria/)
              assert.match(estrutura.corpo,/Texto exclusivamente de teste/)
              assert.match(estrutura.corpo,/EDITORA LIVR · ANÁLISE PRÉVIA/)
              assert.equal(estrutura.ativos,0)
              const pdf = page.getByRole('button',{name:'Baixar este Raio-X em PDF'})
              const pdfPendente=page.waitForEvent('download')
              await pdf.click()
              const caminho=await (await pdfPendente).path()
              const conteudoPdf=readFileSync(caminho,'latin1')
              assert.ok(conteudoPdf.startsWith('%PDF-'))
              assert.match(conteudoPdf,/EDITORA LIVR/)
              assert.match(conteudoPdf,/Editora Livr/)
              assert.equal(escritas.length,0,'Download local não grava no servidor')
              page.off('request',observar)
              await audit(route,'Raio-X com download HTML alternativo')
            }
            if (state==='obra autor') {
              const quote = page.getByRole('region',{name:'Orçamento comercial'})
              const calc = quote.getByRole('button',{name:'Calcular estimativa'})
              await calc.waitFor()
              assert.ok(await quote.getByRole('spinbutton',{name:'Caracteres com espaços'}).evaluate(el=>el.readOnly))
              await quote.getByRole('checkbox',{name:'Produção de audiolivro — sob cotação'}).check()
              await calc.focus()
              await page.keyboard.press('Enter')
              await quote.getByText('Estimativa preliminar — não é proposta de contratação',{exact:true}).waitFor()
              assert.match(await quote.innerText(),/Sob cotação/)
              await quote.getByRole('button',{name:'Solicitar validação do editor'}).waitFor()
              await audit(route,'estimativa comercial com item sob cotação; sem submissão')
              await page.getByRole('button',{name:'Pedir ajustes',exact:true}).first().click()
              const comentario = page.getByRole('textbox',{name:'O que você quer mudar?'})
              await comentario.waitFor()
              assert.ok(await comentario.evaluate(el=>el===document.activeElement),'Foco no campo de ajustes')
              await audit(route,'formulário de ajustes')
              await page.getByRole('button',{name:'Voltar',exact:true}).click()
              const pedir = page.getByRole('button',{name:'Pedir ajustes',exact:true}).first()
              await pedir.waitFor()
              assert.ok(await pedir.evaluate(el=>el===document.activeElement),'Voltar restaura foco no pedido de ajustes')
              const areaAudio = page.getByRole('region',{name:'Livr Audiolivros'})
              assert.equal(await areaAudio.getByRole('heading',{name:'Livr Audiolivros',exact:true}).locator('[data-livr-inline]').count(),1)
              const abrir = areaAudio.getByRole('button',{name:'Ouvir áudio: Capítulo fictício 01'})
              await abrir.waitFor()
              assert.equal(await areaAudio.getByRole('button',{name:'Ouvir áudio: Capítulo fictício 02'}).count(),1)
              assert.equal(await areaAudio.getByRole('button',{name:'Baixar MP3: Capítulo fictício 01'}).count(),1)
              await abrir.focus()
              await page.keyboard.press('Enter')
              const player = areaAudio.locator('audio[aria-label="Player de áudio: Capítulo fictício 01"]')
              await player.waitFor()
              await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Player de áudio: Capítulo fictício 01')
              assert.ok(await player.evaluate(el=>el.paused && !el.autoplay),'Abrir não inicia áudio automaticamente')
              await areaAudio.getByRole('status').filter({hasText:'Áudio disponível'}).waitFor()
              await audit(route,'player aberto sem reprodução')
              const ajustes = areaAudio.getByRole('button',{name:'Pedir ajustes: Capítulo fictício 01'})
              await ajustes.focus()
              await page.keyboard.press('Enter')
              const texto = areaAudio.locator('article').filter({has:page.getByRole('heading',{name:'Capítulo fictício 01'})}).getByRole('textbox',{name:'Comentário ou ajustes'})
              await texto.waitFor()
              assert.equal(await texto.getAttribute('aria-invalid'),'true')
              assert.ok(await texto.evaluate(el=>el===document.activeElement),'Foco no comentário ausente')
              assert.ok(await texto.evaluate(el=>document.getElementById(el.getAttribute('aria-describedby'))?.textContent==='Descreva os ajustes.'),'Erro vinculado ao campo')
              await audit(route,'comentário obrigatório - sem envio')
              await texto.fill('Ajuste fictício, não enviado.')
              assert.equal(await texto.getAttribute('aria-invalid'),null)
            }
            if (state==='etapa 2') {
              const objetivo = page.getByRole('combobox',{name:'O que você quer com o Raio-X?'})
              assert.equal(await objetivo.locator('option:checked').innerText(),'Publicar com a Editora Livr')
              assert.equal(await objetivo.inputValue(),'Publicar com a APO')
              await page.getByRole('textbox',{name:/Título da obra/}).fill('Obra fictícia')
              assert.equal(await page.getByRole('button',{name:'Continuar',exact:true}).getAttribute('type'),'submit')
              await page.getByRole('button',{name:'Continuar',exact:true}).click()
              const etapa = page.locator('[aria-current="step"]').filter({hasText:'3.'})
              await etapa.waitFor()
              assert.ok(await etapa.evaluate(el=>document.activeElement===el),'Foco acompanha a etapa do manuscrito')
              await page.getByRole('checkbox',{name:/Autorizo o uso do manuscrito.*serviços de inteligência artificial/}).waitFor()
              assert.equal(await page.getByRole('button',{name:'Enviar e gerar o Raio-X',exact:true}).getAttribute('type'),'submit')
              const enviar=page.getByRole('button',{name:'Enviar e gerar o Raio-X',exact:true})
              const manuscrito=page.locator('input[type=file]')
              const aceite=page.getByRole('checkbox',{name:/Autorizo o uso do manuscrito/})
              await enviar.click()
              assert.equal(await manuscrito.getAttribute('aria-invalid'),'true')
              assert.equal(await manuscrito.getAttribute('aria-describedby'),'raio-x-erro')
              assert.ok(await manuscrito.evaluate(el=>el===document.activeElement))
              await audit(route,'manuscrito ausente, sem envio')
              await manuscrito.setInputFiles({name:'teste.txt',mimeType:'text/plain',buffer:Buffer.from('Texto fictício para teste.')})
              assert.equal(await manuscrito.getAttribute('aria-invalid'),null)
              await enviar.click()
              assert.equal(await aceite.getAttribute('aria-invalid'),'true')
              assert.equal(await aceite.getAttribute('aria-describedby'),'raio-x-erro')
              assert.ok(await aceite.evaluate(el=>el===document.activeElement))
              await audit(route,'aceite não marcado, sem envio')
              await aceite.check()
              assert.equal(await aceite.getAttribute('aria-invalid'),null)
              await audit(route,'etapa 3 - arquivo fictício, sem envio')
              await page.getByRole('button',{name:'Voltar',exact:true}).click()
              await page.locator('[aria-current="step"]').filter({hasText:'2.'}).waitFor()
            }
            if (state==='obra editor') {
              await page.getByRole('region',{name:'Orçamento comercial'}).getByText('Nenhuma solicitação de orçamento comercial nesta obra.').waitFor()
              await audit(route,'painel de propostas comerciais')
            }
            if (state==='painel editor') {
              const filters = page.getByRole('group',{name:'Filtrar por etapa'})
              await filters.getByRole('button',{name:'Raio-X',exact:true}).click()
              await page.getByRole('status').filter({hasText:'0 obras encontradas'}).waitFor()
              await audit(route,'filtro sem resultados')
            }
          } catch (error) {
            errors.push({route,width:viewport.width,state,error:String(error)})
            console.error(String(error))
          }
        }
      } finally { await mock.close() }
    }
  }
} finally {
  await browser.close()
  writeFileSync('accessibility-audit.json', JSON.stringify({report, errors}, null, 2))
}
const count = report.reduce((total, r)=>total+r.violations.length,0)
console.log('Auditoria:',report.length,'estados; violações:',count,'erros de teste:',errors.length)
if (count || errors.length) process.exitCode = 1
