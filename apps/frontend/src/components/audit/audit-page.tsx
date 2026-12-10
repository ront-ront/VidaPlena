'use client'

import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { FieldError, TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import {
  type AuditFilters,
  type AuditPage,
  audit,
  auditFiltersSchema,
} from '@/services/audit'
import {
  managementIndicators,
  monthPeriod,
} from '@/services/management-indicators'
import { AuditExport } from './audit-export'

const roleLabels: Record<string, string> = {
  admin: 'Admin',
  manager: 'Gestor',
  professional: 'Profissional',
  receptionist: 'Recepção',
  patient: 'Paciente',
}
function EventTable({ page, timeZone }: { page: AuditPage; timeZone: string }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[960px] text-left text-sm">
        <caption className="sr-only">
          Eventos de auditoria em ordem cronológica crescente
        </caption>
        <thead className="bg-muted">
          <tr>
            {[
              'Data e hora',
              'Ator',
              'Ação e recurso',
              'Origem',
              'Destaques',
            ].map((label) => (
              <th
                key={label}
                scope="col"
                className="whitespace-nowrap px-4 py-3 font-semibold"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {page.items.map((event) => (
            <tr key={event.id}>
              <td className="whitespace-nowrap px-4 py-3 align-top">
                {new Intl.DateTimeFormat('pt-BR', {
                  dateStyle: 'short',
                  timeStyle: 'medium',
                  timeZone,
                }).format(new Date(event.occurredAt))}
              </td>
              <td className="min-w-48 max-w-64 break-all px-4 py-3 align-top">
                <p>{event.actor.id ?? 'Sistema'}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {event.actor.roles
                    .map((role) => roleLabels[role] ?? 'Outro perfil')
                    .join(', ') || 'Automação'}
                </p>
              </td>
              <td className="min-w-64 max-w-96 break-all px-4 py-3 align-top">
                <p className="font-medium">{event.action}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {event.resource.type} · {event.resource.id}
                </p>
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer rounded py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Detalhes técnicos
                  </summary>
                  <dl className="space-y-1 py-2">
                    <dt className="font-semibold">
                      Identificador da requisição
                    </dt>
                    <dd>{event.requestId}</dd>
                    <dt className="font-semibold">Base de autorização</dt>
                    <dd>{event.authorizationBasis}</dd>
                  </dl>
                </details>
              </td>
              <td className="min-w-40 max-w-64 break-all px-4 py-3 align-top">
                <p>{event.origin.ip ?? 'Origem não informada'}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {event.origin.client ?? 'Cliente não informado'}
                </p>
              </td>
              <td className="min-w-40 px-4 py-3 align-top">
                <div className="flex flex-col items-start gap-2">
                  {event.urgency && (
                    <StatusBadge tone="warning" label="Acesso de urgência" />
                  )}
                  {event.permissionChange && (
                    <StatusBadge tone="info" label="Alteração de permissão" />
                  )}
                  {!event.urgency && !event.permissionChange && (
                    <span className="text-muted-foreground">
                      Evento regular
                    </span>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Panel() {
  const [timeZone, setTimeZone] = useState(''),
    [bootError, setBootError] = useState(false),
    [bootRevision, setBootRevision] = useState(0),
    [draft, setDraft] = useState({
      from: '',
      to: '',
      actorId: '',
      patientId: '',
      eventType: '',
    }),
    [applied, setApplied] = useState<AuditFilters | null>(null),
    [page, setPage] = useState<AuditPage | null>(null),
    [cursor, setCursor] = useState<string | undefined>(),
    [revision, setRevision] = useState(0),
    [reading, setReading] = useState(false),
    [error, setError] = useState(''),
    [validation, setValidation] = useState(''),
    [denied, setDenied] = useState(false)
  const deny = useCallback(() => {
    setDenied(true)
    setPage(null)
    setApplied(null)
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: bootRevision recupera contexto após erro.
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setBootError(false)
    void managementIndicators
      .context(controller.signal)
      .then((context) => {
        if (!active) return
        const period = monthPeriod(context.localDate)
        setTimeZone(context.clinicTimeZone)
        setDraft({ ...period, actorId: '', patientId: '', eventType: '' })
        setApplied(period)
      })
      .catch((failure) => {
        if (!active) return
        if (failure instanceof ApiError && [401, 403].includes(failure.status))
          deny()
        else setBootError(true)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [bootRevision, deny])
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision atualiza explicitamente a fotografia aplicada.
  useEffect(() => {
    if (!applied || denied) return
    let active = true
    const controller = new AbortController()
    setReading(true)
    setPage(null)
    setError('')
    void audit
      .list(applied, controller.signal, cursor)
      .then((result) => {
        if (active) setPage(result)
      })
      .catch((failure) => {
        if (!active) return
        if (failure instanceof ApiError && [401, 403].includes(failure.status))
          deny()
        else
          setError(
            failure instanceof ApiError && failure.status === 400
              ? 'A página ou os filtros são inválidos ou expiraram. Refaça a pesquisa a partir do início.'
              : 'A pesquisa não está disponível agora. Tente novamente.',
          )
      })
      .finally(() => {
        if (active) setReading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [applied, cursor, revision, denied, deny])
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = auditFiltersSchema.safeParse({
      from: draft.from,
      to: draft.to,
      ...(draft.actorId.trim() ? { actorId: draft.actorId.trim() } : {}),
      ...(draft.patientId.trim() ? { patientId: draft.patientId.trim() } : {}),
      ...(draft.eventType.trim() ? { eventType: draft.eventType.trim() } : {}),
    })
    if (!parsed.success)
      return setValidation(
        'Confira as datas, os identificadores UUID e o código do evento. A data final não pode anteceder a inicial.',
      )
    setValidation('')
    setPage(null)
    setCursor(undefined)
    setApplied(parsed.data)
  }
  if (denied) return <ForbiddenState />
  return (
    <div className="min-w-0 space-y-6">
      <div className="max-w-3xl space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Privacidade e controle de acesso
        </p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Auditoria
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Consulte os registros de acesso e alterações para apuração. Esta área
          apresenta metadados, sem abrir o conteúdo clínico. A própria consulta
          é registrada.
        </p>
      </div>
      {!applied && !bootError && (
        <LoadingState label="Preparando pesquisa de auditoria…" />
      )}
      {bootError && (
        <ErrorState
          title="Pesquisa indisponível"
          nextStep="Não foi possível carregar o calendário da clínica. Tente novamente."
          onRetry={() => setBootRevision((value) => value + 1)}
        />
      )}
      {applied && (
        <>
          <Card>
            <form
              onSubmit={apply}
              noValidate
              aria-label="Pesquisar auditoria"
              className="space-y-4"
            >
              <h2 className="font-heading text-xl font-semibold">
                Filtros de pesquisa
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <TextField
                  id="audit-from"
                  type="date"
                  label="Data inicial"
                  value={draft.from}
                  onChange={(event) =>
                    setDraft({ ...draft, from: event.target.value })
                  }
                />
                <TextField
                  id="audit-to"
                  type="date"
                  label="Data final"
                  value={draft.to}
                  onChange={(event) =>
                    setDraft({ ...draft, to: event.target.value })
                  }
                />
                <TextField
                  id="audit-event"
                  label="Código do evento (opcional)"
                  help="Código exato, por exemplo: access.roles_changed."
                  value={draft.eventType}
                  maxLength={100}
                  onChange={(event) =>
                    setDraft({ ...draft, eventType: event.target.value })
                  }
                />
                <TextField
                  id="audit-actor"
                  label="ID do usuário (opcional)"
                  help="Identificador UUID da conta; não informe nome ou e-mail."
                  value={draft.actorId}
                  onChange={(event) =>
                    setDraft({ ...draft, actorId: event.target.value })
                  }
                />
                <TextField
                  id="audit-patient"
                  label="ID do paciente (opcional)"
                  help="Identificador UUID; este filtro não abre o prontuário."
                  value={draft.patientId}
                  onChange={(event) =>
                    setDraft({ ...draft, patientId: event.target.value })
                  }
                />
              </div>
              {validation && <FieldError>{validation}</FieldError>}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  Datas inclusivas · fuso da clínica: {timeZone}
                </p>
                <Button type="submit">Pesquisar eventos</Button>
              </div>
            </form>
          </Card>
          <section
            aria-labelledby="audit-results-heading"
            className="min-w-0 space-y-4"
          >
            <h2
              id="audit-results-heading"
              className="font-heading text-xl font-semibold"
            >
              Eventos encontrados
            </h2>
            <p className="text-sm text-muted-foreground">
              Pesquisa aplicada: {applied.from.split('-').reverse().join('/')} a{' '}
              {applied.to.split('-').reverse().join('/')} · ordem do mais antigo
              ao mais recente.
            </p>
            <p className="break-all text-xs leading-6 text-muted-foreground">
              Usuário: {applied.actorId ?? 'Todos'} · Paciente:{' '}
              {applied.patientId ?? 'Todos'} · Evento:{' '}
              {applied.eventType ?? 'Todos'}
            </p>
            {reading && <LoadingState label="Consultando eventos…" />}
            {error && (
              <ErrorState
                title="Não foi possível pesquisar"
                nextStep={error}
                onRetry={() => {
                  setCursor(undefined)
                  setRevision((value) => value + 1)
                }}
                retryLabel="Pesquisar desde o início"
              />
            )}
            {page &&
              (page.items.length ? (
                <EventTable page={page} timeZone={timeZone} />
              ) : (
                <EmptyState
                  title="Nenhum evento encontrado"
                  description="A consulta foi registrada. Amplie o período ou revise os filtros para pesquisar novamente."
                />
              ))}
            {page && (
              <nav
                aria-label="Páginas da auditoria"
                className="flex flex-wrap justify-end gap-2"
              >
                {cursor && (
                  <Button
                    variant="outline"
                    onClick={() => setCursor(undefined)}
                  >
                    Voltar ao início
                  </Button>
                )}
                {page.nextCursor && (
                  <Button
                    variant="outline"
                    onClick={() => setCursor(page.nextCursor ?? undefined)}
                  >
                    Próxima página
                  </Button>
                )}
              </nav>
            )}
          </section>
          <AuditExport filters={applied} onDenied={deny} />
        </>
      )}
    </div>
  )
}
export function AuditPageView() {
  const { status, user } = useAuth()
  if (status !== 'authenticated' || !user) return <LoadingState />
  if (
    !user.roles.includes('admin') &&
    !(
      user.roles.includes('manager') && user.permissions.includes('privacy.dpo')
    )
  )
    return <ForbiddenState />
  return (
    <Panel
      key={`${user.id}:${user.roles.join(',')}:${user.permissions.join(',')}`}
    />
  )
}
