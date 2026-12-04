'use client'
import { useCallback, useEffect, useState } from 'react'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { ApiError } from '@/services/api-client'
import { clinicalRecords } from '@/services/clinical-records'
import { type ExamUploadContext, examUploads } from '@/services/exam-uploads'
import { UploadEditor } from './upload-editor'
export function UploadScope({
  subject,
  audience,
  hintDocumentId,
  onLockedChange,
}: {
  subject: { patientId: string; fullName: string }
  audience: 'patient' | 'reception'
  hintDocumentId: string
  onLockedChange: (locked: boolean) => void
}) {
  const [data, setData] = useState<{
      policy: ExamUploadContext
      zone: string
    } | null>(null),
    [error, setError] = useState<unknown>(null),
    [reload, setReload] = useState(0),
    patientId = subject.patientId
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload revalida consentimento e regras vigentes; editor é desmontado entre autorizações.
  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(null)
    Promise.all([
      examUploads.context(patientId, controller.signal),
      clinicalRecords.context(controller.signal),
    ])
      .then(([policy, context]) => {
        if (!controller.signal.aborted)
          setData({ policy, zone: context.clinicTimeZone })
      })
      .catch((cause) => {
        if (!controller.signal.aborted) setError(cause)
      })
    return () => controller.abort()
  }, [patientId, reload])
  const fail = useCallback((cause: unknown) => {
    setData(null)
    setError(cause)
  }, [])
  if (error)
    return (
      <ErrorState
        title="Envio de resultado indisponível"
        nextStep={
          error instanceof ApiError &&
          [401, 403, 404, 409].includes(error.status)
            ? 'Confira consentimento, representação e permissão para esta pessoa. Procure a clínica se precisar de ajuda.'
            : 'Não foi possível conferir os limites e a autorização de envio. Tente novamente.'
        }
        onRetry={() => setReload((n) => n + 1)}
      />
    )
  if (!data)
    return (
      <LoadingState label="Conferindo autorização e limites do resultado…" />
    )
  return (
    <UploadEditor
      key={`${patientId}:${reload}`}
      subject={subject}
      audience={audience}
      policy={data.policy}
      zone={data.zone}
      hintDocumentId={hintDocumentId}
      onLockedChange={onLockedChange}
      onDenied={fail}
    />
  )
}
