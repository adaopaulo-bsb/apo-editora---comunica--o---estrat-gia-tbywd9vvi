import { MarcaLivr } from '@/components/MarcaLivr'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Headphones } from 'lucide-react'
import FalarComEditor from '@/components/FalarComEditor'
import { CORES, Destaque, Fita, MioloBotaoLivro, classeBotaoLivro } from '@/components/pop'
import { LAUDA_CARACTERES, montarEscopoAudiolivro, tituloEscopo } from '@/lib/orcamentoAudiolivro'

const foco =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#141414]'
const campo =
  'mt-2 w-full min-w-0 rounded-[4px_14px_4px_14px] border-[3px] border-[#141414] bg-white px-3 py-3 text-base text-[#141414] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#141414]'
const cartao =
  'min-w-0 rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-white p-5 shadow-[5px_5px_0_#141414] sm:p-6'
const rotulo = 'block min-w-0 text-base font-bold text-[#141414]'
const ajuda = 'mt-2 text-sm leading-relaxed text-muted-foreground'
const botao =
  'inline-flex min-h-[48px] items-center justify-center rounded-[4px_16px_4px_16px] border-[3px] border-[#141414] bg-[#FFC727] px-4 py-2 text-center font-extrabold text-[#141414] ' +
  foco

const fatores = [
  [
    '1. Extensão e preparo do texto',
    'Medimos o texto efetivamente narrado, incluindo capítulos, prefácio e elementos adicionais, e verificamos a necessidade de preparação.',
  ],
  [
    '2. Voz e interpretação',
    'Consideramos autorização da voz, idioma, voz ou personagens, direção artística e nível de interpretação.',
  ],
  [
    '3. Produção e revisão',
    'Incluímos geração, conferência de fidelidade, audição, correções, aprovação e finalização técnica.',
  ],
  [
    '4. Entrega e acessibilidade',
    'Definimos arquivos por capítulo, formatos, navegação, metadados e requisitos de acessibilidade de acordo com o projeto.',
  ],
] as const

export default function OrcamentoAudiolivros() {
  const [resultado, setResultado] = useState<{ texto: string } | null>(null)
  const [mensagem, setMensagem] = useState('')
  const resumo = useRef<HTMLHeadingElement>(null)
  const tituloRef = useRef<HTMLInputElement>(null)
  const [erroTitulo, setErroTitulo] = useState('')

  useEffect(() => {
    if (resultado) resumo.current?.focus()
  }, [resultado])

  function gerar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const dados = new FormData(evento.currentTarget)
    if (!tituloEscopo(dados)) {
      setResultado(null)
      setMensagem('')
      setErroTitulo('Informe o título da obra, não apenas espaços.')
      tituloRef.current?.focus()
      return
    }
    setErroTitulo('')
    setResultado({ texto: montarEscopoAudiolivro(dados) })
    setMensagem('')
  }

  async function copiar() {
    if (!resultado) return
    try {
      await navigator.clipboard.writeText(resultado.texto)
      setMensagem('Resumo copiado.')
    } catch {
      setMensagem(
        'Não foi possível copiar automaticamente. Selecione e copie o texto do resumo ou baixe o arquivo.',
      )
    }
  }

  function baixar() {
    if (!resultado) return
    const url = URL.createObjectURL(
      new Blob([resultado.texto], { type: 'text/plain;charset=utf-8' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'Livr-resumo-audiolivro.txt'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMensagem('Download do resumo solicitado.')
  }

  return (
    <div className="font-sans text-[#141414]">
      <section
        className="border-y-4 border-[#141414] bg-[#1E9BD7] px-4 py-10 sm:px-6 sm:py-14"
        aria-labelledby="orcamento-audio-titulo"
      >
        <div className="mx-auto max-w-6xl">
          <Link
            to="/#audiolivros"
            className={
              'mb-6 inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4 ' +
              foco
            }
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" /> Voltar a Audiolivros
          </Link>
          <div className="mb-5 flex items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#141414] bg-[#FFC727]">
              <Headphones aria-hidden="true" className="h-7 w-7" />
            </span>
            <Fita>
              <MarcaLivr /> Audiolivros
            </Fita>
          </div>
          <h1
            id="orcamento-audio-titulo"
            className="max-w-4xl font-pop text-4xl font-extrabold leading-tight sm:text-5xl"
          >
            Orçamento de{' '}
            <Destaque cor={CORES.amarelo} giro={-2}>
              audiolivro
            </Destaque>
          </h1>
          <p className="mt-5 max-w-[65ch] text-lg font-semibold leading-relaxed">
            Prepare o escopo da sua produção, entenda os fatores que compõem o orçamento e gere um
            resumo para avaliação da equipe da Editora <MarcaLivr />.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-labelledby="composicao">
        <h2 id="composicao" className="font-pop text-3xl font-extrabold">
          Como o orçamento é composto
        </h2>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {fatores.map(([titulo, descricao]) => (
            <article key={titulo} className={cartao}>
              <h3 className="font-pop text-xl font-extrabold">{titulo}</h3>
              <p className="mt-2 leading-relaxed">{descricao}</p>
            </article>
          ))}
        </div>
        <div className="mt-8 rounded-[4px_20px_4px_20px] border-[3px] border-[#141414] bg-[#FFE08A] p-4 leading-relaxed">
          <p className="font-extrabold">Valor e prazo sob análise do projeto</p>
          <p className="mt-3 font-bold">Unidades de referência para a análise:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              <strong>Volume de texto:</strong> palavras ou laudas de{' '}
              {LAUDA_CARACTERES.toLocaleString('pt-BR')} caracteres com espaços. As páginas da
              edição impressa são apenas uma aproximação.
            </li>
            <li>
              <strong>Hora de áudio final:</strong> mede a duração narrada. Direção artística,
              produção e revisão dependem também da complexidade.
            </li>
            <li>
              <strong>Projeto e entrega:</strong> considera formatos, indexação por capítulos,
              recursos acessíveis e demais serviços definidos no escopo.
            </li>
          </ul>
          <p className="mt-3">
            O orçamento depende do texto final e dos serviços contratados. O formulário abaixo não
            calcula um preço, não é uma proposta comercial e não obriga a contratação. A equipe
            verifica o escopo antes de informar o valor e o prazo.
          </p>
        </div>
      </section>
      <section className="mx-auto max-w-4xl px-4 pb-14 sm:px-6" aria-labelledby="escopo-titulo">
        <h2 id="escopo-titulo" className="font-pop text-3xl font-extrabold">
          Monte o escopo da produção
        </h2>
        <p className="mt-3 leading-relaxed">
          Não precisa anexar o manuscrito nem inserir dados de contato. O resumo fica no seu
          navegador; nada é enviado automaticamente. Somente o título da obra é obrigatório.
        </p>
        <form onSubmit={gerar} className="mt-6 space-y-6">
          <fieldset className={cartao}>
            <legend className="max-w-full break-words rounded border-[2px] border-[#141414] bg-[#FFC727] px-3 py-1 font-pop text-xl font-extrabold">
              1. Sua obra
            </legend>
            <div className="space-y-4">
              <label className={rotulo} htmlFor="audio-obra-titulo">
                Título da obra (obrigatório)
              </label>
              <input
                ref={tituloRef}
                className={campo}
                id="audio-obra-titulo"
                name="titulo"
                required
                maxLength={250}
                aria-invalid={erroTitulo ? true : undefined}
                aria-describedby={erroTitulo ? 'audio-titulo-erro' : undefined}
                onChange={() => {
                  if (erroTitulo) setErroTitulo('')
                }}
              />
              {erroTitulo && (
                <p id="audio-titulo-erro" role="alert" className="mt-2 font-bold text-[#141414]">
                  {erroTitulo}
                </p>
              )}
              <label className={rotulo} htmlFor="audio-genero">
                Gênero e idioma
              </label>
              <input
                className={campo}
                id="audio-genero"
                name="genero"
                maxLength={120}
                placeholder="Ex.: crônicas, português brasileiro"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={rotulo} htmlFor="audio-quantidade">
                    Quantidade aproximada
                  </label>
                  <input
                    className={campo}
                    id="audio-quantidade"
                    name="quantidade"
                    type="number"
                    min={1}
                    step={1}
                    aria-describedby="audio-tamanho-ajuda"
                  />
                </div>
                <div>
                  <label className={rotulo} htmlFor="audio-unidade">
                    Unidade de extensão
                  </label>
                  <select
                    className={campo}
                    id="audio-unidade"
                    name="unidade"
                    defaultValue="palavras"
                  >
                    <option value="palavras">Palavras</option>
                    <option value="caracteres com espaços">Caracteres com espaços</option>
                    <option
                      value={
                        'laudas de ' +
                        LAUDA_CARACTERES.toLocaleString('pt-BR') +
                        ' caracteres com espaços'
                      }
                    >
                      Laudas ({LAUDA_CARACTERES.toLocaleString('pt-BR')} caracteres)
                    </option>
                    <option value="páginas impressas (aproximação)">
                      Páginas impressas (aproximação)
                    </option>
                  </select>
                </div>
              </div>
              <p id="audio-tamanho-ajuda" className={ajuda}>
                Se não souber, deixe a quantidade em branco. Páginas impressas não equivalem a
                laudas e não medem diretamente o volume de narração.
              </p>
              <label className={rotulo} htmlFor="audio-texto">
                Situação do texto
              </label>
              <select className={campo} id="audio-texto" name="texto" defaultValue="A definir">
                <option>A definir</option>
                <option>Texto final pronto para narração</option>
                <option>Texto ainda em revisão</option>
                <option>Trechos selecionados ou adaptação a definir</option>
              </select>
              <label className={rotulo} htmlFor="audio-direitos">
                Direitos da obra para adaptação em áudio
              </label>
              <select
                className={campo}
                id="audio-direitos"
                name="direitos"
                defaultValue="A confirmar com a equipe"
                aria-describedby="audio-direitos-ajuda"
              >
                <option>A confirmar com a equipe</option>
                <option>Sou titular dos direitos</option>
                <option>Tenho autorização do titular</option>
                <option>Autorização ainda não obtida</option>
              </select>
              <p id="audio-direitos-ajuda" className={ajuda}>
                A informação é declaratória. A produção só pode começar após confirmação das
                autorizações aplicáveis.
              </p>
            </div>
          </fieldset>
          <fieldset className={cartao}>
            <legend className="max-w-full break-words rounded border-[2px] border-[#141414] bg-[#FFC727] px-3 py-1 font-pop text-xl font-extrabold">
              2. Narração e revisão
            </legend>
            <div className="space-y-4">
              <label className={rotulo} htmlFor="audio-voz">
                Voz da narração
              </label>
              <select
                id="audio-voz"
                name="voz"
                className={campo}
                defaultValue="A definir com a direção artística"
                aria-describedby="audio-voz-ajuda"
              >
                <option>A definir com a direção artística</option>
                <option>Uma voz autorizada</option>
                <option>Mais de uma voz ou personagens</option>
                <option>Voz própria ou profissional a avaliar</option>
              </select>
              <p id="audio-voz-ajuda" className={ajuda}>
                Qualquer uso de voz de uma pessoa exige autorização específica; não envie gravações
                ou documentos por este formulário.
              </p>
              <label className={rotulo} htmlFor="audio-interpretacao">
                Estilo de narração
              </label>
              <select
                className={campo}
                id="audio-interpretacao"
                name="interpretacao"
                defaultValue="A definir com a equipe"
              >
                <option>A definir com a equipe</option>
                <option>Narração literária ou informativa</option>
                <option>Interpretação expressiva, diálogos e personagens</option>
                <option>Projeto especializado (infantil, técnico ou outro)</option>
              </select>
              <label className={rotulo} htmlFor="audio-revisao">
                Revisão e aprovação
              </label>
              <select
                className={campo}
                id="audio-revisao"
                name="revisao"
                defaultValue="Revisão textual, audição e aprovação do autor"
              >
                <option>Revisão textual, audição e aprovação do autor</option>
                <option>Revisão adicional ou supervisão especializada</option>
                <option>Escopo a definir</option>
              </select>
            </div>
          </fieldset>
          <fieldset className={cartao}>
            <legend className="max-w-full break-words rounded border-[2px] border-[#141414] bg-[#FFC727] px-3 py-1 font-pop text-xl font-extrabold">
              3. Entrega e acessibilidade
            </legend>
            <p className="leading-relaxed">
              Selecione os formatos que gostaria de avaliar. A viabilidade é confirmada com a
              equipe.
            </p>
            <div className="mt-4 space-y-3">
              {[
                'MP3 por capítulo, com índice',
                'Arquivo único com capítulos navegáveis (M4B)',
                'Leitor digital e recursos de navegação acessível',
                'EPUB acessível ou alternativa textual, quando aplicável',
              ].map((formato) => (
                <label
                  key={formato}
                  className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded border-2 border-[#141414] px-3 py-2 font-bold"
                >
                  <input
                    type="checkbox"
                    name="formato"
                    value={formato}
                    className="h-6 w-6 shrink-0 accent-[#141414] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
                  />
                  {formato}
                </label>
              ))}
            </div>
            <label className={rotulo + ' mt-5'} htmlFor="audio-prazo">
              Quando gostaria de receber?
            </label>
            <input
              className={campo}
              id="audio-prazo"
              name="prazo"
              maxLength={120}
              placeholder="Ex.: sem prazo definido"
            />
            <label className={rotulo + ' mt-5'} htmlFor="audio-observacoes">
              Outras necessidades
            </label>
            <textarea
              className={campo}
              id="audio-observacoes"
              name="observacoes"
              rows={4}
              maxLength={1200}
              aria-describedby="audio-observacoes-ajuda"
            />
            <p id="audio-observacoes-ajuda" className={ajuda}>
              Ex.: pronúncias, capítulos independentes ou público com deficiência visual. Não inclua
              dados pessoais ou confidenciais.
            </p>
          </fieldset>
          <button type="submit" className={botao + ' w-full sm:w-auto'}>
            Gerar resumo para orçamento
          </button>
        </form>
        {resultado && (
          <section aria-labelledby="resumo-orcamento-titulo" className={cartao + ' mt-8'}>
            <h2
              id="resumo-orcamento-titulo"
              ref={resumo}
              tabIndex={-1}
              className="font-pop text-2xl font-extrabold"
            >
              Resumo para orçamento
            </h2>
            <p className="mt-3 leading-relaxed">
              Confira seu pedido, copie ou baixe o arquivo. Não foi enviado à editora. Se alterar o
              formulário, gere o resumo novamente.
            </p>
            <label className={rotulo + ' mt-4'} htmlFor="audio-resumo">
              Resumo do projeto (somente leitura)
            </label>
            <textarea
              id="audio-resumo"
              className={campo}
              value={resultado.texto}
              readOnly
              rows={12}
            />
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" className={botao} onClick={copiar}>
                Copiar resumo
              </button>
              <button type="button" className={botao + ' !bg-[#FFF6E5]'} onClick={baixar}>
                Baixar resumo (TXT)
              </button>
            </div>
            <p role="status" className="mt-3 text-sm font-bold">
              {mensagem}
            </p>
            <p className="mt-4 leading-relaxed">
              Quando quiser solicitar uma proposta comercial, fale com um editor e compartilhe o
              resumo por sua própria iniciativa.
            </p>
            <FalarComEditor>
              <button type="button" className={classeBotaoLivro() + ' mt-4 w-full ' + foco}>
                <MioloBotaoLivro>Falar com um editor (opcional)</MioloBotaoLivro>
              </button>
            </FalarComEditor>
          </section>
        )}
      </section>
    </div>
  )
}
