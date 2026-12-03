/* Botões "Ver" e "Baixar" para o Raio-X: "Ver" abre a análise numa janela de leitura;
   "Baixar" entrega um arquivo de texto com o mesmo conteúdo */
import { useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { leituraDaNota } from '@/lib/editorial'

export interface ResultadoParaLeitura {
  resumo?: string
  nota?: number | string
  pontos_fortes?: string[]
  ajustes?: string[]
  antes_depois?: { antes?: string; depois?: string; motivo?: string }
  proximo_passo?: string
}

const classeBotao =
  'inline-flex min-h-[44px] items-center justify-center rounded-[4px_14px_4px_14px] border-[3px] border-[#141414] bg-white px-4 text-[15px] font-extrabold text-[#141414] shadow-[3px_3px_0_#141414] hover:bg-[#FFE08A]'

/* Mesmo conteúdo da janela, em texto simples, para o arquivo baixado */
export function raioXEmTexto(titulo: string, r: ResultadoParaLeitura): string {
  const linhas: string[] = [`Raio-X de "${titulo}"`, '']
  if (r.nota !== undefined) {
    const leitura = leituraDaNota(r.nota)
    linhas.push(`Nota de prontidão: ${r.nota}/10${leitura ? ` · ${leitura}` : ''}`, '')
  }
  if (r.resumo) linhas.push(r.resumo, '')
  if (r.pontos_fortes?.length) {
    linhas.push('Pontos fortes', ...r.pontos_fortes.map((p) => `- ${p}`), '')
  }
  if (r.ajustes?.length) {
    linhas.push('Ajustes sugeridos', ...r.ajustes.map((p) => `- ${p}`), '')
  }
  if (r.antes_depois?.antes && r.antes_depois?.depois) {
    linhas.push(
      'Antes e depois',
      `ANTES: ${r.antes_depois.antes}`,
      `DEPOIS: ${r.antes_depois.depois}`,
    )
    if (r.antes_depois.motivo) linhas.push(r.antes_depois.motivo)
    linhas.push('')
  }
  if (r.proximo_passo) linhas.push(`Próximo passo sugerido: ${r.proximo_passo}`, '')
  return linhas.join('\n')
}

function nomeSeguro(titulo: string): string {
  const base = titulo
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .trim()
    .slice(0, 60)
  return `Raio-X ${base || 'obra'}.txt`
}

interface Props {
  titulo: string
  resultado: ResultadoParaLeitura
  className?: string
}

export default function BotoesRaioX({ titulo, resultado, className = '' }: Props) {
  const [aberto, setAberto] = useState(false)
  const leitura = leituraDaNota(resultado.nota)

  function baixar() {
    const blob = new Blob([raioXEmTexto(titulo, resultado)], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = nomeSeguro(titulo)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <button type="button" onClick={() => setAberto(true)} className={classeBotao}>
        Ver
      </button>
      <button type="button" onClick={baixar} className={classeBotao}>
        Baixar
      </button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="flex h-[90vh] max-w-3xl flex-col gap-3 border-[3px] border-[#141414] bg-[#FFF6E5]">
          <DialogTitle className="pr-8 text-xl font-extrabold">Raio-X de “{titulo}”</DialogTitle>
          <DialogDescription className="sr-only">Resultado da análise prévia</DialogDescription>
          <div className="min-h-0 flex-1 space-y-4 overflow-auto rounded-md border-2 border-[#141414] bg-white p-5 text-[17px] leading-relaxed">
            {resultado.nota !== undefined && (
              <p className="inline-flex flex-wrap items-center gap-2 rounded-[4px_16px_4px_16px] border-[3px] border-[#141414] bg-[#FFC727] px-4 py-1.5 font-bold shadow-[3px_3px_0_#141414]">
                Nota de prontidão
                <strong className="text-2xl">{String(resultado.nota)}</strong>
                <span>/10</span>
                {leitura && <span className="text-sm font-semibold">· {leitura}</span>}
              </p>
            )}
            {resultado.resumo && <p>{resultado.resumo}</p>}
            {!!resultado.pontos_fortes?.length && (
              <div>
                <h3 className="text-xl font-extrabold">Pontos fortes</h3>
                <ul className="mt-1 list-disc pl-5">
                  {resultado.pontos_fortes.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {!!resultado.ajustes?.length && (
              <div>
                <h3 className="text-xl font-extrabold">Ajustes sugeridos</h3>
                <ul className="mt-1 list-disc pl-5">
                  {resultado.ajustes.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {resultado.antes_depois?.antes && resultado.antes_depois?.depois && (
              <div>
                <h3 className="text-xl font-extrabold">Antes e depois</h3>
                <div className="mt-2 grid gap-3 md:grid-cols-2">
                  <div className="rounded-[4px_20px_4px_20px] border-[3px] border-[#141414] bg-[#FFF6E5] p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Antes
                    </p>
                    <p className="mt-1">{resultado.antes_depois.antes}</p>
                  </div>
                  <div className="rounded-[4px_20px_4px_20px] border-[3px] border-[#141414] bg-[#FFE08A] p-4 shadow-[4px_4px_0_#141414]">
                    <p className="text-xs font-semibold uppercase tracking-wider">Depois</p>
                    <p className="mt-1">{resultado.antes_depois.depois}</p>
                  </div>
                </div>
                {resultado.antes_depois.motivo && (
                  <p className="mt-2 text-[15px] text-muted-foreground">
                    {resultado.antes_depois.motivo}
                  </p>
                )}
              </div>
            )}
            {resultado.proximo_passo && (
              <p className="rounded-[4px_20px_4px_20px] border-[3px] border-[#141414] bg-[#FFE08A] p-4">
                <strong>Próximo passo sugerido:</strong> {resultado.proximo_passo}
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
