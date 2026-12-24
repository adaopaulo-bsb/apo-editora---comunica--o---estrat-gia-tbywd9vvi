/* Resolve fragmentos depois que o React montou a rota, inclusive em acesso direto. */
export function posicionarPagina(hash, mudouPagina, tipo, doc = document, win = window) {
  if (hash) {
    let id
    try {
      id = decodeURIComponent(hash.slice(1))
    } catch {
      return
    }
    // Fragmentos de autenticação (como #/confirm-verification/...) não são âncoras.
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(id)) return
    const destino = doc.getElementById(id)
    if (!destino) return
    if (mudouPagina) {
      // O foco segue o destino para leitores de tela, sem disparar outra rolagem.
      if (!destino.hasAttribute('tabindex')) destino.tabIndex = -1
      destino.focus({ preventScroll: true })
    }
    destino.scrollIntoView({ block: 'start', behavior: mudouPagina ? 'instant' : 'auto' })
    return
  }
  // Não substitui a restauração nativa do navegador ao voltar/avançar.
  if (tipo !== 'POP') {
    if (mudouPagina) {
      const principal = doc.getElementById('conteudo-principal')
      if (principal) principal.focus({ preventScroll: true })
    }
    win.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }
}
