import { MARCA } from '@/lib/identidade'
/* Main App Component - Handles routing (using react-router-dom), query client and other providers - use this file to add all routes */
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigationType,
  matchPath,
} from 'react-router-dom'
import { useLayoutEffect, useRef } from 'react'
import { posicionarPagina } from './lib/navegacao'
import { aplicarSeoPublico } from './lib/seoPublico'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import Home from './pages/Home'
import Acessibilidade from './pages/Acessibilidade'
import AudiolivrosComoFunciona from './pages/AudiolivrosComoFunciona'
import OrcamentoAudiolivros from './pages/OrcamentoAudiolivros'
import RaioX from './pages/RaioX'
import MinhaArea from './pages/MinhaArea'
import ObraAutor from './pages/ObraAutor'
import Editor from './pages/Editor'
import EditorObra from './pages/EditorObra'
import ConfirmarEmail from './pages/ConfirmarEmail'
import RecuperarSenha from './pages/RecuperarSenha'
import RedefinirSenha from './pages/RedefinirSenha'
import NotFound from './pages/NotFound'
import Layout from './components/Layout'
import ContaComStorage from './components/ContaComStorage'

// ONLY IMPORT AND RENDER WORKING PAGES, NEVER ADD PLACEHOLDER COMPONENTS OR PAGES IN THIS FILE
// AVOID REMOVING ANY CONTEXT PROVIDERS FROM THIS FILE (e.g. TooltipProvider, Toaster, Sonner)

const titulosRotas: [string, string][] = [
  ['/', MARCA.nome],
  ['/acessibilidade', 'Acessibilidade'],
  ['/audiolivros/como-funciona', 'Produção de audiolivros'],
  ['/audiolivros/orcamento', 'Orçamento de audiolivro'],
  ['/raio-x', 'Raio-X gratuito'],
  ['/minha-area', 'Minha Área'],
  ['/minha-area/obra/:id', 'Minha obra'],
  ['/editor', 'Área do Editor'],
  ['/editor/obra/:id', 'Obra na Área do Editor'],
  ['/_', 'Confirmação de e-mail'],
  ['/verify-email', 'Confirmação de e-mail'],
  ['/recuperar-senha', 'Recuperar senha'],
  ['/redefinir-senha', 'Criar nova senha'],
  ['/verificar/:token', 'Confirmação de e-mail'],
]

/* O navegador pode tentar resolver #seção antes da montagem do React. */
function NavegacaoPagina() {
  const { pathname, hash, key } = useLocation()
  const tipo = useNavigationType()
  const anterior = useRef<string | null>(null)

  useLayoutEffect(() => {
    const mudouPagina = anterior.current !== pathname
    anterior.current = pathname
    if (mudouPagina) {
      const titulo =
        titulosRotas.find(([rota]) => matchPath(rota, pathname))?.[1] ?? 'Página não encontrada'
      document.title = titulo === MARCA.nome ? titulo : titulo + ' | ' + MARCA.nome
      aplicarSeoPublico(pathname)
    }
    const quadro = requestAnimationFrame(() => posicionarPagina(hash, mudouPagina, tipo))
    return () => cancelAnimationFrame(quadro)
  }, [pathname, hash, key, tipo])

  return null
}

const App = () => (
  <BrowserRouter>
    <NavegacaoPagina />
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Home />} />
          <Route path="/acessibilidade" element={<Acessibilidade />} />
          <Route path="/audiolivros/como-funciona" element={<AudiolivrosComoFunciona />} />
          <Route path="/audiolivros/orcamento" element={<OrcamentoAudiolivros />} />
          <Route element={<ContaComStorage />}>
            <Route path="/raio-x" element={<RaioX />} />
            <Route path="/minha-area" element={<MinhaArea />} />
            <Route path="/minha-area/obra/:id" element={<ObraAutor />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/editor/obra/:id" element={<EditorObra />} />
          </Route>
          <Route path="/_" element={<ConfirmarEmail />} />
          <Route path="/verify-email" element={<ConfirmarEmail />} />
          <Route path="/verificar/:token" element={<ConfirmarEmail />} />
          <Route path="/recuperar-senha" element={<RecuperarSenha />} />
          <Route path="/redefinir-senha" element={<RedefinirSenha />} />
          {/* ADD ALL CUSTOM ROUTES MUST BE ADDED HERE */}
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </TooltipProvider>
  </BrowserRouter>
)

export default App
