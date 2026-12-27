import { BaseAuthStore, LocalAuthStore } from 'pocketbase'

/**
 * Mantém o armazenamento nativo do PocketBase quando o navegador o permite.
 * Se indisponível ao iniciar, usa a implementação oficial em memória, vazia
 * (sem procurar credenciais em cookies, sessionStorage ou outro meio).
 * A autenticação, expiração do token e regras do servidor permanecem inalteradas.
 */
export function criarAuthStore(): BaseAuthStore {
  try {
    if (typeof window === 'undefined') return new BaseAuthStore()
    // O próprio getter pode lançar SecurityError em ambientes restritos.
    const storage = window.localStorage
    if (!storage) return new BaseAuthStore()
    // Testa apenas uma chave descartável, nunca lê ou copia o token. Se algum
    // método for negado, não usa persistência durante esta sessão.
    const chave = '__apo_storage_probe_' + Math.random().toString(36).slice(2)
    if (storage.getItem(chave) !== null) return new BaseAuthStore()
    storage.removeItem(chave)
    try {
      storage.setItem(chave, '1')
      if (storage.getItem(chave) !== '1') return new BaseAuthStore()
    } finally {
      storage.removeItem(chave)
    }
    return new LocalAuthStore()
  } catch {
    return new BaseAuthStore()
  }
}
