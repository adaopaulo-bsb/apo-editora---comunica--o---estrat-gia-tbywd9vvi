// Regressão pública: destaque e acesso aos audiolivros, sem uso do backend.
const { readFileSync } = require('node:fs')
const { test } = require('node:test')
const assert = require('node:assert/strict')
const layout = readFileSync('src/components/Layout.tsx', 'utf8')
const home = readFileSync('src/pages/Home.tsx', 'utf8')

test('Audiolivros no menu principal e no rodapé, com ícone decorativo e rótulo textual', () => {
  assert.match(layout, /rotulo: 'Audiolivros',\s*href: '\/#audiolivros',\s*audio: true/)
  assert.match(layout, /<Headphones aria-hidden="true"/)
  assert.match(layout, /<nav aria-label="Principal"/)
  assert.match(layout, /<footer[\s\S]*href="\/#audiolivros"/)
  assert.match(layout, /grid grid-cols-2[\s\S]*sm:flex/)
  assert.match(layout, /focus-visible:outline/)
})

test('Chamada na abertura e uma única seção de destino, antes dos demais conteúdos', () => {
  const section = home.indexOf('id="audiolivros"')
  const opening = home.indexOf('href="#audiolivros"')
  assert.ok(opening >= 0 && opening < section)
  assert.ok(section < home.indexOf('<EstanteGeneros'))
  assert.equal((home.match(/id="audiolivros"/g) || []).length, 1)
  assert.match(home, /aria-labelledby="audiolivros-titulo"/)
  assert.match(home, /id="audiolivros-titulo"/)
})

test('Inclusão, autorização de voz e revisão humana descritas, orçamento independente acessível', () => {
  assert.match(home, /pessoas cegas ou com baixa visão/)
  assert.match(home, /vozes\s+autorizadas,\s+direção artística e\s+revisão humana/)
  assert.match(home, /href="\/audiolivros\/orcamento"[\s\S]*Orçamento de audiolivro/)
  assert.match(home, /A produção depende da autorização da\s+obra e da voz/)
})

test('ondas sonoras são decorativas, limitadas à lombada Audiolivros e respeitam movimento reduzido', () => {
  const css = readFileSync('src/main.css', 'utf8')
  assert.match(layout, /l\.audio \? ' lombada-audiolivros' : ''/)
  assert.match(layout, /l\.audio && \(\s*<span className="ondas-sonoras" aria-hidden="true">/)
  assert.match(layout, /<span className="ondas-sonoras" aria-hidden="true">\s*<span\s*\/>\s*<span\s*\/>\s*<span\s*\/>/)
  assert.match(css, /\.ondas-sonoras\s*\{[\s\S]*?pointer-events:\s*none/)
  assert.match(css, /animation:\s*onda-sonora 1\.4s ease-in-out infinite both/)
  assert.match(css, /\.ondas-sonoras > span:nth-child\(2\)\s*\{[^}]*animation-delay:\s*0\.16s/)
  assert.match(css, /\.ondas-sonoras > span:nth-child\(3\)\s*\{[^}]*animation-delay:\s*0\.32s/)
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.ondas-sonoras > span\s*\{\s*animation:\s*none/)
})
