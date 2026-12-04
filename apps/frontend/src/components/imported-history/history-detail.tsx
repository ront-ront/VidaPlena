'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import {
  clinicalDate,
  useClinicalRecord,
} from '@/components/clinical/clinical-record-shell'
import { ClinicalConfirmation } from '@/components/clinical/evolution-controls'
import { Button } from '@/components/ui/button'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import {
  attachClinicalForm,
  readClinicalFormBuffer,
  writeClinicalFormBuffer,
} from '@/lib/evolution-workspace'
import { ApiError } from '@/services/api-client'
import {
  historyAddendumFormSchema,
  historyAddendumSchema,
  type ImportedHistory,
  importedHistory,
} from '@/services/imported-history'
import { ImportedHistoryFile } from './history-file'
export function ImportedHistoryDetail({ historyId }: { historyId: string }) {
  const { header } = useClinicalRecord()
  if (header.linkBasis.scope === 'pre')
    return (
      <EmptyState
        title="Histórico importado indisponível na pré-consulta"
        description="A leitura clínica fica disponível conforme o vínculo assistencial. Volte ao histórico para consultar a identificação e os alertas permitidos."
      />
    )
  return (
    <Detail
      key={`${header.patient.id}:${historyId}`}
      patientId={header.patient.id}
      historyId={historyId}
    />
  )
}
function Detail({
  patientId,
  historyId,
}: {
  patientId: string
  historyId: string
}) {
  const { header, clinicTimeZone, fail } = useClinicalRecord(),
    [data, setData] = useState<ImportedHistory | null>(null),
    [error, setError] = useState(false),
    [reload, setReload] = useState(0),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState('')
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload exige nova leitura autorizada do original e adendos.
  useEffect(() => {
    const controller = new AbortController()
    setData(null)
    setError(false)
    importedHistory
      .read(patientId, historyId, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setData(value)
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setError(true)
          if (
            cause instanceof ApiError &&
            [401, 403, 404, 502].includes(cause.status)
          )
            fail(cause)
        }
      })
    return () => controller.abort()
  }, [patientId, historyId, reload, fail])
  const canWrite =
    header.linkBasis.kind === 'care_link' &&
    ['during', 'post'].includes(header.linkBasis.scope)
  async function check() {
    if (busy || !data || !canWrite) return
    setBusy(true)
    setMessage('')
    try {
      const value = await importedHistory.check(data.id)
      setData({ ...data, check: value })
      setMessage(
        `Conferência registrada por ${value.professional.name}. O original permanece inalterado.`,
      )
    } catch (cause) {
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status)
      )
        fail(cause)
      else
        setMessage(
          'Não foi possível confirmar a conferência. Atualize para conferir o estado antes de tentar novamente.',
        )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="space-y-5">
      <Link
        href={`/prontuarios/${patientId}`}
        className="inline-flex min-h-11 items-center text-sm text-primary underline"
      >
        Voltar ao histórico clínico
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Histórico importado</h2>
        <StatusBadge tone="neutral" label="Registro legado não assinado" />
      </div>
      {error ? (
        <ErrorState
          title="Histórico importado indisponível"
          nextStep="Confira sua autorização e tente novamente. Nenhum conteúdo anterior permanece nesta visualização."
          onRetry={() => setReload((n) => n + 1)}
        />
      ) : !data ? (
        <LoadingState label="Conferindo acesso ao histórico importado…" />
      ) : (
        <>
          <article className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)">
            <dl className="grid gap-4 wrap-anywhere text-sm sm:grid-cols-2">
              <div>
                <dt className="font-semibold">Origem</dt>
                <dd className="wrap-anywhere">{data.origin}</dd>
              </div>
              <div>
                <dt className="font-semibold">Data original</dt>
                <dd>
                  {data.originalDate
                    ? data.originalDate.split('-').reverse().join('/')
                    : 'Não informada'}
                </dd>
              </div>
              <div>
                <dt className="font-semibold">Autor original</dt>
                <dd>{data.originalAuthor ?? 'Não informado'}</dd>
              </div>
              <div>
                <dt className="font-semibold">Digitalizado/importado em</dt>
                <dd>{clinicalDate(data.importedAt, clinicTimeZone)}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-semibold">
                  Responsável pela entrada (identificador)
                </dt>
                <dd className="break-all">{data.importedBy}</dd>
              </div>
            </dl>
            <p className="rounded-xl bg-secondary p-4 text-sm leading-6 text-secondary-foreground">
              Este registro preserva o arquivo recebido. Não equivale a evolução
              assinada; a conferência e as correções são evidências separadas e
              não reescrevem o original.
            </p>
            <ImportedHistoryFile
              key={data.id}
              value={data}
              onUnavailable={fail}
            />
          </article>
          <section
            className="space-y-3 rounded-2xl border border-border bg-card p-5"
            aria-label="Conferência clínica"
          >
            <h3 className="font-semibold">Conferência clínica</h3>
            {data.check ? (
              <p className="text-sm">
                Conferido por {data.check.professional.name} ·{' '}
                {clinicalDate(data.check.checkedAt, clinicTimeZone)}
              </p>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  Ainda não conferido pela equipe clínica.
                </p>
                {canWrite && (
                  <Button disabled={busy} onClick={() => void check()}>
                    Registrar minha conferência
                  </Button>
                )}
              </>
            )}
            {message && (
              <p role="status" className="text-sm">
                {message}
              </p>
            )}
          </section>
          <section
            className="space-y-4 rounded-2xl border border-border bg-card p-5"
            aria-label="Adendos do histórico importado"
          >
            <h3 className="font-semibold">Adendos de correção</h3>
            {!data.addenda.length ? (
              <p className="text-sm text-muted-foreground">
                Nenhum adendo registrado.
              </p>
            ) : (
              data.addenda.map((item) => (
                <article
                  key={item.id}
                  className="space-y-2 border-l-2 border-primary pl-4"
                >
                  <p className="text-sm font-semibold">
                    {item.professional.name} ·{' '}
                    {clinicalDate(item.createdAt, clinicTimeZone)}
                  </p>
                  <p className="whitespace-pre-wrap wrap-anywhere text-sm">
                    <strong>Justificativa:</strong> {item.reason}
                  </p>
                  <p className="whitespace-pre-wrap wrap-anywhere text-sm leading-6">
                    {item.correctionText}
                  </p>
                </article>
              ))
            )}
          </section>
          {canWrite ? (
            <AddendumForm
              key={data.id}
              value={data}
              onSaved={(value) => setData(value)}
              onRefresh={() => setReload((n) => n + 1)}
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Acesso de leitura. Conferência e adendos exigem vínculo
              assistencial vigente, fora da pré-consulta.
            </p>
          )}
          <Button variant="outline" onClick={() => setReload((n) => n + 1)}>
            Reler original e adendos
          </Button>
        </>
      )}
    </section>
  )
}
function AddendumForm({
  value,
  onSaved,
  onRefresh,
}: {
  value: ImportedHistory
  onSaved: (value: ImportedHistory) => void
  onRefresh: () => void
}) {
  const { user } = useAuth(),
    { fail } = useClinicalRecord(),
    key = `imported-addendum:${user?.id}:${value.patientId}:${value.id}`
  const [form, setForm] = useState(() => {
      const cached = historyAddendumFormSchema.safeParse(
        readClinicalFormBuffer(key),
      )
      return cached.success ? cached.data : { reason: '', correctionText: '' }
    }),
    [busy, setBusy] = useState(false),
    [open, setOpen] = useState(false),
    [error, setError] = useState(''),
    [saved, setSaved] = useState(false),
    [unknown, setUnknown] = useState(false)
  useEffect(() => attachClinicalForm(key), [key])
  useEffect(() => {
    if (user)
      writeClinicalFormBuffer(
        key,
        user.id,
        form.reason || form.correctionText ? form : undefined,
      )
  }, [key, user, form])
  async function submit() {
    if (busy || unknown) return
    const input = historyAddendumSchema.safeParse(form)
    if (!input.success) {
      setError('Informe justificativa e correção dentro dos limites indicados.')
      setOpen(false)
      return
    }
    setBusy(true)
    setError('')
    try {
      await importedHistory.addendum(value.id, input.data)
      setOpen(false)
      setForm({ reason: '', correctionText: '' })
      writeClinicalFormBuffer(key, user?.id ?? '', undefined)
      setSaved(true)
      try {
        onSaved(await importedHistory.read(value.patientId, value.id))
      } catch (cause) {
        if (
          cause instanceof ApiError &&
          [401, 403, 404, 502].includes(cause.status)
        )
          fail(cause)
        else
          setError(
            'Adendo registrado. Releia o original para carregar a atualização.',
          )
      }
    } catch (cause) {
      setOpen(false)
      if (
        cause instanceof ApiError &&
        [401, 403, 404, 502].includes(cause.status)
      )
        fail(cause)
      else {
        setUnknown(
          !(cause instanceof ApiError) ||
            cause.status === 0 ||
            cause.status >= 500,
        )
        setError(
          'Não foi possível confirmar o adendo. Texto preservado; releia os adendos antes de repetir.',
        )
      }
    } finally {
      setBusy(false)
    }
  }
  return (
    <form
      className="space-y-4 rounded-2xl border border-border bg-card p-5"
      onSubmit={(event) => {
        event.preventDefault()
        if (!historyAddendumSchema.safeParse(form).success) {
          setError(
            'Informe justificativa e correção dentro dos limites indicados.',
          )
          return
        }
        setOpen(true)
      }}
    >
      <h3 className="font-semibold">Acrescentar correção por adendo</h3>
      {saved && (
        <SuccessNotice
          title="Adendo registrado"
          description="O original e os adendos anteriores foram preservados."
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="grid gap-2">
        <Label htmlFor="imported-reason">
          Justificativa da correção (obrigatória)
        </Label>
        <Textarea
          id="imported-reason"
          maxLength={1000}
          disabled={busy || unknown}
          value={form.reason}
          onChange={(event) => {
            setForm({ ...form, reason: event.target.value })
            setSaved(false)
          }}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="imported-correction">
          Correção por adendo (obrigatória)
        </Label>
        <Textarea
          id="imported-correction"
          maxLength={20000}
          disabled={busy || unknown}
          value={form.correctionText}
          onChange={(event) => {
            setForm({ ...form, correctionText: event.target.value })
            setSaved(false)
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Justificativa até 1.000 caracteres; correção até 20.000. Texto não
        enviado fica somente na memória desta aba.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button
          className="h-auto min-h-11 whitespace-normal"
          type="submit"
          disabled={busy || unknown}
        >
          Revisar adendo do histórico
        </Button>
        {unknown && (
          <Button type="button" variant="outline" onClick={onRefresh}>
            Reler antes de novo envio
          </Button>
        )}
      </div>
      <ClinicalConfirmation
        open={open}
        onOpenChange={setOpen}
        title="Registrar adendo do histórico?"
        description="Esta correção será acrescentada com sua autoria e data. O arquivo e os metadados originais permanecem intactos."
      >
        <p className="whitespace-pre-wrap wrap-anywhere text-sm">
          {form.reason}
        </p>
        <p className="whitespace-pre-wrap wrap-anywhere text-sm">
          {form.correctionText}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void submit()}>
            Confirmar adendo
          </Button>
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => setOpen(false)}
          >
            Voltar e revisar
          </Button>
        </div>
      </ClinicalConfirmation>
    </form>
  )
}
