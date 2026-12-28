import { TextoLivr } from '@/components/MarcaLivr'
import { MARCA } from '@/lib/identidade'
/* Layout: cabeçalho (estante "Pop do Cerrado") e rodapé do site público da Editora Livr */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { Accessibility, Headphones } from 'lucide-react'
import Orcamento from '@/components/Orcamento'
import AberturaLivr from '@/components/AberturaLivr'

/* Cada item do menu é a lombada de um livro na estante. */
type Lombada = {
  rotulo: string
  href?: string
  orcamento?: boolean
  audio?: boolean
  tamanho: string
  fundo: string
}

const lombadas: Lombada[] = [
  {
    rotulo: 'Como funciona',
    href: '/#como-funciona',
    tamanho: 'sm:h-[150px] sm:w-[60px]',
    fundo: 'radial-gradient(#141414 1.6px, transparent 2px) 0 0 / 9px 9px, #1E9BD7',
  },
  {
    rotulo: 'Equipe',
    href: '/#equipe',
    tamanho: 'sm:h-[124px] sm:w-[56px]',
    fundo: 'repeating-linear-gradient(45deg, #EC3D8A 0 6px, #F59CC4 6px 12px)',
  },
  {
    rotulo: 'Obras',
    href: '/#obras',
    tamanho: 'sm:h-[160px] sm:w-[62px]',
    fundo:
      'linear-gradient(#141414 0 4px, #1FA463 4px calc(100% - 14px), #141414 calc(100% - 14px) calc(100% - 10px), #1FA463 0)',
  },
  {
    rotulo: 'Audiolivros',
    href: '/#audiolivros',
    audio: true,
    tamanho: 'sm:h-[166px] sm:w-[62px]',
    fundo: 'repeating-linear-gradient(0deg, #1E9BD7 0 6px, #43B0E3 6px 12px)',
  },
  {
    rotulo: 'Contato',
    href: '/#raio-x',
    tamanho: 'sm:h-[134px] sm:w-[56px]',
    fundo: 'repeating-conic-gradient(#E2491F 0 25%, #F28A66 0 50%) 0 0 / 12px 12px',
  },
  {
    rotulo: 'Minha Área',
    href: '/minha-area',
    tamanho: 'sm:h-[146px] sm:w-[60px]',
    fundo: 'radial-gradient(#D9A441 1.8px, transparent 2.2px) 0 0 / 10px 10px, #1F3A2E',
  },
  {
    rotulo: 'Orçamento editorial',
    orcamento: true,
    tamanho: 'sm:h-[166px] sm:w-[58px]',
    fundo: 'repeating-linear-gradient(90deg, #FFC727 0 5px, #FFE08A 5px 10px)',
  },
]

const classeLombada =
  'lombada flex min-h-[48px] min-w-0 items-center justify-center rounded-[4px] border-[3px] border-[#141414] px-1 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#141414] lombada-onda max-sm:!animate-none sm:rounded-b-none sm:border-b-0 sm:px-0'

const classeRotulo =
  'flex max-w-full items-center justify-center gap-1.5 rounded-[2px] border-2 border-[#141414] bg-[#FFF6E5] px-1.5 py-1 text-center text-[15px] font-extrabold leading-tight text-[#141414] sm:rotate-180 sm:whitespace-nowrap sm:px-[2px] sm:py-[7px] sm:text-[17px] sm:leading-none [font-stretch:75%] sm:[writing-mode:vertical-rl]'

/* Botão flutuante que aparece ao rolar a página e leva de volta à estante (menu) */
function VoltarAoMenu() {
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    const aoRolar = () => setVisivel(window.scrollY > 500)
    aoRolar()
    window.addEventListener('scroll', aoRolar, { passive: true })
    return () => window.removeEventListener('scroll', aoRolar)
  }, [])
  if (!visivel) return null
  return (
    <a
      href="#topo"
      onClick={() => document.getElementById('topo')?.focus({ preventScroll: true })}
      aria-label="Menu, voltar ao início da página"
      className="botao-pop fixed bottom-5 right-4 z-40 flex min-h-[52px] items-center gap-2 rounded-[6px_22px_6px_22px] border-[3px] border-[#FFF6E5] bg-[#141414] px-4 font-pop text-base font-extrabold text-[#FFC727] shadow-[4px_4px_0_#EC3D8A] sm:bottom-8 sm:right-8"
    >
      <svg width="18" height="22" viewBox="0 0 18 26" aria-hidden="true">
        <path
          d="M9 25 V3 M2 10 L9 3 L16 10"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      Menu
    </a>
  )
}

/* Preferência de movimento independente de login; o sistema tem precedência. */
function usePreferenciaMovimento() {
  const [reduzir, setReduzir] = useState(() => {
    try {
      return localStorage.getItem('apo-reduzir-movimento') === '1'
    } catch {
      return false
    }
  })
  const [sistemaReduz, setSistemaReduz] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const ativas = !reduzir && !sistemaReduz

  useEffect(() => {
    const consulta = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sincronizar = () => setSistemaReduz(consulta.matches)
    sincronizar()
    consulta.addEventListener('change', sincronizar)
    return () => consulta.removeEventListener('change', sincronizar)
  }, [])

  useEffect(() => {
    document.documentElement.toggleAttribute('data-apo-reduzir-movimento', reduzir)
    try {
      localStorage.setItem('apo-reduzir-movimento', reduzir ? '1' : '0')
    } catch {
      // A preferência permanece válida na sessão mesmo sem armazenamento.
    }
  }, [reduzir])

  return { reduzir, setReduzir, sistemaReduz, ativas }
}

function ControleMovimento({ preferencia, inicio, reverRef, aoRever }: {
  preferencia: ReturnType<typeof usePreferenciaMovimento>
  inicio: boolean
  reverRef: RefObject<HTMLButtonElement | null>
  aoRever: () => void
}) {
  const { setReduzir, sistemaReduz, ativas } = preferencia
  return (
    <div className="livr-controle-movimento mx-auto flex max-w-6xl flex-wrap items-center justify-end gap-2 px-4 pt-1 sm:px-6">
      {inicio && (
        <button type="button" ref={reverRef} disabled={!ativas} onClick={aoRever}
          className="inline-flex min-h-[44px] items-center px-2 text-sm font-bold underline underline-offset-4 disabled:opacity-60 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#141414]">
          Rever abertura
        </button>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={ativas}
        aria-disabled={sistemaReduz || undefined}
        aria-describedby={sistemaReduz ? 'movimento-sistema' : undefined}
        onClick={() => {
          if (!sistemaReduz) setReduzir((atual) => !atual)
        }}
        className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-md px-2 text-sm font-bold text-[#141414] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[#141414]"
      >
        Animações
        <span
          aria-hidden="true"
          className={`relative h-[24px] w-[44px] shrink-0 rounded-full border-2 border-[#141414] ${
            ativas ? 'bg-[#08783E]' : 'bg-[#62676D]'
          }`}
        >
          <span
            className={`absolute top-[2px] h-4 w-4 rounded-full border border-[#141414] bg-white ${
              ativas ? 'right-[2px]' : 'left-[2px]'
            }`}
          />
        </span>
      </button>
      {sistemaReduz && (
        <p id="movimento-sistema" className="text-xs text-[#141414]">
          Pelo sistema
          <span className="sr-only">: movimento reduzido nas configurações do dispositivo.</span>
        </p>
      )}
    </div>
  )
}

export default function Layout() {
  const { pathname, hash } = useLocation()
  const inicio = pathname === '/'
  const preferencia = usePreferenciaMovimento()
  const logoRef = useRef<HTMLImageElement>(null)
  const [logoPronta, setLogoPronta] = useState(false)
  const reverRef = useRef<HTMLButtonElement>(null)
  const [pedido, setPedido] = useState(0)
  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:border-2 focus:border-white focus:bg-[#141414] focus:px-4 focus:py-3 focus:text-white focus:outline focus:outline-[3px] focus:outline-[#141414] focus:outline-offset-2"
      >
        Pular para o conteúdo principal
      </a>
      <header id="topo" tabIndex={-1} className={`bg-[#FFF6E5] font-pop text-[#141414]${inicio ? ' livr-header-v4' : ''}`}>
        <ControleMovimento preferencia={preferencia} inicio={inicio} reverRef={reverRef} aoRever={() => setPedido(n => n + 1)} />
        <div className="livr-cabecalho-miolo mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-x-8 gap-y-4 px-4 pt-4 sm:px-6 sm:pt-5">
          <div className="livr-cabecalho-marca flex max-w-full flex-col items-start gap-1 sm:pb-8">
            <Link
              to="/"
              className="livr-cabecalho-link rounded-md focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#141414]"
              aria-label={MARCA.nome + ', página inicial'}
            >
              <img
                src={MARCA.logo}
                alt=""
                aria-hidden="true"
                ref={logoRef}
                onLoad={() => setLogoPronta(true)}
                width={336}
                height={126}
                className="livr-cabecalho-logo h-auto w-[220px] max-w-full sm:w-[285px] lg:w-[340px] xl:w-[360px]"
              />
            </Link>
            <p className="text-sm font-bold leading-snug text-[#141414] lg:text-base">{MARCA.slogan}</p>
          </div>
          <nav aria-label="Principal" className="livr-cabecalho-nav w-full sm:mr-5 sm:w-auto">
            <div className="livr-lombadas grid grid-cols-2 gap-2 px-1 sm:flex sm:items-end sm:justify-center sm:gap-[7px] sm:px-0">
              {lombadas.map((l, i) => {
                const estilo = { background: l.fundo, animationDelay: `${i * 0.18}s` }
                const rotulo = (
                  <span className={`${classeRotulo}${l.audio ? ' !bg-[#FFC727]' : ''}`}>
                    {l.audio && (
                      <Headphones
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 sm:h-5 sm:w-5 sm:rotate-180"
                      />
                    )}
                    {l.rotulo}
                  </span>
                )
                return l.orcamento ? (
                  <Orcamento key={l.rotulo}>
                    <button
                      type="button"
                      className={`${classeLombada} ${l.tamanho}`}
                      style={estilo}
                    >
                      {rotulo}
                    </button>
                  </Orcamento>
                ) : (
                  <a
                    key={l.rotulo}
                    href={l.href}
                    className={`${classeLombada} ${l.tamanho}${l.audio ? ' lombada-audiolivros' : ''}`}
                    style={estilo}
                  >
                    {rotulo}
                    {l.audio && (
                      <span className="ondas-sonoras" aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                    )}
                  </a>
                )
              })}
              <div className="livr-lombada-raiox min-w-0 sm:ml-1 sm:origin-bottom-left sm:rotate-[9deg]">
                <a
                  href="/raio-x"
                  className={`${classeLombada} h-full w-full bg-[#141414] sm:h-[182px] sm:w-[74px]`}
                  style={{ animationDelay: `${lombadas.length * 0.18}s` }}
                >
                  <span className="rotulo-pulsa max-w-full rounded-[2px] border-2 border-[#FFF6E5] bg-[#FFC727] px-1.5 py-1 text-center text-[15px] font-extrabold leading-tight text-[#141414] [font-stretch:75%] max-sm:!animate-none sm:rotate-180 sm:whitespace-nowrap sm:px-[3px] sm:py-2 sm:text-[19px] sm:leading-none sm:[writing-mode:vertical-rl]">
                    Raio-X gratuito
                  </span>
                </a>
              </div>
            </div>
            <div className="livr-prateleira relative z-[1] h-3 rounded-[3px] bg-[#141414] sm:h-3.5" />
            <div aria-hidden="true" className="livr-prateleira-pes flex justify-between px-7 sm:px-10">
              <span className="h-3.5 w-3.5 bg-[#141414] [clip-path:polygon(0_0,100%_0,0_100%)] sm:h-[18px] sm:w-[18px]" />
              <span className="h-3.5 w-3.5 bg-[#141414] [clip-path:polygon(0_0,100%_0,100%_100%)] sm:h-[18px] sm:w-[18px]" />
            </div>
          </nav>
        </div>
      </header>
      <main id="conteudo-principal" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t-4 border-[#141414] bg-[#141414] font-pop text-[#FFF6E5] [--livr-ondas:#FFC727]">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex max-w-full flex-col items-center gap-2 rounded-md bg-[#141414] px-4 py-3 text-[#FFF6E5]">
              <img
                src={MARCA.logoNegativo}
                alt={MARCA.nome}
                className="h-auto w-[240px] max-w-full"
              />
              <p className="text-center text-sm font-bold leading-snug">{MARCA.slogan}</p>
            </div>
          </div>
          <a
            href="/#audiolivros"
            className="inline-flex min-h-[44px] w-fit items-center gap-2 font-bold text-[#FFC727] underline underline-offset-4 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#FFC727]"
          >
            <Headphones aria-hidden="true" className="h-5 w-5" />{' '}
            <span>
              <TextoLivr texto={MARCA.audiolivros} />
            </span>
          </a>
          <Link
            to="/acessibilidade"
            className="inline-flex min-h-[44px] w-fit max-w-full items-center gap-2 font-bold text-[#FFC727] underline underline-offset-4 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#FFC727]"
          >
            <Accessibility aria-hidden="true" className="h-5 w-5 shrink-0" /> Acessibilidade e
            relato de barreiras
          </Link>
          <p className="max-w-xl text-base leading-relaxed text-[#FFF6E5]">
            Uma iniciativa da APO Comunicação &amp; Estratégia. Cada obra é conduzida por um editor,
            com apoio de inteligência artificial em etapas do trabalho.
          </p>
        </div>
      </footer>
      <VoltarAoMenu />
      {inicio && <AberturaLivr habilitada={preferencia.ativas} automatica={!hash} logoPronta={logoPronta} pedido={pedido} logoRef={logoRef} reverRef={reverRef} />}
    </div>
  )
}
