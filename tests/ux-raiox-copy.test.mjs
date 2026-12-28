import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(file, 'utf8')
test('extensão informativa usa caracteres e laudas de 1.800, sem garantir prazo ou páginas diagramadas', () => {
  const rx = read('src/pages/RaioX.tsx')
  assert.match(rx, /LIMITE_CARACTERES_PADRAO = 60000/)
  assert.match(rx, /Math.round\(LIMITE_CARACTERES_PADRAO \/ 1800\)/)
  assert.match(rx, /limite padrão é de.*laudas de 1\.800 caracteres com espaços/)
  assert.doesNotMatch(rx, /cerca de 30 laudas|Em poucos minutos/)
  assert.match(rx, /análise prévia automatizada/)
  assert.match(rx, /O parecer editorial lê a obra inteira/)
})
test('crônicas e contos são categorias distintas no portfólio', () => {
  const home = read('src/pages/Home.tsx')
  assert.match(home, /\['contos', 'Contos'\],\s*\['cronicas', 'Crônicas'\]/)
  assert.match(home, /Crônicas: 'cronicas'/)
  assert.equal((home.match(/tags: \['cronicas'\]/g)||[]).length,2)
  assert.match(home, /Cartas de Adão: Poemas & Contos[\s\S]*?tags: \['poesia', 'contos'\]/)
})
