import { MarcaLivr } from '@/components/MarcaLivr'
import { Link, Outlet } from 'react-router-dom'
import { armazenamentoAuthDisponivel } from '@/lib/pocketbase/client'

/** As páginas públicas continuam disponíveis; não abrir fluxo de conta sem armazenamento. */
export default function ContaComStorage() {
  if (armazenamentoAuthDisponivel) return <Outlet />
  return (
    <section className="mx-auto max-w-2xl px-5 py-12" aria-labelledby="conta-storage-titulo">
      <h1 id="conta-storage-titulo" className="text-3xl font-extrabold leading-tight">
        Área de conta temporariamente indisponível
      </h1>
      <p className="mt-4 leading-relaxed">
        O navegador bloqueou o armazenamento local necessário para entrar na conta. As páginas
        públicas da Editora <MarcaLivr /> continuam disponíveis. Não é possível entrar, criar conta,
        confirmar cadastro ou usar a área privada enquanto esse armazenamento estiver indisponível.
      </p>
      <p className="mt-4 leading-relaxed">
        Para continuar, permita o armazenamento local para este site nas configurações do navegador
        e recarregue a página. Nenhuma nova sessão será criada enquanto o armazenamento estiver
        bloqueado.
      </p>
      <p className="mt-4 leading-relaxed">
        Se havia uma sessão anterior, ela pode continuar válida quando o armazenamento voltar. Para
        encerrá-la, use a opção Sair em Minha Área após reativar o armazenamento.
      </p>
      <div className="mt-6 flex flex-col items-start gap-4">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-[44px] max-w-full items-center rounded-md border-2 border-current px-4 py-2 font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Recarregar após permitir armazenamento
        </button>
        <Link
          to="/"
          className="inline-flex min-h-[44px] items-center font-bold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Voltar à página inicial
        </Link>
        <Link
          to="/acessibilidade"
          className="inline-flex min-h-[44px] items-center font-bold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Acessibilidade e relato de barreiras
        </Link>
      </div>
    </section>
  )
}
