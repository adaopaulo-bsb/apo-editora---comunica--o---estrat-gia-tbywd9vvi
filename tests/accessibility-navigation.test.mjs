import test from 'node:test'
import assert from 'node:assert/strict'
import { posicionarPagina } from '../src/lib/navegacao.js'

function ambiente(ids) {
  const eventos = []
  const doc = {
    getElementById: (id) => ids.includes(id) ? {
      focus: (opts) => eventos.push(['foco', id, opts]),
      hasAttribute: () => false,
      scrollIntoView: (opts) => eventos.push(['ancora', id, opts]),
    } : null,
  }
  const win = { scrollTo: (opts) => eventos.push(['topo', opts]) }
  return { doc, win, eventos }
}

test('rota nova encaminha foco para o conteúdo principal', () => {
  const { doc, win, eventos } = ambiente(['conteudo-principal'])
  posicionarPagina('', true, 'PUSH', doc, win)
  assert.deepEqual(eventos, [
    ['foco', 'conteudo-principal', { preventScroll: true }],
    ['topo', { top: 0, left: 0, behavior: 'instant' }],
  ])
})

test('voltar/avançar conserva a restauração nativa', () => {
  const { doc, win, eventos } = ambiente(['conteudo-principal'])
  posicionarPagina('', true, 'POP', doc, win)
  assert.deepEqual(eventos, [])
})

test('nova rota com âncora prioriza o destino', () => {
  const { doc, win, eventos } = ambiente(['audiolivros', 'conteudo-principal'])
  posicionarPagina('#audiolivros', true, 'PUSH', doc, win)
  assert.equal(eventos[0][1], 'audiolivros')
  assert.equal(eventos[0][0], 'foco')
  assert.equal(eventos[1][0], 'ancora')
})

test('âncora na mesma página não força foco no conteúdo principal', () => {
  const { doc, win, eventos } = ambiente(['audiolivros', 'conteudo-principal'])
  posicionarPagina('#audiolivros', false, 'PUSH', doc, win)
  assert.deepEqual(eventos, [['ancora', 'audiolivros', { block: 'start', behavior: 'auto' }]])
})

test('fragmento de autenticação não é tratado como âncora', () => {
  const { doc, win, eventos } = ambiente(['conteudo-principal'])
  posicionarPagina('#/confirm-verification/teste', true, 'PUSH', doc, win)
  assert.deepEqual(eventos, [])
})

test('rota sem layout principal não produz exceção', () => {
  const { doc, win, eventos } = ambiente([])
  posicionarPagina('', true, 'PUSH', doc, win)
  assert.equal(eventos.length, 1)
  assert.equal(eventos[0][0], 'topo')
})

test('navegação sem mudança de rota mantém o foco', () => {
  const { doc, win, eventos } = ambiente(['conteudo-principal'])
  posicionarPagina('', false, 'PUSH', doc, win)
  assert.equal(eventos.length, 1)
  assert.equal(eventos[0][0], 'topo')
})
