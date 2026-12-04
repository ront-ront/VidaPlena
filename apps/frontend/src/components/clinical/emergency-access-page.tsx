'use client'
import { ShieldAlert } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/services/api-client'
import {
  type EmergencyContext,
  type EmergencyGrant,
  emergencyAccess,
  emergencyInput,
} from '@/services/emergency-access'
import { EmergencyClose } from './emergency-close'
import { ClinicalConfirmation } from './evolution-controls'
export function EmergencyAccessPage({
  patientId = '',
  grantId = '',
}: {
  patientId?: string
  grantId?: string
}) {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.includes('professional')) return <ForbiddenState />
  return (
    <Workspace
      key={`${user.id}:${patientId}:${grantId}`}
      initialPatientId={patientId}
      initialGrantId={grantId}
    />
  )
}
function Workspace({
  initialPatientId,
  initialGrantId,
}: {
  initialPatientId: string
  initialGrantId: string
}) {
  const [patientId, setPatientId] = useState(initialPatientId),
    [justification, setJustification] = useState(''),
    [context, setContext] = useState<
      (EmergencyContext & { receivedAt: number }) | null
    >(null),
    [grant, setGrant] = useState<EmergencyGrant | null>(null),
    [pendingId, setPendingId] = useState(initialGrantId),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [error, setError] = useState(''),
    [fieldError, setFieldError] = useState(''),
    [uncertain, setUncertain] = useState(false),
    [clock, setClock] = useState(0)
  useEffect(() => {
    if (!initialGrantId) return
    let active = true
    setBusy(true)
    emergencyAccess
      .detail(initialGrantId)
      .then(async (value) => {
        const ctx = await emergencyAccess.context(value.patientId)
        if (active) {
          setGrant(value)
          setPatientId(value.patientId)
          setContext({ ...ctx, receivedAt: performance.now() })
          setClock(performance.now())
        }
      })
      .catch(() => {
        if (active)
          setError(
            'Não foi possível conferir esta concessão. Ela pode não pertencer a você ou sua permissão mudou.',
          )
      })
      .finally(() => {
        if (active) setBusy(false)
      })
    return () => {
      active = false
    }
  }, [initialGrantId])
  useEffect(() => {
    if (grant?.status !== 'active') return
    const timer = setInterval(() => setClock(performance.now()), 500)
    return () => clearInterval(timer)
  }, [grant])
  const remaining =
      context && grant
        ? Date.parse(grant.expiresAt) -
          (Date.parse(context.serverNow) +
            Math.max(0, clock - context.receivedAt))
        : 0,
    active = grant?.status === 'active' && remaining > 0
  async function identify() {
    if (!z.uuid().safeParse(patientId).success) {
      setFieldError(
        'Informe o código válido do paciente, ou abra o acesso pela agenda/prontuário.',
      )
      return
    }
    setBusy(true)
    setError('')
    setFieldError('')
    setContext(null)
    try {
      const ctx = await emergencyAccess.context(patientId)
      setContext({ ...ctx, receivedAt: performance.now() })
      setClock(performance.now())
    } catch {
      setError(
        'Paciente indisponível para identificação. Confira o código e seu perfil profissional.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function refresh() {
    if (!pendingId || busy) return
    setBusy(true)
    setError('')
    setGrant(null)
    try {
      const value = await emergencyAccess.detail(pendingId),
        ctx = await emergencyAccess.context(value.patientId)
      setGrant(value)
      setPatientId(value.patientId)
      setContext({ ...ctx, receivedAt: performance.now() })
      setClock(performance.now())
      setUncertain(false)
    } catch {
      setContext(null)
      setError(
        'Não foi possível conferir o estado atual. Nenhum prontuário é aberto por esta tela sem autorização.',
      )
    } finally {
      setBusy(false)
    }
  }
  async function request() {
    if (!context || busy || uncertain || pendingId) return
    const parsed = emergencyInput.safeParse({
      patientId: context.patient.id,
      justification,
    })
    if (!parsed.success) {
      setConfirm(false)
      setFieldError('Informe uma justificativa de 1 a 1.000 caracteres.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const receipt = await emergencyAccess.request(
        parsed.data.patientId,
        parsed.data.justification,
      )
      setPendingId(receipt.grantId)
      const value = await emergencyAccess.detail(receipt.grantId)
      if (value.patientId !== context.patient.id)
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      setGrant(value)
      setClock(performance.now())
      setConfirm(false)
    } catch (cause) {
      setConfirm(false)
      setUncertain(
        !(cause instanceof ApiError) ||
          cause.status === 0 ||
          cause.status >= 500,
      )
      setError(
        cause instanceof ApiError && cause.status === 503
          ? 'Concessão indisponível: a autorização e o aviso de revisão precisam ser registrados juntos. Não foi possível confirmar o resultado.'
          : 'Não foi possível confirmar a concessão. Confira sua sessão e o estado antes de repetir; nenhuma repetição é automática.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-8">
      <header className="space-y-2">
        <h1 className="flex items-center gap-3 font-heading text-2xl font-semibold">
          <ShieldAlert
            aria-hidden="true"
            className="size-7 shrink-0 text-status-warning-foreground"
          />
          Acesso de urgência
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Acesso excepcional ao paciente em urgência. A justificativa será
          auditada e enviada para revisão do responsável, sem autorização
          permanente.
        </p>
      </header>
      {busy && <LoadingState label="Conferindo autorização…" />}
      {error && <ErrorState title="Acesso não confirmado" nextStep={error} />}
      {grant ? (
        <section
          className="space-y-4 rounded-2xl border border-border bg-card p-5"
          aria-label="Concessão de urgência"
        >
          <h2 className="text-lg font-semibold">
            {context?.patient.name ?? 'Paciente identificado'}
          </h2>
          <p
            role="status"
            className="rounded-xl bg-status-warning-background p-4 text-sm font-semibold text-status-warning-foreground"
          >
            {active
              ? 'Acesso de urgência ativo e auditado'
              : grant.status === 'closed'
                ? 'Acesso de urgência encerrado'
                : grant.status === 'revoked'
                  ? 'Acesso de urgência revogado'
                  : 'Acesso de urgência expirado'}
          </p>
          <p className="text-sm">
            Prazo: até {new Date(grant.expiresAt).toLocaleString('pt-BR')}
            {active ? ` · ${Math.ceil(remaining / 60000)} min restantes` : ''}
          </p>
          <p className="text-sm text-muted-foreground">
            Aviso de revisão registrado na fila de notificações. A entrega
            externa pode aguardar processamento; encerrar não elimina a revisão.
          </p>
          <div className="flex flex-wrap gap-3">
            {active && (
              <>
                <Link
                  className={buttonVariants({ variant: 'default' })}
                  href={`/prontuarios/${grant.patientId}`}
                >
                  Abrir prontuário autorizado
                </Link>
                <EmergencyClose
                  grantId={grant.grantId}
                  onClosed={(status) => {
                    setGrant({ ...grant, status })
                    setError('')
                  }}
                  onUnavailable={() => {
                    setGrant(null)
                    setContext(null)
                    setError(
                      'A autorização mudou. Atualize o estado antes de continuar.',
                    )
                  }}
                />
              </>
            )}
            <Button
              className="h-auto min-h-11 max-w-full whitespace-normal"
              disabled={busy}
              variant="outline"
              onClick={() => void refresh()}
            >
              Atualizar estado do acesso
            </Button>
            <Link
              className={buttonVariants({ variant: 'outline' })}
              href="/clinico/agenda"
            >
              Voltar à agenda clínica
            </Link>
          </div>
        </section>
      ) : (
        <form
          className="space-y-5 rounded-2xl border border-border bg-card p-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (pendingId) return
            if (!context) {
              void identify()
              return
            }
            if (
              !emergencyInput.safeParse({
                patientId: context.patient.id,
                justification,
              }).success
            ) {
              setFieldError(
                'Informe uma justificativa de 1 a 1.000 caracteres.',
              )
              return
            }
            setFieldError('')
            setConfirm(true)
          }}
        >
          <TextField
            id="emergency-patient"
            label="Código do paciente"
            help="Abra esta tela pelo prontuário indisponível ou informe o código do cadastro."
            value={patientId}
            disabled={busy || !!pendingId || uncertain}
            error={!context ? fieldError : undefined}
            onChange={(event) => {
              setPatientId(event.target.value)
              setContext(null)
              setFieldError('')
            }}
          />
          {!context ? (
            <Button
              className="h-auto min-h-11 max-w-full whitespace-normal"
              disabled={busy || uncertain || !!pendingId}
              type="submit"
            >
              Conferir paciente
            </Button>
          ) : (
            <>
              <div className="space-y-2 rounded-xl bg-secondary p-4">
                <h2 className="font-semibold">{context.patient.name}</h2>
                <p className="text-sm">
                  Duração máxima: {context.durationMinutes} min, conforme a
                  política da clínica.
                </p>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="emergency-justification">
                  Justificativa da urgência (obrigatória)
                </Label>
                <Textarea
                  id="emergency-justification"
                  value={justification}
                  maxLength={1000}
                  aria-invalid={!!fieldError}
                  aria-describedby={fieldError ? 'emergency-error' : undefined}
                  disabled={busy || uncertain}
                  className="min-h-40"
                  onChange={(event) => {
                    setJustification(event.target.value)
                    setFieldError('')
                  }}
                />
                {fieldError && (
                  <p
                    id="emergency-error"
                    role="alert"
                    className="text-sm text-destructive"
                  >
                    {fieldError}
                  </p>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Confirme o paciente. A concessão, cada leitura e o encerramento
                deixam registro de auditoria; o responsável será notificado para
                revisão.
              </p>
              <Button
                className="h-auto min-h-11 max-w-full whitespace-normal"
                disabled={busy || uncertain || !!pendingId}
                type="submit"
              >
                Revisar solicitação de urgência
              </Button>
            </>
          )}
          {pendingId && (
            <Button
              className="h-auto min-h-11 max-w-full whitespace-normal"
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void refresh()}
            >
              Conferir concessão registrada
            </Button>
          )}
          {uncertain && !pendingId && (
            <p role="alert" className="text-sm">
              A resposta pode ter se perdido. Consulte o responsável antes de
              criar outra concessão; recarregar não repete a solicitação.
            </p>
          )}
        </form>
      )}
      <ClinicalConfirmation
        open={confirm}
        onOpenChange={setConfirm}
        title="Solicitar acesso excepcional?"
        description="Confirme paciente, motivo e prazo. O acesso será auditado e encaminhado para revisão."
      >
        <p className="font-semibold">
          {context?.patient.name} · {context?.durationMinutes} min
        </p>
        <p className="whitespace-pre-wrap wrap-anywhere text-sm">
          {justification}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            disabled={busy}
            onClick={() => void request()}
          >
            Solicitar acesso de urgência
          </Button>
          <Button
            className="h-auto min-h-11 max-w-full whitespace-normal"
            disabled={busy}
            variant="outline"
            onClick={() => setConfirm(false)}
          >
            Voltar e revisar
          </Button>
        </div>
      </ClinicalConfirmation>
    </div>
  )
}
