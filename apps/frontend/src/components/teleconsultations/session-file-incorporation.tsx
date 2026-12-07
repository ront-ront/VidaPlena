'use client'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { ClinicalConfirmation } from '@/components/clinical/evolution-controls'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import { ApiError } from '@/services/api-client'
import { clinicalRecords } from '@/services/clinical-records'
import { type SessionFile, sessionFiles } from '@/services/session-files'
export function SessionFileIncorporation({
  appointmentId,
  sessionId,
  patientId,
  file,
  onClose,
  onSaved,
  onUnavailable,
}: {
  appointmentId: string
  sessionId: string
  patientId: string
  file: SessionFile
  onClose: () => void
  onSaved: () => void
  onUnavailable: (error: unknown) => void
}) {
  const [encounterId, setEncounterId] = useState<string | null>(null),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [reason, setReason] = useState(''),
    [error, setError] = useState('')
  const request = useRef<AbortController | null>(null),
    alive = useRef(false)
  usePanelGuard(!!reason, busy)
  useEffect(() => {
    alive.current = true
    const controller = new AbortController()
    void clinicalRecords
      .header(patientId, controller.signal)
      .then((header) => {
        if (controller.signal.aborted) return
        if (
          header.linkBasis.kind !== 'care_link' ||
          header.linkBasis.scope !== 'during' ||
          header.currentEncounter?.appointmentId !== appointmentId ||
          header.currentEncounter.status !== 'in_progress'
        ) {
          setError(
            'Inicie o atendimento desta consulta no painel do prontuário antes de incorporar o arquivo.',
          )
          return
        }
        setEncounterId(header.currentEncounter.id)
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof ApiError
              ? cause.message
              : 'Não foi possível conferir o atendimento.',
          )
          onUnavailable(cause)
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => {
      alive.current = false
      controller.abort()
      request.current?.abort()
    }
  }, [patientId, appointmentId, onUnavailable])
  async function save() {
    if (!encounterId || request.current) return
    const parsed = z.string().trim().min(1).max(1000).safeParse(reason)
    if (!parsed.success) {
      setError('Informe uma justificativa de até 1.000 caracteres.')
      return
    }
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    setError('')
    try {
      await sessionFiles.attach(
        appointmentId,
        sessionId,
        file.sharedFileId,
        { patientId, encounterId, reason: parsed.data },
        controller.signal,
      )
      if (alive.current && !controller.signal.aborted) onSaved()
    } catch (cause) {
      if (alive.current && !controller.signal.aborted) {
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'Não foi possível incorporar. Confira e tente novamente.',
        )
        onUnavailable(cause)
      }
    } finally {
      if (request.current === controller) {
        request.current = null
        if (alive.current) setBusy(false)
      }
    }
  }
  return (
    <ClinicalConfirmation
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose()
      }}
      title="Incorporar arquivo ao prontuário"
      description="A incorporação é permanente e vinculada ao atendimento. Não altera uma evolução assinada e não publica o arquivo no portal."
    >
      {loading ? (
        <LoadingState label="Conferindo vínculo e atendimento…" />
      ) : (
        <>
          <Label htmlFor="session-file-reason">
            Justificativa da incorporação
          </Label>
          <Textarea
            id="session-file-reason"
            value={reason}
            maxLength={1000}
            disabled={busy || !encounterId}
            onChange={(event) => setReason(event.target.value)}
          />
        </>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          disabled={loading || busy || !encounterId || !reason.trim()}
          onClick={() => void save()}
        >
          {busy ? 'Incorporando…' : 'Confirmar incorporação'}
        </Button>
        <Button variant="outline" disabled={busy} onClick={onClose}>
          Voltar
        </Button>
      </div>
    </ClinicalConfirmation>
  )
}
