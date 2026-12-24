import test from 'node:test'
import assert from 'node:assert/strict'
import { montarEscopoAudiolivro } from '../src/lib/orcamentoAudiolivro.ts'

test('declara escopo não comercial e não enviado ao faltar dados opcionais', () => {
  const f = new FormData()
  f.set('titulo', 'Minha obra')
  const texto = montarEscopoAudiolivro(f)
  assert.match(texto, /Obra: Minha obra/)
  assert.match(texto, /A medir pelo texto integral/)
  assert.match(texto, /Não é uma proposta comercial/)
  assert.match(texto, /não foi automatizado/)
  assert.doesNotMatch(texto, /R\$\s*\d/)
})

test('preserva extensão declarada sem converter páginas em laudas', () => {
  const f = new FormData()
  f.set('titulo', 'Obra fictícia')
  f.set('quantidade', '180')
  f.set('unidade', 'páginas impressas (aproximação)')
  assert.match(montarEscopoAudiolivro(f), /Extensão: 180 páginas impressas \(aproximação\)/)
})

test('lista formatos selecionados, direitos e requisitos de voz', () => {
  const f = new FormData()
  f.set('titulo', 'Obra fictícia')
  f.set('direitos', 'Autorização ainda não obtida')
  f.set('voz', 'Mais de uma voz ou personagens')
  f.append('formato', 'MP3 por capítulo, com índice')
  f.append('formato', 'M4B')
  const texto = montarEscopoAudiolivro(f)
  assert.match(texto, /Direitos para adaptação em áudio: Autorização ainda não obtida/)
  assert.match(texto, /Identidade vocal: Mais de uma voz ou personagens/)
  assert.match(texto, /Entrega: MP3 por capítulo, com índice; M4B/)
})

test('quantidade inválida não cria estimativa', () => {
  for (const v of ['-1', '0', '1.5', 'texto']) {
    const f = new FormData()
    f.set('titulo', 'Obra fictícia')
    f.set('quantidade', v)
    assert.match(montarEscopoAudiolivro(f), /Extensão: A medir pelo texto integral/)
  }
})


test('rejeita título vazio ou composto apenas de espaços', () => {
  for (const valor of ['', '   ', '\t', '\u00a0']) {
    const f = new FormData()
    f.set('titulo', valor)
    assert.throws(() => montarEscopoAudiolivro(f), /Informe o título da obra/)
  }
})
