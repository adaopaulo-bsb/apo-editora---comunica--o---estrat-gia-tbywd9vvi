import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
const deps=process.env.APO_AUDIT_DEPS
assert.ok(deps)
const requireAudit=createRequire(join(deps,'package.json'))
const { chromium }=requireAudit('playwright')
const axePath=requireAudit.resolve('axe-core/axe.min.js')
const base=process.env.APO_AUDIT_URL??'http://127.0.0.1:4173'
assert.equal(new URL(base).hostname,'127.0.0.1')
const origin=new URL(base).origin
const token=Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,id:'usuarioficticio',type:'auth'})).toString('base64url')+'.ficticio'
const record={id:'usuarioficticio',collectionId:'users_teste',collectionName:'users',name:'Autor sintético',email:'autor@example.invalid',verified:true,role:'autor'}
const work={id:'obra-ficticia',titulo:'Obra exclusivamente sintética',genero:'Crônicas',estado:'rascunho',created:'2026-01-01 12:00:00.000Z',updated:'2026-01-01 12:00:00.000Z',collectionId:'obras_teste',collectionName:'obras'}
const browser=await chromium.launch()
const report=[]
async function fixture(mode, viewport){
 const ctx=await browser.newContext({viewport,reducedMotion:'reduce',serviceWorkers:'block'})
 // Uma credencial antiga exclusivamente sintética existe antes da restrição.
 // A aplicação deve iniciar deslogada, nunca enviá-la ao backend de fixture.
 const anterior={token:token.replace(/ficticio$/,'anterior'),record}
 if(mode==='getter') await ctx.addInitScript(({origin,anterior})=>{
  if(location.origin!==origin)return
  localStorage.setItem('pocketbase_auth',JSON.stringify(anterior))
  Object.defineProperty(window,'localStorage',{get(){throw new DOMException('armazenamento indisponível','SecurityError')}})
 },{origin,anterior})
 if(mode==='methods') await ctx.addInitScript(({origin,anterior})=>{
  if(location.origin!==origin)return
  localStorage.setItem('pocketbase_auth',JSON.stringify(anterior))
  for(const key of ['getItem','setItem','removeItem'])Storage.prototype[key]=()=>{throw new DOMException('armazenamento indisponível','SecurityError')}
 },{origin,anterior})
 const traffic={authCalls:0,authorizedReads:0,unauthorizedReads:0,otherWrites:0}
 await ctx.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url())
  if(url.origin===origin)return route.continue()
  if(url.origin!=='http://127.0.0.1:8090')return route.abort()
  const cors={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'}
  if(request.method()==='OPTIONS')return route.fulfill({status:204,headers:cors})
  if(request.method()==='POST'&&url.pathname==='/api/collections/users/auth-with-password'){
   const data=request.postDataJSON()
   assert.equal(data.identity,'autor@example.invalid')
   assert.equal(data.password,'senha-exclusivamente-ficticia')
   traffic.authCalls++
   return route.fulfill({status:200,headers:cors,json:{token,record}})
  }
  if(request.method()!=='GET'){traffic.otherWrites++;return route.fulfill({status:403,headers:cors,json:{message:'Escrita bloqueada em fixture'}})}
  if(request.headers()['authorization']!==token){traffic.unauthorizedReads++;return route.fulfill({status:401,headers:cors,json:{message:'Token necessário em fixture'}})}
  traffic.authorizedReads++
  const data=url.pathname==='/api/collections/obras/records'?[work]:[]
  return route.fulfill({status:200,headers:cors,json:{page:1,perPage:500,totalItems:data.length,totalPages:1,items:data}})
 })
 const page=await ctx.newPage()
 const runtime=[]
 const blockedAudits=[]
 const assertBrand=async()=>{
  assert.match(await page.title(),/Editora Livr/)
  const brand=page.locator('header').getByRole('link',{name:'Editora Livr, página inicial'})
  assert.equal(await brand.count(),1)
  assert.equal(await brand.locator('img').getAttribute('src'),'/logo/livr.svg')
  assert.equal(await page.locator('footer').getByRole('img',{name:'Editora Livr'}).getAttribute('src'),'/logo/livr-negativo.svg')
  assert.match(await page.locator('footer').innerText(),/Para ler\. Para ouvir\. Para todos\./)
  assert.equal(await page.locator('footer').getByRole('link',{name:'Livr Audiolivros',exact:true}).locator('[data-livr-inline]').count(),1)
  const pathname=new URL(page.url()).pathname
  const publicPaths=['/','/acessibilidade','/audiolivros/como-funciona','/audiolivros/orcamento','/raio-x']
  const canonical=page.locator('head link[rel="canonical"]')
  const ogUrl=page.locator('head meta[property="og:url"]')
  if(publicPaths.includes(pathname)){
   const expected='https://editoralivr.com.br'+pathname
   await page.waitForFunction(url=>document.querySelector('link[rel="canonical"]')?.getAttribute('href')===url,expected)
   assert.equal(await canonical.count(),1)
   assert.equal(await ogUrl.getAttribute('content'),expected)
   assert.equal(await page.locator('head meta[name="robots"]').count(),0)
  }else{
   await page.waitForFunction(()=>document.querySelector('meta[name="robots"]')?.getAttribute('content')==='noindex, nofollow')
   assert.equal(await canonical.count(),0)
   assert.equal(await ogUrl.count(),0)
  }
  const metas=await page.locator('head meta, head link[rel="canonical"]').evaluateAll(nodes=>nodes.map(n=>n.outerHTML).join('\n'))
  assert.doesNotMatch(metas,/token=ficticio|\/obra\/ficticia|\/verificar\/ficticio/)

 }
 page.on('pageerror',e=>runtime.push(String(e)))
 const openLogin=async()=>{
  await page.goto(base+'/minha-area',{waitUntil:'domcontentloaded'})
  await page.getByRole('button',{name:'Entrar',exact:true}).waitFor()
 }
 const checkNoToken=async()=>{
  const snapshot=await page.evaluate(()=>{
   let local=null
   try{local=localStorage.getItem('pocketbase_auth')}catch{}
   return {local,sessionKeys:Object.keys(sessionStorage),cookie:document.cookie}
  })
  assert.equal(snapshot.local,null)
  assert.equal(snapshot.sessionKeys.includes('pocketbase_auth'),false)
  assert.doesNotMatch(snapshot.cookie,/pocketbase_auth/)
 }
 const login=async()=>{
  await page.getByRole('textbox',{name:'E-mail'}).fill('autor@example.invalid')
  await page.getByLabel('Senha').fill('senha-exclusivamente-ficticia')
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await page.getByRole('heading',{name:'Olá, Autor sintético'}).waitFor()
  await page.getByRole('heading',{name:'Obra exclusivamente sintética'}).waitFor()
 }
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('main h1').waitFor()
  await assertBrand()
  await page.emulateMedia({reducedMotion:'no-preference'})
  const motion=page.getByRole('switch',{name:'Animações',exact:true})
  await page.getByRole('switch',{name:'Animações',exact:true,checked:true}).waitFor()
  await motion.click()
  await page.waitForFunction(()=>document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
  assert.equal(await motion.getAttribute('aria-checked'),'false')
  if(mode==='normal'){
   await openLogin();await checkNoToken();await assertBrand()
   assert.equal(traffic.authorizedReads,0)
   await login()
   assert.ok(traffic.authorizedReads>=1)
   assert.ok(await page.evaluate(()=>localStorage.getItem('pocketbase_auth')))
   await page.reload()
   await page.getByRole('heading',{name:'Obra exclusivamente sintética'}).waitFor()
   await page.getByRole('button',{name:'Sair',exact:true}).click()
   await page.waitForURL(base+'/')
   await openLogin();await checkNoToken()
  }else{
   for(const path of ['/acessibilidade','/audiolivros/como-funciona','/audiolivros/orcamento']){
    await page.goto(base+path,{waitUntil:'domcontentloaded'})
    await page.locator('main h1').waitFor()
    assert.equal(await page.getByRole('heading',{name:'Área de conta temporariamente indisponível'}).count(),0,'rota pública permanece disponível')
    await assertBrand()
   }
   for(const path of ['/raio-x','/minha-area','/minha-area/obra/ficticia','/editor','/editor/obra/ficticia','/verify-email?token=ficticio','/_','/verificar/ficticio']){
    await page.goto(base+path,{waitUntil:'domcontentloaded'})
    await page.getByRole('heading',{name:'Área de conta temporariamente indisponível'}).waitFor()
    assert.equal(await page.locator('main [data-livr-inline]').count(),1)
    assert.equal(await page.locator('form').count(),0,'nenhum formulário de conta é montado')
    assert.equal(await page.getByRole('button',{name:'Entrar',exact:true}).count(),0)
    await checkNoToken()
    await assertBrand()
    if(path==='/minha-area'){
     await page.addScriptTag({path:axePath})
     const result=await page.evaluate(async()=>window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}))
     const violations=result.violations.map(x=>({id:x.id,targets:x.nodes.map(n=>n.target)}))
     blockedAudits.push({path,width:viewport.width,violations,incomplete:result.incomplete.map(x=>({id:x.id,targets:x.nodes.map(n=>n.target)}))})
     assert.deepEqual(violations,[],'guard sem violações automáticas')
     assert.equal(await page.locator('main').count(),1)
     assert.equal(await page.locator('main').getByRole('link',{name:'Acessibilidade e relato de barreiras'}).count(),1)
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),'guard sem rolagem horizontal')
    }
   }
   await page.getByRole('link',{name:'Voltar à página inicial',exact:true}).click()
   await page.waitForURL(base+'/')
   await page.locator('main h1').waitFor()
   assert.equal(traffic.authCalls,0,'nenhuma tentativa de autenticação no modo bloqueado')
   assert.equal(traffic.authorizedReads,0,'nenhuma leitura autenticada no modo bloqueado')
   assert.equal(traffic.unauthorizedReads,0,'nenhuma tentativa com token antigo')
  }
  assert.equal(traffic.otherWrites,0)
  assert.equal(traffic.unauthorizedReads,0)
  assert.deepEqual(runtime,[])
  report.push({mode,width:viewport.width,passed:true,traffic,persisted:mode==='normal',runtime,blockedAudits})
 }catch(e){report.push({mode,width:viewport.width,passed:false,error:String(e),traffic,runtime,blockedAudits})}
 finally{await ctx.close()}
}
try{for(const viewport of [{width:1280,height:900},{width:640,height:720},{width:320,height:700}])for(const mode of ['normal','getter','methods'])await fixture(mode,viewport)}
finally{await browser.close();writeFileSync('auth-storage-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report))}
if(report.some(r=>!r.passed))process.exitCode=1
