export const LAUDA_CARACTERES = 1800

export function tituloEscopo(dados: FormData): string {
  return String(dados.get('titulo') ?? '').trim()
}

export function montarEscopoAudiolivro(dados: FormData): string {
  const titulo = tituloEscopo(dados)
  if (!titulo) throw new Error('Informe o título da obra.')
  const ler = (campo: string, padrao = 'A definir') =>
    String(dados.get(campo) ?? '').trim() || padrao
  const quantidade = Number(ler('quantidade', '0'))
  const unidade = ler('unidade', 'palavras')
  const tamanho =
    Number.isSafeInteger(quantidade) && quantidade > 0
      ? quantidade.toLocaleString('pt-BR') + ' ' + unidade
      : 'A medir pelo texto integral a narrar'
  const formatos = dados.getAll('formato').map(String)
  return [
    'EDITORA LIVR — RESUMO PARA ORÇAMENTO DE AUDIOLIVRO',
    'Este documento descreve o escopo. Não é uma proposta comercial nem um contrato.',
    '',
    'Obra: ' + titulo,
    'Gênero e idioma: ' + ler('genero'),
    'Extensão: ' + tamanho,
    'Texto: ' + ler('texto'),
    'Direitos para adaptação em áudio: ' + ler('direitos'),
    'Voz da narração: ' + ler('voz'),
    'Estilo de narração: ' + ler('interpretacao'),
    'Revisão e aprovação: ' + ler('revisao'),
    'Entrega: ' + (formatos.length ? formatos.join('; ') : 'A definir com a equipe'),
    'Prazo pretendido: ' + ler('prazo'),
    'Observações: ' + ler('observacoes', 'Nenhuma'),
    '',
    'A equipe precisa validar o texto e o volume efetivo, as autorizações, a voz, a direção',
    'artística, a revisão, a acessibilidade e os formatos antes de confirmar preço e prazo.',
    'O envio deste resumo não foi automatizado. Você decide se e como compartilha o documento.',
  ].join('\n')
}
