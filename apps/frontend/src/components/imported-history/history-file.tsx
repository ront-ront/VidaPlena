'use client'
import { Download, Eye } from 'lucide-react'
import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { ClinicalConfirmation } from '@/components/clinical/evolution-controls'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/services/api-client'
import { clinicalFileBlob } from '@/services/clinical-files'
import {
  type ImportedHistory,
  importedHistory,
} from '@/services/imported-history'
export function ImportedHistoryFile({
  value,
  onUnavailable,
}: {
  value: ImportedHistory
  onUnavailable: (cause: unknown) => void
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [preview, setPreview] = useState<string | null>(null),
    urls = useRef(new Set<string>()),
    mounted = useRef(false)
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
  async function open(mode: 'preview' | 'download') {
    if (busy) return
    setBusy(true)
    setError(false)
    try {
      const fresh = await importedHistory.read(value.patientId, value.id),
        blob = await clinicalFileBlob(fresh.file)
      if (!mounted.current) return
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      if (mode === 'preview') setPreview(url)
      else {
        const link = document.createElement('a')
        link.href = url
        link.download = `historico-importado-nao-assinado.${fresh.file.contentType === 'application/pdf' ? 'pdf' : fresh.file.contentType === 'image/png' ? 'png' : 'jpg'}`
        document.body.append(link)
        link.click()
        link.remove()
        setTimeout(() => {
          URL.revokeObjectURL(url)
          urls.current.delete(url)
        }, 1000)
      }
    } catch (cause) {
      if (mounted.current) {
        close()
        setError(true)
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        )
          onUnavailable(cause)
      }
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
          onClick={() => void open('preview')}
        >
          <Eye aria-hidden="true" className="size-4" />
          Visualizar original
        </Button>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void open('download')}
        >
          <Download aria-hidden="true" className="size-4" />
          Baixar original
        </Button>
      </div>
      {busy && (
        <p role="status" className="text-sm">
          Conferindo acesso ao original…
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          Arquivo indisponível. Tente novamente para conferir permissão e obter
          um novo acesso.
        </p>
      )}
      <ClinicalConfirmation
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title="Original do histórico importado"
        description="Documento legado não assinado pelo sistema. Conferência e adendos não modificam este arquivo."
      >
        {preview &&
          (value.file.contentType === 'application/pdf' ? (
            <iframe
              title="PDF do histórico importado"
              src={preview}
              className="h-[55dvh] w-full rounded-lg border border-border"
            />
          ) : (
            <div className="relative h-[55dvh] w-full">
              <Image
                unoptimized
                fill
                sizes="90vw"
                src={preview}
                alt="Original importado para conferência clínica"
                className="object-contain"
              />
            </div>
          ))}
        <p className="text-xs text-muted-foreground">
          Se não aparecer, feche e baixe o original para abri-lo no seu leitor.
        </p>
        <Button variant="outline" onClick={close}>
          Fechar original
        </Button>
      </ClinicalConfirmation>
    </div>
  )
}
