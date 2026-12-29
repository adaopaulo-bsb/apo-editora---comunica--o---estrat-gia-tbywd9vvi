import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { MarcaLivr, TextoLivr } from '@/components/MarcaLivr'
import {
  carregarCatalogoEditorial,
  faixaPublica,
  faixaEstimada,
  fmtPalavras,
  FORMATOS_IMPRESSOS,
  paginasImpressas,
  parecerParaPalavras,
  type CatalogoEditorialPublico,
  type CodigoServico,
  type ServicoPublico,
} from '@/lib/catalogoEditorialPublico'
import {
  extract,
  MAX_WORDS,
  TIMEOUT,
  MSG_CONVERTER,
  type ContagemLocal,
} from '@/lib/contagemPalavras.mjs'
import './OrcamentoPublico.css'

type Resultado = ContagemLocal & { exemplo: boolean }
type CatalogoEstado =
  | { status: 'carregando' | 'erro' }
  | { status: 'ok'; dados: CatalogoEditorialPublico }
const EXEMPLO: Resultado = { n: 35000, kind: 'Exemplo', note: '', exemplo: true }
const NIVEIS: { codigo: CodigoServico; titulo: string; cor: string; descricao: string }[] = [
  {
    codigo: 'preparacao_nivel_1',
    titulo: 'Revisão essencial',
    cor: '#FFC727',
    descricao: 'Ortografia, gramática, pontuação e padronização.',
  },
  {
    codigo: 'preparacao_nivel_2',
    titulo: 'Preparação / copidesque',
    cor: '#8FD0F0',
    descricao: 'Revisão com trabalho de clareza, fluidez, coerência e consistência editorial.',
  },
  {
    codigo: 'preparacao_nivel_3',
    titulo: 'Edição aprofundada',
    cor: '#F9C6DD',
    descricao: 'Intervenção editorial mais ampla, incluindo estrutura e desenvolvimento da obra.',
  },
]
const PARECERES: { codigo: CodigoServico; rotulo: string }[] = [
  { codigo: 'parecer_ate_60k', rotulo: 'Até 60 mil palavras' },
  { codigo: 'parecer_60k_120k', rotulo: 'Mais de 60 até 120 mil palavras' },
  { codigo: 'parecer_acima_120k', rotulo: 'Acima de 120 mil palavras' },
]
const cssVar = (name: string, value: string) => ({ [name]: value }) as React.CSSProperties

/** O desenho usa uma escala única para os três formatos; todos os dados têm equivalente textual. */
function LivroVisual({ formato }: { formato: (typeof FORMATOS_IMPRESSOS)[number] }) {
  const w = formato.largura * 6.5,
    h = formato.altura * 6.5,
    x = (170 - w) / 2,
    y = 160 - h
  return (
    <svg className="book" viewBox="0 0 170 174" aria-hidden="true" focusable="false">
      <rect x={x + 6} y={y + 6} width={w} height={h} rx="2" fill="#141414" />
      <rect
        x={x + 4}
        y={y + 3}
        width={w}
        height={h}
        rx="2"
        fill="#fffdf5"
        stroke="#141414"
        strokeWidth="2"
      />
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="2"
        fill={formato.cor}
        stroke="#141414"
        strokeWidth="3"
      />
      <path d={'M' + (x + 10) + ' ' + (y + 1) + 'v' + (h - 2)} stroke="#141414" strokeWidth="2" />
      <rect x={x + 20} y={y + 24} width={w - 29} height="7" rx="1" fill="#141414" />
      <rect x={x + 20} y={y + 38} width={(w - 29) * 0.72} height="4" rx="1" fill="#141414" />
      <path
        d={'M' + (x + 20) + ' ' + (y + h - 24) + 'h' + (w - 29)}
        stroke="#141414"
        strokeWidth="2"
      />
      <circle cx={x + w - 20} cy={y + h - 40} r="7" fill="#141414" />
    </svg>
  )
}

function Referencias({ id }: { id: string }) {
  return (
    <section className="section" aria-labelledby={id}>
      <h3 id={id} className="step-title">
        Referências e critérios de estimativa
      </h3>
      <details>
        <summary>Consultar fontes e premissas</summary>
        <ul>
          <li>
            <a href="https://www.the-efa.org/rates/" target="_blank" rel="noopener noreferrer">
              Editorial Freelancers Association (nova aba)
            </a>
            : referência de manuscrito de 250 palavras por página, não equivalência de página
            impressa.
          </li>
          <li>
            <a
              href="https://blog.clubedeautores.com.br/2023/01/qual-tamanho-deve-ter-um-livro-impresso.html"
              target="_blank"
              rel="noopener noreferrer"
            >
              Clube de Autores (nova aba)
            </a>
            ,{' '}
            <a
              href="https://editorialpaco.com.br/preciso-investir-na-publicacao-do-meu-livro/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Paco Editorial (nova aba)
            </a>{' '}
            e{' '}
            <a
              href="https://www.companhiadasletras.com.br/PNLD/obra/9788556990075/2024/o-fazedor-de-velhos"
              target="_blank"
              rel="noopener noreferrer"
            >
              Companhia das Letras (nova aba)
            </a>
            : exemplos de formatos e contexto editorial. As densidades desta simulação são hipóteses
            de trabalho <MarcaLivr />, não tabelas normativas.
          </li>
          <li>
            <a
              href="https://kdp.amazon.com/pt_BR/help/topic/G200645680"
              target="_blank"
              rel="noopener noreferrer"
            >
              Guia KDP de e-books (nova aba)
            </a>
            : o EPUB responsivo não tem paginação fixa.
          </li>
          <li>
            <a
              href="https://support.microsoft.com/pt-br/word/training/show-word-count"
              target="_blank"
              rel="noopener noreferrer"
            >
              Microsoft Word (nova aba)
            </a>{' '}
            e{' '}
            <a
              href="https://help.libreoffice.org/latest/pt-BR/text/swriter/guide/words_count.html?DbPAR=WRITER"
              target="_blank"
              rel="noopener noreferrer"
            >
              LibreOffice Writer (nova aba)
            </a>
            : contagem de palavras; as regras podem variar.
          </li>
          <li>
            <a
              href="https://www.unicode.org/reports/tr29/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Unicode UAX #29 (nova aba)
            </a>
            : segmentação textual; a <MarcaLivr /> aplica a política própria abaixo, não promete
            coincidência com Word/LibreOffice.
          </li>
          <li>
            <a
              href="https://www.cblservicos.org.br/precos/"
              target="_blank"
              rel="noopener noreferrer"
            >
              CBL – preços públicos (nova aba)
            </a>
            : referência das taxas de ISBN e ficha.
          </li>
        </ul>
        <p className="fine">
          Páginas: arredondamento para cima de palavras ÷ densidade máxima e mínima. Preço: palavras
          ÷ 1.000 × tarifa escolhida. Arredondamento monetário apenas para centavos.
        </p>
      </details>
      <details className="policy">
        <summary>
          Política <MarcaLivr /> de contagem de palavras · versão 1.0
        </summary>
        <ul>
          <li>
            Contam unidades lexicais, inclusive artigos, preposições, conjunções, números, compostos
            com hífen ou apóstrofo interno. Pontuação e símbolos isolados não contam. Números com
            separadores decimais ou de milhar são uma unidade. “Eu e você vamos até a livraria.” =
            7; “guarda-chuva, d’água; 2026 — !” = 3.
          </li>
          <li>
            DOCX: conta texto do corpo, títulos, tabelas e notas vinculadas. Preserva palavras entre
            partes de um mesmo parágrafo e separa parágrafos. Exclui comentários, deleções, campos
            de paginação; cabeçalhos e rodapés são omitidos por padrão. Confirme se contêm texto a
            revisar.
          </li>
          <li>
            PDF: apenas texto selecionável; margens repetitivas e paginação identificável são
            omitidas. PDF com imagens rasterizadas, páginas vazias ou escaneadas, proteção ou
            extração inválida não gera estimativa. Layout, colunas e hifenização podem divergir;
            confirme com DOCX/TXT.
          </li>
          <li>
            TXT: leitura UTF-8. Remova antes da exportação cabeçalhos repetitivos e numeração que
            não devam ser revisados.
          </li>
          <li>
            Limites técnicos locais: 10 MB por arquivo; DOCX descompactado até 64 MB, XML até 8
            MB/parte e 1.500 entradas; PDF até 300 páginas, 5 milhões de caracteres e 1 milhão de
            palavras; tempo até 45 segundos. O contador não mostra, transmite ou salva o conteúdo.
          </li>
        </ul>
        <p className="fine">
          Bibliotecas locais: zip.js e PDF.js. Sem serviço de IA para a contagem.
        </p>
      </details>
    </section>
  )
}

export default function OrcamentoPublico() {
  const id = useId()
  const [resultado, setResultado] = useState<Resultado | null>(EXEMPLO)
  const [catalogo, setCatalogo] = useState<CatalogoEstado>({ status: 'carregando' })
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [erroArquivo, setErroArquivo] = useState('')
  const [erroManual, setErroManual] = useState('')
  const [status, setStatus] = useState('')
  const arquivo = useRef<HTMLInputElement>(null)
  const palavras = useRef<HTMLInputElement>(null)
  const trabalho = useRef<AbortController | null>(null)
  const resultadoTitulo = useRef<HTMLHeadingElement>(null)
  const restaurarFocoContagem = useRef(false)
  const montado = useRef(false)

  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
      trabalho.current?.abort()
    }
  }, [])

  useEffect(() => {
    const controle = new AbortController()
    let ativo = true
    setCatalogo({ status: 'carregando' })
    const timer = window.setTimeout(() => controle.abort(), 8000)
    carregarCatalogoEditorial(import.meta.env.VITE_POCKETBASE_URL || window.location.origin, controle.signal)
      .then((dados) => {
        if (ativo) setCatalogo({ status: 'ok', dados })
      })
      .catch(() => {
        if (ativo) setCatalogo({ status: 'erro' })
      })
      .finally(() => window.clearTimeout(timer))
    return () => {
      ativo = false
      controle.abort()
      window.clearTimeout(timer)
    }
  }, [reload])
  const servico = (codigo: CodigoServico): ServicoPublico | undefined =>
    catalogo.status === 'ok' ? catalogo.dados.porCodigo[codigo] : undefined
  const dataCBL = servico('taxa_isbn_cbl')?.dataReferencia
  const dataCBLExibida =
    dataCBL && dataCBL === servico('taxa_ficha_cbl')?.dataReferencia
      ? dataCBL.split('-').reverse().join('/')
      : null
  const limpar = () => {
    setResultado(null)
    setStatus('')
  }
  const apresentar = (r: ContagemLocal) => {
    setResultado({ ...r, exemplo: false })
    setStatus(
      r.kind + ': ' + fmtPalavras.format(r.n) + ' palavras. Resultados exibidos abaixo. ' + r.note,
    )
  }
  async function contar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trabalho.current) return
    limpar()
    setErroArquivo('')
    setErroManual('')
    restaurarFocoContagem.current = e.currentTarget.contains(document.activeElement)
    const controle = new AbortController()
    trabalho.current = controle
    setBusy(true)
    setStatus('Lendo manuscrito no dispositivo…')
    const timer = window.setTimeout(() => controle.abort(), TIMEOUT)
    try {
      const r = await Promise.race([
        extract(arquivo.current?.files?.[0], controle.signal),
        new Promise<never>((_, reject) =>
          controle.signal.addEventListener(
            'abort',
            () => reject(new Error('A contagem excedeu 45 segundos.' + MSG_CONVERTER)),
            { once: true },
          ),
        ),
      ])
      if (montado.current && !controle.signal.aborted) apresentar(r)
    } catch (err) {
      if (montado.current) {
        limpar()
        const msg = err instanceof Error && err.message ? err.message : ''
        const segura =
          /^(Arquivo|O arquivo|O texto|O Word|O documento|O TXT|O PDF|PDF|Nenhuma|Número|Formato|Selecione|Este navegador|A extração|A contagem|Contagem|Parte XML|Limite|Tamanho)/i.test(
            msg,
          )
            ? msg
            : 'Não foi possível ler este manuscrito. Verifique se está válido e desprotegido.' +
              MSG_CONVERTER
        setErroArquivo(segura)
      }
    } finally {
      window.clearTimeout(timer)
      trabalho.current = null
      if (montado.current) setBusy(false)
    }
  }
  useEffect(() => {
    if (erroArquivo && !busy) arquivo.current?.focus()
  }, [erroArquivo, busy])
  useEffect(() => {
    if (busy || !restaurarFocoContagem.current) return
    restaurarFocoContagem.current = false
    // O botão ocupado fica desabilitado. Caso perca o foco, manter a navegação
    // dentro do orçamento e posicioná-la no resultado recém-disponível.
    if (resultado && !resultado.exemplo && document.activeElement === document.body)
      resultadoTitulo.current?.focus()
  }, [busy, resultado])
  useEffect(() => {
    if (erroManual) palavras.current?.focus()
  }, [erroManual])
  function calcularManual(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trabalho.current) return
    limpar()
    setErroArquivo('')
    setErroManual('')
    const n = palavras.current?.valueAsNumber ?? NaN
    if (!Number.isSafeInteger(n) || n < 1 || n > MAX_WORDS) {
      setErroManual('Informe um número inteiro entre 1 e 1 milhão de palavras.')
      return
    }
    if (arquivo.current) arquivo.current.value = ''
    apresentar({
      n,
      kind: 'Contagem informada manualmente',
      note: 'Estimativa com base no número que você informou; não foi extraída de um arquivo.',
    })
  }

  return (
    <>
      <div className="hero">
        <div className="wrap">
          <span className="tape">Do manuscrito ao livro</span>
          <DialogTitle tabIndex={-1} data-orcamento-titulo>
            Orçamento <span className="highlight">editorial</span>
          </DialogTitle>
          <DialogDescription>
            <strong>Talento humano e IA de última geração.</strong>
            <br />
            Editores experientes conduzem os serviços com suporte de IA. O Raio-X gratuito é gerado
            por inteligência artificial.
          </DialogDescription>
        </div>
      </div>
      <div className="wrap">
        <section className="panel calc" aria-labelledby={id + '-calc'}>
          <h3 id={id + '-calc'} className="step-title">
            1. Descubra quantas palavras tem sua obra
          </h3>
          <p>
            Anexe o manuscrito em Word (.docx), PDF com texto selecionável ou TXT. O contador
            calcula a extensão e mostra a estimativa de preços e páginas.
          </p>
          <form onSubmit={contar} noValidate>
            <div className="field">
              <div className="input-stack">
                <label htmlFor={id + '-arquivo'}>Arquivo do manuscrito</label>
                <input
                  ref={arquivo}
                  id={id + '-arquivo'}
                  type="file"
                  accept=".docx,.pdf,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  disabled={busy}
                  aria-invalid={erroArquivo ? true : undefined}
                  aria-describedby={
                    id + '-arquivo-ajuda' + (erroArquivo ? ' ' + id + '-arquivo-erro' : '')
                  }
                  onChange={() => {
                    limpar()
                    setErroArquivo('')
                  }}
                />
              </div>
              <button type="submit" disabled={busy}>
                {busy ? 'Contando…' : 'Contar palavras'}
              </button>
            </div>
            <p id={id + '-arquivo-ajuda'} className="form-help">
              O contador lê o arquivo somente neste dispositivo, sem envio, IA, créditos ou
              armazenamento. Até 10 MB; PDF até 300 páginas, sem senha ou digitalização. TXT em
              UTF-8. Limite de 1 milhão de palavras.
            </p>
            {erroArquivo && (
              <p id={id + '-arquivo-erro'} className="error" role="alert">
                {erroArquivo}
              </p>
            )}
          </form>
          <div className="optional">
            <details className="manual">
              <summary>Prefere informar a contagem manualmente?</summary>
              <form onSubmit={calcularManual} noValidate>
                <div className="field">
                  <div className="input-stack">
                    <label htmlFor={id + '-palavras'}>Número de palavras (opcional)</label>
                    <input
                      ref={palavras}
                      id={id + '-palavras'}
                      type="number"
                      inputMode="numeric"
                      min="1"
                      max={MAX_WORDS}
                      step="1"
                      required
                      disabled={busy}
                      aria-invalid={erroManual ? true : undefined}
                      aria-describedby={
                        id + '-palavras-ajuda' + (erroManual ? ' ' + id + '-palavras-erro' : '')
                      }
                      onInput={() => {
                        limpar()
                        setErroManual('')
                      }}
                    />
                  </div>
                  <button type="submit" disabled={busy}>
                    Calcular estimativa
                  </button>
                </div>
                <p className="form-help" id={id + '-palavras-ajuda'}>
                  Informe a contagem de palavras do texto integral, não páginas.
                </p>
                {erroManual && (
                  <p id={id + '-palavras-erro'} className="error" role="alert">
                    {erroManual}
                  </p>
                )}
              </form>
            </details>
          </div>
          <p role="status" aria-live="polite" className={busy ? 'status' : 'sr-only'}>
            {status}
          </p>
        </section>
        <div className="catalog-status" hidden={catalogo.status === 'ok'}>
          {catalogo.status === 'carregando' ? (
            <p role="status">Carregando preços de referência…</p>
          ) : (
            <>
              <p role="status" className="catalog-error">
                Os valores de referência estão indisponíveis no momento. Você pode contar palavras e
                estimar páginas; confirme os preços antes de contratar.
              </p>
              <button type="button" onClick={() => setReload((x) => x + 1)}>
                Tentar novamente
              </button>
            </>
          )}
        </div>
        {resultado && (
          <div data-orcamento-resultado>
            <section
              className="panel result"
              aria-labelledby={id + '-resultado ' + id + '-extensao'}
            >
              <p className="kicker">{resultado.kind}</p>
              <h4 ref={resultadoTitulo} tabIndex={-1} aria-describedby={id + '-extensao'} id={id + '-resultado'} className="result-heading">
                Extensão estimada
              </h4>
              <p id={id + '-extensao'} className="big-result">
                {fmtPalavras.format(resultado.n)} palavras
              </p>
              <div
                className="books"
                role="group"
                aria-label="Estimativas de páginas por formato"
                aria-describedby={id + '-extensao ' + id + '-formato-nota'}
              >
                {FORMATOS_IMPRESSOS.map((f) => (
                  <article className="book-card" key={f.id} aria-labelledby={id + '-' + f.id}>
                    <div className="book-visual">
                      <h5 id={id + '-' + f.id}>{f.nome}</h5>
                      <LivroVisual formato={f} />
                      <p className="book-size">{f.medida}</p>
                    </div>
                    <div className="book-copy">
                      <p className="pages">
                        <span data-formato={f.id}>{paginasImpressas(resultado.n, f)}</span>{' '}
                        <span className="unit">páginas de texto</span>
                      </p>
                      <p className="density">
                        {f.min}–{f.max} palavras/pág.
                      </p>
                    </div>
                  </article>
                ))}
              </div>
              <p id={id + '-formato-nota'} className="fine format-foot">
                Estimativa em páginas de texto, sem capa, créditos, sumário, páginas em branco e
                ilustrações. As imagens estão em escala proporcional; tipografia, margens e
                composição podem alterar o total.
              </p>
              {resultado.note && (
                <p className="fine result-foot">
                  <TextoLivr texto={resultado.note} />
                </p>
              )}
            </section>
            <div className="stripe" aria-hidden="true" />
            <section className="section" aria-labelledby={id + '-texto'}>
              <h3 id={id + '-texto'} className="step-title">
                2. Revisão e edição por mil palavras
              </h3>
              <p>
                Os três níveis são <strong>alternativas, não cumulativos</strong>. O valor é
                proporcional à quantidade real de palavras (incluindo pronomes, preposições e
                conectivos).
              </p>
              <div className="pricing">
                {NIVEIS.map((nivel) => (
                  <article
                    key={nivel.codigo}
                    className="price-card"
                    style={cssVar('--accent', nivel.cor)}
                  >
                    <h4>{nivel.titulo}</h4>
                    <p className="rate" data-tarifa={nivel.codigo}>
                      {faixaPublica(servico(nivel.codigo))}
                      <span>/ mil palavras</span>
                    </p>
                    <p className="price-result">
                      <span className="price-context">
                        {resultado.exemplo ? 'Exemplo de ' : 'Estimativa para '}
                        {fmtPalavras.format(resultado.n)} palavras
                      </span>
                      <span data-estimativa={nivel.codigo}>
                        {faixaEstimada(servico(nivel.codigo), resultado.n, 'mil_palavras')}
                      </span>
                    </p>
                    <p>{nivel.descricao}</p>
                  </article>
                ))}
              </div>
              <p className="fine pricing-note">
                Faixas estimadas; valor final após análise da obra.
              </p>
            </section>
            <section className="section" aria-labelledby={id + '-servicos'}>
              <h3 id={id + '-servicos'} className="step-title">
                3. Parecer, projeto gráfico e publicação
              </h3>
              <p>
                Valores de referência separados. Não representam um total nem uma proposta
                comercial.
              </p>
              <div className="terms">
                <article className="panel" style={cssVar('--terms-color', '#FFE08A')}>
                  <h4>Parecer editorial</h4>
                  <p className="fine">
                    Leitura completa da obra por editor e relatório. Faixas de referência vigentes.
                  </p>
                  <ul className="rows">
                    {PARECERES.map((p) => (
                      <li key={p.codigo} data-parecer={p.codigo}>
                        <span>
                          {p.rotulo}
                          {parecerParaPalavras(resultado.n) === p.codigo && (
                            <span className="band-note">
                              {resultado.exemplo ? 'Exemplo' : 'Sua obra'}
                            </span>
                          )}
                        </span>
                        <strong>{faixaPublica(servico(p.codigo))}</strong>
                      </li>
                    ))}
                  </ul>
                  <p className="fine">O valor do parecer é integralmente abatido na mesma proposta com um nível de revisão, preparação ou edição, além de diagramação e capa.</p>
                </article>
                <article className="panel" style={cssVar('--terms-color', '#C8E9F6')}>
                  <h4>Projeto gráfico e e-book</h4>
                  <ul className="rows">
                    <li>
                      <span>Diagramação do miolo</span>
                      <strong>
                        {faixaPublica(servico('diagramacao'))}
                        {catalogo.status === 'ok' ? ' por página diagramada' : ''}
                      </strong>
                    </li>
                    <li>
                      <span>Capa</span>
                      <strong>{faixaPublica(servico('capa'))}</strong>
                    </li>
                    <li>
                      <span>EPUB responsivo</span>
                      <strong>{faixaPublica(servico('ebook_epub'))}</strong>
                    </li>
                    <li>
                      <span>Impressão</span>
                      <strong>{faixaPublica(servico('impressao'))}</strong>
                    </li>
                  </ul>
                  <p className="fine">
                    <strong>Exemplo independente:</strong> 300 páginas diagramadas,{' '}
                    {faixaEstimada(servico('diagramacao'), 300, 'pagina')}.
                  </p>
                  <p className="fine">
                    Cobramos pelas páginas do livro, não do Word. Inclui projeto do miolo e PDF para
                    impressão. Projetos com muitas imagens, tabelas ou gráficos: sob consulta.
                  </p>
                </article>
                <article className="panel" style={cssVar('--terms-color', '#F9D8E6')}>
                  <h4>Taxas externas CBL</h4>
                  <ul className="rows">
                    <li>
                      <span>ISBN</span>
                      <strong>{faixaPublica(servico('taxa_isbn_cbl'))}</strong>
                    </li>
                    <li>
                      <span>Ficha catalográfica</span>
                      <strong>{faixaPublica(servico('taxa_ficha_cbl'))}</strong>
                    </li>
                  </ul>
                  <p className="fine">
                    Referências públicas da tabela geral
                    {dataCBLExibida ? ' em ' + dataCBLExibida : ''}, valores por serviço, sem
                    considerar associação e sem incluir trabalho editorial. Confirmar no momento do
                    pedido.
                  </p>
                </article>
                <article className="panel" style={cssVar('--terms-color', '#DCEADC')}>
                  <h4>Publicação e entrega</h4>
                  <p>
                    Livro impresso, e-book ou outros formatos são definidos conforme o projeto.
                    Impressão, tiragem, distribuição e serviços especiais são cotados à parte,
                    quando aplicáveis.
                  </p>
                  <p className="fine">
                    O preço e o prazo finais são informados após análise, antes da contratação.
                    Dependem da obra, do escopo e do material recebido.
                  </p>
                </article>
              </div>
              <p className="note">
                Estimativas de referência, sem compromisso. O valor e o prazo finais serão definidos
                após análise da obra e antes da contratação.
              </p>
            </section>
          </div>
        )}
        <Referencias id={id + '-referencias'} />
      </div>
    </>
  )
}
