/** Metadados públicos canônicos; não usa host, parâmetros ou fragmentos do visitante. */
export const DOMINIO_PUBLICO = 'https://editoralivr.com.br'
const padrao = {
  titulo: 'Editora Livr: seu livro merece uma edição à altura da sua história',
  descricao:
    'Editora autônoma de Brasília: parecer, revisão, capa e publicação conduzidos por editores, com apoio de inteligência artificial.',
}

const rotasPublicas: Readonly<Record<string, { titulo: string; descricao: string }>> =
  Object.freeze({
    '/': padrao,
    '/acessibilidade': {
      titulo: 'Acessibilidade | Editora Livr',
      descricao:
        'Conheça os recursos de acessibilidade da Editora Livr e como relatar uma barreira de navegação.',
    },
    '/audiolivros/como-funciona': {
      titulo: 'Produção de audiolivros | Editora Livr',
      descricao:
        'Conheça as etapas de produção de audiolivros, com vozes autorizadas, direção artística e revisão humana.',
    },
    '/audiolivros/orcamento': {
      titulo: 'Orçamento de audiolivro | Editora Livr',
      descricao:
        'Prepare o resumo do seu projeto de audiolivro para a avaliação de orçamento e prazo da equipe editorial.',
    },
    '/raio-x': {
      titulo: 'Raio-X gratuito | Editora Livr',
      descricao:
        'Conheça a análise prévia gratuita de manuscritos: pontos fortes, ajustes sugeridos e o caminho até a publicação.',
    },
  })

export function metaPublica(pathname: string) {
  // O Router entrega pathname sem query nem hash. Exigir correspondência exata
  // da lista pública evita divulgar identificadores de obras ou tokens.
  const rota = pathname.toLowerCase().replace(/\/+$/, '') || '/'
  if (!Object.hasOwn(rotasPublicas, rota)) return null
  return { ...rotasPublicas[rota], canonical: DOMINIO_PUBLICO + rota }
}

/** Uma única canonical na página pública; nenhuma canonical/og:url nas demais rotas. */
export function aplicarSeoPublico(pathname: string, doc: Document = document) {
  const dados = metaPublica(pathname)
  const setMeta = (atributo: 'name' | 'property', chave: string, valor: string | null) => {
    const existentes = [...doc.querySelectorAll<HTMLMetaElement>(`meta[${atributo}="${chave}"]`)]
    if (valor === null) {
      existentes.forEach((elemento) => elemento.remove())
      return
    }
    const meta = existentes.shift() ?? doc.createElement('meta')
    existentes.forEach((elemento) => elemento.remove())
    meta.setAttribute(atributo, chave)
    meta.content = valor
    if (!meta.isConnected) doc.head.append(meta)
  }

  const links = [...doc.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]')]
  if (dados) {
    const canonical = links.shift() ?? doc.createElement('link')
    canonical.rel = 'canonical'
    canonical.href = dados.canonical
    if (!canonical.isConnected) doc.head.append(canonical)
  }
  links.forEach((link) => link.remove())
  setMeta('property', 'og:url', dados?.canonical ?? null)
  setMeta('name', 'description', dados?.descricao ?? padrao.descricao)
  setMeta('property', 'og:title', dados?.titulo ?? padrao.titulo)
  setMeta('property', 'og:description', dados?.descricao ?? padrao.descricao)
  setMeta('name', 'twitter:title', dados?.titulo ?? padrao.titulo)
  setMeta('name', 'twitter:description', dados?.descricao ?? padrao.descricao)
  // Apenas as rotas institucionais/funil público são candidatas à indexação.
  // Não altera autenticação, regras do servidor, acesso ou URLs internas.
  setMeta('name', 'robots', dados ? null : 'noindex, nofollow')
}
