import { BaseAuthStore, LocalAuthStore } from 'pocketbase'

/** Defesa em profundidade: nenhuma credencial pode ser guardada neste modo. */
export class ArmazenamentoBloqueadoAuthStore extends BaseAuthStore {
  override save(): never {
    throw new Error('O armazenamento local necessário para entrar na conta está indisponível.')
  }
}

/**
 * Mantém o armazenamento nativo do PocketBase quando o navegador o permite.
 * Se indisponível ao iniciar, mantém um store vazio que recusa autenticação
 * (sem procurar credenciais em cookies, sessionStorage ou outro meio).
 * A autenticação, expiração do token e regras do servidor permanecem inalteradas.
 */
export function criarAuthStore(): BaseAuthStore {
  try {
    if (typeof window === 'undefined') return new ArmazenamentoBloqueadoAuthStore()
    // O próprio getter pode lançar SecurityError em ambientes restritos.
    const storage = window.localStorage
    if (!storage) return new ArmazenamentoBloqueadoAuthStore()
    // Testa apenas uma chave descartável, nunca lê ou copia o token. Se algum
    // método for negado, não usa persistência durante esta sessão.
    const chave = '__apo_storage_probe_' + Math.random().toString(36).slice(2)
    if (storage.getItem(chave) !== null) return new ArmazenamentoBloqueadoAuthStore()
    storage.removeItem(chave)
    try {
      storage.setItem(chave, '1')
      if (storage.getItem(chave) !== '1') return new ArmazenamentoBloqueadoAuthStore()
    } finally {
      storage.removeItem(chave)
    }
    return new LocalAuthStore()
  } catch {
    return new ArmazenamentoBloqueadoAuthStore()
  }
}
