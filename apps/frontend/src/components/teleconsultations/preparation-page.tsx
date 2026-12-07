'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import {
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import {
  currentDeviceCheck,
  type DeviceCheckResult,
  type TeleconsultTerms,
  teleconsultations,
} from '@/services/teleconsultations'
import { type VideoRole, videoSessions } from '@/services/video-sessions'
import { DeviceCheck } from './device-check'
import { type PreparedVideoEntry, useVideoEntry } from './video-entry-provider'

export function PreparationPage({
  appointmentId,
  onEnter,
}: {
  appointmentId: string
  onEnter?: (entry: PreparedVideoEntry) => void
}) {
  const { user } = useAuth()
  const allowed = !!user?.roles.some(
    (role) => role === 'patient' || role === 'professional',
  )
  if (!user) return <LoadingState />
  if (!allowed) return <ForbiddenState />
  if (!z.uuid().safeParse(appointmentId).success)
    return (
      <ErrorState
        title="Consulta indisponível"
        nextStep="Volte às suas consultas e selecione um atendimento online."
      />
    )
  return (
    <Preparation
      key={`${user.id}:${appointmentId}`}
      appointmentId={appointmentId}
      canConsent={user.roles.includes('patient')}
      onEnter={onEnter}
    />
  )
}
function Preparation({
  appointmentId,
  canConsent: patientRoleAvailable,
  onEnter,
}: {
  appointmentId: string
  canConsent: boolean
  onEnter?: (entry: PreparedVideoEntry) => void
}) {
  const handoff = useVideoEntry(),
    router = useRouter()
  const [terms, setTerms] = useState<TeleconsultTerms | null>(null),
    [participantRole, setParticipantRole] = useState<VideoRole | null>(null),
    [loading, setLoading] = useState(true),
    [reload, setReload] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [accepted, setAccepted] = useState(false),
    [check, setCheck] = useState<DeviceCheckResult | null>(null)
  const canConsent =
    participantRole === null
      ? patientRoleAvailable
      : participantRole === 'patient'
  const returnTo = canConsent ? '/minhas-consultas' : '/clinico/agenda'
  const gate = useRef(false),
    generation = useRef(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload solicita uma nova leitura explícita do servidor.
  useEffect(() => {
    const current = ++generation.current,
      controller = new AbortController()
    setTerms(null)
    setLoading(true)
    setError('')
    setAccepted(false)
    Promise.all([
      teleconsultations.terms(appointmentId, controller.signal),
      videoSessions.role(appointmentId, controller.signal),
    ])
      .then(([value, role]) => {
        if (current === generation.current) {
          setTerms(value)
          setParticipantRole(role)
        }
      })
      .catch((cause) => {
        if (current === generation.current)
          setError(
            cause instanceof ApiError
              ? cause.message
              : 'Não foi possível carregar o termo. Tente novamente.',
          )
      })
      .finally(() => {
        if (current === generation.current) setLoading(false)
      })
    return () => {
      generation.current++
      controller.abort()
    }
  }, [appointmentId, reload])
  async function respond(value: boolean) {
    if (!terms || gate.current || (value && !accepted)) return
    gate.current = true
    setBusy(true)
    setError('')
    const current = generation.current
    try {
      await teleconsultations.consent(
        appointmentId,
        terms.teleconsultTerm.version,
        value,
      )
      const updated = await teleconsultations.terms(appointmentId)
      if (current === generation.current) {
        setTerms(updated)
        setAccepted(false)
      }
    } catch (cause) {
      if (current === generation.current) {
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'Não foi possível registrar sua decisão. Tente novamente.',
        )
        if (cause instanceof ApiError && cause.status === 409) {
          setTerms(null)
          setAccepted(false)
        }
      }
    } finally {
      if (current === generation.current) setBusy(false)
      gate.current = false
    }
  }
  const refused = terms?.teleconsultConsentStatus === 'refused',
    ready =
      terms?.teleconsultConsentStatus === 'accepted' &&
      currentDeviceCheck(check)
  return (
    <div className="mx-auto min-w-0 max-w-4xl space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-wider text-primary">
          Atendimento online
        </p>
        <h1 className="font-heading text-3xl font-semibold">
          Prepare sua teleconsulta
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Leia o termo e confira os dispositivos que usará na consulta. O
          consentimento para gravar, se solicitado, é uma decisão separada.
        </p>
      </header>
      {loading ? (
        <LoadingState label="Carregando o termo da teleconsulta…" />
      ) : (
        <>
          {error && (
            <ErrorState
              title="Não foi possível concluir o preparo"
              nextStep={error}
              onRetry={() => setReload((v) => v + 1)}
              retryLabel="Atualizar termo"
            />
          )}
          {terms && (
            <section
              aria-labelledby="teleconsult-term"
              className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="teleconsult-term"
                  className="font-heading text-xl font-semibold"
                >
                  Consentimento para teleconsulta
                </h2>
                <StatusBadge
                  tone={
                    terms.teleconsultConsentStatus === 'accepted'
                      ? 'success'
                      : refused
                        ? 'warning'
                        : 'neutral'
                  }
                  label={
                    terms.teleconsultConsentStatus === 'accepted'
                      ? 'Aceite registrado'
                      : refused
                        ? 'Termo recusado'
                        : terms.teleconsultConsentStatus === 'outdated'
                          ? 'Termo atualizado'
                          : 'Aceite pendente'
                  }
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Versão {terms.teleconsultTerm.version}
              </p>
              <section
                className="whitespace-pre-wrap wrap-anywhere rounded-xl bg-muted p-4 text-sm leading-7"
                aria-label="Texto do termo de teleconsulta"
              >
                {terms.teleconsultTerm.text}
              </section>
              {canConsent && terms.teleconsultConsentStatus !== 'accepted' && (
                <>
                  <label className="flex min-h-11 items-start gap-3 text-sm leading-6">
                    <input
                      type="checkbox"
                      className="mt-1 size-5 shrink-0 accent-primary"
                      checked={accepted}
                      disabled={busy}
                      onChange={(event) => setAccepted(event.target.checked)}
                    />
                    Li o termo e aceito o atendimento por teleconsulta para mim
                    ou para o dependente que represento.
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      disabled={busy || !accepted}
                      onClick={() => respond(true)}
                    >
                      {busy ? 'Registrando…' : 'Registrar aceite'}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => respond(false)}
                    >
                      Não aceito o termo
                    </Button>
                  </div>
                </>
              )}
              {!canConsent && terms.teleconsultConsentStatus !== 'accepted' && (
                <div className="space-y-3">
                  <p role="status" className="text-sm">
                    O paciente ou responsável legal precisa registrar o aceite
                    na própria conta antes de entrar na chamada.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setReload((value) => value + 1)}
                  >
                    Verificar aceite do paciente
                  </Button>
                </div>
              )}
              {refused && (
                <p
                  role="status"
                  className="rounded-xl bg-muted p-4 text-sm leading-6"
                >
                  Sua recusa foi registrada. O vídeo permanece bloqueado; a
                  consulta continua agendada. Use Minhas consultas para
                  solicitar a troca para presencial ou procure a recepção.
                </p>
              )}
            </section>
          )}
          {terms && (
            <DeviceCheck
              appointmentId={appointmentId}
              onResult={setCheck}
              disabled={busy || refused}
              fallbackHref={returnTo}
            />
          )}
          {ready && (
            <div className="space-y-4">
              <SuccessNotice
                title="Preparo concluído"
                description="Consentimento registrado e dispositivos verificados."
              />
              <Button
                type="button"
                onClick={() => {
                  if (
                    !check ||
                    !currentDeviceCheck(check) ||
                    !terms ||
                    terms.teleconsultConsentStatus !== 'accepted'
                  )
                    return
                  const value = {
                    check,
                    termVersion: terms.teleconsultTerm.version,
                  }
                  handoff.save(value)
                  if (onEnter) onEnter(value)
                  else router.push(`/teleconsultas/${appointmentId}/sala`)
                }}
              >
                Entrar na chamada
              </Button>
            </div>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          nativeButton={false}
          variant="outline"
          render={<Link href={returnTo} />}
        >
          Voltar às consultas
        </Button>
        <Link
          href={returnTo}
          className="inline-flex min-h-11 items-center font-semibold text-primary underline"
        >
          Solicitar atendimento presencial
        </Link>
      </div>
    </div>
  )
}
