/* Botões "Ver" e "Baixar" para um arquivo: "Ver" abre uma janela de leitura (PDF e imagens) sem baixar */
import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { urlArquivoSeguro } from '@/lib/editorial'

const IMAGENS = ['jpg', 'jpeg', 'png', 'gif', 'webp']

function extensao(nome: string): string {
  return nome.includes('.') ? (nome.split('.').pop() ?? '').toLowerCase() : ''
}

const classeBotao =
  'inline-flex min-h-[44px] items-center justify-center rounded-[4px_14px_4px_14px] border-[3px] border-[#141414] bg-white px-4 text-[15px] font-extrabold text-[#141414] shadow-[3px_3px_0_#141414] hover:bg-[#FFE08A]'

interface Props {
  registro: { collectionId: string; collectionName: string; id: string }
  nome?: string
  titulo: string
  className?: string
}

const BotoesArquivo = ({ registro, nome, titulo, className = '' }: Props) => {
  const [aberto, setAberto] = useState(false)
  const [previa, setPrevia] = useState<string | null>(null)
  const [estado, setEstado] = useState<'carregando' | 'ok' | 'indisponivel'>('carregando')
  const [baixando, setBaixando] = useState(false)
  const [erroBaixar, setErroBaixar] = useState('')
  const ext = extensao(nome ?? '')
  const ehPdf = ext === 'pdf'
  const ehImagem = IMAGENS.includes(ext)

  // Lê o arquivo para a memória do navegador só quando a janela é aberta
  useEffect(() => {
    if (!aberto || !nome || (!ehPdf && !ehImagem)) return
    let objeto: string | null = null
    let cancelado = false
    setEstado('carregando')
    urlArquivoSeguro(registro, nome)
      .then((url) => fetch(url))
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error('falha'))))
      .then((blob) => {
        if (cancelado) return
        objeto = URL.createObjectURL(blob)
        setPrevia(objeto)
        setEstado('ok')
      })
      .catch(() => !cancelado && setEstado('indisponivel'))
    return () => {
      cancelado = true
      if (objeto) URL.revokeObjectURL(objeto)
      setPrevia(null)
    }
  }, [aberto, registro, nome, ehPdf, ehImagem])

  if (!nome) return null

  async function baixar() {
    setErroBaixar('')
    setBaixando(true)
    try {
      const url = await urlArquivoSeguro(registro, nome as string, true)
      const a = document.createElement('a')
      a.href = url
      a.download = nome as string
      document.body.appendChild(a)
      a.click()
      a.remove()
    } catch {
      setErroBaixar('Não foi possível baixar agora. Entre novamente e tente de novo.')
    } finally {
      setBaixando(false)
    }
  }

  async function abrirEmOutraAba() {
    const url = await urlArquivoSeguro(registro, nome as string).catch(() => '')
    if (url) window.open(url, '_blank', 'noopener,noreferrer')
  }

  const semPrevia = !ehPdf && !ehImagem

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      <button type="button" onClick={() => setAberto(true)} className={classeBotao}>
        Ver
      </button>
      <button type="button" onClick={baixar} disabled={baixando} className={classeBotao}>
        {baixando ? 'Baixando…' : 'Baixar'}
      </button>
      {erroBaixar && (
        <p role="alert" className="w-full text-sm font-bold">
          {erroBaixar}
        </p>
      )}

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="flex h-[90vh] max-w-4xl flex-col gap-3 border-[3px] border-[#141414] bg-[#FFF6E5]">
          <DialogTitle className="pr-8 text-xl font-extrabold">{titulo}</DialogTitle>
          <DialogDescription className="sr-only">Pré-visualização do arquivo</DialogDescription>
          <div className="min-h-0 flex-1 overflow-auto rounded-md border-2 border-[#141414] bg-white">
            {semPrevia || estado === 'indisponivel' ? (
              <div className="flex h-full flex-col items-start justify-center gap-4 p-6">
                <p className="text-[17px] leading-relaxed">
                  {semPrevia
                    ? 'Este formato (por exemplo, Word) não pode ser exibido aqui. Baixe o arquivo para ler.'
                    : 'Não foi possível exibir o arquivo aqui. Abra em outra aba ou baixe.'}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={baixar} disabled={baixando} className={classeBotao}>
                    {baixando ? 'Baixando…' : 'Baixar'}
                  </button>
                  {!semPrevia && (
                    <button type="button" onClick={abrirEmOutraAba} className={classeBotao}>
                      Abrir em outra aba
                    </button>
                  )}
                </div>
              </div>
            ) : estado === 'carregando' || !previa ? (
              <p className="p-6 text-[17px]">Carregando…</p>
            ) : ehPdf ? (
              <iframe src={previa} title={titulo} className="h-full w-full" />
            ) : (
              <img src={previa} alt={titulo} className="mx-auto max-h-full max-w-full" />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default BotoesArquivo
