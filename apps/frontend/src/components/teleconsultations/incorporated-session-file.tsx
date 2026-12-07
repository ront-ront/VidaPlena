'use client'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import {
  clinicalDate,
  useClinicalRecord,
} from '@/components/clinical/clinical-record-shell'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import { sessionFiles } from '@/services/session-files'
import { SessionFileDownload } from './session-file-download'
export function IncorporatedSessionFile({
  incorporationId,
}: {
  incorporationId: string
}) {
  const { header, clinicTimeZone } = useClinicalRecord()
  const key = `${incorporationId}:${header.recordId}:${header.linkBasis.id}:${header.linkBasis.scope}:${header.linkBasis.expiresAt}`
  const [data, setData] = useState<{
      key: string
      file: Awaited<ReturnType<typeof sessionFiles.clinical>>
    } | null>(null),
    [error, setError] = useState(false),
    [epoch, setEpoch] = useState(0)
  useEffect(() => {
    void epoch
    const controller = new AbortController()
    setData(null)
    setError(false)
    if (!z.uuid().safeParse(incorporationId).success) {
      setError(true)
      return
    }
    void sessionFiles
      .clinical(incorporationId, controller.signal)
      .then((file) => {
        if (controller.signal.aborted) return
        if (file.incorporation.recordId !== header.recordId) {
          setError(true)
          return
        }
        setData({ key, file })
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [key, incorporationId, header.recordId, epoch])
  if (error)
    return (
      <ErrorState
        title="Arquivo clínico indisponível"
        nextStep="Confira seu acesso ao prontuário e tente novamente. Nenhum conteúdo do arquivo está sendo exibido."
        onRetry={() => setEpoch((value) => value + 1)}
      />
    )
  const file = data?.key === key ? data.file : null
  if (!file) return <LoadingState label="Conferindo arquivo incorporado…" />
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-xl font-semibold">Arquivo da teleconsulta</h2>
      <StatusBadge tone="success" label="Incorporado ao prontuário" />
      <p className="text-sm">
        Registrado em{' '}
        {clinicalDate(file.incorporation.incorporatedAt, clinicTimeZone)} ·
        arquivo{' '}
        {file.contentType === 'application/pdf'
          ? 'PDF'
          : file.contentType === 'image/png'
            ? 'PNG'
            : 'JPG'}
        .
      </p>
      <p className="text-xs leading-5 text-muted-foreground">
        Original preservado, vinculado ao atendimento. A incorporação não
        disponibiliza automaticamente o arquivo no portal do paciente.
      </p>
      <SessionFileDownload
        file={file}
        resolve={async (signal) => {
          const fresh = await sessionFiles.clinical(incorporationId, signal)
          if (fresh.incorporation.recordId !== header.recordId)
            throw new ApiError(502, 'SERVICE_UNAVAILABLE')
          return fresh
        }}
        onUnavailable={() => {
          setData(null)
          setError(true)
        }}
      />
    </section>
  )
}
