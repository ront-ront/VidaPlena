'use client'
import { Download, Eye } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { clinicalFileBlob } from '@/services/clinical-files'
import type { ExamResult } from '@/services/exams'
import { ClinicalConfirmation } from './evolution-controls'

export function ExamResultFiles({ result }: { result: ExamResult }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [preview, setPreview] = useState<string | null>(null)
  const mounted = useRef(false),
    urls = useRef(new Set<string>())
  useEffect(() => {
    mounted.current = true
    const owned = urls.current
    return () => {
      mounted.current = false
      for (const url of owned) URL.revokeObjectURL(url)
      owned.clear()
    }
  }, [])
  function close() {
    if (preview) {
      URL.revokeObjectURL(preview)
      urls.current.delete(preview)
    }
    setPreview(null)
  }
  async function file(mode: 'preview' | 'download') {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      const blob = await clinicalFileBlob(result.file)
      if (!mounted.current) return
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      if (mode === 'preview') setPreview(url)
      else {
        const link = document.createElement('a'),
          extension =
            result.file.contentType === 'application/pdf'
              ? 'pdf'
              : result.file.contentType === 'image/png'
                ? 'png'
                : 'jpg'
        link.href = url
        link.download = `resultado-${result.origin === 'external' ? 'externo' : 'do-pedido'}.${extension}`
        document.body.append(link)
        link.click()
        link.remove()
        setTimeout(() => {
          URL.revokeObjectURL(url)
          urls.current.delete(url)
        }, 1000)
      }
    } catch {
      if (mounted.current) setError(true)
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void file('preview')}
        >
          <Eye aria-hidden="true" className="size-4" />
          Visualizar resultado
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void file('download')}
        >
          <Download aria-hidden="true" className="size-4" />
          Baixar resultado
        </Button>
      </div>
      {busy && (
        <p role="status" className="text-sm">
          Conferindo acesso ao resultado…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Não foi possível obter o resultado autorizado. Tente novamente para
          solicitar um novo acesso ao arquivo.
        </p>
      )}
      <ClinicalConfirmation
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title="Arquivo do resultado"
        description={
          result.origin === 'external'
            ? 'Resultado anexado com origem externa.'
            : 'Resultado anexado ao pedido desta clínica.'
        }
      >
        {preview &&
          (result.file.contentType === 'application/pdf' ? (
            <iframe
              title="PDF do resultado anexado"
              src={preview}
              className="h-[55dvh] w-full rounded-lg border border-border"
            />
          ) : (
            <div className="relative h-[55dvh] w-full">
              <Image
                unoptimized
                fill
                sizes="(max-width: 512px) 90vw, 464px"
                src={preview}
                alt="Arquivo de imagem do resultado anexado"
                className="rounded-lg object-contain"
              />
            </div>
          ))}
        <p className="text-xs text-muted-foreground">
          Se o navegador não exibir o arquivo, baixe para abri-lo em um leitor.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => void file('download')}
          >
            Baixar arquivo do resultado
          </Button>
          <Button variant="outline" onClick={close}>
            Fechar resultado
          </Button>
        </div>
      </ClinicalConfirmation>
    </div>
  )
}
