export interface ContagemLocal {
  n: number
  kind: string
  note: string
}
export const MAX_WORDS: number
export const TIMEOUT: number
export const MSG_CONVERTER: string
export function countWords(text: string): number
export function extract(file: File | undefined, signal: AbortSignal): Promise<ContagemLocal>
