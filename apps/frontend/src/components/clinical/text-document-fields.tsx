'use client'
import { Button } from '@/components/ui/button'
import { Label, TextField } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import type {
  DocumentContext,
  DocumentEncounterPage,
  TextForm,
  TextPayload,
} from '@/services/text-documents'
import { clinicalDate } from './clinical-record-shell'

export function DocumentEncounterSelect({
  items,
  selected,
  onChange,
  zone,
  disabled = false,
  id = 'document-encounter',
  label = 'Atendimento do documento',
}: {
  items: DocumentEncounterPage['items']
  selected: string
  onChange: (id: string) => void
  zone: string
  disabled?: boolean
  id?: string
  label?: string
}) {
  return (
    <div className="grid min-w-0 gap-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        className="h-11 w-full min-w-0 rounded-[10px] border border-input bg-background px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/20 disabled:opacity-50"
        value={selected}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">Selecione um atendimento próprio</option>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {clinicalDate(item.appointmentStartsAt, zone)} ·{' '}
            {item.status === 'completed' ? 'Concluído' : 'Em andamento'} ·{' '}
            {item.modality === 'remote' ? 'Online' : 'Presencial'}
          </option>
        ))}
      </select>
    </div>
  )
}
export function TextDocumentFields({
  form,
  onChange,
  disabled,
  errors,
  zone,
}: {
  form: TextForm
  onChange: (form: TextForm) => void
  disabled: boolean
  errors: Record<string, string>
  zone: string
}) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-5">
      <div className="grid gap-2">
        <Label htmlFor="clinical-document-body">Conteúdo do documento</Label>
        <Textarea
          id="clinical-document-body"
          value={form.body}
          maxLength={20000}
          className="min-h-64"
          onChange={(e) => onChange({ ...form, body: e.target.value })}
          aria-invalid={!!errors.body}
          aria-describedby={`clinical-document-body-help${errors.body ? ' clinical-document-body-error' : ''}`}
        />
        <p
          id="clinical-document-body-help"
          className="text-xs text-muted-foreground"
        >
          Preencha o conteúdo clínico. Pode salvar um rascunho vazio; para
          emitir, informe o texto que será arquivado.
        </p>
        {errors.body && (
          <p
            id="clinical-document-body-error"
            role="alert"
            className="text-sm text-destructive"
          >
            {errors.body}
          </p>
        )}
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={form.hasPeriod}
          onChange={(e) => onChange({ ...form, hasPeriod: e.target.checked })}
        />
        Incluir período (opcional)
      </label>
      {form.hasPeriod && (
        <div className="space-y-3 rounded-xl border border-border p-4">
          <p className="text-xs text-muted-foreground">
            Datas e horários da clínica · {zone}
          </p>
          <div className="grid min-w-0 gap-4 sm:grid-cols-2">
            <TextField
              id="document-period-start"
              type="datetime-local"
              step="0.001"
              label="Início do período"
              value={form.startsAt}
              onChange={(e) => onChange({ ...form, startsAt: e.target.value })}
              error={errors.period}
            />
            <TextField
              id="document-period-end"
              type="datetime-local"
              step="0.001"
              label="Fim do período"
              value={form.endsAt}
              onChange={(e) => onChange({ ...form, endsAt: e.target.value })}
            />
          </div>
        </div>
      )}
    </fieldset>
  )
}
export function TextDocumentSummary({
  payload,
  zone,
}: {
  payload: TextPayload
  zone: string
}) {
  return (
    <div className="space-y-4">
      <p className="break-words whitespace-pre-wrap text-sm leading-6">
        {payload.body || 'Conteúdo ainda não preenchido.'}
      </p>
      {payload.period && (
        <p className="text-sm">
          Período: {clinicalDate(payload.period.startsAt, zone)} até{' '}
          {clinicalDate(payload.period.endsAt, zone)}
        </p>
      )}
    </div>
  )
}
export function DocumentContextSummary({
  context,
  zone,
}: {
  context: DocumentContext
  zone: string
}) {
  return (
    <dl className="space-y-2 rounded-xl bg-muted p-4 text-sm">
      <div>
        <dt className="font-semibold">Paciente</dt>
        <dd className="break-words">
          {context.patient.name} · Prontuário {context.recordNumber}
        </dd>
      </div>
      <div>
        <dt className="font-semibold">Atendimento</dt>
        <dd>
          {clinicalDate(context.encounter.appointmentStartsAt, zone)} ·{' '}
          {context.encounter.status === 'completed'
            ? 'Concluído'
            : 'Em andamento'}
        </dd>
      </div>
      <div>
        <dt className="font-semibold">Profissional</dt>
        <dd className="break-words">
          {context.signer.name} · {context.signer.council.type}{' '}
          {context.signer.council.number}/{context.signer.council.region}
        </dd>
      </div>
      <div>
        <dt className="font-semibold">Modelo e assinatura exigida</dt>
        <dd className="break-words">
          {context.type.label} · modelo {context.type.templateVersion} ·
          assinatura{' '}
          {context.type.requiredSignatureLevel === 'qualified'
            ? 'qualificada'
            : 'simples'}
        </dd>
      </div>
    </dl>
  )
}
export function MoreDocumentEncounters({
  more,
  busy,
  onMore,
}: {
  more: boolean
  busy: boolean
  onMore: () => void
}) {
  return more ? (
    <Button variant="outline" disabled={busy} onClick={onMore}>
      {busy ? 'Carregando…' : 'Carregar atendimentos anteriores'}
    </Button>
  ) : null
}
