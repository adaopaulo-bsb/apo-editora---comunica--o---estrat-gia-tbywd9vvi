import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const deps=process.env.APO_AUDIT_DEPS
assert.ok(deps)
const req=createRequire(join(deps,'package.json'))
const { chromium }=req('playwright')
const axePath=req.resolve('axe-core/axe.min.js')
const base=process.env.APO_AUDIT_URL ?? 'http://127.0.0.1:4173'
assert.equal(new URL(base).hostname,'127.0.0.1')
const origin=new URL(base).origin
const browser=await chromium.launch(process.env.APO_CHROMIUM_PATH ? {executablePath:process.env.APO_CHROMIUM_PATH,args:['--no-sandbox']} : {})
const report=[]
const date='2026-01-01 12:00:00.000Z'
const user={id:'usuario-ficticio',collectionId:'users_teste',collectionName:'users',name:'Autor exclusivamente fictício',email:'autor@example.invalid',verified:false,role:'autor'}
const obra={id:'obra-ficticia',collectionId:'obras_teste',collectionName:'obras',titulo:'Obra exclusivamente fictícia',genero:'Crônicas e relatos',estado:'questionario',created:date}
const resultado={nota:7,resumo:'Resultado exclusivamente fictício',pontos_fortes:['Ponto fictício'],ajustes:['Ajuste fictício'],antes_depois:{antes:'Antes fictício',depois:'Depois fictício',motivo:'Motivo fictício'}}
const rx={id:'raiox-ficticio',collectionId:'raio_x_teste',collectionName:'raio_x',obra:obra.id,created:date,resultado}
const autor={id:'autor-ficticio',collectionId:'autores_teste',collectionName:'autores',usuario:user.id,nome_completo:user.name}
const token=Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url')+'.'+Buffer.from(JSON.stringify({exp:Math.floor(Date.now()/1000)+3600,id:user.id,type:'auth'})).toString('base64url')+'.ficticio'
const auth=verified=>({token,record:{...user,verified}})
const head={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,POST,OPTIONS'}
const fulfill=(route,status,json)=>route.fulfill({status,headers:head,...(status===204?{}:{json})})
const list=(route,items)=>fulfill(route,200,{page:1,perPage:500,totalItems:items.length,totalPages:1,items})
const fail=(route,status,message)=>fulfill(route,status,{status,message,data:{}})

async function fixture(width,handler,startVerified=null) {
 const context=await browser.newContext({viewport:{width,height:800},reducedMotion:'reduce',serviceWorkers:'block'})
 if(startVerified!==null)await context.addInitScript(({origin,a})=>{
  if(location.origin===origin)localStorage.setItem('pocketbase_auth',JSON.stringify(a))
 },{origin,a:auth(startVerified)})
 const visits=[]
 await context.route('**/*',async route=>{
  const rq=route.request(), url=new URL(rq.url())
  if(url.origin===origin)return route.continue()
  if(url.origin!=='http://127.0.0.1:8090')return route.abort()
  if(rq.method()==='OPTIONS')return fulfill(route,204)
  visits.push([rq.method(),url.pathname])
  return handler(route,url,rq.method())
 })
 const page=await context.newPage()
 return {context,page,visits}
}
async function audit(page,width,state) {
 await page.addScriptTag({path:axePath})
 const r=await page.evaluate(async()=>window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}))
 const layout=await page.evaluate(()=>{
  const viewport=document.documentElement.clientWidth
  const candidates=[...document.querySelectorAll('main *')].flatMap(el=>{
   const r=el.getBoundingClientRect()
   return r.width>0&&r.right>viewport+1&&!el.closest('[aria-hidden=true]')?[{tag:el.tagName,id:el.id,right:Math.round(r.right)}]:[]
  }).slice(0,20)
  return {document:document.documentElement.scrollWidth,viewport,candidates}
 })
 const violations=r.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))
 report.push({width,state,violations,incomplete:r.incomplete.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)})),layout})
 assert.deepEqual(violations,[],state)
 assert.ok(layout.document<=layout.viewport+1,'Sem rolagem horizontal: '+state+' '+JSON.stringify(layout))
}
async function checkText(page,text) {
 await page.getByText(text,{exact:false}).first().waitFor()
}
async function fillLogin(page,register=false) {
 if(register)await page.getByRole('textbox',{name:'Nome completo'}).fill(user.name)
 await page.getByRole('textbox',{name:'E-mail'}).fill(user.email)
 await page.getByLabel('Senha',{exact:false}).fill('ficticio123')
}
async function filtros(width) {
 const {page,context}=await fixture(width,route=>route.abort())
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'})
  const filtro=page.getByRole('group',{name:'Filtrar obras por área'})
  for(const [name,count,titulo] of [['Contos',1,/Cartas de Adão/],['Crônicas',2,/Fígado e Coração/]]) {
   const estante=page.getByRole('button',{name:'Ver obras de '+name,exact:true})
   await estante.focus();await page.keyboard.press('Enter')
   assert.equal(await filtro.getByRole('button',{name,exact:true}).getAttribute('aria-pressed'),'true')
   assert.equal(await page.locator('#obras article').count(),count)
   for(const text of await page.locator('#obras article h3').allTextContents())assert.match(text,titulo)
  }
  await audit(page,width,'filtro Crônicas correto')
 }finally{await context.close()}
}
async function confirmar(width) {
 let chamadas=0
 const {page,context,visits}=await fixture(width,(route,url,m)=>{
  if(url.pathname.endsWith('/confirm-verification')&&m==='POST'){
   chamadas++;return chamadas===1 ? fail(route,400,'Invalid token') : chamadas===2 ? fail(route,503,'Indisponível') : fulfill(route,204)
  }
  if(url.pathname.endsWith('/auth-refresh')&&m==='POST')return fail(route,503,'Indisponível')
  return route.abort()
 },false)
 try{
  for(const path of ['/_/#/auth/confirm-verification/%E0%A4%A','/verify-email?token=%ZZ']){
   await page.goto(base+path,{waitUntil:'domcontentloaded'})
   await checkText(page,'O link está incompleto')
   assert.equal(chamadas,0,'Link malformado não chama API')
  }
  await page.goto(base+'/verify-email?token=ficticio.invalido',{waitUntil:'domcontentloaded'})
  await checkText(page,'O link está incompleto');assert.equal(chamadas,1)
  await page.goto(base+'/verificar/ficticio.falha',{waitUntil:'domcontentloaded'})
  await checkText(page,'Não conseguimos consultar a confirmação');assert.equal(chamadas,2)
  await audit(page,width,'confirmação falhou no serviço')
  await page.goto(base+'/verify-email?token=ficticio.confirmado',{waitUntil:'domcontentloaded'})
  await checkText(page,'O e-mail do link foi confirmado, mas não conseguimos atualizar a sessão')
  assert.equal(chamadas,3)
  assert.equal(visits.filter(x=>x[1].endsWith('/auth-refresh')).length,1)
  await audit(page,width,'confirmação bem-sucedida com sessão pendente')
 }finally{await context.close()}
}
async function cadastrar(width) {
 let send=0, refresh=0
 const {page,context}=await fixture(width,(route,url,m)=>{
  const p=url.pathname
  if(m==='POST'&&p.endsWith('/users/records'))return fulfill(route,200,user)
  if(m==='POST'&&p.endsWith('/auth-with-password'))return fulfill(route,200,auth(false))
  if(m==='GET'&&p.endsWith('/autores/records'))return list(route,[autor])
  if(m==='POST'&&p.endsWith('/request-verification')){send++;return send===1?fail(route,503,'Indisponível'):fulfill(route,204)}
  if(m==='POST'&&p.endsWith('/auth-refresh')){refresh++;return refresh===1?fail(route,503,'Indisponível'):fulfill(route,200,auth(true))}
  if(m==='GET'&&p.endsWith('/config/records'))return list(route,[{id:'config-ficticio',valor:'10'}])
  if(m==='GET'&&p.endsWith('/raio_x/records'))return list(route,[])
  return route.abort()
 })
 try{
  await page.goto(base+'/raio-x',{waitUntil:'domcontentloaded'})
  await fillLogin(page,true)
  await page.getByRole('button',{name:'Criar conta e continuar'}).click()
  await checkText(page,'Não foi possível solicitar o e-mail de confirmação agora')
  assert.equal(send,1)
  assert.equal(await page.getByRole('heading',{name:'Confirme o seu e-mail'}).count(),1)
  await audit(page,width,'cadastro criado e solicitação de confirmação falhou')
  await page.getByRole('button',{name:'Reenviar o e-mail'}).click()
  await checkText(page,'A solicitação de confirmação foi aceita')
  assert.equal(send,2)
  await page.getByRole('button',{name:'Já confirmei'}).click()
  await page.getByRole('alert').waitFor()
  assert.equal(await page.locator('[aria-current=step]').innerText(),'1. Sua conta')
  await page.getByRole('button',{name:'Já confirmei'}).click()
  await page.locator('[aria-current=step]').filter({hasText:'2.'}).waitFor()
  assert.equal(refresh,2)
 }finally{await context.close()}
}
async function consultarRaioX(width) {
 let consultas=0
 const {page,context,visits}=await fixture(width,(route,url,m)=>{
  const p=url.pathname
  if(m==='GET'&&p.endsWith('/config/records'))return list(route,[{id:'config-ficticio',valor:'10'}])
  if(m==='GET'&&p.endsWith('/autores/records'))return list(route,[autor])
  if(m==='POST'&&p.endsWith('/obras/records'))return fulfill(route,200,obra)
  if(m==='POST'&&p.endsWith('/questionarios/records'))return fulfill(route,200,{id:'questionario-ficticio'})
  if(m==='POST'&&p.endsWith('/arquivos/records'))return fulfill(route,200,{id:'arquivo-ficticio'})
  if(m==='GET'&&p.endsWith('/raio_x/records')){
   if(!url.searchParams.get('filter')?.includes('obra'))return list(route,[])
   consultas++
   if(consultas===1)return fail(route,503,'Indisponível')
   if(consultas===2)return list(route,[])
   if(consultas===3)return list(route,[{...rx,resultado:{}}])
   return list(route,[rx])
  }
  return route.abort()
 },true)
 try{
  await page.goto(base+'/raio-x',{waitUntil:'domcontentloaded'})
  await page.getByRole('textbox',{name:/Título da obra/}).fill(obra.titulo)
  await page.getByRole('button',{name:'Continuar',exact:true}).click()
  await checkText(page,'cerca de 33 laudas de 1.800 caracteres')
  await page.locator('input[type=file]').setInputFiles({name:'teste.txt',mimeType:'text/plain',buffer:Buffer.from('Texto exclusivamente fictício.')})
  await page.getByRole('checkbox',{name:/Autorizo o uso/}).check()
  await page.getByRole('button',{name:'Enviar e gerar o Raio-X'}).click()
  await checkText(page,'Não foi possível consultar o resultado agora')
  assert.equal(await page.getByRole('button',{name:'Baixar HTML acessível'}).count(),0)
  await audit(page,width,'falha de consulta do Raio-X após envio simulado')
  await page.waitForFunction(()=>!document.querySelector('[role=alert]') && document.body.innerText.includes('Ainda não encontramos o resultado'),{},{timeout:13000})
  assert.equal(await page.getByRole('button',{name:'Baixar HTML acessível'}).count(),0)
  await page.getByText('Encontramos um registro, mas o resultado ainda não está disponível',{exact:false}).waitFor({timeout:13000})
  assert.equal(await page.getByRole('button',{name:'Baixar HTML acessível'}).count(),0)
  await page.getByRole('heading',{name:'Um parágrafo seu, com um ajuste de editor'}).waitFor({timeout:13000})
  assert.equal(await page.getByRole('button',{name:'Baixar HTML acessível'}).count(),1)
  assert.equal(visits.filter(v=>v[0]==='POST').length,3,'Somente três criações simuladas')
  await audit(page,width,'resultado encontrado após erros de consulta')
 }finally{await context.close()}
}
async function minhaArea(width) {
 let login=0, consultas=0
 const {page,context}=await fixture(width,(route,url,m)=>{
  const p=url.pathname
  if(m==='POST'&&p.endsWith('/auth-with-password')){
   login++;if(login===1)return route.abort()
   return login===2?fail(route,400,'Failed to authenticate.'):fulfill(route,200,auth(true))
  }
  if(m==='GET'&&p.endsWith('/obras/records'))return list(route,[obra])
  if(m==='GET'&&p.endsWith('/obras/records/'+obra.id))return fulfill(route,200,obra)
  if(m==='GET'&&/\/(entregas|recados|apo_audio_entregas|apo_audio_roteiros)\/records$/.test(p))return list(route,[])
  if(m==='GET'&&p.endsWith('/pedidos/records'))return list(route,[])
  if(m==='GET'&&p.endsWith('/raio_x/records')){consultas++;return consultas===1?fail(route,503,'Indisponível'):list(route,[rx])}
  return route.abort()
 })
 try{
  await page.goto(base+'/minha-area',{waitUntil:'domcontentloaded'})
  await fillLogin(page)
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await checkText(page,'Sem conexão')
  assert.doesNotMatch(await page.getByRole('alert').innerText(),/senha incorretos/)
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await checkText(page,'E-mail ou senha incorretos')
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
  await checkText(page,'Não foi possível consultar suas obras agora')
  assert.equal(await page.getByText('Você ainda não enviou nenhuma obra.').count(),0)
  await audit(page,width,'Minha Área falha de consulta')
  const retry=page.getByRole('button',{name:'Tentar consultar novamente'})
  await retry.focus();await page.keyboard.press('Enter')
  const abrir=page.getByRole('button',{name:'Ver o Raio-X',exact:true})
  await abrir.waitFor()
  assert.ok(await page.getByRole('heading',{level:1}).evaluate(el=>el===document.activeElement),'Foco de retry permanece no título')
  assert.equal(await abrir.getAttribute('aria-expanded'),'false')
  const painel=page.locator('#'+await abrir.getAttribute('aria-controls'))
  assert.ok(await painel.evaluate(el=>el.hidden),'Disclosure fechado removido da árvore')
  assert.equal(await painel.getByRole('button',{name:'Baixar HTML acessível'}).count(),0)
  await abrir.focus();await page.keyboard.press('Space')
  const fechar=page.getByRole('button',{name:'Ocultar o Raio-X',exact:true})
  assert.equal(await fechar.getAttribute('aria-expanded'),'true')
  assert.equal(await painel.evaluate(el=>el.hidden),false)
  assert.ok(await fechar.evaluate(el=>el===document.activeElement),'Foco continua no acionador')
  await checkText(page,'Antes fictício')
  const pendente=page.waitForEvent('download')
  await painel.getByRole('button',{name:'Baixar HTML acessível'}).click()
  const html=readFileSync(await (await pendente).path(),'utf8')
  assert.match(html,/<h2>Um parágrafo seu, com um ajuste de editor<\/h2>/)
  const pdfPendente=page.waitForEvent('download')
  await painel.getByRole('button',{name:'Baixar este Raio-X em PDF'}).click()
  assert.match(readFileSync(await (await pdfPendente).path(),'latin1'),/Um parágrafo seu, com um ajuste de editor/)
  await audit(page,width,'Minha Área disclosure aberto')
  await fechar.focus();await page.keyboard.press('Enter')
  assert.equal(await abrir.getAttribute('aria-expanded'),'false')
  assert.ok(await painel.evaluate(el=>el.hidden))
  const acompanhar=page.getByRole('link',{name:'Acompanhar a obra'})
  await acompanhar.focus();await page.keyboard.press('Enter')
  await page.waitForURL('**/minha-area/obra/'+obra.id)
  await page.getByRole('heading',{name:obra.titulo,exact:true}).waitFor()
  await audit(page,width,'Título da obra na página de acompanhamento')
 }finally{await context.close()}
}
try{
 for(const width of [320,1280]) {
  await filtros(width);await confirmar(width);await cadastrar(width);await minhaArea(width)
  // O intervalo de consulta de 6 s é real na fixture; executar uma vez em largura reduzida.
  if(width===320)await consultarRaioX(width)
  console.log('Cenários UX simulados concluídos:',width)
 }
}finally{
 await browser.close();writeFileSync('ux-raiox-account-audit.json',JSON.stringify(report,null,2))
}
