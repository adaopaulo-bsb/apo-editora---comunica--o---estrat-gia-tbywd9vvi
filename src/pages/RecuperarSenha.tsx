import { useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import pb from '@/lib/pocketbase/client'
import { CORES, Destaque, Fita, Seta } from '@/components/pop'

export const campoRecuperacao = 'w-full rounded-[4px_14px_4px_14px] border-[3px] border-[#141414] bg-white px-3 py-3 text-[17px] text-[#141414] focus:outline focus:outline-2 focus:outline-offset-2 focus:outline-[#141414] focus:shadow-[4px_4px_0_#141414]'
export const botaoRecuperacao = 'botao-pop inline-flex min-h-[56px] max-w-full items-center gap-3 rounded-[6px_28px_6px_28px] border-[3px] border-[#141414] bg-[#FFC727] px-6 font-pop text-lg font-extrabold text-[#141414] shadow-[6px_6px_0_#141414] disabled:opacity-60'

export default function RecuperarSenha() {
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [solicitado, setSolicitado] = useState(false)
  const trava = useRef(false)
  const resposta = useRef<HTMLHeadingElement>(null)

  async function solicitar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (trava.current) return
    trava.current = true
    setEnviando(true)
    try {
      await pb.collection('users').requestPasswordReset(email.trim())
    } catch {
      // Do not reveal whether an account/transport exists, even on provider failure.
      // PocketBase remains responsible for generating/validating the native credential.
    } finally {
      setEmail('')
      setSolicitado(true)
      setEnviando(false)
      trava.current = false
      requestAnimationFrame(() => resposta.current?.focus())
    }
  }

  return (
    <section className="bg-background py-12 font-pop text-[#141414]">
      <div className="mx-auto max-w-xl px-5">
        <Fita>Minha Área</Fita>
        <h1 className="mt-4 text-[38px] font-extrabold leading-tight md:text-5xl">
          Recuperar <Destaque cor={CORES.amarelo} giro={-2}>senha</Destaque>
        </h1>
        {solicitado ? (
          <div className="mt-8 space-y-4 rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
            <h2 tabIndex={-1} ref={resposta} className="text-2xl font-extrabold">Confira sua caixa de entrada</h2>
            <p role="status" className="text-[17px] leading-relaxed">
              Se o endereço estiver cadastrado e o serviço de e-mail estiver disponível, você receberá um link para criar uma nova senha. Confira também a pasta de spam. Se não receber a mensagem, aguarde alguns minutos e tente novamente.
            </p>
            <button type="button" className="min-h-[44px] text-base font-bold underline underline-offset-4" onClick={() => setSolicitado(false)}>Solicitar novamente</button>
          </div>
        ) : (
          <>
            <p className="mt-4 text-[17px] leading-relaxed">Informe o e-mail que você usa na sua conta. Enviaremos um link seguro para redefinir sua senha, se o endereço estiver cadastrado.</p>
            <form onSubmit={solicitar} className="mt-8 space-y-5 rounded-[4px_32px_4px_32px] border-[3px] border-[#141414] bg-white p-6 shadow-[6px_6px_0_#1E9BD7]">
              <label className="block" htmlFor="recuperacao-email">
                <span className="mb-1.5 block text-[15px] font-bold">E-mail</span>
                <input id="recuperacao-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} className={campoRecuperacao} />
              </label>
              <button type="submit" disabled={enviando} className={botaoRecuperacao}>{enviando ? 'Solicitando…' : 'Solicitar link'}<Seta /></button>
            </form>
          </>
        )}
        <Link to="/minha-area" className="mt-7 inline-flex min-h-[44px] items-center text-base font-bold underline decoration-[#EC3D8A] decoration-[3px] underline-offset-[6px]">Voltar para Minha Área</Link>
      </div>
    </section>
  )
}
