'use client'

import { FileSpreadsheet } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import {
  indicatorFiltersSchema,
  managementIndicators,
  monthPeriod,
} from '@/services/management-indicators'
import {
  type ReportCatalog,
  type ReportCommand,
  type ReportHistory,
  reports,
} from '@/services/reports'
import { type ReportDraft, ReportForm } from './report-form'
import { ReportResult, reportPeriod, reportStatus } from './report-result'

type Options = Awaited<ReturnType<typeof managementIndicators.options>>
function Panel() {
  const router = useRouter(),
    search = useSearchParams(),
    rawId = search.get('jobId'),
    selected = z.uuid().safeParse(rawId),
    id = selected.success ? selected.data : null
  const [boot, setBoot] = useState<{
      catalog: ReportCatalog
      options: Options
      timeZone: string
    } | null>(null),
    [bootError, setBootError] = useState(false),
    [bootRevision, setBootRevision] = useState(0),
    [denied, setDenied] = useState(false),
    [busy, setBusy] = useState(false),
    [validation, setValidation] = useState(''),
    [requestError, setRequestError] = useState(''),
    [uncertain, setUncertain] = useState<ReportCommand | null>(null),
    [history, setHistory] = useState<ReportHistory | null>(null),
    [historyError, setHistoryError] = useState(false),
    [cursor, setCursor] = useState<string | undefined>(),
    [historyRevision, setHistoryRevision] = useState(0),
    [selectionRevision, setSelectionRevision] = useState(0)
  const [draft, setDraft] = useState<ReportDraft>({
    type: 'indicators',
    from: '',
    to: '',
    specialtyId: '',
    professionalId: '',
    acknowledge: false,
  })
  const alive = useRef(false),
    requestController = useRef<AbortController | null>(null),
    requestLock = useRef(false)
  const deny = useCallback(() => {
    requestController.current?.abort()
    setDenied(true)
    setHistory(null)
    setBoot(null)
    setUncertain(null)
  }, [])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      requestController.current?.abort()
    }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: bootRevision permite recuperar a preparação após erro.
  useEffect(() => {
    if (denied) return
    let active = true
    const controller = new AbortController()
    setBoot(null)
    setBootError(false)
    void Promise.all([
      reports.catalog(controller.signal),
      managementIndicators.context(controller.signal),
      managementIndicators.options(controller.signal),
    ])
      .then(([catalog, context, options]) => {
        if (!active) return
        if (
          !catalog.types.length ||
          !catalog.types.some((type) => type.id === 'indicators')
        )
          throw new ApiError(502, 'SERVICE_UNAVAILABLE')
        setBoot({ catalog, options, timeZone: context.clinicTimeZone })
        setDraft({
          type: 'indicators',
          ...monthPeriod(context.localDate),
          specialtyId: '',
          professionalId: '',
          acknowledge: false,
        })
      })
      .catch((error) => {
        if (!active) return
        if (error instanceof ApiError && [401, 403].includes(error.status))
          deny()
        else setBootError(true)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [bootRevision, denied, deny])
  // biome-ignore lint/correctness/useExhaustiveDependencies: historyRevision renova a mesma página por ação explícita.
  useEffect(() => {
    if (!boot || denied) return
    let active = true
    const controller = new AbortController()
    setHistory(null)
    setHistoryError(false)
    void reports
      .history(controller.signal, cursor)
      .then((page) => {
        if (active) setHistory(page)
      })
      .catch((error) => {
        if (!active) return
        if (error instanceof ApiError && [401, 403].includes(error.status))
          deny()
        else setHistoryError(true)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [boot, cursor, historyRevision, denied, deny])
  function open(jobId: string) {
    if (requestLock.current) return
    setSelectionRevision((value) => value + 1)
    router.replace(`/gestao/relatorios?jobId=${z.uuid().parse(jobId)}`, {
      scroll: false,
    })
  }
  async function send(command: ReportCommand) {
    if (requestLock.current || denied) return
    requestLock.current = true
    setBusy(true)
    setRequestError('')
    setValidation('')
    const controller = new AbortController()
    requestController.current = controller
    try {
      const result = await reports.request(command, controller.signal)
      if (!alive.current || controller.signal.aborted) return
      setUncertain(null)
      setSelectionRevision((value) => value + 1)
      router.replace(`/gestao/relatorios?jobId=${result.jobId}`, {
        scroll: false,
      })
      setCursor(undefined)
      setHistoryRevision((value) => value + 1)
    } catch (error) {
      if (!alive.current || controller.signal.aborted) return
      if (error instanceof ApiError && [401, 403].includes(error.status)) deny()
      else if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      ) {
        setUncertain(null)
        setValidation(
          error.status === 409
            ? 'Confirme a ciência sobre os dados pessoais ou revise o pedido e tente novamente.'
            : 'Confira o período e os filtros. Tente um intervalo menor se necessário.',
        )
      } else {
        setUncertain(command)
        setRequestError(
          'Não recebemos a confirmação do pedido. Tente consultar o mesmo pedido novamente para evitar duplicidade, ou procure-o no histórico.',
        )
      }
    } finally {
      if (alive.current) {
        requestLock.current = false
        setBusy(false)
      }
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!boot || uncertain || requestLock.current) return
    const filters = indicatorFiltersSchema.safeParse({
      from: draft.from,
      to: draft.to,
      ...(draft.specialtyId ? { specialtyId: draft.specialtyId } : {}),
      ...(draft.professionalId ? { professionalId: draft.professionalId } : {}),
    })
    if (!filters.success)
      return setValidation(
        'Informe datas válidas, com a data final igual ou posterior à inicial.',
      )
    if (
      boot.catalog.types.find((type) => type.id === draft.type)
        ?.containsPersonalData &&
      !draft.acknowledge
    )
      return setValidation(
        'Confirme a ciência sobre o tratamento dos dados pessoais antes de gerar.',
      )
    void send({
      key: crypto.randomUUID(),
      body: {
        type: draft.type,
        filters: filters.data,
        format: 'csv',
        acknowledgePersonalData: draft.acknowledge,
      },
    })
  }
  if (denied) return <ForbiddenState />
  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-muted-foreground">
            Gestão da clínica
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Relatórios
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Selecione um recorte, confira a prévia e baixe o arquivo. Seus
            pedidos ficam disponíveis no histórico desta conta.
          </p>
        </div>
        <FileSpreadsheet aria-hidden="true" className="size-8 text-primary" />
      </div>
      {!boot && !bootError && (
        <LoadingState label="Preparando os relatórios…" />
      )}
      {bootError && (
        <ErrorState
          title="Relatórios indisponíveis"
          nextStep="Tente novamente ou fale com a administração para conferir a liberação deste serviço."
          onRetry={() => setBootRevision((value) => value + 1)}
        />
      )}
      {boot && (
        <>
          <ReportForm
            catalog={boot.catalog}
            options={boot.options}
            timeZone={boot.timeZone}
            draft={draft}
            setDraft={setDraft}
            busy={busy || !!uncertain}
            error={validation}
            submit={submit}
          />
          {requestError && (
            <ErrorState
              title="Confirmação pendente"
              nextStep={requestError}
              onRetry={
                uncertain && !busy ? () => void send(uncertain) : undefined
              }
              retryLabel="Consultar o mesmo pedido"
            />
          )}
          {uncertain && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setUncertain(null)
                setRequestError('')
                setHistoryRevision((value) => value + 1)
              }}
            >
              Voltar ao formulário e consultar histórico
            </Button>
          )}
          {rawId && !id && (
            <ErrorState
              title="Pedido inválido"
              nextStep="Selecione um pedido do seu histórico para continuar."
            />
          )}
          {id && (
            <ReportResult
              key={`${id}:${selectionRevision}`}
              id={id}
              onDenied={deny}
              options={boot.options}
            />
          )}
          <section
            aria-labelledby="report-history-heading"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2
                id="report-history-heading"
                className="font-heading text-xl font-semibold"
              >
                Meus pedidos
              </h2>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setHistoryRevision((value) => value + 1)}
              >
                Atualizar histórico
              </Button>
            </div>
            {historyError && (
              <ErrorState
                title="Histórico indisponível"
                nextStep="Tente novamente para consultar seus pedidos."
                onRetry={() => setHistoryRevision((value) => value + 1)}
              />
            )}
            {!history && !historyError && (
              <LoadingState label="Carregando seus pedidos…" />
            )}
            {history && (
              <>
                {!history.items.length ? (
                  <EmptyState
                    title="Nenhum pedido nesta página"
                    description="Gere seu primeiro relatório usando o formulário acima."
                  />
                ) : (
                  <ul className="grid min-w-0 gap-3">
                    {history.items.map((item) => (
                      <li key={item.jobId}>
                        <Card className="flex min-w-0 flex-wrap items-center justify-between gap-4">
                          <div className="min-w-0 space-y-1">
                            <p className="font-semibold">
                              {item.type === 'appointments'
                                ? 'Agenda de atendimentos'
                                : 'Indicadores agregados'}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {reportPeriod(item.filters)}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Solicitado em{' '}
                              {new Intl.DateTimeFormat('pt-BR', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                                timeZone: boot.timeZone,
                              }).format(new Date(item.requestedAt))}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-3">
                            <StatusBadge
                              tone={
                                item.status === 'ready'
                                  ? 'success'
                                  : item.status === 'failed'
                                    ? 'neutral'
                                    : 'info'
                              }
                              label={reportStatus[item.status]}
                            />
                            <Button
                              variant="outline"
                              disabled={busy}
                              onClick={() => open(item.jobId)}
                              aria-label={`Abrir pedido ${item.jobId}`}
                            >
                              Abrir pedido
                            </Button>
                          </div>
                        </Card>
                      </li>
                    ))}
                  </ul>
                )}
                <nav
                  aria-label="Páginas dos pedidos"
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
                  {history.nextCursor && (
                    <Button
                      variant="outline"
                      onClick={() => setCursor(history.nextCursor ?? undefined)}
                    >
                      Mais pedidos
                    </Button>
                  )}
                </nav>
              </>
            )}
          </section>
        </>
      )}
    </div>
  )
}
export function ManagementReportsPage() {
  const { status, user } = useAuth()
  if (status !== 'authenticated' || !user) return <LoadingState />
  if (!user.roles.some((role) => role === 'admin' || role === 'manager'))
    return <ForbiddenState />
  return <Panel key={`${user.id}:${user.roles.join(',')}`} />
}
