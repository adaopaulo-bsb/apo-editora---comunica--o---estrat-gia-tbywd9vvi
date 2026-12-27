import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MARCA } from '../src/lib/identidade.ts'
import { montarHtmlRaioX } from '../src/lib/htmlRaioX.ts'
import { montarEscopoAudiolivro } from '../src/lib/orcamentoAudiolivro.ts'

const read = path => readFileSync(path,'utf8')
test('identidade editorial e acessível usa a marca e o slogan aprovados, sem duplicação', () => {
  assert.equal(MARCA.nome,'Editora Livr')
  assert.equal(MARCA.audiolivros,'Livr Audiolivros')
  assert.equal(MARCA.slogan,'Para ler. Para ouvir. Para todos.')
  assert.match(read('src/components/Layout.tsx'),/aria-label=\{MARCA.nome \+ ["']\, página inicial["']\}/)
  assert.match(read('src/components/Layout.tsx'),/src=\{MARCA.logo\}\s+alt=""\s+aria-hidden="true"/)
  assert.match(read('src/components/Layout.tsx'),/alt=\{MARCA.nome\}/)
  assert.match(read('public/logo/livr.svg'),/fill="#FFC727"/)
  assert.doesNotMatch(read('public/logo/livr.svg'),/<script|<image|href=/)
  assert.match(read('index.html'),/<title>Editora Livr<\/title>/)
  assert.match(read('index.html'),/https:\/\/editoralivr.com.br\//)
  assert.match(read('index.html'),/APO Comunicação &amp; Estratégia/)
})
test('documentos locais usam nova marca e mantêm estrutura do resultado',() => {
  const html=montarHtmlRaioX('Obra fictícia',{resumo:'Resultado fictício'},{leitura:'',explicacao:''},[])
  assert.match(html,/EDITORA LIVR · ANÁLISE PRÉVIA/)
  assert.match(html,/<h1>Raio-X de “Obra fictícia”<\/h1>/)
  assert.match(html,/Resultado fictício/)
  assert.match(read('src/lib/pdfRaioX.ts'),/EDITORA LIVR · ANÁLISE PRÉVIA/)
  assert.match(read('src/lib/pdfRaioX.ts'),/Editora Livr · Raio-X prévio/)
  const dados=new FormData(); dados.set('titulo','Obra fictícia')
  assert.match(montarEscopoAudiolivro(dados),/EDITORA LIVR — RESUMO PARA ORÇAMENTO DE AUDIOLIVRO/)
})
test('entidade jurídica, crédito histórico, armazenamento e resposta persistida permanecem',()=>{
  assert.match(read('src/components/Layout.tsx'),/Uma iniciativa da APO Comunicação &amp; Estratégia/)
  assert.match(read('src/pages/Home.tsx'),/Assessoria editorial', 'APO Comunicação & Estratégia'/)
  assert.match(read('src/pages/Home.tsx'),/2026\), com assessoria editorial da APO/)
  assert.match(read('src/pages/RaioX.tsx'),/'Publicar com a APO'/)
  assert.match(read('src/pages/RaioX.tsx'),/value=\{g\}.*Publicar com a Editora Livr/s)
  assert.match(read('src/components/Layout.tsx'),/apo-reduzir-movimento/)
  assert.match(read('src/components/ApoAudio.tsx'),/apo_audio_entregas/)
})
