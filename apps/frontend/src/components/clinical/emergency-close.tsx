'use client'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { ApiError } from '@/services/api-client'
import { emergencyAccess } from '@/services/emergency-access'
import { ClinicalConfirmation } from './evolution-controls'
export function EmergencyClose({
  grantId,
  onClosed,
  onUnavailable,
}: {
  grantId: string
  onClosed: (status: 'closed' | 'expired' | 'revoked') => void
  onUnavailable: () => void
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function close() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await emergencyAccess.close(grantId)
      setOpen(false)
      onClosed('closed')
    } catch {
      try {
        const current = await emergencyAccess.detail(grantId)
        if (current.status !== 'active') {
          setOpen(false)
          onClosed(current.status)
          return
        }
        setError(
          'O acesso ainda está ativo. Não foi possível encerrá-lo; tente novamente ou contate o responsável.',
        )
      } catch (cause) {
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        ) {
          setOpen(false)
          onUnavailable()
          return
        }
        setError(
          'Não foi possível conferir o encerramento. Atualize o acesso antes de continuar.',
        )
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Button
        className="h-auto min-h-11 max-w-full whitespace-normal"
        variant="outline"
        onClick={() => setOpen(true)}
      >
        Encerrar acesso de urgência
      </Button>
      <ClinicalConfirmation
        open={open}
        onOpenChange={setOpen}
        title="Encerrar acesso de urgência?"
        description="Esta autorização excepcional deixa de permitir acesso ao prontuário. A concessão e sua revisão ficam registradas."
      >
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            variant="destructive"
            disabled={busy}
            onClick={() => void close()}
          >
            {busy ? 'Encerrando…' : 'Confirmar encerramento'}
          </Button>
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            variant="outline"
            disabled={busy}
            onClick={() => setOpen(false)}
          >
            Manter acesso
          </Button>
        </div>
      </ClinicalConfirmation>
    </>
  )
}
