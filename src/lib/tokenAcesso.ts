import { useLayoutEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

type Tipo = 'verificacao' | 'redefinicao'
type Captura = { tipo: Tipo; token: string }
let inicial: Captura | null = null

function validar(token: string): string {
  return token.length <= 2048 && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
    ? token
    : ''
}

/** Fragment links keep new credentials out of HTTP URLs, proxy logs and referrers.
 * Legacy links are accepted and scrubbed immediately, but never generated. */
function capturar(): Captura | null {
  const loc = window.location
  const path = loc.pathname.replace(/\/+$/, '') || '/'
  const antigo = path.match(/^\/verificar\/([^/]+)$/)
  const legado = path === '/_' ? loc.hash.match(/^#\/auth\/(confirm-verification|confirm-password-reset|reset-password)\/([^/?#]+)$/) : null
  let tipo: Tipo
  if (path === '/redefinir-senha' || (legado && legado[1] !== 'confirm-verification')) tipo = 'redefinicao'
  else if (path === '/verify-email' || path === '/verificar' || antigo || path === '/_') tipo = 'verificacao'
  else return null
  const canonical = tipo === 'redefinicao' ? '/redefinir-senha' : '/verify-email'
  let token = ''
  try {
    const hash = new URLSearchParams(loc.hash.slice(1))
    const query = new URLSearchParams(loc.search)
    const valores = [...hash.getAll('token'), ...query.getAll('token')]
    if (legado) valores.push(decodeURIComponent(legado[2]))
    if (antigo) valores.push(decodeURIComponent(antigo[1]))
    if (valores.length === 1) token = validar(valores[0])
  } catch {
    token = ''
  }
  if (loc.pathname !== canonical || loc.search || loc.hash) {
    // Nothing is persisted; replace rather than push, so Back cannot disclose the credential.
    window.history.replaceState(window.history.state, '', canonical)
  }
  return { tipo, token }
}

/** Called before Router/React mounts. */
export function prepararTokenAcesso() {
  inicial = capturar()
}

export function useTokenAcesso(tipo: Tipo) {
  const loc = useLocation()
  const [token, setToken] = useState(() => {
    if (inicial?.tipo !== tipo) return ''
    const t = inicial.token
    inicial = null
    return t
  })
  useLayoutEffect(() => {
    // Covers a second fragment link to the same route (SPA/hash navigation).
    if (!window.location.hash && !window.location.search && !window.location.pathname.startsWith('/verificar/')) return
    const nova = capturar()
    if (nova?.tipo === tipo) setToken(nova.token)
  }, [loc.key, loc.hash, loc.search, tipo])
  return [token, setToken] as const
}
