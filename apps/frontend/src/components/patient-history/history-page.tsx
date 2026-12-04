'use client'
import { FileText, HeartPulse } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { selectClass } from '@/components/ui/select'
import { PanelHeading } from '@/components/workspaces/panel-heading'
import { cn } from '@/lib/utils'
import { ApiError, apiClient } from '@/services/api-client'
import {
  type PublicSpecialty,
  schedulingAvailability,
} from '@/services/availability'
import { myAccount } from '@/services/my-account'
import {
  emptyHistoryFilters,
  type HistoryFilters,
  type HistoryPage,
  historyQuery,
  historyTypes,
  patientHistory,
  publishedStatus,
} from '@/services/patient-history'

type Subject = { patientId: string; fullName: string }
export function PatientHistoryPage({
  initialPatientId = '',
}: {
  initialPatientId?: string
}) {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (!user.roles.includes('patient')) return <ForbiddenState />
  return (
    <HistorySubjects
      key={user.id}
      hintPatientId={initialPatientId}
      self={
        user.patientId
          ? { patientId: user.patientId, fullName: user.profile.fullName }
          : null
      }
    />
  )
}
function HistorySubjects({
  self,
  hintPatientId,
}: {
  self: Subject | null
  hintPatientId: string
}) {
  const [subjects, setSubjects] = useState<Subject[] | null>(null),
    [patientId, setPatientId] = useState(''),
    [zone, setZone] = useState(''),
    [specialties, setSpecialties] = useState<PublicSpecialty[]>([]),
    [failed, setFailed] = useState(false),
    [reload, setReload] = useState(0)
  const selfId = self?.patientId,
    selfName = self?.fullName
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload reconsulta vínculos ativos de representação.
  useEffect(() => {
    let active = true
    setSubjects(null)
    setFailed(false)
    Promise.all([
      myAccount.dependents(),
      apiClient.request<{ clinicTimeZone: string }>('/v1/scheduling/context'),
      schedulingAvailability.specialties(),
    ])
      .then(([page, context, catalog]) => {
        if (!active) return
        const values = new Map<string, Subject>()
        if (selfId && selfName)
          values.set(selfId, { patientId: selfId, fullName: selfName })
        for (const item of page.items)
          if (item.status === 'active') values.set(item.patientId, item)
        const available = [...values.values()]
        if (hintPatientId && !values.has(hintPatientId)) {
          setFailed(true)
          return
        }
        setSubjects(available)
        setPatientId(
          (old) =>
            hintPatientId ||
            (values.has(old) ? old : available[0]?.patientId || ''),
        )
        setZone(context.clinicTimeZone)
        setSpecialties(catalog)
      })
      .catch(() => {
        if (active) setFailed(true)
      })
    return () => {
      active = false
    }
  }, [selfId, selfName, hintPatientId, reload])
  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-8">
      <header className="space-y-2">
        <div className="flex items-center gap-3">
          <HeartPulse aria-hidden="true" className="size-7 text-primary" />
          <PanelHeading className="font-heading text-2xl font-semibold sm:text-3xl">
            Meu histórico
          </PanelHeading>
        </div>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Consulte os documentos, resultados e orientações que a equipe
          disponibilizou para você ou seus dependentes.
        </p>
        <Link
          className={cn(
            buttonVariants({ variant: 'outline' }),
            'h-auto min-h-11 max-w-full whitespace-normal',
          )}
          href={`/meu-historico/exames/enviar${patientId ? `?patientId=${patientId}` : ''}`}
        >
          Enviar resultado de exame
        </Link>
      </header>
      {failed ? (
        <ErrorState
          title="Histórico indisponível"
          nextStep="Confira sua sessão e os consentimentos em Minha conta. Tente novamente ou fale com a clínica."
          onRetry={() => setReload((n) => n + 1)}
        />
      ) : !subjects ? (
        <LoadingState label="Conferindo pessoas autorizadas…" />
      ) : !subjects.length ? (
        <EmptyState
          title="Nenhuma pessoa vinculada"
          description="Cadastre um dependente em Minha conta ou procure a recepção para conferir seu cadastro."
        />
      ) : (
        <>
          <div className="grid max-w-md gap-2">
            <Label htmlFor="history-subject">Histórico de quem?</Label>
            <select
              id="history-subject"
              className={selectClass}
              value={patientId}
              onChange={(event) => setPatientId(event.target.value)}
            >
              {subjects.map((subject) => (
                <option key={subject.patientId} value={subject.patientId}>
                  {subject.fullName}
                  {subject.patientId === selfId ? ' (você)' : ' (dependente)'}
                </option>
              ))}
            </select>
          </div>
          {patientId && (
            <HistoryScope
              key={patientId}
              patientId={patientId}
              zone={zone}
              specialties={specialties}
            />
          )}
        </>
      )}
    </div>
  )
}
function HistoryScope({
  patientId,
  zone,
  specialties,
}: {
  patientId: string
  zone: string
  specialties: PublicSpecialty[]
}) {
  const [draft, setDraft] = useState(emptyHistoryFilters),
    [filters, setFilters] = useState(emptyHistoryFilters),
    [error, setError] = useState('')
  return (
    <>
      <form
        className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault()
          try {
            historyQuery(patientId, draft, zone)
            setFilters({ ...draft })
            setError('')
          } catch {
            setError('Confira as datas: o fim não pode ser anterior ao início.')
          }
        }}
      >
        <div className="grid gap-2">
          <Label htmlFor="history-type">Tipo de registro</Label>
          <select
            id="history-type"
            className={selectClass}
            value={draft.type}
            onChange={(event) =>
              setDraft({ ...draft, type: event.target.value })
            }
          >
            <option value="">Todos os tipos</option>
            {Object.entries(historyTypes).map(([code, label]) => (
              <option key={code} value={code}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="history-specialty">Especialidade</Label>
          <select
            id="history-specialty"
            className={selectClass}
            value={draft.specialtyId}
            onChange={(event) =>
              setDraft({ ...draft, specialtyId: event.target.value })
            }
          >
            <option value="">Todas as especialidades</option>
            {specialties.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>
        <TextField
          id="history-from"
          label="De"
          type="date"
          value={draft.from}
          onChange={(event) => setDraft({ ...draft, from: event.target.value })}
        />
        <TextField
          id="history-to"
          label="Até (inclusive)"
          type="date"
          value={draft.to}
          error={error}
          onChange={(event) => setDraft({ ...draft, to: event.target.value })}
        />
        <div className="flex flex-wrap gap-3 sm:col-span-2 lg:col-span-4">
          <Button type="submit">Aplicar filtros</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setDraft(emptyHistoryFilters)
              setFilters(emptyHistoryFilters)
              setError('')
            }}
          >
            Limpar filtros
          </Button>
        </div>
      </form>
      <HistoryItems
        key={JSON.stringify(filters)}
        patientId={patientId}
        filters={filters}
        zone={zone}
      />
    </>
  )
}
function HistoryItems({
  patientId,
  filters,
  zone,
}: {
  patientId: string
  filters: HistoryFilters
  zone: string
}) {
  const [page, setPage] = useState<HistoryPage | null>(null),
    [error, setError] = useState<ApiError | null>(null),
    [more, setMore] = useState(false),
    [reload, setReload] = useState(0)
  // biome-ignore lint/correctness/useExhaustiveDependencies: filters é imutável no escopo montado; reload renova autorização.
  useEffect(() => {
    const controller = new AbortController()
    setPage(null)
    setError(null)
    patientHistory
      .list(patientId, filters, zone, undefined, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setPage(value)
      })
      .catch((cause) => {
        if (!controller.signal.aborted)
          setError(
            cause instanceof ApiError
              ? cause
              : new ApiError(0, 'SERVICE_UNAVAILABLE'),
          )
      })
    return () => controller.abort()
  }, [patientId, filters, zone, reload])
  async function next() {
    if (!page?.nextCursor || more) return
    setMore(true)
    try {
      const value = await patientHistory.list(
        patientId,
        filters,
        zone,
        page.nextCursor,
      )
      setPage(value)
    } catch (cause) {
      setPage(null)
      setError(
        cause instanceof ApiError
          ? cause
          : new ApiError(0, 'SERVICE_UNAVAILABLE'),
      )
    } finally {
      setMore(false)
    }
  }
  if (error)
    return (
      <ErrorState
        title="Histórico indisponível"
        nextStep={
          error.status === 403 || error.status === 404
            ? 'O vínculo ou o consentimento pode ter mudado. Confira Minha conta ou fale com a clínica.'
            : 'Não foi possível consultar os registros publicados. Tente novamente.'
        }
        onRetry={() => setReload((n) => n + 1)}
      />
    )
  if (!page) return <LoadingState label="Consultando registros publicados…" />
  if (!page.items.length)
    return (
      <EmptyState
        title="Nenhum registro publicado"
        description="Os registros aparecem aqui após liberação da equipe. Ajuste os filtros ou consulte a clínica se precisar de um documento."
      />
    )
  return (
    <section
      aria-label="Histórico publicado"
      className="space-y-4"
      aria-busy={more}
    >
      <p role="status" className="text-sm text-muted-foreground">
        {page.items.length} registros neste bloco · datas no fuso da clínica
      </p>
      {page.items.map((item) => (
        <article
          key={item.id}
          className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <FileText aria-hidden="true" className="size-5 text-primary" />
              {historyTypes[item.type]}
            </h2>
            <time
              className="text-sm text-muted-foreground"
              dateTime={item.date}
            >
              {new Date(item.date).toLocaleString('pt-BR', { timeZone: zone })}
            </time>
          </div>
          <p className="text-sm">
            {item.professional.name}
            {item.specialty ? ` · ${item.specialty.name}` : ''}
            {item.modality
              ? ` · ${item.modality === 'onsite' ? 'Presencial' : 'Online'}`
              : ''}
          </p>
          {item.summary && (
            <p className="whitespace-pre-wrap wrap-anywhere text-sm">
              {item.summary}
            </p>
          )}
          {item.orientation && (
            <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6">
              {item.orientation}
            </p>
          )}
          {item.confirmedSummary && (
            <div className="space-y-2">
              <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6">
                {item.confirmedSummary.text}
              </p>
              {item.confirmedSummary.diagnoses?.map((diagnosis) => (
                <p
                  key={`${diagnosis.code}:${diagnosis.version}`}
                  className="text-sm"
                >
                  {diagnosis.code} · {diagnosis.description}
                  {diagnosis.demo ? ' (catálogo demonstrativo)' : ''}
                </p>
              ))}
            </div>
          )}
          {item.importedOrigin && (
            <p className="text-xs text-muted-foreground">
              Histórico importado · {item.importedOrigin.origin} · importado em{' '}
              {new Date(item.importedOrigin.importedAt).toLocaleDateString(
                'pt-BR',
                { timeZone: zone },
              )}
            </p>
          )}
          {item.publishedDocument && (
            <div className="space-y-3">
              <p className="text-sm font-semibold">
                {publishedStatus(item.publishedDocument)}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  className={cn(
                    buttonVariants({ variant: 'outline' }),
                    'h-auto min-h-11 max-w-full whitespace-normal',
                  )}
                  href={`/meu-historico/documentos/${item.id}`}
                >
                  Abrir documento publicado
                </Link>
                {item.publishedDocument.type === 'exam_order' && (
                  <Link
                    className={cn(
                      buttonVariants({ variant: 'outline' }),
                      'h-auto min-h-11 max-w-full whitespace-normal',
                    )}
                    href={`/meu-historico/exames/enviar?patientId=${patientId}&orderDocumentId=${item.publishedDocument.resourceId}`}
                  >
                    Enviar resultado deste pedido
                  </Link>
                )}
              </div>
            </div>
          )}
        </article>
      ))}
      <div className="flex flex-wrap gap-3">
        {page.nextCursor && (
          <Button disabled={more} onClick={() => void next()}>
            {more ? 'Carregando…' : 'Próximo bloco'}
          </Button>
        )}
        <Button
          variant="outline"
          disabled={more}
          onClick={() => setReload((n) => n + 1)}
        >
          Voltar ao início e atualizar
        </Button>
      </div>
    </section>
  )
}
