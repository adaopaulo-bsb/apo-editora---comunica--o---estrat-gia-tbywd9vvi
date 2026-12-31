import { MarcaLivr } from '@/components/MarcaLivr'
import { Link } from 'react-router-dom'
import { Accessibility, ArrowLeft, ExternalLink } from 'lucide-react'
import { Fita } from '@/components/pop'
import { contatosEditoriais } from '@/lib/contatosEditoriais'

const foco =
  'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-[#141414]'
const cartao =
  'min-w-0 rounded-[4px_24px_4px_24px] border-[3px] border-[#141414] bg-[#FFF6E5] p-5 shadow-[4px_4px_0_#141414] sm:p-6'
const mensagem =
  'Olá! Gostaria de relatar uma barreira de acessibilidade no site da Editora Livr. Página: . O que tentei fazer: . O que aconteceu: .'

export default function Acessibilidade() {
  return (
    <div className="min-w-0 font-sans text-[#141414] [overflow-wrap:anywhere]">
      <section
        className="border-y-4 border-[#141414] bg-[#1E9BD7] px-4 py-10 sm:px-6 sm:py-14"
        aria-labelledby="acessibilidade-titulo"
      >
        <div className="mx-auto max-w-6xl">
          <Link
            to="/"
            className={
              'mb-6 inline-flex min-h-[44px] items-center gap-2 font-bold underline underline-offset-4 ' +
              foco
            }
          >
            <ArrowLeft aria-hidden="true" className="h-5 w-5 shrink-0" /> Voltar à página inicial
          </Link>
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#141414] bg-[#FFC727]">
              <Accessibility aria-hidden="true" className="h-7 w-7" />
            </span>
            <Fita>Inclusão digital</Fita>
          </div>
          <h1
            id="acessibilidade-titulo"
            className="font-pop text-4xl font-extrabold leading-tight sm:text-5xl"
          >
            Acessibilidade
          </h1>
          <p className="mt-5 max-w-[65ch] text-lg font-semibold leading-relaxed">
            Queremos que o site da Editora <MarcaLivr /> possa ser usado por todas as pessoas,
            inclusive pessoas cegas, com baixa visão ou que navegam sem mouse.
          </p>
          <a
            href="#relatar-barreira"
            className={
              'mt-6 inline-flex min-h-[44px] items-center rounded-[4px_16px_4px_16px] border-[3px] border-[#141414] bg-[#FFC727] px-4 py-2 font-extrabold ' +
              foco
            }
          >
            Relatar uma barreira
          </a>
        </div>
      </section>

      <section
        className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12"
        aria-labelledby="recursos-titulo"
      >
        <h2 id="recursos-titulo" className="font-pop text-3xl font-extrabold">
          Recursos de navegação
        </h2>
        <div className="mt-6 grid min-w-0 gap-5 md:grid-cols-2">
          <article className={cartao}>
            <h3 className="font-pop text-xl font-extrabold">Teclado</h3>
            <p className="mt-2 leading-relaxed">
              Use Tab para avançar, Shift + Tab para voltar, Enter para abrir links e Espaço para
              acionar botões quando apropriado. O foco dos controles é visível. O link “Pular para o
              conteúdo principal” aparece ao receber foco.
            </p>
          </article>
          <article className={cartao}>
            <h3 className="font-pop text-xl font-extrabold">Softwares leitores de tela</h3>
            <p className="mt-2 leading-relaxed">
              Essas tecnologias assistivas permitem a pessoas cegas ou com baixa visão navegar pelo
              site. A estrutura usa títulos, rótulos, regiões de navegação e mensagens de estado.
              Seguimos avaliando a compatibilidade com diferentes softwares leitores de tela,
              inclusive por meio de avaliação humana.
            </p>
          </article>
          <article className={cartao}>
            <h3 className="font-pop text-xl font-extrabold">Tamanho do texto e telas</h3>
            <p className="mt-2 leading-relaxed">
              O layout se adapta a diferentes larguras. Você pode usar a ampliação do navegador ou
              do dispositivo. Se um conteúdo ficar cortado ou difícil de acessar, avise a equipe.
            </p>
          </article>
          <article className={cartao}>
            <h3 className="font-pop text-xl font-extrabold">Movimento reduzido</h3>
            <p className="mt-2 leading-relaxed">
              Desligue “Animações” no cabeçalho. Se o dispositivo estiver configurado para
              reduzir o movimento, as animações permanecem desligadas.
            </p>
          </article>
        </div>
      </section>

      <section
        className="border-y-4 border-[#141414] bg-[#FFF6E5] px-4 py-10 sm:px-6 sm:py-12"
        aria-labelledby="avaliacao-titulo"
      >
        <div className="mx-auto max-w-6xl">
          <h2 id="avaliacao-titulo" className="font-pop text-3xl font-extrabold">
            Compromisso com a acessibilidade
          </h2>
          <p className="mt-4 max-w-[58ch] leading-relaxed">
            O site adota como referências as diretrizes internacionais WCAG 2.2 e a norma brasileira
            ABNT NBR 17225:2025. Oferece recursos de navegação por teclado, ampliação de texto,
            redução de animações e estrutura preparada para softwares leitores de tela. Realizamos
            avaliações técnicas e mantemos um canal para identificar e solucionar eventuais
            barreiras.
          </p>
        </div>
      </section>

      <section
        id="relatar-barreira"
        className="scroll-mt-6 mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12"
        aria-labelledby="relato-titulo"
        tabIndex={-1}
      >
        <h2 id="relato-titulo" className="font-pop text-3xl font-extrabold">
          Encontrou uma barreira?
        </h2>
        <p className="mt-4 max-w-[58ch] leading-relaxed">
          Você pode conversar com a equipe editorial sem criar conta ou enviar manuscrito. Informe,
          se souber:
        </p>
        <ul className="mt-3 list-disc space-y-2 pl-6">
          <li>A página ou recurso que estava usando.</li>
          <li>O que tentou fazer e o que aconteceu.</li>
          <li>Se for útil, o navegador, dispositivo ou tecnologia assistiva utilizada.</li>
        </ul>
        <p className="mt-4 max-w-[58ch] leading-relaxed">
          Não é preciso informar deficiência, diagnóstico, senha, documentos ou dados confidenciais.
          Os links abaixo abrem o WhatsApp em nova aba ou no aplicativo, com uma mensagem inicial
          que você pode editar. Nada é enviado automaticamente.
        </p>
        <ul className="mt-6 grid min-w-0 gap-4 sm:grid-cols-2">
          {contatosEditoriais.map((contato) => (
            <li key={contato.telefone} className="min-w-0">
              <a
                href={`https://wa.me/${contato.telefone}?text=${encodeURIComponent(mensagem)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={
                  'flex min-h-[48px] min-w-0 items-center justify-between gap-3 rounded-[4px_16px_4px_16px] border-[3px] border-[#141414] bg-[#FFC727] px-4 py-3 font-extrabold underline underline-offset-4 ' +
                  foco
                }
              >
                <span>Relatar a {contato.nome} pelo WhatsApp (nova aba)</span>
                <ExternalLink aria-hidden="true" className="h-5 w-5 shrink-0" />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
