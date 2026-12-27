interface ResultadoHtml {
  resumo?: string
  nota?: number | string
  pontos_fortes?: string[]
  ajustes?: string[]
  antes_depois?: { antes?: string; depois?: string; motivo?: string }
  proximo_passo?: string
}

interface InfoNota {
  leitura: string
  explicacao: string
}

interface ContatoEditorial {
  nome: string
  exibir: string
}

export function escaparHtml(valor: string | number): string {
  return String(valor).replace(
    /[&<>"']/g,
    (c) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[c] ?? c,
  )
}

/* Documento independente, offline. Nenhum texto do autor é tratado como markup, URL ou CSS. */
export function montarHtmlRaioX(
  titulo: string,
  r: ResultadoHtml,
  nota: InfoNota,
  contatos: readonly ContatoEditorial[],
): string {
  const t = escaparHtml
  const lista = (items: string[]) =>
    '<ul>' + items.map((item) => '<li>' + t(item) + '</li>').join('') + '</ul>'
  const paragrafo = (s: string) => '<p class="texto">' + t(s) + '</p>'
  const secao = (nome: string, corpo: string) =>
    '<section><h2>' + nome + '</h2>' + corpo + '</section>'
  const tituloDocumento = 'Raio-X de “' + t(titulo) + '”'
  const partes = [
    r.nota !== undefined
      ? '<p><strong>Nota de prontidão:</strong> ' +
        t(r.nota) +
        '/10' +
        (nota.leitura ? ' — ' + t(nota.leitura) : '') +
        '</p>' +
        (nota.explicacao ? paragrafo(nota.explicacao) : '')
      : '',
    r.resumo ? paragrafo(r.resumo) : '',
    r.pontos_fortes?.length ? secao('Pontos fortes', lista(r.pontos_fortes)) : '',
    r.ajustes?.length ? secao('Ajustes sugeridos', lista(r.ajustes)) : '',
    r.antes_depois?.antes && r.antes_depois?.depois
      ? secao(
          'Um parágrafo seu, com um ajuste de editor',
          '<h3>Antes</h3>' +
            paragrafo(r.antes_depois.antes) +
            '<h3>Depois</h3>' +
            paragrafo(r.antes_depois.depois) +
            (r.antes_depois.motivo ? paragrafo(r.antes_depois.motivo) : ''),
        )
      : '',
    r.proximo_passo ? secao('Próximo passo sugerido', paragrafo(r.proximo_passo)) : '',
    contatos.length
      ? secao(
          'Quer conversar sobre a sua obra?',
          '<p>Fale com um editor da Editora Livr pelo WhatsApp:</p>' +
            lista(contatos.map((c) => c.nome + ': ' + c.exibir)),
        )
      : '',
  ]
  return [
    '<!doctype html>',
    '<html lang="pt-BR"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'\">",
    '<title>' + tituloDocumento + ' | Editora Livr</title>',
    '<style>html{background:#fff;color:#141414}body{margin:0;padding:1.25rem;font-family:system-ui,sans-serif;font-size:1rem;line-height:1.6;overflow-wrap:anywhere}main{max-width:72ch;margin:0 auto}h1,h2,h3{line-height:1.3;margin-block:1.4rem .5rem}h1{font-size:1.8rem}h2{font-size:1.35rem}h3{font-size:1.1rem}.texto,li{white-space:pre-wrap}ul{padding-inline-start:1.5em}p{margin-block:.75em}section{margin-block:1.5rem}</style>',
    '</head><body><main><header><p>EDITORA LIVR · ANÁLISE PRÉVIA</p><h1>' +
      tituloDocumento +
      '</h1></header>',
    ...partes,
    '</main></body></html>',
  ].join('\n')
}
