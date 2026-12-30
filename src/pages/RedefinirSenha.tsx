import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { useTokenAcesso } from '@/lib/tokenAcesso'
import { CORES, Destaque, Fita, Seta } from '@/components/pop'
import { botaoRecuperacao, campoRecuperacao } from './RecuperarSenha'
import { ClientResponseError } from 'pocketbase'

type Estado = 'formulario' | 'concluido' | 'link-invalido'

export default function RedefinirSenha() {
  const [token, setToken] = useTokenAcesso('redefinicao')
  const [senha, setSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [estado, setEstado] = useState<Estado>('formulario')
  const trava = useRef(false)
  const tituloResultado = useRef<HTMLHeadingElement>(null)

  async function redefinir(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!token || trava.current) return
    setErro('')
    if (senha.length < 8 || new TextEncoder().encode(senha).length > 72) {
      setErro('Use uma senha com pelo menos 8 caracteres e no máximo 72 bytes.')
      return
    }
    if (senha !== confirmacao) {
      setErro('As duas senhas precisam ser iguais.')
      return
    }
    trava.current = true
    setEnviando(true)
    try {
      await pb.collection('users').confirmPasswordReset(token, senha, confirmacao)
      // Native PB changes the token key; discard the current browser session.
      try { pb.authStore.clear() } catch { /* Server already invalidated prior tokens; storage may be blocked. */ }
      setEstado('concluido')
      setToken('')
      requestAnimationFrame(() => tituloResultado.current?.focus())
    } catch (err) {
      if (err instanceof ClientResponseError && [400, 401, 403, 404].includes(err.status)) {
        setEstado('link-invalido')
        setToken('')
        requestAnimationFrame(() => tituloResultado.current?.focus())
      } else {
        setErro('Não foi possível redefinir sua senha agora. Verifique a conexão e tente novamente.')
      }
    } finally {
      setSenha('')
      setConfirmacao('')
      setEnviando(false)
      trava.current = false
    }
  }

  const invalido = estado === 'link-invalido' || (!token && estado !== 'concluido')

  return (
    <section className="bg-background py-12 font-pop text-[#141414]">
      <div className="mx-auto max-w-xl px-5">
        <Fita>Minha Área</Fita>
        <h1 className="mt-4 text-[38px] font-extrabold leading-tight md:text-5xl">
          Criar <Destaque cor={CORES.amarelo} giro={-2}>nova senha</Destaque>
        </h1>
        {estado === 'concluido' ? (
          <div className="mt-8 space-y-4 rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
            <h2 ref={tituloResultado} tabIndex={-1} className="text-2xl font-extrabold">Senha redefinida</h2>
            <p role="status" className="text-[17px] leading-relaxed">Sua senha foi alterada. Entre novamente para acessar sua conta.</p>
            <Link className={botaoRecuperacao} to="/minha-area">Ir para Minha Área<Seta /></Link>
          </div>
        ) : invalido ? (
          <div className="mt-8 space-y-4 rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
            <h2 ref={tituloResultado} tabIndex={-1} className="text-2xl font-extrabold">Link inválido ou expirado</h2>
            <p role="alert" className="text-[17px] leading-relaxed">O link não pôde ser aceito. Solicite uma nova mensagem de recuperação de senha.</p>
            <Link className={botaoRecuperacao} to="/recuperar-senha">Solicitar novo link<Seta /></Link>
          </div>
        ) : (
          <form onSubmit={redefinir} className="mt-8 space-y-5 rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
            <p id="nova-senha-ajuda" className="text-[17px] leading-relaxed">Crie uma senha de pelo menos 8 caracteres, que você não use em outros serviços.</p>
            {erro && <p id="nova-senha-erro" role="alert" className="rounded-md border-2 border-[#141414] bg-[#FFE3D9] p-3 font-semibold">{erro}</p>}
            <label className="block" htmlFor="nova-senha">
              <span className="mb-1.5 block text-[15px] font-bold">Nova senha</span>
              <input id="nova-senha" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={senha} onChange={e => { setSenha(e.target.value); setErro('') }} aria-describedby={erro ? 'nova-senha-ajuda nova-senha-erro' : 'nova-senha-ajuda'} className={campoRecuperacao} />
            </label>
            <label className="block" htmlFor="nova-senha-confirmacao">
              <span className="mb-1.5 block text-[15px] font-bold">Confirmar nova senha</span>
              <input id="nova-senha-confirmacao" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={confirmacao} onChange={e => { setConfirmacao(e.target.value); setErro('') }} aria-describedby={erro ? 'nova-senha-erro' : undefined} className={campoRecuperacao} />
            </label>
            <button type="submit" disabled={enviando} className={botaoRecuperacao}>{enviando ? 'Redefinindo…' : 'Salvar nova senha'}<Seta /></button>
          </form>
        )}
      </div>
    </section>
  )
}
