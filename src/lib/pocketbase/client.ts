import PocketBase from 'pocketbase'
import { ArmazenamentoBloqueadoAuthStore, criarAuthStore } from './authStore'

const authStore = criarAuthStore()
export const armazenamentoAuthDisponivel = !(authStore instanceof ArmazenamentoBloqueadoAuthStore)
const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL || window.location.origin, authStore)
pb.autoCancellation(false)

export default pb
