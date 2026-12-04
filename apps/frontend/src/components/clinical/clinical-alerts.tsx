'use client'
import {
  AlertTriangle,
  ChevronDown,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import Link from 'next/link'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { selectClass } from '@/components/ui/select'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/services/api-client'
import {
  type ClinicalAlert,
  type ClinicalAlertPage,
  clinicalAlertInput,
  clinicalAlertKinds,
  clinicalAlertLabels,
  clinicalAlerts,
} from '@/services/clinical-alerts'
import { clinicalDate, useClinicalRecord } from './clinical-record-shell'
import { ClinicalConfirmation } from './evolution-controls'

const eventLabels = {
  created: 'Registro original',
  confirmed: 'Confirmação clínica',
  deactivated: 'Desativação justificada',
}
function AlertDetails() {
  const { header, clinicTimeZone, fail, refreshAlerts } = useClinicalRecord()
  const pre = header.linkBasis.scope === 'pre',
    writable =
      header.linkBasis.kind === 'care_link' &&
      header.linkBasis.scope === 'during'
  const [filter, setFilter] = useState<'all' | 'true' | 'false'>('all'),
    [epoch, setEpoch] = useState(0),
    [data, setData] = useState<ClinicalAlertPage | null>(null),
    [readError, setReadError] = useState(false),
    [more, setMore] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [uncertain, setUncertain] = useState(false),
    [validation, setValidation] = useState(''),
    [form, setForm] = useState({
      kind: 'allergy' as ClinicalAlert['kind'],
      term: '',
      substanceCode: '',
      verificationState: 'reported' as ClinicalAlert['verificationState'],
    }),
    [action, setAction] = useState<{
      item: ClinicalAlert
      kind: 'confirm' | 'deactivate'
    } | null>(null),
    [dialogOpen, setDialogOpen] = useState(false),
    [reason, setReason] = useState(''),
    [actionError, setActionError] = useState('')
  const generation = useRef(0)
  const active = pre ? true : filter === 'all' ? undefined : filter === 'true'
  function deny(error: unknown) {
    if (
      error instanceof ApiError &&
      [401, 403, 404, 502].includes(error.status)
    ) {
      fail(error)
      return true
    }
    return false
  }
  useEffect(() => {
    void epoch
    let mounted = true
    generation.current++
    const controller = new AbortController()
    setData(null)
    setReadError(false)
    setMore(false)
    void clinicalAlerts
      .list(header.patient.id, active, undefined, controller.signal)
      .then((page) => {
        if (mounted) {
          setData(page)
          setUncertain(false)
        }
      })
      .catch((error) => {
        if (mounted) {
          if (
            error instanceof ApiError &&
            [401, 403, 404, 502].includes(error.status)
          )
            fail(error)
          else setReadError(true)
        }
      })
    return () => {
      mounted = false
      generation.current++
      controller.abort()
    }
  }, [header.patient.id, active, epoch, fail])
  async function next() {
    if (!data?.nextCursor || more) return
    const current = generation.current
    setMore(true)
    try {
      const page = await clinicalAlerts.list(
        header.patient.id,
        active,
        data.nextCursor,
      )
      if (current === generation.current)
        setData((old) =>
          old
            ? {
                ...page,
                items: [
                  ...old.items,
                  ...page.items.filter(
                    (item) => !old.items.some((o) => o.id === item.id),
                  ),
                ],
              }
            : old,
        )
    } catch (error) {
      if (current === generation.current && !deny(error)) {
        setReadError(true)
        setData(null)
      }
    } finally {
      if (current === generation.current) setMore(false)
    }
  }
  async function refresh() {
    if (busy) return
    setBusy(true)
    try {
      await refreshAlerts()
      setEpoch((value) => value + 1)
    } finally {
      setBusy(false)
    }
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uncertain || !writable) return
    const parsed = clinicalAlertInput.safeParse({
      ...form,
      substanceCode: form.substanceCode.trim() || undefined,
    })
    if (!parsed.success) {
      setValidation(
        'Informe o termo do alerta, com até 500 caracteres, e confira o código de substância.',
      )
      return
    }
    setValidation('')
    setMessage('')
    setBusy(true)
    let committed = false
    try {
      await clinicalAlerts.create(header.patient.id, parsed.data)
      committed = true
      await refreshAlerts()
      setForm({
        kind: 'allergy',
        term: '',
        substanceCode: '',
        verificationState: 'reported',
      })
      setMessage(
        'Alerta registrado. A identificação do paciente já mostra os alertas ativos atualizados.',
      )
      setFilter('all')
      setEpoch((value) => value + 1)
    } catch (error) {
      if (!deny(error)) {
        const unknown =
          !(error instanceof ApiError) ||
          error.status === 0 ||
          error.status >= 500
        setUncertain(unknown || committed)
        setMessage(
          committed
            ? 'Alerta registrado, mas o resumo não pôde ser atualizado. O formulário foi mantido para conferência. Atualize a lista antes de continuar.'
            : unknown
              ? 'Não foi possível confirmar o registro. O formulário foi mantido. Atualize e confira a lista antes de repetir, para evitar duplicação.'
              : error instanceof ApiError
                ? error.message
                : 'Não foi possível registrar. Confira os campos e tente novamente.',
        )
      }
    } finally {
      setBusy(false)
    }
  }
  function openAction(item: ClinicalAlert, kind: 'confirm' | 'deactivate') {
    if (item.id !== action?.item.id) setReason('')
    setAction({ item, kind })
    setDialogOpen(true)
    setActionError('')
  }
  async function transition() {
    if (!action || busy || !writable) return
    if (action.kind === 'deactivate' && !reason.trim()) {
      setActionError('Informe a justificativa para desativar.')
      return
    }
    setBusy(true)
    setActionError('')
    setMessage('')
    try {
      if (action.kind === 'confirm') await clinicalAlerts.confirm(action.item)
      else await clinicalAlerts.deactivate(action.item, reason)
      await refreshAlerts()
      setDialogOpen(false)
      setAction(null)
      setReason('')
      setMessage(
        action.kind === 'confirm'
          ? 'Relato confirmado clinicamente. A autoria original e o evento de confirmação foram preservados.'
          : 'Alerta desativado. O original e a justificativa continuam no histórico.',
      )
      setEpoch((value) => value + 1)
    } catch (error) {
      if (!deny(error))
        setActionError(
          error instanceof ApiError && error.status === 409
            ? 'A versão ou o estado do alerta mudou. Feche este diálogo, atualize a lista e selecione o alerta novamente. A justificativa foi mantida.'
            : 'Não foi possível confirmar a alteração. Sua justificativa foi mantida. Confira o estado atual antes de repetir.',
        )
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mt-5 space-y-5 border-t border-border pt-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        {!pre && (
          <div className="grid gap-2">
            <Label htmlFor="alert-active-filter">Estado dos alertas</Label>
            <select
              id="alert-active-filter"
              value={filter}
              onChange={(e) => setFilter(e.target.value as typeof filter)}
              className={selectClass}
              disabled={busy}
            >
              <option value="all">Ativos e inativos</option>
              <option value="true">Somente ativos</option>
              <option value="false">Somente inativos</option>
            </select>
          </div>
        )}
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void refresh().catch(() => {})}
        >
          <RefreshCw aria-hidden="true" className="size-4" />
          Atualizar alertas
        </Button>
      </div>
      {pre && (
        <p className="text-sm text-muted-foreground">
          Na pré-consulta, somente alertas ativos são visíveis; histórico e
          alterações estão restritos.
        </p>
      )}
      {!writable && !pre && (
        <p className="text-sm text-muted-foreground">
          Consulta de alertas em modo de leitura. Criar, confirmar ou desativar
          exige vínculo durante atendimento.
        </p>
      )}
      {message && (
        <p
          role="status"
          className="rounded-xl bg-secondary p-4 text-sm leading-6 text-secondary-foreground"
        >
          {message}
        </p>
      )}
      {readError ? (
        <ErrorState
          title="Não foi possível carregar os alertas"
          nextStep="Atualize a lista para conferir o estado persistido. Seu formulário foi mantido."
          onRetry={() => setEpoch((value) => value + 1)}
        />
      ) : !data ? (
        <LoadingState label="Carregando alertas autorizados…" />
      ) : !data.items.length ? (
        <EmptyState
          title="Nenhum alerta neste filtro"
          description="Um campo vazio ou a ausência de código de substância não comprova ausência de risco clínico."
        />
      ) : (
        <ul aria-label="Alertas detalhados" className="space-y-4">
          {data.items.map((item) => (
            <li
              key={item.id}
              className="space-y-3 rounded-xl border border-border p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h3 className="flex min-w-0 items-start gap-2 text-sm font-semibold">
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-status-warning-foreground"
                  />
                  <span className="break-words">
                    {clinicalAlertLabels[item.kind]}: {item.term}
                  </span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  <StatusBadge
                    tone={item.active ? 'warning' : 'neutral'}
                    label={item.active ? 'Ativo' : 'Inativo'}
                  />
                  <StatusBadge
                    tone={
                      item.verificationState === 'reported' ? 'warning' : 'info'
                    }
                    label={
                      item.verificationState === 'reported'
                        ? 'Relatado — não confirmado'
                        : 'Confirmado clinicamente'
                    }
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Registrado por {item.author.name} ·{' '}
                {clinicalDate(item.date, clinicTimeZone)}
              </p>
              {item.substanceCode && (
                <p className="break-words text-xs text-muted-foreground">
                  Substância informada: {item.substanceCode}
                </p>
              )}
              {item.history && (
                <details className="rounded-lg bg-muted p-3">
                  <summary className="min-h-11 cursor-pointer text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Histórico de {item.term}
                  </summary>
                  <ol className="mt-3 space-y-3">
                    {item.history.map((event) => (
                      <li key={event.id} className="space-y-1 text-sm">
                        <p className="font-semibold">
                          {eventLabels[event.kind]}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {event.author.name} ·{' '}
                          {clinicalDate(event.date, clinicTimeZone)}
                        </p>
                        {event.reason && (
                          <p className="break-words whitespace-pre-wrap leading-6">
                            Justificativa: {event.reason}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
              {writable && item.active && (
                <div className="flex flex-wrap gap-3">
                  {item.verificationState === 'reported' && (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() => openAction(item, 'confirm')}
                    >
                      <ShieldCheck aria-hidden="true" className="size-4" />
                      Confirmar relato
                      <span className="sr-only"> de {item.term}</span>
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => openAction(item, 'deactivate')}
                  >
                    Desativar alerta
                    <span className="sr-only"> de {item.term}</span>
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {data?.nextCursor && (
        <Button
          variant="outline"
          disabled={more || busy}
          onClick={() => void next()}
        >
          {more ? 'Carregando…' : 'Carregar alertas anteriores'}
        </Button>
      )}
      {writable && (
        <form
          noValidate
          onSubmit={create}
          className="space-y-4 rounded-xl bg-muted p-4"
        >
          <h3 className="font-semibold">Registrar informação crítica</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="alert-kind">Tipo de alerta</Label>
              <select
                id="alert-kind"
                className={selectClass}
                value={form.kind}
                onChange={(e) =>
                  setForm({ ...form, kind: e.target.value as typeof form.kind })
                }
                disabled={busy}
              >
                {clinicalAlertKinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {clinicalAlertLabels[kind]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="alert-verification">Confirmação clínica</Label>
              <select
                id="alert-verification"
                className={selectClass}
                value={form.verificationState}
                onChange={(e) =>
                  setForm({
                    ...form,
                    verificationState: e.target
                      .value as typeof form.verificationState,
                  })
                }
                disabled={busy}
              >
                <option value="reported">
                  Relatado — ainda não confirmado
                </option>
                <option value="confirmed">Confirmado pelo profissional</option>
              </select>
            </div>
          </div>
          <TextField
            id="alert-term"
            label="Termo do alerta (obrigatório)"
            value={form.term}
            onChange={(e) => setForm({ ...form, term: e.target.value })}
            maxLength={500}
            disabled={busy}
          />
          <TextField
            id="alert-substance"
            label="Código da substância (opcional)"
            help="Informe somente quando conhecido. Sem código, o alerta textual continua visível; não significa ausência de risco."
            value={form.substanceCode}
            onChange={(e) =>
              setForm({ ...form, substanceCode: e.target.value })
            }
            maxLength={80}
            disabled={busy}
          />
          {validation && (
            <p role="alert" className="text-sm text-destructive">
              {validation}
            </p>
          )}
          <Button type="submit" disabled={busy || uncertain}>
            {busy ? 'Registrando…' : 'Registrar alerta'}
          </Button>
          {uncertain && (
            <p className="text-sm text-muted-foreground">
              Atualize e confira a lista antes de tentar um novo envio.
            </p>
          )}
        </form>
      )}
      <ClinicalConfirmation
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title={
          action?.kind === 'confirm'
            ? 'Confirmar relato clinicamente?'
            : 'Desativar alerta com justificativa?'
        }
        description={
          action?.kind === 'confirm'
            ? 'Confirme somente após sua avaliação clínica. O relato original e o autor permanecem, com um novo evento de confirmação.'
            : 'A desativação remove o destaque ativo e preserva o original, autoria, data e justificativa no histórico.'
        }
      >
        <p className="break-words text-sm font-semibold">
          {action
            ? `${clinicalAlertLabels[action.item.kind]}: ${action.item.term}`
            : ''}
        </p>
        {action?.kind === 'deactivate' && (
          <div className="grid gap-2">
            <Label htmlFor="alert-deactivate-reason">
              Justificativa da desativação (obrigatória)
            </Label>
            <Textarea
              id="alert-deactivate-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={1000}
              disabled={busy}
            />
          </div>
        )}
        {actionError && (
          <p role="alert" className="text-sm leading-6 text-destructive">
            {actionError}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void transition()}>
            {busy
              ? 'Registrando…'
              : action?.kind === 'confirm'
                ? 'Confirmar avaliação clínica'
                : 'Confirmar desativação'}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setDialogOpen(false)}
          >
            Voltar aos alertas
          </Button>
        </div>
      </ClinicalConfirmation>
    </div>
  )
}
export function ClinicalAlertsSection() {
  const { header } = useClinicalRecord()
  const [open, setOpen] = useState(false),
    [activated, setActivated] = useState(false)
  return (
    <section
      aria-label="Manutenção dos alertas clínicos"
      className="rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
    >
      <Button
        className="w-full justify-between"
        variant="outline"
        aria-expanded={open}
        aria-controls="clinical-alert-details"
        onClick={() => {
          setActivated(true)
          setOpen(!open)
        }}
      >
        <span className="flex items-center gap-2">
          <AlertTriangle aria-hidden="true" className="size-4" />
          Detalhes dos alertas clínicos
        </span>
        <ChevronDown aria-hidden="true" className="size-4" />
      </Button>
      <div id="clinical-alert-details" hidden={!open}>
        {activated && <AlertDetails />}
        {header.linkBasis.scope !== 'pre' && (
          <Link
            className={buttonVariants({ variant: 'outline' })}
            href={`/prontuarios/${header.patient.id}/prescricao`}
          >
            Ir para prescrições
          </Link>
        )}
      </div>
    </section>
  )
}
