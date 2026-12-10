'use client'

import Link from 'next/link'
import { type FormEvent, useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import { managementIndicators } from '@/services/management-indicators'
import {
  privacy,
  type QueueFilters,
  type SubjectQueue,
  type SubjectReceipt,
  type SubjectRequest,
} from '@/services/privacy'
import { ConsentHistory } from './consent-history'
import { decisionLabels, kindLabels, RequestDetail } from './request-detail'

const preservedLabels: Record<string, string> = {
  'patient.identity': 'Identificação mínima',
  'consent.history': 'Histórico de consentimentos',
  'audit.history': 'Auditoria',
  'clinical.record': 'Prontuário',
  'fiscal.data': 'Dados fiscais',
}
function Panel({ canReadConsents }: { canReadConsents: boolean }) {
  const [timeZone, setTimeZone] = useState(''),
    [bootError, setBootError] = useState(false),
    [bootRevision, setBootRevision] = useState(0),
    [draft, setDraft] = useState({ status: 'open', kind: '', overdue: false }),
    [applied, setApplied] = useState<QueueFilters>({ status: 'open' }),
    [page, setPage] = useState<SubjectQueue | null>(null),
    [cursor, setCursor] = useState<string | undefined>(),
    [revision, setRevision] = useState(0),
    [error, setError] = useState(''),
    [denied, setDenied] = useState(false),
    [selected, setSelected] = useState<SubjectRequest | null>(null),
    [receipt, setReceipt] = useState<SubjectReceipt | null>(null),
    [notice, setNotice] = useState('')
  const deny = useCallback(() => {
    setDenied(true)
    setPage(null)
    setSelected(null)
    setReceipt(null)
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: bootRevision renova contexto de calendário após erro.
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setBootError(false)
    void managementIndicators
      .context(controller.signal)
      .then((context) => {
        if (active) setTimeZone(context.clinicTimeZone)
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
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision renova a fila depois de decisão ou atualização explícita.
  useEffect(() => {
    if (!timeZone || denied) return
    let active = true
    const controller = new AbortController()
    setPage(null)
    setSelected(null)
    setError('')
    void privacy
      .queue(applied, controller.signal, cursor)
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
              ? 'A página não é válida para este recorte. Atualize a fila a partir do início.'
              : 'Não foi possível consultar a fila. Tente novamente.',
          )
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [timeZone, applied, cursor, revision, denied, deny])
  function refresh(message = '') {
    setSelected(null)
    setPage(null)
    setCursor(undefined)
    setNotice(message)
    setRevision((value) => value + 1)
  }
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSelected(null)
    setPage(null)
    setCursor(undefined)
    setReceipt(null)
    setNotice('')
    setApplied({
      ...(draft.kind
        ? { kind: draft.kind as NonNullable<QueueFilters['kind']> }
        : {}),
      ...(draft.status
        ? { status: draft.status as NonNullable<QueueFilters['status']> }
        : {}),
      overdue: draft.overdue,
    })
  }
  const date = (value: string) =>
    new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(value))
  if (denied) return <ForbiddenState />
  const selectClass =
    'min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
  return (
    <div className="min-w-0 space-y-6">
      <div className="max-w-3xl space-y-2">
        <p className="text-sm font-medium text-muted-foreground">
          Privacidade e direitos dos titulares
        </p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          Solicitações dos titulares
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Acompanhe prazos, revise consentimentos e registre a resposta aos
          pedidos. Esta área não concede acesso ao conteúdo clínico.
        </p>
      </div>
      {!timeZone && !bootError && (
        <LoadingState label="Preparando fila de solicitações…" />
      )}
      {bootError && (
        <ErrorState
          title="Fila indisponível"
          nextStep="Não foi possível carregar o calendário da clínica. Tente novamente."
          onRetry={() => setBootRevision((value) => value + 1)}
        />
      )}
      {timeZone && (
        <>
          <Card>
            <form
              aria-label="Filtrar solicitações"
              onSubmit={apply}
              className="space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="privacy-kind">Tipo de solicitação</Label>
                  <select
                    id="privacy-kind"
                    className={selectClass}
                    value={draft.kind}
                    onChange={(event) =>
                      setDraft({ ...draft, kind: event.target.value })
                    }
                  >
                    <option value="">Todos os tipos</option>
                    {Object.entries(kindLabels).map(([value, label]) => (
                      <option value={value} key={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="privacy-status">Situação</Label>
                  <select
                    id="privacy-status"
                    className={selectClass}
                    value={draft.status}
                    onChange={(event) =>
                      setDraft({
                        ...draft,
                        status: event.target.value,
                        overdue:
                          event.target.value === 'resolved'
                            ? false
                            : draft.overdue,
                      })
                    }
                  >
                    <option value="open">Pendentes</option>
                    <option value="resolved">Resolvidas</option>
                    <option value="">Todas as situações</option>
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  className="flex min-h-11 items-center gap-3 text-sm"
                  htmlFor="privacy-overdue"
                >
                  <input
                    id="privacy-overdue"
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={draft.overdue}
                    disabled={draft.status === 'resolved'}
                    onChange={(event) =>
                      setDraft({ ...draft, overdue: event.target.checked })
                    }
                  />
                  Somente prazos vencidos
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => refresh()}
                  >
                    Atualizar fila
                  </Button>
                  <Button type="submit">Aplicar filtros</Button>
                </div>
              </div>
            </form>
          </Card>
          {notice && (
            <ErrorState title="Revise o estado do pedido" nextStep={notice} />
          )}
          {receipt && (
            <div className="space-y-3">
              <SuccessNotice
                title="Decisão registrada"
                description={`${decisionLabels[receipt.resolution.decision]} · protocolo ${receipt.requestId}`}
              />
              <p className="whitespace-pre-wrap break-words text-sm">
                {receipt.resolution.explanation}
              </p>
              {receipt.exportReady && (
                <p className="text-sm text-muted-foreground">
                  Pacote de cadastro e consentimentos disponibilizado ao
                  titular. O prontuário integral não faz parte deste pacote.
                </p>
              )}
              {receipt.resolution.preserved.length > 0 && (
                <p className="text-sm text-muted-foreground">
                  Preservados:{' '}
                  {receipt.resolution.preserved
                    .map((key) => preservedLabels[key] ?? key)
                    .join(', ')}
                  . Nenhum dado foi excluído por esta decisão.
                </p>
              )}
            </div>
          )}
          {!page && !error && (
            <LoadingState label="Consultando solicitações e prazos…" />
          )}
          {error && (
            <ErrorState
              title="Não foi possível carregar a fila"
              nextStep={error}
              onRetry={() => refresh()}
            />
          )}
          {page && (
            <>
              {page.fallback && (
                <div
                  role="status"
                  className="space-y-2 rounded-xl border border-border bg-muted p-4 text-sm leading-6"
                >
                  <p className="font-semibold">Nenhum DPO está designado</p>
                  <p>
                    Você está na fila provisória do admin. O histórico de
                    consentimentos permanece restrito à permissão do DPO.
                  </p>
                  <Link
                    href="/admin/usuarios"
                    className="inline-flex min-h-11 items-center font-semibold text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Designar DPO em Usuários
                  </Link>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Card>
                  <p className="text-sm font-medium text-muted-foreground">
                    Pendentes no recorte
                  </p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums">
                    {page.summary.open.toLocaleString('pt-BR')}
                  </p>
                </Card>
                <Card>
                  <p className="text-sm font-medium text-muted-foreground">
                    Prazos vencidos no recorte
                  </p>
                  <p className="mt-2 text-3xl font-semibold tabular-nums">
                    {page.summary.overdue.toLocaleString('pt-BR')}
                  </p>
                </Card>
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                Contagem de todas as páginas no filtro aplicado. Atualizado em{' '}
                {date(page.serverNow)} · fuso: {timeZone}.
              </p>
              {page.items.length ? (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <caption className="sr-only">
                      Solicitações por ordem de vencimento
                    </caption>
                    <thead className="bg-muted">
                      <tr>
                        {[
                          'Protocolo e paciente',
                          'Tipo',
                          'Recebido / prazo',
                          'Situação',
                          'Ação',
                        ].map((label) => (
                          <th
                            key={label}
                            scope="col"
                            className="px-4 py-3 font-semibold"
                          >
                            {label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {page.items.map((item) => (
                        <tr key={item.id}>
                          <td className="min-w-56 max-w-72 break-all px-4 py-3 align-top">
                            <p className="font-medium">{item.id}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Paciente: {item.subjectPatientId}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-top">
                            {kindLabels[item.kind]}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 align-top">
                            <p>{date(item.submittedAt)}</p>
                            <p className="mt-1 font-medium">
                              Até {date(item.dueAt)}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-top">
                            <StatusBadge
                              tone={
                                item.status === 'resolved'
                                  ? 'success'
                                  : Date.parse(item.dueAt) <
                                      Date.parse(page.serverNow)
                                    ? 'warning'
                                    : 'info'
                              }
                              label={
                                item.status === 'resolved'
                                  ? 'Resolvida'
                                  : Date.parse(item.dueAt) <
                                      Date.parse(page.serverNow)
                                    ? 'Prazo vencido'
                                    : 'Pendente'
                              }
                            />
                          </td>
                          <td className="px-4 py-3 align-top">
                            <Button
                              variant="outline"
                              aria-label={`Revisar solicitação ${item.id}`}
                              onClick={() => {
                                setSelected(item)
                                setReceipt(null)
                                setNotice('')
                              }}
                            >
                              Revisar
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState
                  title="Nenhuma solicitação neste recorte"
                  description="Revise os filtros ou atualize a fila para consultar outros pedidos."
                />
              )}
              <nav
                aria-label="Páginas das solicitações"
                className="flex flex-wrap justify-end gap-2"
              >
                {cursor && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelected(null)
                      setPage(null)
                      setCursor(undefined)
                    }}
                  >
                    Voltar ao início
                  </Button>
                )}
                {page.nextCursor && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelected(null)
                      setCursor(page.nextCursor ?? undefined)
                      setPage(null)
                    }}
                  >
                    Mais solicitações
                  </Button>
                )}
              </nav>
              {selected && (
                <>
                  <RequestDetail
                    key={`${selected.id}:${selected.status}`}
                    item={selected}
                    timeZone={timeZone}
                    onDenied={deny}
                    onRefresh={refresh}
                    onSaved={(result) => {
                      setReceipt(result)
                      refresh()
                    }}
                  />
                  {canReadConsents && !page.fallback && (
                    <ConsentHistory
                      key={selected.subjectPatientId}
                      patientId={selected.subjectPatientId}
                      timeZone={timeZone}
                      onDenied={deny}
                    />
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
export function PrivacyPageView() {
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
      canReadConsents={user.permissions.includes('privacy.dpo')}
    />
  )
}
