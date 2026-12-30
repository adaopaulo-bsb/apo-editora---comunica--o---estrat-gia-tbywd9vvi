import { MarcaLivr } from '@/components/MarcaLivr'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import LeituraNota from '@/components/LeituraNota'
import { BotaoBaixarRaioX } from '@/components/BotoesRaioX'
import OrcamentoComercial from '@/components/OrcamentoComercial'
import pb from '@/lib/pocketbase/client'
import { Link } from 'react-router-dom'
import { ClientResponseError } from 'pocketbase'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import FalarComEditor from '@/components/FalarComEditor'
import { CORES, Destaque, Fita, Seta } from '@/components/pop'

type Passo = 1 | 2 | 3 | 4

const GENEROS = [
  'Contos',
  'Crônicas e relatos',
  'Poesia',
  'Romance',
  'Jurídico',
  'Não ficção',
  'Outro',
]
const OBJETIVOS = [
  'Publicar com a APO',
  'Melhorar o texto antes de publicar',
  'Entender se a obra está pronta',
]
const ESTAGIOS = ['Primeira versão', 'Já revisei sozinho(a)', 'Já passou por revisão profissional']

const campo =
  'w-full rounded-[4px_14px_4px_14px] border-[3px] border-[#141414] bg-white px-3 py-3 font-pop text-[17px] text-[#141414] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#141414] transition-shadow focus:shadow-[4px_4px_0_#141414]'

function Campo({
  rotulo,
  ajuda,
  children,
}: {
  rotulo: string
  ajuda?: string
  children: ReactNode
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-pop text-[15px] font-bold text-[#141414]">{rotulo}</span>
      {children}
      {ajuda && (
        <span className="mt-1.5 block font-pop text-sm leading-snug text-muted-foreground">
          {ajuda}
        </span>
      )}
    </label>
  )
}

// Referência informativa; o limite efetivo é definido pela configuração do backend.
const LIMITE_CARACTERES_PADRAO = 60000
const LIMITE_TEXTO_PADRAO = LIMITE_CARACTERES_PADRAO.toLocaleString('pt-BR')
const LAUDAS_PADRAO = Math.round(LIMITE_CARACTERES_PADRAO / 1800)

interface AntesDepois {
  antes?: string
  depois?: string
  motivo?: string
}

interface ResultadoRaioX {
  resumo?: string
  nota?: number | string
  pontos_fortes?: string[]
  ajustes?: string[]
  antes_depois?: AntesDepois
  proximo_passo?: string
  [k: string]: unknown
}

function lerResultado(valor: unknown): ResultadoRaioX | null {
  let resultado = valor
  if (typeof resultado === 'string') {
    try {
      resultado = JSON.parse(resultado)
    } catch {
      return null
    }
  }
  if (!resultado || typeof resultado !== 'object' || Array.isArray(resultado)) return null
  const r = resultado as ResultadoRaioX
  if (r.nota !== undefined && typeof r.nota !== 'number' && typeof r.nota !== 'string') {
    return null
  }
  if ([r.resumo, r.proximo_passo].some((v) => v !== undefined && typeof v !== 'string')) {
    return null
  }
  if (
    [r.pontos_fortes, r.ajustes].some(
      (v) => v !== undefined && (!Array.isArray(v) || v.some((item) => typeof item !== 'string')),
    )
  ) {
    return null
  }
  if (
    r.antes_depois !== undefined &&
    (!r.antes_depois ||
      typeof r.antes_depois !== 'object' ||
      Array.isArray(r.antes_depois) ||
      [r.antes_depois.antes, r.antes_depois.depois, r.antes_depois.motivo].some(
        (v) => v !== undefined && typeof v !== 'string',
      ))
  ) {
    return null
  }
  return r.nota !== undefined ||
    r.resumo ||
    r.pontos_fortes?.length ||
    r.ajustes?.length ||
    (r.antes_depois?.antes && r.antes_depois?.depois) ||
    r.proximo_passo
    ? r
    : null
}

export default function RaioX() {
  const [passo, setPasso] = useState<Passo>(
    pb.authStore.isValid && pb.authStore.record?.verified ? 2 : 1,
  )
  const etapaAtualRef = useRef<HTMLLIElement | null>(null)
  const etapaAnteriorRef = useRef<Passo>(passo)
  const [erro, setErro] = useState('')
  const [campoComErro, setCampoComErro] = useState<'arquivo' | 'aceite' | null>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)
  const aceiteRef = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  // e-mail ainda não confirmado: o Raio-X só segue com e-mail verificado
  const [aguardandoEmail, setAguardandoEmail] = useState(false)
  const confirmacaoTituloRef = useRef<HTMLHeadingElement>(null)
  const [envioEmail, setEnvioEmail] = useState<'nao-solicitado' | 'solicitado' | 'falhou'>(
    'nao-solicitado',
  )
  const [reenviando, setReenviando] = useState(false)

  // passo 1
  const [nome, setNome] = useState('')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [modoEntrar, setModoEntrar] = useState(false)
  // passo 2
  const [titulo, setTitulo] = useState('')
  const [genero, setGenero] = useState(GENEROS[0])
  const [sinopse, setSinopse] = useState('')
  const [objetivo, setObjetivo] = useState(OBJETIVOS[0])
  const [estagio, setEstagio] = useState(ESTAGIOS[0])
  const [publico, setPublico] = useState('')
  // passo 3
  const [arquivo, setArquivo] = useState<File | null>(null)
  const [aceite, setAceite] = useState(false)
  // passo 4
  const [obraId, setObraId] = useState('')
  const [resultado, setResultado] = useState<ResultadoRaioX | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const consultaAtual = useRef(0)
  const [erroConsulta, setErroConsulta] = useState('')

  // Limite de Raio-X gratuitos por conta (a regra de verdade está no backend;
  // aqui só avisamos antes, para ninguém enviar e ficar sem resposta).
  const [limite, setLimite] = useState(2)
  const [usados, setUsados] = useState(0)
  const [demorou, setDemorou] = useState(false)
  const [filaIndisponivel, setFilaIndisponivel] = useState('')
  const espera = useRef<number | undefined>(undefined)
  const limiteAtingido = usados >= limite

  // Quando um formulário é substituído, o foco acompanha a etapa corrente.
  useEffect(() => {
    if (etapaAnteriorRef.current === passo) return
    etapaAnteriorRef.current = passo
    etapaAtualRef.current?.focus()
  }, [passo])

  // O cadastro substitui o formulário mesmo sem trocar a etapa numérica.
  // Restaurar a posição somente quando o controle anterior deixou de existir.
  useEffect(() => {
    if (aguardandoEmail && passo === 1 && document.activeElement === document.body)
      confirmacaoTituloRef.current?.focus()
  }, [aguardandoEmail, passo])

  useEffect(() => {
    if (passo !== 2 && passo !== 3) return
    let ativo = true
    void (async () => {
      try {
        const cota = await pb.send<{ limite: number; usadas: number }>(
          '/backend/v1/raio-x/cota',
          { method: 'GET', requestKey: null },
        )
        if (ativo) {
          setLimite(cota.limite)
          setUsados(cota.usadas)
        }
        return
      } catch {
        // Compatibilidade caso a rota ainda não esteja disponível; o gatilho
        // continua sendo a autoridade e não inicia job quando a cota falha.
      }
      try {
        const c = await pb
          .collection('config')
          .getFirstListItem('chave = "raio_x_gratuitos_por_conta"')
        const n = parseInt(String(c.valor), 10)
        if (ativo && !Number.isNaN(n) && n >= 0) setLimite(n)
      } catch {
        /* mantém o padrão */
      }
      try {
        const r = await pb.collection('raio_x').getList(1, 1)
        if (ativo) setUsados(r.totalItems)
      } catch {
        /* sem leitura: o backend continua barrando */
      }
    })()
    return () => {
      ativo = false
    }
  }, [passo])

  useEffect(
    () => () => {
      consultaAtual.current += 1
      window.clearInterval(timer.current)
      window.clearTimeout(espera.current)
    },
    [],
  )

  async function garantirAutor(nomeCompleto: string): Promise<string> {
    const uid = pb.authStore.record?.id as string
    try {
      const a = await pb.collection('autores').getFirstListItem(`usuario = "${uid}"`)
      return a.id
    } catch (err) {
      // Só a ausência do registro justifica criar o autor; falha de rede/consulta é um erro.
      if (!(err instanceof ClientResponseError) || err.status !== 404) throw err
      const a = await pb.collection('autores').create({ usuario: uid, nome_completo: nomeCompleto })
      return a.id
    }
  }

  async function conta(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setEnvioEmail('nao-solicitado')
    setEnviando(true)
    try {
      if (modoEntrar) {
        await pb.collection('users').authWithPassword(email, senha)
      } else {
        await pb.collection('users').create({
          email,
          password: senha,
          passwordConfirm: senha,
          name: nome,
          role: 'autor',
        })
        await pb.collection('users').authWithPassword(email, senha)
        await garantirAutor(nome)
        // O cadastro permanece criado se a solicitação de confirmação falhar.
        try {
          await pb.collection('users').requestVerification(email)
          setEnvioEmail('solicitado')
        } catch {
          setEnvioEmail('falhou')
          setErro('Não foi possível solicitar o e-mail de confirmação agora. Peça o reenvio.')
        }
      }
      if (!pb.authStore.record?.verified) {
        setAguardandoEmail(true)
        return
      }
      setPasso(2)
    } catch (err) {
      setErro(getErrorMessage(err))
    } finally {
      setEnviando(false)
    }
  }

  async function jaConfirmei() {
    setErro('')
    setEnviando(true)
    try {
      await pb.collection('users').authRefresh()
      if (pb.authStore.record?.verified) {
        setAguardandoEmail(false)
        setPasso(2)
      } else {
        setErro('Ainda não encontramos a confirmação. Abra o link recebido ou solicite o reenvio.')
      }
    } catch (err) {
      setErro(getErrorMessage(err))
    } finally {
      setEnviando(false)
    }
  }

  async function reenviar() {
    if (reenviando || enviando) return
    setErro('')
    setReenviando(true)
    setEnvioEmail('nao-solicitado')
    try {
      await pb
        .collection('users')
        .requestVerification((pb.authStore.record?.email as string) || email)
      setEnvioEmail('solicitado')
    } catch (err) {
      setEnvioEmail('falhou')
      setErro('Não foi possível solicitar o reenvio. ' + getErrorMessage(err))
    } finally {
      setReenviando(false)
    }
  }

  function obra(e: FormEvent) {
    e.preventDefault()
    setErro('')
    setPasso(3)
  }

  function acompanhar(id: string) {
    const consulta = ++consultaAtual.current
    let consultando = false
    setErroConsulta('')
    setDemorou(false)
    window.clearInterval(timer.current)
    window.clearTimeout(espera.current)
    const buscar = async () => {
      if (consultando || consulta !== consultaAtual.current) return
      consultando = true
      try {
        const r = await pb
          .collection('raio_x')
          .getFirstListItem(`obra = "${id}"`, { sort: '-created' })
        if (consulta !== consultaAtual.current) return
        const pronto = lerResultado(r.resultado)
        if (!pronto) {
          setErroConsulta(
            'Encontramos um registro, mas o resultado ainda não está disponível para leitura. Vamos consultar novamente.',
          )
          return
        }
        setErroConsulta('')
        setResultado(pronto)
        window.clearInterval(timer.current)
        window.clearTimeout(espera.current)
      } catch (err) {
        if (consulta !== consultaAtual.current) return
        if (err instanceof ClientResponseError && err.status === 404) {
          // A ausência de registro ainda não informa se a análise iniciou ou terminou.
          setErroConsulta('')
        } else {
          setErroConsulta(
            'Não foi possível consultar o resultado agora. A página tentará consultar novamente.',
          )
        }
      } finally {
        consultando = false
      }
    }
    timer.current = window.setInterval(buscar, 6000)
    espera.current = window.setTimeout(() => {
      if (consulta === consultaAtual.current) setDemorou(true)
    }, 5 * 60 * 1000)
    void buscar()
  }

  function sinalizarErroCampo(campo: 'arquivo' | 'aceite', mensagem: string) {
    setCampoComErro(campo)
    setErro(mensagem)
    ;(campo === 'arquivo' ? arquivoRef : aceiteRef).current?.focus()
  }

  function limparErroCampo(campo: 'arquivo' | 'aceite') {
    if (campoComErro === campo) {
      setCampoComErro(null)
      setErro('')
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (limiteAtingido)
      return setErro('O limite de Raio-X gratuitos foi alcançado. Fale com um editor.')
    if (!arquivo) return sinalizarErroCampo('arquivo', 'Escolha o arquivo do manuscrito.')
    if (arquivo.size === 0)
      return sinalizarErroCampo(
        'arquivo',
        'Este arquivo está vazio. Abra-o no seu computador, salve de novo e envie outra vez.',
      )
    if (arquivo.size > 25 * 1024 * 1024)
      return sinalizarErroCampo('arquivo', 'O arquivo passa de 25 MB. Envie uma versão menor.')
    if (!aceite)
      return sinalizarErroCampo('aceite', 'É preciso aceitar o uso do manuscrito para a análise.')
    setCampoComErro(null)
    setErro('')
    setEnviando(true)
    try {
      const nomeCompleto = (pb.authStore.record?.name as string) || nome || 'Autor'
      const autorId = await garantirAutor(nomeCompleto)
      const o = await pb
        .collection('obras')
        .create({ autor: autorId, titulo, genero, sinopse, estado: 'questionario' })
      await pb.collection('questionarios').create({
        obra: o.id,
        versao: '1',
        concluido: true,
        respostas: { objetivo, estagio, publico },
      })
      const fd = new FormData()
      fd.append('obra', o.id)
      fd.append('tipo', 'manuscrito')
      fd.append('arquivo', arquivo)
      await pb.collection('arquivos').create(fd)
      setObraId(o.id)
      setPasso(4)
      setFilaIndisponivel('')
      try {
        const cota = await pb.send<{ limite: number; usadas: number; situacao: string }>(
          '/backend/v1/raio-x/cota',
          { method: 'GET', query: { obra: o.id }, requestKey: null },
        )
        if (cota.situacao === 'limite' || cota.situacao === 'sem_job') {
          setFilaIndisponivel(
            cota.situacao === 'limite'
              ? 'Seu manuscrito foi recebido, mas o limite de Raio-X gratuitos foi alcançado.'
              : 'Seu manuscrito foi recebido, mas não foi possível confirmar a análise.',
          )
          return
        }
      } catch {
        /* Versão anterior do backend ou indisponibilidade temporária: acompanhar. */
      }
      acompanhar(o.id)
    } catch (err) {
      setErro(getErrorMessage(err))
    } finally {
      setEnviando(false)
    }
  }

  const etapas = ['Sua conta', 'Sua obra', 'Manuscrito', 'Raio-X']

  return (
    <section className="min-w-0 bg-background py-12 font-pop text-[#141414] [overflow-wrap:anywhere]">
      <div className="mx-auto max-w-2xl px-5">
        <Fita>Raio-X gratuito</Fita>
        <h1 className="mt-4 font-pop text-[38px] font-extrabold leading-[1.12] text-[#141414] [font-stretch:82%] md:text-5xl">
          Conte sobre a sua obra e envie o{' '}
          <Destaque cor={CORES.amarelo} giro={-2}>
            manuscrito
          </Destaque>
        </h1>
        <p className="mt-4 text-[17px] leading-relaxed text-muted-foreground">
          Receba uma análise prévia automatizada, sem custo: nota de prontidão, pontos fortes e
          ajustes. Depois, um editor da Editora <MarcaLivr /> pode aprofundar.
        </p>

        <ol className="mt-8 grid grid-cols-2 gap-2 font-pop text-[12px] sm:grid-cols-4 sm:text-[13px]">
          {etapas.map((r, i) => (
            <li
              key={r}
              aria-current={passo === i + 1 ? 'step' : undefined}
              ref={passo === i + 1 ? etapaAtualRef : undefined}
              tabIndex={passo === i + 1 ? -1 : undefined}
              className={`min-w-0 rounded-[4px] px-1.5 py-2 text-center leading-tight focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#141414] ${passo === i + 1 ? 'border-[3px] border-[#141414] bg-[#FFC727] font-extrabold text-[#141414] shadow-[3px_3px_0_#141414]' : passo > i + 1 ? 'border-[3px] border-[#141414] bg-[#1FA463] font-bold text-[#141414]' : 'border-[3px] border-dashed border-[#141414]/40 font-semibold text-muted-foreground'}`}
            >
              {i + 1}. {r}
            </li>
          ))}
        </ol>

        <p className="sr-only" role="status">
          Etapa {passo} de {etapas.length}: {etapas[passo - 1]}
          {aguardandoEmail && passo === 1 ? '. Confirme o seu e-mail.' : ''}
          {passo === 4 && resultado ? '. Resultado do Raio-X disponível abaixo.' : ''}
        </p>

        {erro && (
          <p
            id="raio-x-erro"
            role="alert"
            className="mt-6 rounded-[4px_16px_4px_16px] border-[3px] border-[#141414] bg-[#FFE3D9] px-4 py-3 font-pop text-[15px] font-semibold text-[#141414] shadow-[4px_4px_0_#E2491F]"
          >
            {erro}
          </p>
        )}

        {passo === 1 && aguardandoEmail && (
          <div className="mt-8 rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
            <h2 ref={confirmacaoTituloRef} tabIndex={-1} className="font-pop text-[26px] font-extrabold leading-tight text-[#141414] [font-stretch:88%]">
              Confirme o seu e-mail
            </h2>
            <p className="mt-2 text-[17px] leading-relaxed text-muted-foreground" role="status">
              {envioEmail === 'solicitado'
                ? 'A solicitação de confirmação foi aceita. Procure o link na caixa de entrada ou no spam.'
                : envioEmail === 'falhou'
                  ? 'Não conseguimos solicitar o e-mail agora. Use a opção de reenvio.'
                  : 'Se já recebeu um link, confirme o e-mail. Caso contrário, solicite o reenvio.'}
            </p>
            <p className="mt-2 text-base leading-relaxed text-muted-foreground">
              O Raio-X gratuito só é liberado com e-mail confirmado.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={jaConfirmei}
                disabled={enviando || reenviando}
                className="botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60"
              >
                {enviando ? 'Verificando…' : 'Já confirmei'}
                <Seta />
              </button>
              <button
                type="button"
                onClick={reenviar}
                disabled={enviando || reenviando}
                className="inline-flex min-h-[44px] items-center font-pop text-base font-bold text-[#141414] underline decoration-[#EC3D8A] decoration-[3px] underline-offset-[6px]"
              >
                {reenviando ? 'Solicitando reenvio…' : 'Reenviar o e-mail'}
              </button>
            </div>
          </div>
        )}

        {passo === 1 && !aguardandoEmail && (
          <form onSubmit={conta} className="mt-8 space-y-5">
            {!modoEntrar && (
              <Campo rotulo="Nome completo">
                <input
                  className={campo}
                  required
                  minLength={2}
                  autoComplete="name"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                />
              </Campo>
            )}
            <Campo rotulo="E-mail">
              <input
                className={campo}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Senha" ajuda={modoEntrar ? undefined : 'Mínimo de 8 caracteres.'}>
              <input
                className={campo}
                type="password"
                required
                minLength={8}
                autoComplete={modoEntrar ? 'current-password' : 'new-password'}
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
              />
            </Campo>
            <button
              type="submit"
              disabled={enviando}
              className="botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60"
            >
              {enviando ? 'Aguarde…' : modoEntrar ? 'Entrar' : 'Criar conta e continuar'}
              <Seta />
            </button>
            <button
              type="button"
              onClick={() => setModoEntrar(!modoEntrar)}
              className="ml-5 inline-flex min-h-[44px] items-center font-pop text-base font-bold text-[#141414] underline decoration-[#EC3D8A] decoration-[3px] underline-offset-[6px]"
            >
              {modoEntrar ? 'Ainda não tenho conta' : 'Já tenho conta'}
            </button>
            {modoEntrar && <div><Link to="/recuperar-senha" className="inline-flex min-h-[44px] items-center font-bold underline decoration-[#EC3D8A] decoration-[3px] underline-offset-[6px]">Esqueci minha senha</Link></div>}
          </form>
        )}

        {(passo === 2 || passo === 3) && limiteAtingido && (
          <div className="mt-8 rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
            <h2 className="font-pop text-[26px] font-extrabold leading-tight text-[#141414] [font-stretch:88%]">
              Você já usou seus {limite} Raio-X gratuitos
            </h2>
            <p className="mt-2 text-[17px] leading-relaxed text-muted-foreground">
              Para continuar, fale com um editor da Editora <MarcaLivr />: ele indica o melhor
              próximo passo para a sua obra.
            </p>
            <FalarComEditor>
              <button
                type="button"
                className="mt-5 botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60"
              >
                Falar com um editor
                <Seta />
              </button>
            </FalarComEditor>
          </div>
        )}

        {passo === 2 && !limiteAtingido && (
          <form onSubmit={obra} className="mt-8 space-y-5">
            <Campo rotulo="Título da obra (provisório, se for o caso)">
              <input
                className={campo}
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
              />
            </Campo>
            <Campo rotulo="Gênero">
              <select className={campo} value={genero} onChange={(e) => setGenero(e.target.value)}>
                {GENEROS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Sobre o que é a obra?" ajuda="Duas ou três frases bastam.">
              <textarea
                className={campo}
                rows={4}
                maxLength={4000}
                value={sinopse}
                onChange={(e) => setSinopse(e.target.value)}
              />
            </Campo>
            <Campo rotulo="O que você quer com o Raio-X?">
              <select
                className={campo}
                value={objetivo}
                onChange={(e) => setObjetivo(e.target.value)}
              >
                {OBJETIVOS.map((g) => (
                  <option key={g} value={g}>
                    {g === OBJETIVOS[0] ? 'Publicar com a Editora Livr' : g}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Em que ponto está o texto?">
              <select
                className={campo}
                value={estagio}
                onChange={(e) => setEstagio(e.target.value)}
              >
                {ESTAGIOS.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </Campo>
            <Campo rotulo="Quem você imagina como leitor?">
              <input
                className={campo}
                value={publico}
                onChange={(e) => setPublico(e.target.value)}
              />
            </Campo>
            <button
              type="submit"
              className="botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60"
            >
              Continuar
              <Seta />
            </button>
          </form>
        )}

        {passo === 3 && !limiteAtingido && (
          <form onSubmit={enviar} className="mt-8 space-y-5">
            <Campo
              rotulo="Manuscrito"
              ajuda={`PDF, Word (.doc, .docx), RTF, TXT ou EPUB, até 25 MB. O Raio-X gratuito analisa um trecho inicial do texto, mesmo que o arquivo seja maior. O limite padrão é de ${LIMITE_TEXTO_PADRAO} caracteres, equivalente a cerca de ${LAUDAS_PADRAO} laudas de 1.800 caracteres com espaços. O parecer editorial lê a obra inteira.`}
            >
              <input
                className={campo}
                ref={arquivoRef}
                type="file"
                aria-invalid={campoComErro === 'arquivo' || undefined}
                aria-describedby={campoComErro === 'arquivo' ? 'raio-x-erro' : undefined}
                accept=".pdf,.doc,.docx,.rtf,.txt,.epub"
                onChange={(e) => {
                  setArquivo(e.target.files?.[0] ?? null)
                  limparErroCampo('arquivo')
                }}
              />
            </Campo>
            <label className="flex items-start gap-3 font-pop text-[15px] leading-snug text-[#141414]">
              <input
                ref={aceiteRef}
                type="checkbox"
                className="mt-0.5 h-5 w-5 flex-none accent-[#141414]"
                checked={aceite}
                aria-invalid={campoComErro === 'aceite' || undefined}
                aria-describedby={campoComErro === 'aceite' ? 'raio-x-erro' : undefined}
                onChange={(e) => {
                  setAceite(e.target.checked)
                  limparErroCampo('aceite')
                }}
              />
              <span>
                Autorizo o uso do manuscrito para gerar a análise prévia. A obra não será publicada
                por este envio; um trecho poderá ser processado com apoio de serviços de
                inteligência artificial.
              </span>
            </label>
            <button
              type="submit"
              disabled={enviando}
              className="botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60"
            >
              {enviando ? 'Enviando…' : 'Enviar e gerar o Raio-X'}
              <Seta />
            </button>
            <button
              type="button"
              onClick={() => {
                setCampoComErro(null)
                setErro('')
                setPasso(2)
              }}
              className="ml-5 inline-flex min-h-[44px] items-center font-pop text-base font-bold text-[#141414] underline decoration-[#EC3D8A] decoration-[3px] underline-offset-[6px]"
            >
              Voltar
            </button>
          </form>
        )}

        {passo === 4 && (
          <div className="mt-8" data-obra={obraId}>
            {!resultado ? (
              <div className="rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
                <h2 className="font-pop text-[26px] font-extrabold leading-tight text-[#141414] [font-stretch:88%]">
                  Recebemos a sua obra
                </h2>
                <p className="mt-2 text-[17px] leading-relaxed text-muted-foreground">
                  {filaIndisponivel ||
                    'Ainda não encontramos o resultado do Raio-X. Esta página continuará consultando automaticamente.'}
                </p>
                {erroConsulta && (
                  <p role="alert" className="mt-3 text-base font-semibold text-[#141414]">
                    {erroConsulta}
                  </p>
                )}
                {(demorou || filaIndisponivel) && (
                  <div className="mt-4">
                    <p className="text-base leading-relaxed text-muted-foreground">
                      {filaIndisponivel
                        ? 'Consulte a obra em “Minha Área” ou fale com um editor. Não é preciso reenviar o manuscrito.'
                        : 'O resultado ainda não apareceu. Se precisar, fale com um editor.'}
                    </p>
                    <FalarComEditor>
                      <button
                        type="button"
                        className="mt-3 inline-flex min-h-[44px] items-center font-pop text-base font-bold text-[#141414] underline decoration-[#EC3D8A] decoration-[3px] underline-offset-[6px]"
                      >
                        Falar com um editor
                      </button>
                    </FalarComEditor>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5 rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
                <p className="font-pop text-xs font-semibold uppercase tracking-widest text-terracota">
                  Análise prévia automatizada
                </p>
                <h2 className="font-pop text-[26px] font-extrabold leading-tight text-[#141414] [font-stretch:88%] [overflow-wrap:anywhere]">
                  Raio-X de “{titulo}”
                </h2>
                {resultado.nota !== undefined && (
                  <p className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[4px_18px_4px_18px] border-[3px] border-[#141414] bg-[#FFC727] px-4 py-2 font-pop text-base font-bold shadow-[4px_4px_0_#141414]">
                    Nota de prontidão:{' '}
                    <strong className="text-3xl font-extrabold">{String(resultado.nota)}</strong>
                    <span className="text-base font-bold">/10</span>
                    <LeituraNota nota={resultado.nota} />
                  </p>
                )}
                {resultado.resumo && <p className="text-lg leading-relaxed">{resultado.resumo}</p>}
                {!!resultado.pontos_fortes?.length && (
                  <div>
                    <h3 className="font-pop text-xl font-extrabold text-[#141414]">
                      Pontos fortes
                    </h3>
                    <ul className="mt-1 list-disc pl-5 text-[17px] leading-relaxed">
                      {resultado.pontos_fortes.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {!!resultado.ajustes?.length && (
                  <div>
                    <h3 className="font-pop text-xl font-extrabold text-[#141414]">
                      Ajustes sugeridos
                    </h3>
                    <ul className="mt-1 list-disc pl-5 text-[17px] leading-relaxed">
                      {resultado.ajustes.map((p) => (
                        <li key={p}>{p}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {resultado.antes_depois?.antes && resultado.antes_depois?.depois && (
                  <div>
                    <h3 className="font-pop text-xl font-extrabold text-[#141414]">
                      Um parágrafo seu, com um ajuste de editor
                    </h3>
                    <div className="mt-2 grid gap-3 md:grid-cols-2">
                      <div className="rounded-[4px_20px_4px_20px] border-[3px] border-[#141414] bg-[#FFF6E5] p-4">
                        <p className="font-pop text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Antes
                        </p>
                        <p className="mt-1 text-[17px] leading-relaxed">
                          {resultado.antes_depois.antes}
                        </p>
                      </div>
                      <div className="rounded-[4px_20px_4px_20px] border-[3px] border-[#141414] bg-[#FFE08A] p-4 shadow-[4px_4px_0_#141414]">
                        <p className="font-pop text-xs font-semibold uppercase tracking-wider text-[#141414]">
                          Depois
                        </p>
                        <p className="mt-1 text-[17px] leading-relaxed">
                          {resultado.antes_depois.depois}
                        </p>
                      </div>
                    </div>
                    {resultado.antes_depois.motivo && (
                      <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
                        {resultado.antes_depois.motivo}
                      </p>
                    )}
                  </div>
                )}
                {resultado.proximo_passo && (
                  <div className="rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-[#FFE08A] p-5 shadow-[5px_5px_0_#EC3D8A]">
                    <h3 className="font-pop text-xl font-extrabold text-[#141414]">E agora?</h3>
                    <p className="mt-1 text-[17px] leading-relaxed">{resultado.proximo_passo}</p>
                    <FalarComEditor>
                      <button
                        type="button"
                        className="mt-3 botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60"
                      >
                        Falar com um editor
                        <Seta />
                      </button>
                    </FalarComEditor>
                  </div>
                )}
                <OrcamentoComercial key={obraId} obraId={obraId} />
                <BotaoBaixarRaioX titulo={titulo} resultado={resultado} />
                <p className="font-pop text-xs text-muted-foreground">
                  Este diagnóstico é prévio e automatizado, feito sobre um trecho inicial do
                  manuscrito. O parecer de um editor da Editora <MarcaLivr />{' '}
                  lê a obra inteira e é a etapa seguinte.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
