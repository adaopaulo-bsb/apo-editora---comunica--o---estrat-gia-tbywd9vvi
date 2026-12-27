import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const base=process.env.APO_AUDIT_URL||'http://127.0.0.1:4173'
assert.equal(new URL(base).hostname,'127.0.0.1','Preview isolado obrigatório')
const deps=process.env.APO_AUDIT_DEPS
assert.ok(deps)
const req=createRequire(join(deps,'package.json'))
const {chromium}=req('playwright')
const {PNG}=req('pngjs')
const axePath=req.resolve('axe-core/axe.min.js')
const out='focus-contrast-evidence'
mkdirSync(out,{recursive:true})
const browser=await chromium.launch()
const report=[],errors=[]
const luma=rgb=>rgb.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,x,i)=>s+x*[.2126,.7152,.0722][i],0)
const ratio=(a,b)=>+((Math.max(luma(a),luma(b))+.05)/(Math.min(luma(a),luma(b))+.05)).toFixed(2)
const pix=(png,x,y)=>{
 const ix=Math.round(x),iy=Math.round(y)
 if(ix<0||iy<0||ix>=png.width||iy>=png.height)return null
 return [...png.data.subarray((iy*png.width+ix)*4,(iy*png.width+ix)*4+3)]
}
const rgb=s=>(s.match(/[\d.]+/g)||[]).slice(0,3).map(Number)
const same=(a,b)=>a&&b&&a.every((v,i)=>Math.abs(v-b[i])<=2)
async function context(viewport,storageBlocked=false){
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'})
 await ctx.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort())
 if(storageBlocked==='getter')await ctx.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('Armazenamento simulado indisponível','SecurityError')}}))
 if(storageBlocked==='methods')await ctx.addInitScript(()=>{for(const k of ['getItem','setItem'])Storage.prototype[k]=()=>{throw new DOMException('Armazenamento simulado indisponível','SecurityError')}})
 return ctx
}
async function snapFocus(page,loc,nome,width){
 await loc.scrollIntoViewIfNeeded()
 await page.evaluate(()=>document.activeElement?.blur())
 await page.waitForTimeout(50)
 const before=PNG.sync.read(await page.screenshot({animations:'disabled'}))
 await page.keyboard.press('Tab')
 await loc.focus()
 await page.waitForTimeout(70)
 const desc=await loc.evaluate(el=>{
 const r=el.getBoundingClientRect(),s=getComputedStyle(el)
 const visibleParts=[.2,.5,.8].flatMap(x=>[.2,.5,.8].map(y=>{
 const px=r.left+r.width*x,py=r.top+r.height*y
 return {x:px,y:py,visible:document.elementFromPoint(px,py)?.closest('a,button,input,select,textarea')===el}
 }))
 return {r:{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height},outlineColor:s.outlineColor,outlineWidth:s.outlineWidth,outlineOffset:s.outlineOffset,outlineStyle:s.outlineStyle,boxShadow:s.boxShadow,backgroundColor:s.backgroundColor,focusVisible:el.matches(':focus-visible'),focus:document.activeElement===el,visibleParts}
 })
 const afterRaw=await page.screenshot({animations:'disabled'})
 writeFileSync(join(out,'foco-'+width+'-'+nome+'.png'),afterRaw)
 const after=PNG.sync.read(afterRaw),r=desc.r,offset=parseFloat(desc.outlineOffset),ow=parseFloat(desc.outlineWidth)
 const samples=[]
 if(ow>0&&offset>=0)for(const q of [.25,.5,.75]){
  const mx=r.left+r.width*q,my=r.top+r.height*q,d=offset+ow/2,a=offset+ow+2
  for(const [side,x,y,ax,ay] of [['top',mx,r.top-d,mx,r.top-a],['bottom',mx,r.bottom+d,mx,r.bottom+a],['left',r.left-d,my,r.left-a,my],['right',r.right+d,my,r.right+a,my]]){
   const ring=pix(after,x,y),bg=pix(before,x,y),adj=pix(after,ax,ay)
   if(!same(ring,rgb(desc.outlineColor)))continue
   samples.push({side,ring,bg,adj,ratioPrevious:bg?ratio(ring,bg):null,ratioAdjacent:adj?ratio(ring,adj):null})
  }
 }
 report.push({kind:'focus',width,nome,desc,samples})
}
try{
 for(const viewport of [{width:1280,height:900},{width:640,height:720},{width:320,height:700}]){
  const width=viewport.width,ctx=await context(viewport),page=await ctx.newPage()
  page.setDefaultTimeout(10000)
  try{
   await page.goto(base,{waitUntil:'domcontentloaded'})
   await page.locator('main').waitFor()
   const textColors=await page.evaluate(()=>{
    const read=el=>{const style=getComputedStyle(el),r=el.getBoundingClientRect();return {text:el.textContent.trim().slice(0,100),color:style.color,bg:style.backgroundColor,transform:style.transform,rect:{x:r.x,y:r.y,width:r.width,height:r.height}}}
    return {hero:[...document.querySelectorAll('h1 > span')].map(read),team:[...document.querySelectorAll('#equipe h2,#equipe > div > div:first-child p,#equipe > div > p')].map(read),gradient:getComputedStyle(document.querySelector('#equipe')).backgroundImage}
   })
   report.push({kind:'colors',width,...textColors})
   await page.locator('h1').screenshot({path:join(out,'hero-'+width+'.png')})
   await page.locator('#equipe h2').first().scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'equipe-'+width+'.png')})
   await snapFocus(page,page.getByRole('link',{name:'Fazer o Raio-X gratuito'}).first(),'raiox',width)
   await snapFocus(page,page.getByRole('link',{name:'Conhecer a equipe'}).first(),'equipe',width)
   await snapFocus(page,page.locator('a[href="/audiolivros/orcamento"]').first(),'orcamento-audio',width)
   const footer=page.locator('footer')
   await snapFocus(page,footer.getByRole('link',{name:'Acessibilidade e relato de barreiras'}),'rodape',width)
   const menu=page.getByRole('link',{name:'Menu, voltar ao início da página'})
   await menu.waitFor()
   await snapFocus(page,menu,'menu-flutuante',width)
   await menu.focus()
   await page.keyboard.press('Enter')
   await page.waitForTimeout(400)
   const afterMenu=await page.evaluate(()=>({scrollY,active:document.activeElement?.tagName,activeText:document.activeElement?.textContent?.trim().slice(0,100),activeId:document.activeElement?.id,hash:location.hash}))
   await page.keyboard.press('Tab')
   const nextMenu=await page.evaluate(()=>({active:document.activeElement?.tagName,text:document.activeElement?.textContent?.trim().slice(0,100),aria:document.activeElement?.getAttribute('aria-label')}))
   report.push({kind:'menu',width,afterMenu,nextMenu})
   await page.goto(base,{waitUntil:'domcontentloaded'})
   const trigger=page.getByRole('navigation',{name:'Principal'}).getByRole('button',{name:'Orçamento'})
   await trigger.focus();await page.keyboard.press('Enter')
   const dialog=page.getByRole('dialog');await dialog.waitFor()
   const guarda=await page.locator('[data-radix-focus-guard]').evaluateAll(x=>x.map(el=>({tabIndex:el.tabIndex,hidden:el.getAttribute('aria-hidden')})))
   const sequence=[]
   for(const key of ['Tab','Shift+Tab'])for(let i=0;i<14;i++){
    await page.keyboard.press(key)
    sequence.push(await dialog.evaluate((el,key)=>{const a=document.activeElement;return {key,inDialog:el.contains(a),tag:a?.tagName,text:a?.textContent?.trim().slice(0,55),hidden:!!a?.closest('[aria-hidden="true"]')}},key))
   }
   await page.addScriptTag({path:axePath})
   const axe=await page.evaluate(()=>window.axe.run({runOnly:{type:'rule',values:['aria-hidden-focus']}}))
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
   const restored=await trigger.evaluate(el=>el===document.activeElement)
   report.push({kind:'modal',width,guard:guarda,sequence,restored,axe:{violations:axe.violations.map(x=>x.id),incomplete:axe.incomplete.map(x=>x.id)}})
   const movimento=page.getByRole('button',{name:'Reduzir animações'})
   await movimento.click()
   await page.waitForFunction(()=>document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
   const motion1=await page.evaluate(()=>({attribute:document.documentElement.hasAttribute('data-apo-reduzir-movimento'),stored:localStorage.getItem('apo-reduzir-movimento'),behavior:getComputedStyle(document.documentElement).scrollBehavior}))
   await page.reload()
   await page.getByRole('button',{name:'Reduzir animações',pressed:true}).waitFor()
   const motion2=await page.evaluate(()=>({attribute:document.documentElement.hasAttribute('data-apo-reduzir-movimento'),stored:localStorage.getItem('apo-reduzir-movimento')}))
   report.push({kind:'storage',width,motion1,motion2})
   await page.goto(base+'/pagina-inexistente',{waitUntil:'domcontentloaded'})
   await page.locator('main').waitFor()
   const destaque=await page.locator('main .inline-block').first().evaluate(el=>({text:el.textContent,color:getComputedStyle(el).color,background:getComputedStyle(el).backgroundColor,transform:getComputedStyle(el).transform}))
   report.push({kind:'404',width,destaque})
   await page.screenshot({path:join(out,'404-'+width+'.png')})
   await page.goto(base,{waitUntil:'domcontentloaded'})
   const layouts=[]
   for(const zoom of [1,2]){
    await page.evaluate(zoom=>document.body.style.zoom=String(zoom),zoom)
    layouts.push(await page.evaluate(zoom=>({zoom,viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,bodyWidth:document.body.getBoundingClientRect().width}),zoom))
   }
   report.push({kind:'cssZoom',width,layouts,note:'Zoom CSS diagnóstico, não substitui zoom real do navegador'})
  }catch(error){errors.push({width,error:String(error)})}
  await ctx.close()
 }
 for(const mode of ['getter','methods']){
  const blocked=await context({width:320,height:700},mode),page=await blocked.newPage()
  const runtime=[]
  page.on('pageerror',e=>runtime.push(String(e)))
  try{
   await page.goto(base,{waitUntil:'domcontentloaded'})
   const motion=page.getByRole('button',{name:'Reduzir animações'})
   await motion.waitFor({timeout:5000})
   await motion.click()
   await page.waitForFunction(()=>document.documentElement.hasAttribute('data-apo-reduzir-movimento'))
   report.push({kind:'storageBlocked',mode,rendered:true,pressed:await motion.getAttribute('aria-pressed'),attribute:await page.evaluate(()=>document.documentElement.hasAttribute('data-apo-reduzir-movimento')),runtime})
  }catch(error){report.push({kind:'storageBlocked',mode,rendered:false,runtime,error:String(error).slice(0,300),root:await page.locator('#root').count()})}
  await blocked.close()
 }
}finally{
 await browser.close()
 writeFileSync(join(out,'report.json'),JSON.stringify({report,errors},null,2))
 console.log(JSON.stringify({report,errors}))
}
if(errors.length)process.exitCode=1
