/* Layout: cabeçalho e rodapé do site público da APO Editora */
import { Link, Outlet } from 'react-router-dom'
import Orcamento from '@/components/Orcamento'

const links = [
  { href: '/#como-funciona', rotulo: 'Como funciona' },
  { href: '/#equipe', rotulo: 'Equipe' },
  { href: '/#obras', rotulo: 'Obras' },
  { href: '/#raio-x', rotulo: 'Contato' },
  { href: '/minha-area', rotulo: 'Minha área' },
]

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4 sm:gap-4 sm:px-6 sm:py-5">
          <Link to="/" className="flex items-end gap-3" aria-label="APO Editora, página inicial">
            <img src="/logo/apo-marca.png" alt="APO" className="h-9 w-auto" />
            <span className="pb-0.5 font-display text-xl font-semibold tracking-wide">Editora</span>
          </Link>
          <nav
            aria-label="Principal"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 font-sans sm:gap-6 text-sm font-medium text-muted-foreground"
          >
            {links.map((l) => (
              <a key={l.href} href={l.href} className="hover:text-foreground">
                {l.rotulo}
              </a>
            ))}
            <Orcamento>
              <button type="button" className="hover:text-foreground">
                Orçamento
              </button>
            </Orcamento>
            <a
              href="/raio-x"
              className="rounded bg-primary px-4 py-2 sm:px-5 sm:py-2.5 text-primary-foreground hover:opacity-90"
            >
              Raio-X gratuito
            </a>
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="bg-[hsl(150_31%_18%)] text-[hsl(39_43%_93%)]">
        <div className="mx-auto max-w-6xl px-6 py-10 font-sans text-sm">
          <img
            src="/logo/apo-completo-claro.png"
            alt="APO Comunicação & Estratégia"
            className="h-16 w-auto"
          />
          <p className="mt-3 font-display text-lg font-semibold">Editora</p>
          <p className="mt-2 max-w-xl font-serif text-base opacity-80">
            Uma iniciativa da APO Comunicação &amp; Estratégia. Cada obra é conduzida por um editor,
            com apoio de inteligência artificial em etapas do trabalho.
          </p>
        </div>
      </footer>
    </div>
  )
}
