import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { contatosEditoriais } from '../src/lib/contatosEditoriais.ts'

const app = readFileSync('src/App.tsx','utf8')
const layout = readFileSync('src/components/Layout.tsx','utf8').replace(/\s+/g, ' ')
const pagina = readFileSync('src/pages/Acessibilidade.tsx','utf8').replace(/\s+/g, ' ')
const modal = readFileSync('src/components/FalarComEditor.tsx','utf8')

test('declaração pública acessível pelo rodapé e registrada no roteador', ()=>{
  assert.match(app, /\['\/acessibilidade', 'Acessibilidade'\]/)
  assert.match(app, /<Route path="\/acessibilidade" element=\{<Acessibilidade \/>\}/)
  assert.match(layout, /<footer[\s\S]*to="\/acessibilidade"[\s\S]*Acessibilidade e relato de barreiras/)
  assert.match(pagina, /<h1 id="acessibilidade-titulo"/)
  assert.match(pagina, /href="#relatar-barreira"/)
  assert.match(pagina, /id="relatar-barreira"/)
})

test('declaração informa referências, recursos e avaliação humana sem afirmar certificação', ()=>{
  assert.match(pagina,/Compromisso com a acessibilidade/)
  assert.match(pagina,/O site adota como referências as diretrizes internacionais WCAG 2\.2 e a norma brasileira ABNT NBR 17225:2025\. Oferece recursos de navegação por teclado, ampliação de texto, redução de animações e estrutura preparada para programas de leitura de tela\. Realizamos avaliações técnicas e mantemos um canal para identificar e solucionar eventuais barreiras\./)
  assert.match(pagina,/Seguimos avaliando a compatibilidade com diferentes programas de leitura de tela, inclusive por meio de avaliação humana\./)
  assert.doesNotMatch(pagina,/certificad[oa]|conformidade integral|100% acessível/i)
  assert.match(pagina,/Não é preciso informar deficiência, diagnóstico, senha/)
  assert.match(pagina,/Nada é enviado automaticamente/)
})

test('contatos da equipe são reusados, relato sem formulário e sem rede automática', ()=>{
  assert.equal(contatosEditoriais.length,2)
  assert.equal(new Set(contatosEditoriais.map(c=>c.telefone)).size,2)
  for (const c of contatosEditoriais) assert.match(c.telefone,/^55\d{11}$/)
  assert.match(modal,/contatosEditoriais.map/)
  assert.match(pagina,/contatosEditoriais.map/)
  assert.match(pagina,/https:\/\/wa.me\//)
  assert.match(pagina,/target="_blank"\s+rel="noopener noreferrer"/)
  assert.doesNotMatch(pagina,/<(?:form|input|textarea)\b|fetch\(|pb\./)
})

test('autorização do Raio-X não confunde obra não publicada com processamento de terceiros', ()=>{
  const raioX = readFileSync('src/pages/RaioX.tsx','utf8').replace(/\s+/g, ' ')
  assert.match(raioX,/Autorizo o uso do manuscrito para gerar a análise prévia\. A obra não será publicada por este envio; um trecho poderá ser processado com apoio de serviços de inteligência artificial\./)
  assert.doesNotMatch(raioX,/só eu e\s+os editores da APO temos acesso/)
})


test('todos os formulários de Raio-X e Minha Área possuem submissão explícita', ()=>{
  for (const [arquivo,total] of [['RaioX',3],['MinhaArea',1]]) {
    const fonte = readFileSync('src/pages/'+arquivo+'.tsx','utf8')
    const formularios = [...fonte.matchAll(/<form\b[^>]*>[\s\S]*?<\/form>/g)]
    assert.equal(formularios.length,total)
    for (const [form] of formularios) {
      assert.equal([...form.matchAll(/<button\b[^>]*\btype="submit"/g)].length,1)
      for (const [botao] of form.matchAll(/<button\b[^>]*>/g)) assert.match(botao,/\btype="(?:submit|button)"/)
    }
  }
})
