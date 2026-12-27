import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { escaparHtml, montarHtmlRaioX } from '../src/lib/htmlRaioX.ts'

const fake = { resumo:'Resumo fictício', nota:7, pontos_fortes:['Ponto fictício'], ajustes:['Ajuste fictício'], antes_depois:{antes:'Antes fictício',depois:'Depois fictício',motivo:'Motivo fictício'},proximo_passo:'Próximo fictício' }
const nota = {leitura:'Leitura fictícia',explicacao:'Explicação fictícia'}
const contatos = [{nome:'Editor fictício',exibir:'Telefone fictício'}]

test('HTML é independente, sem recursos externos, semântica e sequencialidade do PDF', () => {
  const doc = montarHtmlRaioX('Obra fictícia', fake, nota, contatos)
  assert.match(doc, /<!doctype html>/)
  assert.match(doc, /<html lang="pt-BR">/)
  assert.match(doc, /<main><header>/)
  assert.match(doc, /<h1>Raio-X de “Obra fictícia”<\/h1>/)
  assert.match(doc, /<h2>Pontos fortes<\/h2><ul><li>Ponto fictício<\/li><\/ul>/)
  assert.match(doc, /<h3>Antes<\/h3>.*<h3>Depois<\/h3>/)
  assert.match(doc, /Content-Security-Policy.*default-src 'none'/)
  assert.doesNotMatch(doc, /<(script|iframe|img|link|form|object|embed)\b|https?:\/\//i)
  const ordem = ['Nota de prontidão','Leitura fictícia','Explicação fictícia','Resumo fictício','Ponto fictício','Ajuste fictício','Antes fictício','Depois fictício','Motivo fictício','Próximo fictício','Editor fictício']
  let cursor = -1
  for (const item of ordem) {
    const proximo = doc.indexOf(item,cursor+1)
    assert.ok(proximo>cursor,'Campo ausente ou fora de ordem: '+item)
    cursor=proximo
  }
})

test('valores autorais jamais são interpretados como elementos, atributos ou URLs ativas', () => {
  const carga = '<script>alert("x")</script><img src=x onerror=alert(1)> & \' teste'
  const resultado = {resumo:carga,nota:carga,pontos_fortes:[carga],ajustes:[carga],antes_depois:{antes:carga,depois:carga,motivo:carga},proximo_passo:carga}
  const doc = montarHtmlRaioX(carga,resultado,{leitura:carga,explicacao:carga},[{nome:carga,exibir:carga}])
  assert.equal(escaparHtml('<>&"\''),'&lt;&gt;&amp;&quot;&#39;')
  assert.doesNotMatch(doc, /<script|<img|onerror\s*=\s*["']|<\/script>/i)
  assert.ok(doc.includes('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'))
  assert.ok(doc.includes('&amp; &#39; teste'))
})

test('oculta seções ausentes da mesma forma que o PDF existente', () => {
  const doc = montarHtmlRaioX('Sem análise',{},nota,[])
  assert.doesNotMatch(doc,/Nota de prontidão|Pontos fortes|Ajustes sugeridos|Próximo passo sugerido|Quer conversar sobre a sua obra/)
  const parcial = montarHtmlRaioX('Parcial',{antes_depois:{antes:'Apenas um lado'}},nota,[])
  assert.doesNotMatch(parcial,/Apenas um lado/)
})

test('opções locais preservam PDF e não criam rota pública de resultado', () => {
  const botoes = readFileSync('src/components/BotoesRaioX.tsx','utf8')
  const app = readFileSync('src/App.tsx','utf8')
  assert.match(botoes,/baixarRaioXPdf/)
  assert.match(botoes,/baixarRaioXHtml/)
  assert.match(botoes,/new Blob\(\[html\], \{ type: 'text\/html;charset=utf-8' \}\)/)
  assert.doesNotMatch(app,/htmlRaioX|baixarRaioXHtml/i)
})

test('disclosure fechado usa atributo hidden e não depende de hover', () => {
  const home=readFileSync('src/pages/Home.tsx','utf8')
  assert.match(home,/aria-expanded=\{aberto\}/)
  assert.match(home,/aria-controls=\{id\}/)
  assert.match(home,/id=\{id\} hidden=\{!aberto\}/)
  assert.doesNotMatch(home,/onPointerEnter=.*setAberto|onPointerLeave=.*setAberto/)
})

test('erros demonstráveis têm associações programáticas e foco', () => {
  const rx=readFileSync('src/pages/RaioX.tsx','utf8')
  const area=readFileSync('src/pages/MinhaArea.tsx','utf8')
  assert.match(rx,/id="raio-x-erro"/)
  assert.match(rx,/aria-describedby=\{campoComErro === 'arquivo' \? 'raio-x-erro' : undefined\}/)
  assert.match(rx,/aria-describedby=\{campoComErro === 'aceite' \? 'raio-x-erro' : undefined\}/)
  assert.match(rx,/sinalizarErroCampo\('arquivo'/)
  assert.match(rx,/sinalizarErroCampo\('aceite'/)
  assert.match(area,/id="minha-area-erro-login"/)
  assert.equal((area.match(/aria-describedby=\{erro \? 'minha-area-erro-login' : undefined\}/g)||[]).length,2)
})
