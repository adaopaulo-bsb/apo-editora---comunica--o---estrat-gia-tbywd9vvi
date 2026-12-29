/* Orçamento editorial público V9: janela de leitura/estimativa, sem envio de manuscrito. */
import { useRef, type ReactNode } from 'react'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/dialog'
import OrcamentoPublico from '@/components/OrcamentoPublico'

export default function Orcamento({ children }: { children: ReactNode }) {
  const dialog = useRef<HTMLDivElement>(null)
  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        ref={dialog}
        className="orcamento-v9 max-h-[92vh] w-[calc(100%_-_1rem)] max-w-[1200px] gap-0 overflow-y-auto p-0 text-left"
        onOpenAutoFocus={(event) => {
          const titulo = dialog.current?.querySelector<HTMLElement>('[data-orcamento-titulo]')
          if (titulo) {
            event.preventDefault()
            titulo.focus({ preventScroll: true })
          }
        }}
      >
        <OrcamentoPublico />
      </DialogContent>
    </Dialog>
  )
}
