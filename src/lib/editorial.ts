/* Tipos e utilidades da área do editor e do acompanhamento do autor */
import pb from '@/lib/pocketbase/client'

/* Etapas de uma obra, na ordem do trabalho (códigos iguais ao campo obras.estado) */
export const ETAPAS: { codigo: string; nome: string }[] = [
  { codigo: 'raio_x', nome: 'Raio-X' },
  { codigo: 'parecer', nome: 'Parecer editorial' },
  { codigo: 'preparacao', nome: 'Preparação do texto' },
  { codigo: 'projeto_grafico', nome: 'Projeto gráfico e capa' },
  { codigo: 'producao', nome: 'Produção e ISBN' },
  { codigo: 'posicionamento', nome: 'Publicação e lançamento' },
]

export const nomeEtapa = (codigo?: string) =>
  codigo === 'concluida'
    ? 'Concluída'
    : (ETAPAS.find((e) => e.codigo === codigo)?.nome ?? 'Manuscrito enviado')

export interface ObraEditorial {
  id: string
  titulo: string
  genero?: string
  estado?: string
  etapas_contratadas?: string[] | null
  prazos_etapas?: Record<string, string> | null
  created: string
  updated: string
  autor_id?: string
  expand?: { autor_id?: { name?: string; email?: string } }
}

export type StatusEntrega = 'enviada' | 'aguardando_autor' | 'aprovada' | 'ajustes_pedidos'

export interface Entrega {
  id: string
  collectionId: string
  collectionName: string
  obra: string
  titulo: string
  arquivo?: string
  precisa_aprovacao?: boolean
  status?: StatusEntrega
  comentario_autor?: string
  anexo_autor?: string
  respondida_em?: string
  created: string
}

export interface Recado {
  id: string
  obra: string
  texto: string
  created: string
  expand?: { autor_recado?: { name?: string } }
}

export const STATUS_ENTREGA: Record<StatusEntrega, { rotulo: string; cor: string }> = {
  enviada: { rotulo: 'Só leitura', cor: '#FFF6E5' },
  aguardando_autor: { rotulo: 'Aguardando o autor', cor: '#FFC727' },
  aprovada: { rotulo: 'Aprovada', cor: '#9FDDB9' },
  ajustes_pedidos: { rotulo: 'Ajustes pedidos', cor: '#F9C6DD' },
}

/* Etapas contratadas da obra; sem registro, mostra todas */
export const etapasDaObra = (o: ObraEditorial) => {
  const lista = Array.isArray(o.etapas_contratadas) ? o.etapas_contratadas : []
  return lista.length ? ETAPAS.filter((e) => lista.includes(e.codigo)) : ETAPAS
}

/* Situação de cada etapa em relação à etapa atual */
export const situacaoEtapa = (o: ObraEditorial, codigo: string) => {
  if (o.estado === 'concluida') return 'feita'
  const atual = ETAPAS.findIndex((e) => e.codigo === o.estado)
  const i = ETAPAS.findIndex((e) => e.codigo === codigo)
  if (atual < 0) return 'futura'
  return i < atual ? 'feita' : i === atual ? 'atual' : 'futura'
}

export const ehEditor = () => {
  const papel = String(pb.authStore.record?.role ?? '')
  return pb.authStore.isValid && (papel === 'editor' || papel === 'admin')
}

export const urlArquivo = (
  registro: { collectionId: string; collectionName: string; id: string },
  nome?: string,
) => (nome ? pb.files.getURL(registro as never, nome) : '')

/* Endereço de um arquivo com token de acesso temporário: necessário para arquivos protegidos
   (como o manuscrito), que o servidor só entrega a quem está conectado e tem permissão */
export const urlArquivoSeguro = async (
  registro: { collectionId: string; collectionName: string; id: string },
  nome: string,
  baixar = false,
) => {
  const token = await pb.files.getToken()
  const url = pb.files.getURL(registro as never, nome, { token })
  return baixar ? `${url}&download=1` : url
}

export const dataBR = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '')

/** Leitura da nota de prontidão (0 a 10), na mesma régua usada pela análise. */
export function leituraDaNota(nota: number | string | undefined): string {
  const n = Number(nota)
  if (Number.isNaN(n)) return ''
  if (n <= 3) return 'precisa de reestruturação'
  if (n <= 5) return 'exige edição profunda'
  if (n <= 7) return 'sólido, com ajustes de revisão'
  if (n < 10) return 'quase pronto'
  return 'pronto'
}
