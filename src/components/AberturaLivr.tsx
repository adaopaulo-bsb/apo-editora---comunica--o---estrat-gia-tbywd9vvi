import { useEffect, useRef, type RefObject } from 'react'

const DURACAO_ABERTURA = 4700
const palavras = [
  'LETRAS', 'HISTÓRIA', 'VOZ', 'PÁGINA', 'ESCUTA', 'LITERATURA', 'IMAGINAÇÃO',
  'CORAGEM', 'MEMÓRIA', 'SONHO', 'LEITURA', 'AFETO', 'LIBERDADE', 'IDEIAS',
  'INCLUSÃO', 'LIVRO',
]
const aleatorio = (i: number) => {
  const x = Math.sin(i * 78.233 + 11.13) * 43758.5453
  return x - Math.floor(x)
}

type Props = {
  habilitada: boolean
  automatica: boolean
  logoPronta: boolean
  pedido: number
  logoRef: RefObject<HTMLImageElement | null>
  reverRef: RefObject<HTMLButtonElement | null>
}

/* Abertura V4: somente camada visual, sem interferência em conteúdo, foco ou navegação.
   Identidade vetorial A, com as formas divididas apenas durante a animação. */
function MarcaEmMovimento() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="336" height="126" viewBox="0 0 336 126" aria-hidden="true" focusable="false"><g fill="#141414"><path className="letter l1" d="M8 9h14v65h40v13H8z"/><path className="letter l2" d="M76 9h14v78H76z"/><path className="letter l3" d="M104 9h16l23 60 23-60h16l-32 78h-14z"/><path className="letter l4" fillRule="evenodd" d="M194 9h32c19 0 30 10 30 25 0 12-6 20-17 24l20 29h-17l-19-28h-15v28h-14zm14 13v24h18c10 0 16-4 16-12s-6-12-16-12z"/></g><g className="sound"><circle cx="281" cy="47" r="24" fill="#FFC727" stroke="#141414" strokeWidth="2"/><path d="M270 43v8m7-16v24m8-19v14m7-10v6" fill="none" stroke="#141414" strokeWidth="4" strokeLinecap="round"/><path d="M308 37q9 10 0 20M314 30q16 17 0 34M320 23q23 24 0 48" fill="none" stroke="#141414" strokeWidth="3" strokeLinecap="round"/></g><g className="submark" fill="#141414" aria-hidden="true"><path transform="translate(116.289 111.000) scale(0.0171429 -0.0171429)" d="M69 0V700H529V591H204V408H499V303H204V109H529V0Z"/><path transform="translate(131.283 111.000) scale(0.0171429 -0.0171429)" d="M69 0V700H303Q425 700 504.5 656.5Q584 613 622.5 534.5Q661 456 661 350Q661 244 622.5 165.5Q584 87 505.0 43.5Q426 0 303 0ZM204 116H296Q382 116 431.5 144.0Q481 172 502.0 224.5Q523 277 523 350Q523 424 502.0 476.5Q481 529 431.5 557.0Q382 585 296 585H204Z"/><path transform="translate(148.403 111.000) scale(0.0171429 -0.0171429)" d="M69 0V700H204V0Z"/><path transform="translate(158.066 111.000) scale(0.0171429 -0.0171429)" d="M232 0V591H27V700H570V591H366V0Z"/><path transform="translate(173.300 111.000) scale(0.0171429 -0.0171429)" d="M392 -12Q290 -12 212.0 34.0Q134 80 90.0 161.5Q46 243 46 350Q46 457 90.0 538.5Q134 620 212.0 666.0Q290 712 392 712Q495 712 573.0 666.0Q651 620 694.5 538.5Q738 457 738 350Q738 243 694.5 161.5Q651 80 573.0 34.0Q495 -12 392 -12ZM392 109Q456 109 502.5 138.5Q549 168 575.0 222.0Q601 276 601 350Q601 425 575.0 478.5Q549 532 502.5 561.0Q456 590 392 590Q329 590 282.0 561.0Q235 532 209.0 478.5Q183 425 183 350Q183 276 209.0 222.0Q235 168 282.0 138.5Q329 109 392 109Z"/><path transform="translate(191.740 111.000) scale(0.0171429 -0.0171429)" d="M69 0V700H330Q415 700 470.0 671.0Q525 642 552.0 593.5Q579 545 579 486Q579 430 553.0 381.5Q527 333 471.5 303.5Q416 274 329 274H204V0ZM432 0 288 308H434L586 0ZM204 372H322Q383 372 412.0 402.0Q441 432 441 481Q441 530 412.5 558.5Q384 587 322 587H204Z"/><path transform="translate(207.557 111.000) scale(0.0171429 -0.0171429)" d="M22 0 278 700H431L686 0H543L354 546L164 0ZM135 159 171 264H527L562 159Z"/></g><path className="submark" d="M28 106H84" stroke="#141414" strokeWidth="1.3" fill="none"/><path className="submark" d="M252 106H308" stroke="#141414" strokeWidth="1.3" fill="none"/></svg>
  )
}

export default function AberturaLivr({ habilitada, automatica, logoPronta, pedido, logoRef, reverRef }: Props) {
  const camadaRef = useRef<HTMLDivElement>(null)
  const campoRef = useRef<HTMLDivElement>(null)
  const marcaRef = useRef<HTMLDivElement>(null)
  const papelRef = useRef<HTMLDivElement>(null)
  const pularRef = useRef<HTMLButtonElement>(null)
  const primeiro = useRef(true)
  const ultimoPedido = useRef(pedido)
  const interacaoAntesDoLogo = useRef(false)

  useEffect(() => {
    // A hospedagem pode entregar o HTML antes do SVG; não perder a abertura
    // por medir a imagem ainda sem altura. O link tem geometria reservada em CSS.
    if (!logoPronta) {
      // Nunca encobrir um controle já usado enquanto o SVG estava carregando.
      const usado = () => { interacaoAntesDoLogo.current = true }
      document.addEventListener('keydown', usado, true)
      document.addEventListener('pointerdown', usado, true)
      document.addEventListener('focusin', usado, true)
      window.addEventListener('scroll', usado, { passive: true })
      return () => {
        document.removeEventListener('keydown', usado, true)
        document.removeEventListener('pointerdown', usado, true)
        document.removeEventListener('focusin', usado, true)
        window.removeEventListener('scroll', usado)
      }
    }
    const focoInicial = document.activeElement
    const focoLivre = !focoInicial || focoInicial === document.body || focoInicial === document.documentElement
    const solicitado = ultimoPedido.current !== pedido
    const iniciar = (primeiro.current && automatica && scrollY <= 5 && focoLivre && !interacaoAntesDoLogo.current) || solicitado
    primeiro.current = false
    ultimoPedido.current = pedido
    const camada = camadaRef.current
    const campo = campoRef.current
    const marca = marcaRef.current
    const papel = papelRef.current
    const pular = pularRef.current
    const logo = logoRef.current
    if (!camada || !campo || !marca || !papel || !pular || !logo) return
    camada.dataset.estado = 'inativa'
    if (!habilitada || !iniciar) return
    if (typeof Element.prototype.animate !== 'function' || document.hidden) {
      camada.dataset.estado = document.hidden ? 'documento-oculto' : 'sem-suporte'
      return
    }

    // A dimensão é fixada pelo HTML/CSS, portanto não depende de download da imagem.
    window.scrollTo({ top: 0, behavior: 'instant' })
    const destino = (logo.parentElement ?? logo).getBoundingClientRect()
    if (!destino.width || !destino.height) { camada.dataset.estado = 'sem-dimensao'; return }
    const janela = { largura: innerWidth, altura: innerHeight }
    const largura = Math.min(innerWidth * .65, 690)
    const altura = largura * 126 / 336
    const x = (innerWidth - largura) / 2
    const y = (innerHeight - altura) / 2
    const escala = destino.width / largura
    marca.style.width = largura + 'px'
    marca.style.transform = `translate(${x}px,${y}px)`
    campo.replaceChildren()
    const letras = palavras.join('').split('')
    const colunas = innerWidth < 760 ? 7 : 13
    const porColuna = innerWidth < 760 ? 5 : 6
    const paleta = ['#141414', '#141414', '#51483d', '#1E9BD7', '#EC3D8A', '#9c6c00', '#08783e']
    // Letras decorativas: sem leitura por tecnologia assistiva e sem ações.
    for (let c = 0; c < colunas; c++) {
      for (let r = 0; r < porColuna; r++) {
        const i = c * porColuna + r
        const el = document.createElement('span')
        el.className = 'livr-rain-letter'
        el.textContent = letras[Math.floor(aleatorio(i + 2) * letras.length)]
        el.style.setProperty('--left', (c + .5 + (aleatorio(i + 80) - .5) * .24) / colunas * 100 + '%')
        el.style.setProperty('--size', (innerWidth < 760 ? 23 + aleatorio(i + 50) * 16 : 32 + aleatorio(i + 50) * 28) + 'px')
        el.style.setProperty('--rain-color', paleta[Math.floor(aleatorio(i + 99) * paleta.length)])
        el.dataset.row = String(r)
        el.dataset.col = String(c)
        campo.append(el)
      }
    }
    const animacoes: Animation[] = []
    let ativo = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const animar = (el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions) => {
      const animacao = el.animate(frames, { fill: 'both', ...opts })
      animacoes.push(animacao)
    }
    const encerrar = (motivo = 'fim') => {
      if (!ativo) return
      ativo = false
      camada.dataset.estado = motivo
      clearTimeout(timer)
      animacoes.forEach(a => a.cancel())
      camada.hidden = true
      const focoNoBotao = document.activeElement === pular
      pular.hidden = true
      if (focoNoBotao) reverRef.current?.focus()
      logo.removeAttribute('data-livr-marca-em-movimento')
      campo.replaceChildren()
      pular.removeEventListener('click', pularAbertura)
      camada.removeEventListener('click', tocarCamada)
      document.removeEventListener('keydown', teclado, true)
      document.removeEventListener('pointerdown', ponteiro, true)
      document.removeEventListener('focusin', foco, true)
      document.removeEventListener('visibilitychange', visibilidade)
      window.removeEventListener('resize', redimensionar)
      window.removeEventListener('scroll', rolar)
    }
    const pularAbertura = () => { encerrar('pulada'); reverRef.current?.focus() }
    const teclado = (e: KeyboardEvent) => {
      if (e.target === pular && ['Enter', ' '].includes(e.key)) return
      if (!['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) encerrar('teclado')
    }
    // A camada intercepta o gesto: um toque encerra a abertura, mas nunca
    // ativa, no mesmo gesto, um link ou botão que ainda não estava visível.
    const tocarCamada = (e: MouseEvent) => { e.preventDefault(); e.stopPropagation(); encerrar('ponteiro') }
    const ponteiro = (e: PointerEvent) => {
      if (e.target === pular) return
      if (e.target instanceof Node && camada.contains(e.target)) return
      encerrar('ponteiro')
    }
    const foco = (e: FocusEvent) => { if (e.target !== pular && e.target !== document.body && e.target !== document.documentElement) encerrar('foco') }
    const rolar = () => { if (scrollY > 5) encerrar('rolagem') }
    const visibilidade = () => { if (document.hidden) encerrar('oculta') }
    const redimensionar = () => { if (innerWidth !== janela.largura || innerHeight !== janela.altura) encerrar('redimensionada') }
    camada.dataset.estado = 'em-execucao'
    camada.hidden = false
    pular.hidden = false
    logo.setAttribute('data-livr-marca-em-movimento', '')
    // O botão continua fora da camada decorativa, com foco e acionamento naturais.
    pular.addEventListener('click', pularAbertura)
    camada.addEventListener('click', tocarCamada)
    document.addEventListener('keydown', teclado, true)
    document.addEventListener('pointerdown', ponteiro, true)
    document.addEventListener('focusin', foco, true)
    document.addEventListener('visibilitychange', visibilidade)
    window.addEventListener('resize', redimensionar)
    window.addEventListener('scroll', rolar, { passive: true })
    if (solicitado && document.activeElement === reverRef.current) pular.focus({ preventScroll: true })

    try {
      const glifos = Array.from(marca.querySelectorAll('.letter'))
      const som = marca.querySelector('.sound')
      const ordenados = som ? [...glifos, som] : glifos
      const distancia = (y + altura + 120) * 336 / largura
      const inicios = [270, 810, 1350, 1890, 2430]
      ordenados.forEach((g, i) => animar(g, [
        { transform: `translateY(-${distancia}px)`, opacity: 1 },
        { transform: 'translateY(0px)', opacity: 1 },
      ], { duration: 830, delay: inicios[i], easing: 'cubic-bezier(.34,.02,.30,1)' }))
      if (som) animar(som, [
        { filter: 'drop-shadow(0 0 0px rgba(255,199,39,0))' },
        { filter: 'drop-shadow(0 0 8px rgba(255,199,39,.95)) drop-shadow(0 0 15px rgba(255,199,39,.48))', offset: .46 },
        { filter: 'drop-shadow(0 0 0px rgba(255,199,39,0))' },
      ], { duration: 370, delay: 3260, easing: 'ease-in-out' })
      marca.querySelectorAll('.submark').forEach((g, i) => animar(g,
        [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 3250 + i * 40, easing: 'ease-out' }))
      Array.from(campo.querySelectorAll<HTMLSpanElement>('.livr-rain-letter')).forEach((el, i) => {
        const r = Number(el.dataset.row), c = Number(el.dataset.col)
        const ciclo = 2700 + aleatorio(c + 21) * 800
        const fase = (r / porColuna + aleatorio(c + 65) * .16) % 1
        const alpha = .43 + aleatorio(i + 90) * .23
        animar(el, [
          { transform: 'translate(-50%,-100px)', opacity: 0 },
          { opacity: alpha, offset: .09 },
          { opacity: alpha, offset: .89 },
          { transform: `translate(-50%,${innerHeight + 100}px)`, opacity: 0 },
        ], { duration: ciclo, delay: -fase * ciclo, iterations: Infinity, easing: 'linear' })
      })
      animar(campo, [{ opacity: 1 }, { opacity: 1, offset: .75 }, { opacity: 0 }],
        { duration: 3500, easing: 'linear' })
      animar(papel, [{ opacity: 1 }, { opacity: 1, offset: 3650 / 4650 }, { opacity: 0 }],
        { duration: 4650, easing: 'linear' })
      animar(marca, [
        { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1 },
        { transform: `translate(${x}px,${y}px) scale(1)`, opacity: 1, offset: 3650 / 4650, easing: 'cubic-bezier(.42,0,.22,1)' },
        { transform: `translate(${destino.left}px,${destino.top}px) scale(${escala})`, opacity: 1 },
      ], { duration: 4650, easing: 'linear' })
      timer = setTimeout(encerrar, DURACAO_ABERTURA)
    } catch {
      encerrar('erro')
    }
    return () => encerrar('rota-ou-preferencia')
  }, [habilitada, automatica, logoPronta, pedido, logoRef, reverRef])

  return (
    <>
      <div ref={camadaRef} className="livr-abertura" data-livr-abertura hidden aria-hidden="true">
        <div className="livr-abertura-papel" ref={papelRef} />
        <div className="livr-abertura-campo" ref={campoRef} />
        <div className="livr-abertura-marca" ref={marcaRef}><MarcaEmMovimento /></div>
      </div>
      <button type="button" ref={pularRef} className="livr-abertura-pular" hidden>Pular abertura</button>
    </>
  )
}
