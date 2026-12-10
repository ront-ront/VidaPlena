'use client'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FieldError, Label } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/services/api-client'
import {
  explanationSchema,
  privacy,
  type SubjectDecision,
  type SubjectReceipt,
  type SubjectRequest,
} from '@/services/privacy'

export const kindLabels = {
  access: 'Acesso aos dados',
  export: 'Exportação dos dados',
  correction: 'Correção cadastral',
  erasure: 'Eliminação de dados',
}
export const decisionLabels = {
  approved: 'Aprovar',
  denied: 'Negar',
  retained: 'Preservar por guarda',
  referred: 'Encaminhar para análise',
}
export function RequestDetail({
  item,
  timeZone,
  onSaved,
  onRefresh,
  onDenied,
}: {
  item: SubjectRequest
  timeZone: string
  onSaved: (receipt: SubjectReceipt) => void
  onRefresh: (message: string) => void
  onDenied: () => void
}) {
  const allowed: SubjectDecision[] =
    item.kind === 'erasure'
      ? ['retained']
      : item.kind === 'correction'
        ? ['referred', 'denied']
        : ['approved', 'denied', 'referred', 'retained']
  const [decision, setDecision] = useState<SubjectDecision>(allowed[0]),
    [explanation, setExplanation] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const active = useRef(false),
    controller = useRef<AbortController | null>(null),
    lock = useRef(false)
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      controller.current?.abort()
    }
  }, [])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current || item.status !== 'open') return
    const parsed = explanationSchema.safeParse(explanation)
    if (!parsed.success)
      return setError(
        'Explique a decisão em até 2.000 caracteres. O campo não pode ficar em branco.',
      )
    lock.current = true
    setBusy(true)
    setError('')
    const operation = new AbortController()
    controller.current = operation
    try {
      const receipt = await privacy.resolve(
        item.id,
        decision,
        parsed.data,
        operation.signal,
      )
      if (active.current && !operation.signal.aborted) onSaved(receipt)
    } catch (failure) {
      if (!active.current || operation.signal.aborted) return
      if (failure instanceof ApiError && [401, 403].includes(failure.status))
        onDenied()
      else if (failure instanceof ApiError && failure.status === 400)
        setError('Confira a decisão e a explicação antes de confirmar.')
      else
        onRefresh(
          failure instanceof ApiError && failure.status === 409
            ? 'O pedido já foi decidido ou a decisão não é compatível. A fila foi atualizada; revise o estado atual.'
            : 'Não foi possível confirmar o resultado da decisão. A fila foi atualizada antes de qualquer nova tentativa.',
        )
    } finally {
      if (active.current) {
        lock.current = false
        setBusy(false)
      }
    }
  }
  const date = (value: string) =>
    new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(value))
  return (
    <Card className="min-w-0 space-y-4">
      <h2 className="font-heading text-xl font-semibold">
        Revisar solicitação
      </h2>
      <div className="space-y-1 text-sm">
        <p className="font-semibold">{kindLabels[item.kind]}</p>
        <p className="break-all text-xs text-muted-foreground">
          Protocolo: {item.id}
        </p>
        <p className="break-all text-xs text-muted-foreground">
          Paciente: {item.subjectPatientId} · Solicitante:{' '}
          {item.requesterUserId}
        </p>
        <p>
          Recebido em {date(item.submittedAt)} · prazo: {date(item.dueAt)}
        </p>
      </div>
      {item.status === 'resolved' ? (
        <div className="space-y-2 rounded-xl bg-muted p-4 text-sm">
          <p className="font-semibold">
            {item.resolution
              ? decisionLabels[item.resolution.decision]
              : 'Pedido resolvido'}
          </p>
          <p className="whitespace-pre-wrap break-words">
            {item.resolution?.explanation}
          </p>
          <p className="break-all text-xs text-muted-foreground">
            Responsável: {item.handledBy ?? 'Não informado'}
            {item.completedAt ? ` · ${date(item.completedAt)}` : ''}
          </p>
        </div>
      ) : (
        <form
          aria-label="Decidir solicitação"
          onSubmit={save}
          noValidate
          className="space-y-4"
        >
          {item.kind === 'erasure' && (
            <p className="rounded-xl bg-muted p-4 text-sm leading-6">
              A eliminação depende de validação jurídica. Nesta versão, a
              decisão registra a preservação por guarda e não exclui dados.
            </p>
          )}
          {item.kind === 'correction' && (
            <p className="text-sm leading-6 text-muted-foreground">
              Encaminhar registra a necessidade de análise; não altera o
              cadastro automaticamente.
            </p>
          )}
          {(item.kind === 'access' || item.kind === 'export') && (
            <p className="text-sm leading-6 text-muted-foreground">
              A aprovação gera um pacote de cadastro e consentimentos para o
              titular. O pacote atual não contém o prontuário integral. Esta
              área não permite baixá-lo.
            </p>
          )}
          <div className="grid gap-2">
            <Label htmlFor="privacy-decision">Decisão</Label>
            <select
              id="privacy-decision"
              className="min-h-11 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={decision}
              disabled={busy}
              onChange={(event) =>
                setDecision(event.target.value as SubjectDecision)
              }
            >
              {allowed.map((value) => (
                <option value={value} key={value}>
                  {decisionLabels[value]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="privacy-explanation">Explicação da decisão</Label>
            <Textarea
              id="privacy-explanation"
              value={explanation}
              disabled={busy}
              maxLength={2000}
              onChange={(event) => setExplanation(event.target.value)}
            />
          </div>
          <p className="text-xs leading-5 text-muted-foreground">
            A decisão, o responsável e o horário ficam registrados. Esta tela
            não permite alterar uma decisão concluída.
          </p>
          {error && <FieldError>{error}</FieldError>}
          <Button type="submit" disabled={busy}>
            {busy ? 'Registrando…' : 'Confirmar decisão'}
          </Button>
        </form>
      )}
    </Card>
  )
}
