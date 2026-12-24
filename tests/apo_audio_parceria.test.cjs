const { readFileSync } = require('node:fs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const home = readFileSync('src/pages/Home.tsx', 'utf8')
const app = readFileSync('src/App.tsx', 'utf8')
const page = readFileSync('src/pages/AudiolivrosComoFunciona.tsx', 'utf8')

test('ação informativa precede orçamento e ambas têm a mesma largura', () => {
  const secao = home.slice(home.indexOf('id="audiolivros"'), home.indexOf('<EstanteGeneros'))
  assert.ok(secao.indexOf('href="/audiolivros/como-funciona"') >= 0)
  assert.ok(secao.indexOf('href="/audiolivros/como-funciona"') < secao.indexOf('href="/audiolivros/orcamento"'))
  assert.match(secao, /grid w-full max-w-\[450px\] gap-4/)
  assert.match(secao, /href="\/audiolivros\/como-funciona"[\s\S]*!bg-\[#FFF6E5\] w-full/)
  assert.match(secao, /href="\/audiolivros\/orcamento"[\s\S]*w-full[\s\S]*Orçamento de audiolivro/)
  assert.match(app, /path="\/audiolivros\/orcamento" element=\{<OrcamentoAudiolivros \/>\}/)
  assert.match(app, /path="\/audiolivros\/como-funciona" element=\{<AudiolivrosComoFunciona \/>\}/)
})

test('Aline integra a equipe como parceria técnica, preservada a distinção de papéis', () => {
  const equipe = home.slice(home.indexOf('id="equipe"'), home.indexOf('id="obras"'))
  assert.match(equipe, /nome="Adão Paulo Oliveira"\s*papel="Editor"/)
  assert.match(equipe, /nome="Tati Rocha"\s*papel="Editora-associada"/)
  assert.match(equipe, /retrato="\/equipe\/aline-correa.webp"\s*nome="Aline Corrêa"\s*papel="Parceria Técnica"/)
  assert.match(equipe, /Imagem Acústica/)
  assert.match(equipe, /alt="Logomarca Imagem Acústica Audiodescrição"/)
  for (const asset of ['aline-correa.webp', 'imagem-acustica.webp']) {
    const buf = readFileSync('public/equipe/' + asset)
    assert.equal(buf.subarray(0, 4).toString(), 'RIFF')
    assert.equal(buf.subarray(8, 12).toString(), 'WEBP')
    assert.ok(buf.length < 100000)
  }
})

test('página possui sete etapas, parceria, acessibilidade, ética e links reais', () => {
  const etapas = page.slice(page.indexOf('const etapas = ['), page.indexOf('] as const'))
  assert.equal((etapas.match(/^  \[\s*'/gm) || []).length, 7)
  assert.match(page, /<ol[\s\S]*etapas\.map/)
  assert.match(page, /<h1\s+id="audio-processo-titulo"/)
  assert.match(page, /supervisão\s+técnica\s+e\s+artística\s+de\s+Aline\s+Corrêa/)
  assert.match(page, /pessoas\s+cegas ou com baixa visão/)
  assert.match(page, /vozes autorizadas, respeitamos os direitos autorais/)
  assert.match(page, /href="\/#audiolivros"/)
  assert.match(page, /href="\/#equipe-aline"/)
  assert.match(home, /ancora="equipe-aline"/)
  assert.match(home, /<article\s+id=\{ancora\}/)
  assert.match(page, /alt="Aline Corrêa"/)
  assert.match(page, /focus-visible:outline/)
  assert.match(page, /href="\/audiolivros\/orcamento"[\s\S]*Orçamento de audiolivro/)
  assert.doesNotMatch(page, /<audio\b|elevenlabs|fetch\(|pb\./i)
})

test('âncoras públicas apontam para destinos existentes, inclusive o perfil da Aline', () => {
  const layout = readFileSync('src/components/Layout.tsx', 'utf8')
  for (const m of layout.matchAll(/href:\s*'\/#([\w-]+)'/g)) {
    assert.ok(home.includes('id="' + m[1] + '"'), 'Destino ausente: ' + m[1])
  }
  for (const m of home.matchAll(/href="#([\w-]+)"/g)) {
    assert.ok(home.includes('id="' + m[1] + '"'), 'Destino ausente: ' + m[1])
  }
  assert.match(page, /href="#parceria-tecnica"/)
  assert.match(page, /id="parceria-tecnica"/)
  assert.match(layout, /href="#topo"/)
  assert.match(layout, /id="topo"/)
  assert.match(app, /<BrowserRouter>\s*<NavegacaoPagina\s*\/>/)
  assert.match(app, /requestAnimationFrame\(\(\) => posicionarPagina\(hash, mudouPagina, tipo\)\)/)
})

test('navegação após montagem respeita âncora, foco, histórico e tokens de confirmação', async () => {
  const { posicionarPagina } = await import('../src/lib/navegacao.js')
  const chamadas = []
  const alvo = {
    tabIndex: 0,
    hasAttribute: () => false,
    focus: (opts) => chamadas.push(['focus', opts]),
    scrollIntoView: (opts) => chamadas.push(['ancora', opts]),
  }
  const doc = { getElementById: (id) => id === 'equipe-aline' ? alvo : null }
  const win = { scrollTo: (opts) => chamadas.push(['topo', opts]) }
  posicionarPagina('#equipe-aline', true, 'POP', doc, win)
  assert.equal(alvo.tabIndex, -1)
  assert.deepEqual(chamadas.splice(0), [
    ['focus', { preventScroll: true }],
    ['ancora', { block: 'start', behavior: 'instant' }],
  ])
  posicionarPagina('#equipe-aline', false, 'PUSH', doc, win)
  assert.deepEqual(chamadas.splice(0), [['ancora', { block: 'start', behavior: 'auto' }]])
  for (const hash of ['#/confirm-verification/token', '#inexistente', '#%invalid']) {
    posicionarPagina(hash, true, 'POP', doc, win)
  }
  posicionarPagina('', true, 'POP', doc, win)
  assert.deepEqual(chamadas, [])
  posicionarPagina('', true, 'PUSH', doc, win)
  assert.deepEqual(chamadas, [['topo', { top: 0, left: 0, behavior: 'instant' }]])
})
