import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import FalarComEditor from '@/components/FalarComEditor'

interface Obra {
  id: string
  titulo: string
  genero?: string
  estado?: string
  created: string
}

interface Resultado {
  resumo?: string
  nota?: number | string
  pontos_fortes?: string[]
  ajustes?: string[]
  proximo_passo?: string
  antes_depois?: { antes?: string; depois?: string; motivo?: string }
}

interface RaioXRegistro {
  id: string
  obra: string
  created: string
  resultado?: Resultado
}

interface Pedido {
  id: string
  obra: string
  estado?: string
  created: string
}

const ESTADOS: Record<string, string> = {
  rascunho: 'Rascunho',
  questionario: 'Manuscrito enviado',
  raio_x: 'Raio-X pronto',
  parecer: 'Parecer',
  preparacao: 'Preparação do texto',
  projeto_grafico: 'Projeto gráfico',
  producao: 'Produção',
  posicionamento: 'Publicação e lançamento',
  concluida: 'Concluída',
}

const ESTADOS_PEDIDO: Record<string, string> = {
  orcado: 'Orçado',
  aprovado: 'Aprovado',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
}

const data = (iso: string) => new Date(iso).toLocaleDateString('pt-BR')

function RaioXBloco({ rx }: { rx: RaioXRegistro }) {
  const r = rx.resultado ?? {}
  return (
    <div className="mt-3 space-y-4 rounded-md border border-border bg-background p-4">
      <p className="font-sans text-xs font-semibold uppercase tracking-wider text-terracota">
        Raio-X de {data(rx.created)} · análise automática prévia
      </p>
      {r.nota !== undefined && (
        <p className="font-sans text-sm">
          Nota de prontidão: <strong className="text-lg">{String(r.nota)}</strong>
        </p>
      )}
      {r.resumo && <p className="font-serif text-lg">{r.resumo}</p>}
      {!!r.pontos_fortes?.length && (
        <div>
          <h4 className="font-display text-base">Pontos fortes</h4>
          <ul className="mt-1 list-disc pl-5 font-serif">
            {r.pontos_fortes.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {!!r.ajustes?.length && (
        <div>
          <h4 className="font-display text-base">Ajustes sugeridos</h4>
          <ul className="mt-1 list-disc pl-5 font-serif">
            {r.ajustes.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      {r.antes_depois?.antes && r.antes_depois?.depois && (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-border bg-card p-3">
            <p className="font-sans text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Antes
            </p>
            <p className="mt-1 font-serif">{r.antes_depois.antes}</p>
          </div>
          <div className="rounded-md border border-primary/40 bg-card p-3">
            <p className="font-sans text-xs font-semibold uppercase tracking-wider text-terracota">
              Depois
            </p>
            <p className="mt-1 font-serif">{r.antes_depois.depois}</p>
          </div>
          {r.antes_depois.motivo && (
            <p className="font-serif text-sm text-foreground/80 md:col-span-2">
              {r.antes_depois.motivo}
            </p>
          )}
        </div>
      )}
      {r.proximo_passo && (
        <p className="font-serif">
          <strong>E agora? </strong>
          {r.proximo_passo}
        </p>
      )}
    </div>
  )
}

export default function MinhaArea() {
  const logado = pb.authStore.isValid
  const [obras, setObras] = useState<Obra[]>([])
  const [raios, setRaios] = useState<RaioXRegistro[]>([])
  const [pedidos, setPedidos] = useState<Pedido[]>([])
  const [aberto, setAberto] = useState<string>('')
  const [carregando, setCarregando] = useState(logado)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!logado) return
    void (async () => {
      try {
        const [o, r, p] = await Promise.all([
          pb.collection('obras').getFullList<Obra>({ sort: '-created' }),
          pb.collection('raio_x').getFullList<RaioXRegistro>({ sort: '-created' }),
          pb.collection('pedidos').getFullList<Pedido>({ sort: '-created' }),
        ])
        setObras(o)
        setRaios(r)
        setPedidos(p)
      } catch (err) {
        setErro(getErrorMessage(err))
      } finally {
        setCarregando(false)
      }
    })()
  }, [logado])

  function sair() {
    pb.authStore.clear()
    window.location.href = '/'
  }

  if (!logado) {
    return (
      <section className="bg-background py-14">
        <div className="mx-auto max-w-2xl px-5">
          <h1 className="font-display text-3xl">Minha área</h1>
          <p className="mt-3 font-serif text-lg text-foreground/80">
            Entre na sua conta para ver as suas obras e os seus Raio-X.
          </p>
          <Link
            to="/raio-x"
            className="mt-6 inline-block rounded-md bg-primary px-6 py-3 font-sans font-medium text-primary-foreground"
          >
            Entrar ou criar conta
          </Link>
        </div>
      </section>
    )
  }

  const nome = (pb.authStore.record?.name as string) || ''

  return (
    <section className="bg-background py-14">
      <div className="mx-auto max-w-3xl px-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="font-sans text-xs font-semibold uppercase tracking-widest text-terracota">
              Minha área
            </p>
            <h1 className="mt-2 font-display text-3xl md:text-4xl">
              {nome ? `Olá, ${nome}` : 'Minhas obras'}
            </h1>
          </div>
          <button type="button" onClick={sair} className="font-sans text-sm text-primary underline">
            Sair
          </button>
        </div>

        {erro && (
          <p
            role="alert"
            className="mt-6 rounded-md border border-terracota/40 bg-card px-4 py-3 font-sans text-sm text-terracota"
          >
            {erro}
          </p>
        )}
        {carregando && <p className="mt-8 font-serif text-lg">Carregando…</p>}

        {!carregando && obras.length === 0 && !erro && (
          <div className="mt-8 rounded-lg border border-border bg-card p-6">
            <p className="font-serif text-lg">Você ainda não enviou nenhuma obra.</p>
            <Link
              to="/raio-x"
              className="mt-4 inline-block rounded-md bg-primary px-6 py-3 font-sans font-medium text-primary-foreground"
            >
              Fazer o Raio-X gratuito
            </Link>
          </div>
        )}

        <ul className="mt-8 space-y-5">
          {obras.map((o) => {
            const rxObra = raios.filter((r) => r.obra === o.id)
            const pedidosObra = pedidos.filter((p) => p.obra === o.id)
            const ultimo = rxObra[0]
            return (
              <li key={o.id} className="rounded-lg border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-semibold">{o.titulo}</h2>
                    <p className="font-sans text-xs text-muted-foreground">
                      {o.genero ? `${o.genero} · ` : ''}enviada em {data(o.created)}
                    </p>
                  </div>
                  <span className="rounded-full bg-secondary px-3 py-1 font-sans text-xs font-medium">
                    {ESTADOS[o.estado ?? ''] ?? 'Em andamento'}
                  </span>
                </div>

                {ultimo ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setAberto(aberto === o.id ? '' : o.id)}
                      className="mt-3 font-sans text-sm font-semibold text-terracota underline underline-offset-4"
                    >
                      {aberto === o.id ? 'Ocultar o Raio-X' : 'Ver o Raio-X'}
                    </button>
                    {aberto === o.id && <RaioXBloco rx={ultimo} />}
                  </>
                ) : (
                  <p className="mt-3 font-serif text-base text-foreground/80">
                    O Raio-X desta obra ainda está sendo preparado.
                  </p>
                )}

                {pedidosObra.length > 0 && (
                  <ul className="mt-3 font-sans text-sm text-foreground/80">
                    {pedidosObra.map((p) => (
                      <li key={p.id}>
                        Pedido de {data(p.created)}:{' '}
                        {ESTADOS_PEDIDO[p.estado ?? ''] ?? 'Em análise'}
                      </li>
                    ))}
                  </ul>
                )}

                <FalarComEditor>
                  <button
                    type="button"
                    className="mt-4 rounded-md border border-primary px-5 py-2.5 font-sans text-sm font-medium text-primary"
                  >
                    Pedir um parecer editorial
                  </button>
                </FalarComEditor>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
