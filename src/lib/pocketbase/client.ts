import PocketBase from 'pocketbase'
import { criarAuthStore } from './authStore'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL, criarAuthStore())
pb.autoCancellation(false)

export default pb
