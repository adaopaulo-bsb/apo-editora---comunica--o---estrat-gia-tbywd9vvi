/** Contrato de leitura pública, V2-palavras. Não contém catálogo de fallback nem cria pedidos. */
export const VERSAO_CATALOGO_EDITORIAL = 'v2_palavras' as const
export const REGRAS_SERVICOS = {
  preparacao_nivel_1: ['mil_palavras', 'faixa'],
  preparacao_nivel_2: ['mil_palavras', 'faixa'],
  preparacao_nivel_3: ['mil_palavras', 'faixa'],
  parecer_ate_60k: ['fixo', 'faixa'],
  parecer_60k_120k: ['fixo', 'faixa'],
  parecer_acima_120k: ['fixo', 'a_partir'],
  diagramacao: ['pagina', 'faixa'],
  capa: ['projeto', 'faixa'],
  ebook_epub: ['projeto', 'faixa'],
  impressao: ['exemplar', 'cotacao'],
  taxa_isbn_cbl: ['fixo', 'referencia_externa'],
  taxa_ficha_cbl: ['fixo', 'referencia_externa'],
} as const
export type CodigoServico = keyof typeof REGRAS_SERVICOS
export type ServicoPublico = {
  codigo: CodigoServico
  nome: string
  unidade: 'mil_palavras' | 'fixo' | 'pagina' | 'projeto' | 'exemplar'
  tipo: 'faixa' | 'a_partir' | 'cotacao' | 'referencia_externa'
  min: number | null
  max: number | null
  fonte?: string
  dataReferencia?: string
}
export type CatalogoEditorialPublico = {
  versao: typeof VERSAO_CATALOGO_EDITORIAL
  porCodigo: Record<CodigoServico, ServicoPublico>
}
const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const centavosValidos = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 && v <= 100_000_000
function invalido(): never {
  throw new Error('Catálogo editorial indisponível ou incompatível.')
}
export function validarCatalogoEditorial(payload: unknown): CatalogoEditorialPublico {
  if (
    !isObject(payload) ||
    payload.versao !== VERSAO_CATALOGO_EDITORIAL ||
    !Array.isArray(payload.servicos)
  )
    invalido()
  const porCodigo = Object.create(null) as Record<CodigoServico, ServicoPublico>
  const regras = REGRAS_SERVICOS
  if (payload.servicos.length !== Object.keys(regras).length) invalido()
  for (const entrada of payload.servicos) {
    if (
      !isObject(entrada) ||
      typeof entrada.codigo !== 'string' ||
      !Object.hasOwn(regras, entrada.codigo)
    )
      invalido()
    const codigo = entrada.codigo as CodigoServico
    if (Object.hasOwn(porCodigo, codigo)) invalido()
    const [unidade, tipo] = regras[codigo]
    if (
      entrada.unidade !== unidade ||
      entrada.tipo !== tipo ||
      typeof entrada.nome !== 'string' ||
      !entrada.nome.trim() ||
      entrada.nome.length > 160
    )
      invalido()
    const { min, max } = entrada
    if (tipo === 'cotacao') {
      if (min !== null || max !== null) invalido()
    } else if (tipo === 'a_partir') {
      if (!centavosValidos(min) || max !== null) invalido()
    } else {
      if (!centavosValidos(min) || !centavosValidos(max) || max < min) invalido()
      if (tipo === 'referencia_externa' && max !== min) invalido()
    }
    // Projeção explícita: nunca usa IDs, URLs arbitrárias ou outros dados do catálogo.
    porCodigo[codigo] = {
      codigo,
      nome: entrada.nome,
      unidade,
      tipo,
      min: min as number | null,
      max: max as number | null,
      ...(typeof entrada.fonte === 'string' && entrada.fonte.length <= 150
        ? { fonte: entrada.fonte }
        : {}),
      ...(typeof entrada.dataReferencia === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(entrada.dataReferencia)
        ? { dataReferencia: entrada.dataReferencia }
        : {}),
    }
  }
  return { versao: VERSAO_CATALOGO_EDITORIAL, porCodigo }
}
export async function carregarCatalogoEditorial(urlBase: string, sinal: AbortSignal) {
  // Não usar pb.send: mesmo se existir uma sessão, neste GET público não enviamos token nem cookie.
  if (!urlBase) invalido()
  const endpoint = new URL('/backend/v1/catalogo-editorial', urlBase)
  if (
    endpoint.protocol !== 'https:' &&
    !(endpoint.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(endpoint.hostname))
  )
    invalido()
  const res = await fetch(endpoint, {
    method: 'GET',
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    signal: sinal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) invalido()
  // Cap da resposta antes de guardar o JSON em memória, inclusive se o servidor não informar Content-Length.
  const stream = res.body?.getReader()
  if (!stream) invalido()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let raw = '',
    bytes = 0
  try {
    for (;;) {
      const chunk = await stream.read()
      if (chunk.done) break
      bytes += chunk.value.byteLength
      if (bytes > 32_768) {
        await stream.cancel()
        invalido()
      }
      raw += decoder.decode(chunk.value, { stream: true })
    }
    raw += decoder.decode()
  } finally {
    stream.releaseLock()
  }
  return validarCatalogoEditorial(JSON.parse(raw))
}
export const fmtPalavras = new Intl.NumberFormat('pt-BR')
const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const valor = (centavos: number) => moeda.format(centavos / 100)
const compacto = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', {
    minimumFractionDigits: centavos % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })
export function faixaPublica(servico: ServicoPublico | undefined): string {
  if (!servico) return 'Sob consulta'
  if (servico.tipo === 'cotacao') return 'Sob consulta'
  if (servico.tipo === 'a_partir') return 'A partir de R$ ' + compacto(servico.min!)
  if (servico.tipo === 'referencia_externa') return valor(servico.min!)
  return 'R$ ' + compacto(servico.min!) + '–' + compacto(servico.max!)
}
export function estimarFaixa(
  servico: ServicoPublico | undefined,
  quantidade: number,
  unidade: 'mil_palavras' | 'pagina',
) {
  if (
    !servico ||
    servico.tipo !== 'faixa' ||
    servico.unidade !== unidade ||
    !Number.isSafeInteger(quantidade) ||
    quantidade <= 0 ||
    quantidade > 1_000_000
  )
    return null
  const denominador = unidade === 'mil_palavras' ? 1000 : 1
  return {
    min: Math.round((quantidade * servico.min!) / denominador),
    max: Math.round((quantidade * servico.max!) / denominador),
  }
}
export function faixaEstimada(
  servico: ServicoPublico | undefined,
  quantidade: number,
  unidade: 'mil_palavras' | 'pagina',
) {
  const f = estimarFaixa(servico, quantidade, unidade)
  return f ? valor(f.min) + ' – ' + valor(f.max) : 'Sob consulta'
}
export function parecerParaPalavras(n: number): CodigoServico {
  return n <= 60000 ? 'parecer_ate_60k' : n <= 120000 ? 'parecer_60k_120k' : 'parecer_acima_120k'
}
export const FORMATOS_IMPRESSOS = [
  {
    id: 'compacto',
    nome: 'Compacto',
    largura: 13.5,
    altura: 20.5,
    medida: '13,5 × 20,5 cm',
    min: 230,
    max: 285,
    cor: '#FFC727',
  },
  {
    id: 'classico',
    nome: 'Clássico',
    largura: 14,
    altura: 21,
    medida: '14 × 21 cm',
    min: 260,
    max: 315,
    cor: '#8FD0F0',
  },
  {
    id: 'amplo',
    nome: 'Amplo',
    largura: 16,
    altura: 23,
    medida: '16 × 23 cm',
    min: 275,
    max: 335,
    cor: '#F9C6DD',
  },
] as const
export function paginasImpressas(n: number, formato: (typeof FORMATOS_IMPRESSOS)[number]) {
  const a = Math.ceil(n / formato.max),
    b = Math.ceil(n / formato.min)
  return a === b ? fmtPalavras.format(a) : fmtPalavras.format(a) + ' a ' + fmtPalavras.format(b)
}
