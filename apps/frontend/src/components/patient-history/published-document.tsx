'use client'
import { Download, Eye } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { ClinicalConfirmation } from '@/components/clinical/evolution-controls'
import { Button, buttonVariants } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { PanelHeading } from '@/components/workspaces/panel-heading'
import { cn } from '@/lib/utils'
import { clinicalFileBlob } from '@/services/clinical-files'
import {
  type PublishedDocument,
  patientHistory,
  publishedStatus,
} from '@/services/patient-history'

export function PublishedDocumentPage({
  publicationId,
}: {
  publicationId: string
}) {
  const { user } = useAuth()
  return user?.roles.includes('patient') ? (
    <DocumentContent
      key={`${user.id}:${publicationId}`}
      publicationId={publicationId}
    />
  ) : user ? (
    <ForbiddenState />
  ) : (
    <LoadingState />
  )
}
function DocumentContent({ publicationId }: { publicationId: string }) {
  const [data, setData] = useState<PublishedDocument | null>(null),
    [error, setError] = useState(false),
    [reload, setReload] = useState(0),
    [busy, setBusy] = useState(false),
    [fileError, setFileError] = useState(false),
    [preview, setPreview] = useState<{
      url: string
      contentType: string
    } | null>(null)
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload exige nova autorização da publicação.
  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(false)
    setFileError(false)
    patientHistory
      .document(publicationId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value)
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [publicationId, reload])
  function close() {
    if (preview) {
      URL.revokeObjectURL(preview.url)
      urls.current.delete(preview.url)
    }
    setPreview(null)
  }
  async function openFile(fileId: string, mode: 'preview' | 'download') {
    if (busy) return
    setBusy(true)
    setFileError(false)
    try {
      // A fresh projection is mandatory, even when an older card/link was visible.
      const fresh = await patientHistory.document(publicationId),
        file = fresh.files.find((file) => file.id === fileId)
      if (!file) throw new Error('unavailable')
      const blob = await clinicalFileBlob(file)
      if (!mounted.current) return
      setData(fresh)
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      if (mode === 'preview') setPreview({ url, contentType: file.contentType })
      else {
        const link = document.createElement('a')
        link.href = url
        link.download = `documento-publicado${fresh.legalValidity ? '' : '-sem-validade-juridica'}.${file.contentType === 'application/pdf' ? 'pdf' : file.contentType === 'image/png' ? 'png' : 'jpg'}`
        document.body.append(link)
        link.click()
        link.remove()
        setTimeout(() => {
          URL.revokeObjectURL(url)
          urls.current.delete(url)
        }, 1000)
      }
    } catch {
      if (mounted.current) {
        close()
        setData(null)
        setFileError(true)
      }
    } finally {
      if (mounted.current) setBusy(false)
    }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <Link
        className="text-sm text-primary underline"
        href={`/meu-historico${data?.patientId ? `?patientId=${data.patientId}` : ''}`}
      >
        Voltar ao meu histórico
      </Link>
      <PanelHeading className="font-heading text-2xl font-semibold">
        Documento publicado
      </PanelHeading>
      {error || fileError ? (
        <ErrorState
          title="Documento indisponível"
          nextStep="A publicação ou sua permissão pode ter mudado. Atualize para conferir o acesso; se precisar, fale com a clínica."
          onRetry={() => setReload((n) => n + 1)}
        />
      ) : !data ? (
        <LoadingState label="Conferindo publicação e permissão…" />
      ) : (
        <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
          <h2 className="text-xl font-semibold">{data.label}</h2>
          <p
            role="status"
            className="rounded-lg bg-secondary p-3 text-sm font-semibold"
          >
            {publishedStatus(data)}
          </p>
          <p className="text-sm text-muted-foreground">
            {new Date(data.date).toLocaleString('pt-BR')} · Disponibilizado em{' '}
            {new Date(data.publishedAt).toLocaleString('pt-BR')}
          </p>
          {data.origin && (
            <p className="text-sm">
              Origem:{' '}
              {data.origin === 'external'
                ? 'exame externo'
                : 'pedido da clínica'}
            </p>
          )}
          {data.verificationCode && (
            <p className="break-all text-xs">
              Código de verificação: {data.verificationCode}
            </p>
          )}
          {data.resourceType === 'ClinicalDocument' &&
            data.type === 'exam_order' && (
              <Link
                className={cn(
                  buttonVariants({ variant: 'outline' }),
                  'h-auto min-h-11 max-w-full whitespace-normal',
                )}
                href={`/meu-historico/exames/enviar?patientId=${data.patientId}&orderDocumentId=${data.resourceId}`}
              >
                Enviar resultado deste pedido
              </Link>
            )}
          {data.files.map((file, index) => (
            <div
              key={file.id}
              className="flex flex-wrap items-center gap-3 border-t border-border pt-4"
            >
              <span className="text-sm">
                Arquivo {index + 1} ·{' '}
                {file.contentType === 'application/pdf' ? 'PDF' : 'Imagem'}
              </span>
              <Button
                disabled={busy}
                variant="outline"
                onClick={() => void openFile(file.id, 'preview')}
              >
                <Eye aria-hidden="true" className="size-4" />
                Visualizar arquivo {index + 1}
              </Button>
              <Button
                disabled={busy}
                variant="secondary"
                onClick={() => void openFile(file.id, 'download')}
              >
                <Download aria-hidden="true" className="size-4" />
                Baixar arquivo {index + 1}
              </Button>
            </div>
          ))}
          {!data.files.length && (
            <p className="text-sm">
              Nenhum arquivo disponível nesta publicação.
            </p>
          )}
          {busy && <p role="status">Conferindo acesso ao arquivo…</p>}
        </section>
      )}
      <ClinicalConfirmation
        open={!!preview}
        onOpenChange={(open) => {
          if (!open) close()
        }}
        title="Arquivo publicado"
        description={
          data ? publishedStatus(data) : 'Confira a publicação antes de abrir.'
        }
      >
        {preview &&
          (preview.contentType === 'application/pdf' ? (
            <iframe
              title="PDF publicado"
              src={preview.url}
              className="h-[55dvh] w-full rounded-lg border border-border"
            />
          ) : (
            <div className="relative h-[55dvh] w-full">
              <Image
                unoptimized
                fill
                sizes="90vw"
                src={preview.url}
                alt="Resultado publicado pela clínica"
                className="object-contain"
              />
            </div>
          ))}
        <p className="text-xs text-muted-foreground">
          Se não aparecer, feche e use Baixar arquivo para abri-lo no seu
          leitor.
        </p>
        <Button variant="outline" onClick={close}>
          Fechar arquivo
        </Button>
      </ClinicalConfirmation>
    </div>
  )
}
