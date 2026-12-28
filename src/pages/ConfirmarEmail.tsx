/* Página que recebe o link do e-mail de confirmação e confirma o cadastro do autor */
import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { ClientResponseError } from 'pocketbase'
import { CORES, Destaque, LivroVoando, Seta, classeBotaoLivro } from '@/components/pop'

type Estado = 'confirmando' | 'ok' | 'ok-sessao-pendente' | 'erro-link' | 'erro-conexao' | 'erro'

/* O link do e-mail enviado em produção tem a forma /verify-email?token=CÓDIGO.
   Também são aceitos /verificar/CÓDIGO e o link padrão /_/#/auth/confirm-verification/CÓDIGO */
function lerCodigo(parametro?: string | null): string {
  try {
    const achado = window.location.hash.match(/confirm-verification\/([^/?#]+)/)
    const codigo = parametro ?? (achado ? decodeURIComponent(achado[1]) : '')
    // O token de confirmação é opaco, mas um link vazio ou mal codificado não deve ir à API.
    if (!codigo || /[\s\uFFFD%/?#]/.test(codigo)) return ''
    return codigo
  } catch {
    return ''
  }
}

async function verificarCodigo(codigo: string): Promise<Estado> {
  try {
    await pb.collection('users').confirmVerification(codigo)
  } catch (err) {
    if (err instanceof ClientResponseError) {
      if (err.status === 0) return 'erro-conexao'
      if ([400, 404].includes(err.status)) return 'erro-link'
    }
    return 'erro'
  }
  // A confirmação do link e a atualização da sessão são operações distintas.
  if (pb.authStore.isValid) {
    try {
      await pb.collection('users').authRefresh()
      if (!pb.authStore.record?.verified) return 'ok-sessao-pendente'
    } catch {
      return 'ok-sessao-pendente'
    }
  }
  return 'ok'
}

const ConfirmarEmail = () => {
  const { token: tokenRota } = useParams()
  const [busca] = useSearchParams()
  const token = tokenRota || busca.get('token')
  const [estado, setEstado] = useState<Estado>('confirmando')
  const ultimaConsulta = useRef<{ codigo: string; resposta: Promise<Estado> } | null>(null)
  const codigo = lerCodigo(token)
  const confirmado = estado === 'ok' || estado === 'ok-sessao-pendente'

  useEffect(() => {
    if (!codigo) {
      setEstado('erro-link')
      return
    }
    setEstado('confirmando')
    // Reutiliza a mesma chamada na remontagem do efeito; permite um novo link na mesma página.
    if (ultimaConsulta.current?.codigo !== codigo) {
      ultimaConsulta.current = { codigo, resposta: verificarCodigo(codigo) }
    }
    let ativo = true
    void ultimaConsulta.current.resposta.then((resposta) => {
      if (ativo) setEstado(resposta)
    })
    return () => {
      ativo = false
    }
  }, [codigo])

  return (
    <section className="flex min-h-[70vh] items-center justify-center bg-background px-5 py-16 font-pop text-[#141414]">
      <div className="relative flex max-w-md flex-col items-start gap-5">
        <p className="sr-only" role="status">
          {estado === 'confirmando'
            ? 'Confirmando o seu e-mail.'
            : confirmado
              ? 'E-mail confirmado.'
              : 'Não foi possível confirmar o e-mail.'}
        </p>
        <LivroVoando
          esquerda={CORES.rosa}
          direita={CORES.ceu}
          className="absolute -top-16 right-0 w-20"
        />
        {estado === 'confirmando' && (
          <h1 className="text-[32px] font-extrabold leading-tight [font-stretch:85%]">
            Confirmando o seu e-mail…
          </h1>
        )}
        {confirmado && (
          <>
            <h1 className="text-[32px] font-extrabold leading-tight [font-stretch:85%]">
              <Destaque cor={CORES.amarelo} giro={-2}>
                E-mail confirmado
              </Destaque>
            </h1>
            <p className="text-[17px] leading-relaxed text-muted-foreground">
              {estado === 'ok-sessao-pendente'
                ? 'O e-mail do link foi confirmado, mas não conseguimos atualizar a sessão neste aparelho. Volte ao Raio-X e entre novamente ou toque em “Já confirmei”.'
                : 'O e-mail do link foi confirmado. Se você começou o Raio-X em outro aparelho, volte a ele e toque em “Já confirmei”. Se preferir, continue por aqui.'}
            </p>
            <Link to="/raio-x" className={classeBotaoLivro()}>
              <span className="flex flex-1 items-center justify-between gap-3 pl-5 pr-4">
                Continuar para o Raio-X
                <Seta />
              </span>
            </Link>
          </>
        )}
        {estado.startsWith('erro') && (
          <>
            <h1 className="text-[32px] font-extrabold leading-tight [font-stretch:85%]">
              Não foi possível confirmar
            </h1>
            <p className="text-[17px] leading-relaxed text-muted-foreground">
              {estado === 'erro-link'
                ? 'O link está incompleto, inválido ou não pôde ser aceito. Entre no Raio-X e peça o reenvio.'
                : estado === 'erro-conexao'
                  ? 'Não foi possível verificar o link por falta de conexão. Confira a internet e tente abrir o link novamente.'
                  : 'Não conseguimos consultar a confirmação agora. Tente abrir o link novamente mais tarde. Se necessário, solicite o reenvio no Raio-X.'}
            </p>
            <Link to="/raio-x" className={classeBotaoLivro()}>
              <span className="flex flex-1 items-center justify-between gap-3 pl-5 pr-4">
                Ir para o Raio-X
                <Seta />
              </span>
            </Link>
          </>
        )}
      </div>
    </section>
  )
}

export default ConfirmarEmail
