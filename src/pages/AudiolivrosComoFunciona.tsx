import { ArrowLeft, BookOpen, Headphones, Accessibility, ShieldCheck } from 'lucide-react'
import FalarComEditor from '@/components/FalarComEditor'
import { CORES, Destaque, Fita, MioloBotaoLivro, classeBotaoLivro } from '@/components/pop'

const etapas = [
  [
    'Análise editorial da obra',
    'Conhecemos o texto, o gênero literário e a intenção do autor. Conferimos o material original, o escopo e as autorizações antes da produção.',
  ],
  [
    'Definição da identidade vocal',
    'Selecionamos uma voz autorizada e definimos o estilo de interpretação, adequado ao tom e às características da obra.',
  ],
  [
    'Direção artística',
    'O texto é organizado em unidades narrativas e recebe orientações de ritmo, pausas, emoção e entonação, sem alterar as palavras do autor.',
  ],
  [
    'Produção do áudio',
    'A narração é produzida com apoio de inteligência artificial e parâmetros vocais ajustados ao contexto. O trabalho é acompanhado pela equipe técnica e artística.',
  ],
  [
    'Revisão e controle de qualidade',
    'A equipe escuta o material, confere a fidelidade textual, a naturalidade, a expressividade e a continuidade narrativa, e orienta os ajustes.',
  ],
  [
    'Validação pelo autor',
    'A versão revisada é disponibilizada para escuta privada na Minha área. O autor pode aprovar ou solicitar correções antes da entrega final.',
  ],
  [
    'Finalização e entrega',
    'Após a aprovação, preparamos os arquivos de áudio de acordo com as especificações e os formatos definidos no projeto contratado.',
  ],
] as const

const foco =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#141414]'

export default function AudiolivrosComoFunciona() {
  return (
    <div className="min-w-0 font-sans text-[#141414] [overflow-wrap:anywhere]">
      <section
        className="border-y-4 border-[#141414] bg-[#1E9BD7] px-4 py-10 sm:px-6 sm:py-14"
        aria-labelledby="audio-processo-titulo"
      >
        <div className="mx-auto max-w-6xl">
          <a
            href="/#audiolivros"
            className={`mb-6 inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4 ${foco}`}
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5" /> Voltar à APO Audiolivros
          </a>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#141414] bg-[#FFC727]">
              <Headphones aria-hidden="true" className="h-7 w-7" />
            </span>
            <Fita>APO Audiolivros</Fita>
          </div>
          <div className="grid min-w-0 grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <h1
                id="audio-processo-titulo"
                className="font-pop text-[40px] font-extrabold leading-[1.12] [font-stretch:82%] sm:text-5xl"
              >
                Da palavra escrita à{' '}
                <Destaque cor={CORES.amarelo} giro={-2}>
                  emoção
                </Destaque>{' '}
                da voz.
              </h1>
              <p className="mt-5 max-w-[65ch] text-lg font-semibold leading-relaxed">
                Cada livro tem sua identidade. Transformamos o texto em uma experiência sonora com
                cuidado editorial, interpretação e supervisão humana, preservando a intenção do
                autor.
              </p>
            </div>
            <div className="rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-[#FFF6E5] p-6 shadow-[6px_6px_0_#141414]">
              <p className="font-pop text-xl font-extrabold">Uma parceria especializada</p>
              <p className="mt-3 text-base leading-relaxed">
                APO Editora e Imagem Acústica Audiodescrição, com supervisão técnica e artística de
                Aline Corrêa.
              </p>
              <a
                href="#parceria-tecnica"
                className={`mt-4 inline-flex min-h-[44px] items-center font-bold underline underline-offset-4 ${foco}`}
              >
                Conheça a parceria
              </a>
            </div>
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
        aria-labelledby="audio-etapas-titulo"
      >
        <h2
          id="audio-etapas-titulo"
          className="font-pop text-[36px] font-extrabold leading-tight sm:text-4xl"
        >
          Como produzimos seu audiolivro
        </h2>
        <ol className="mt-8 grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2">
          {etapas.map(([titulo, descricao], i) => (
            <li
              key={titulo}
              className={`flex min-w-0 gap-4 rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-[#FFF6E5] p-5 shadow-[4px_4px_0_#141414] ${i === etapas.length - 1 ? 'md:col-span-2' : ''}`}
            >
              <span
                aria-hidden="true"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-[#141414] bg-[#FFC727] font-pop text-xl font-extrabold"
              >
                {i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-pop text-xl font-extrabold leading-tight">{titulo}</h3>
                <p className="mt-2 text-base leading-relaxed">{descricao}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section
        id="parceria-tecnica"
        className="scroll-mt-6 border-y-4 border-[#141414] bg-[#FFF6E5] px-4 py-12 sm:px-6 sm:py-16"
        aria-labelledby="audio-parceria-titulo"
      >
        <div className="mx-auto max-w-6xl">
          <h2
            id="audio-parceria-titulo"
            className="font-pop text-[36px] font-extrabold leading-tight sm:text-4xl"
          >
            Tecnologia com sensibilidade humana
          </h2>
          <div className="mt-7 grid min-w-0 grid-cols-1 items-center gap-6 rounded-[4px_36px_4px_36px] border-[3px] border-[#141414] bg-white p-5 shadow-[6px_6px_0_#1E9BD7] sm:p-7 md:grid-cols-[auto_minmax(0,1fr)]">
            <div className="flex flex-wrap items-center gap-4">
              <img
                src="/equipe/aline-correa.webp"
                alt="Aline Corrêa"
                className="h-[104px] w-[104px] rounded-full border-[3px] border-[#141414] object-cover shadow-[4px_4px_0_#1E9BD7]"
                loading="lazy"
              />
              <img
                src="/equipe/imagem-acustica.webp"
                alt="Logomarca Imagem Acústica Audiodescrição"
                className="h-[104px] w-[114px] rounded-lg bg-[#141414] object-contain p-2"
                loading="lazy"
              />
            </div>
            <div className="min-w-0">
              <p className="font-pop text-sm font-extrabold uppercase tracking-wider">
                Parceria técnica · Belém – PA
              </p>
              <h3 className="mt-2 font-pop text-2xl font-extrabold">
                Imagem Acústica &amp; Aline Corrêa
              </h3>
              <p className="mt-3 text-base leading-relaxed">
                Fundada por Aline Corrêa, a Imagem Acústica atua em audiodescrição, consultoria de
                acessibilidade comunicacional e formação profissional. A experiência de Aline em
                locução, comunicação inclusiva e direção vocal orienta a supervisão artística e
                técnica da APO Audiolivros.
              </p>
              <a
                href="/#equipe-aline"
                className={`mt-3 inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4 ${foco}`}
              >
                <BookOpen aria-hidden="true" className="h-5 w-5 shrink-0" /> Conheça Aline na seção
                Equipe
              </a>
            </div>
          </div>
          <div className="mt-8 grid min-w-0 grid-cols-1 gap-6 md:grid-cols-2">
            <div className="flex gap-4">
              <Accessibility aria-hidden="true" className="mt-1 h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <h3 className="font-pop text-xl font-extrabold">Literatura sem barreiras</h3>
                <p className="mt-2 text-base leading-relaxed">
                  Os audiolivros ampliam as possibilidades de leitura, especialmente para pessoas
                  cegas ou com baixa visão, além de favorecer a fruição literária em diferentes
                  situações do cotidiano.
                </p>
              </div>
            </div>
            <div className="flex gap-4">
              <ShieldCheck aria-hidden="true" className="mt-1 h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <h3 className="font-pop text-xl font-extrabold">Ética e responsabilidade</h3>
                <p className="mt-2 text-base leading-relaxed">
                  Usamos vozes autorizadas, respeitamos os direitos autorais e informamos o uso de
                  inteligência artificial. A revisão humana e a aprovação do autor fazem parte do
                  processo.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16"
        aria-labelledby="audio-consulta-titulo"
      >
        <h2
          id="audio-consulta-titulo"
          className="font-pop text-[32px] font-extrabold leading-tight"
        >
          Sua obra pode ganhar voz.
        </h2>
        <p className="mt-3 text-lg leading-relaxed">
          Fale com um editor para definir escopo, orçamento e prazo conforme o projeto.
        </p>
        <div className="mt-6 grid min-w-0 max-w-[450px] grid-cols-1">
          <FalarComEditor>
            <button type="button" className={`${classeBotaoLivro()} w-full ${foco}`}>
              <MioloBotaoLivro>Consultar produção de audiolivro</MioloBotaoLivro>
            </button>
          </FalarComEditor>
        </div>
      </section>
    </div>
  )
}
