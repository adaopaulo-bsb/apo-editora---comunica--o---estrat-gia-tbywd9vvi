import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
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
  assert.match(read('src/components/Layout.tsx'),/src=\{MARCA.logoNegativo\}\s+alt=\{MARCA.nome\}/)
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


test('aplica os vetores A aprovados, sem deformação, com ícones e imagem social nas dimensões anteriores', () => {
  const hashes = {
    'public/logo/livr.svg': '3df0a82dfb2c30ec2398fa4edb44426150b62620e884a04314c53db701384f36',
    'public/logo/livr-negativo.svg': 'ac170e9c57c38a4cb822852ed4bdea6d90f422773ef241884e215af895e0bad3',
    'public/logo/livr-icon.svg': 'd2bd82333b10bdb607d6fa986f02d97f9cf57a9ba1a91cabe08ac3f7aeba81ab',
  }
  for (const [file, hash] of Object.entries(hashes)) {
    assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'), hash)
    assert.doesNotMatch(read(file), /<script|<image|href=/)
  }
  for (const file of [MARCA.logo, MARCA.logoNegativo]) {
    assert.match(read('public'+file), /viewBox="0 0 336 126"/)
    assert.match(read('public'+file), /sem slogan/)
  }
  assert.match(read('public'+MARCA.logoNegativo), /fill="#FFF6E5"/)
  assert.match(read('public'+MARCA.logoNegativo), /stroke="#FFC727"/)
  assert.match(read('public'+MARCA.logo), /stroke="#141414"/)
  const pngSize = path => {
    const b = readFileSync(path)
    assert.equal(b.toString('ascii', 12, 16), 'IHDR')
    return [b.readUInt32BE(16), b.readUInt32BE(20)]
  }
  assert.deepEqual(pngSize('public/og-image.png'), [1200,630])
  assert.deepEqual(pngSize('public/apple-touch-icon.png'), [180,180])
  const ico = readFileSync('public/favicon.ico')
  assert.equal(ico.readUInt16LE(2),1)
  assert.equal(ico.readUInt16LE(4),4)
  assert.deepEqual([0,1,2,3].map(i=>ico[6+i*16]), [16,32,48,64])
})
