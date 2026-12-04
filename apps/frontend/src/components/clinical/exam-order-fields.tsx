'use client'
import { Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import {
  type ExamOrderPayload,
  exams,
  type ProcedureTerm,
  procedureTerm,
} from '@/services/exams'

export const examFormSchema = z.object({
  privateVisit: z.boolean(),
  exams: z
    .array(
      z.object({
        key: z.uuid(),
        term: procedureTerm.nullable(),
        description: z.string(),
        indication: z.string(),
      }),
    )
    .max(30),
})
export type ExamForm = z.infer<typeof examFormSchema>
export const emptyExamForm = (): ExamForm => ({
  privateVisit: false,
  exams: [],
})
export const examFormPayload = (form: ExamForm) => ({
  privateVisit: form.privateVisit,
  exams: form.exams.map((e) => ({
    ...(e.term
      ? { tussCode: e.term.code, tussVersion: e.term.version }
      : { description: e.description }),
    indication: e.indication,
  })),
})
export const examFormFromPayload = (payload: ExamOrderPayload): ExamForm => ({
  privateVisit: payload.privateVisit,
  exams: payload.exams.map((e) => ({
    key: crypto.randomUUID(),
    term: e.procedureSnapshot ?? null,
    description: e.description ?? '',
    indication: e.indication,
  })),
})

export function ProcedureSearch({
  disabled,
  onAdd,
}: {
  disabled: boolean
  onAdd: (term: ProcedureTerm) => void
}) {
  const [query, setQuery] = useState(''),
    [data, setData] = useState<Awaited<ReturnType<typeof exams.terms>> | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false)
  async function search(more = false) {
    if (busy || disabled) return
    setBusy(true)
    setError(false)
    try {
      const value = await exams.terms(
        query,
        more ? (data?.nextCursor ?? undefined) : undefined,
      )
      setData((old) =>
        more && old
          ? {
              ...value,
              items: [
                ...old.items,
                ...value.items.filter(
                  (i) => !old.items.some((o) => o.code === i.code),
                ),
              ],
            }
          : value,
      )
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section
      aria-label="Busca de exames TUSS"
      className="space-y-4 rounded-xl border border-border p-4"
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <TextField
            id="exam-tuss-search"
            label="Código ou descrição TUSS"
            maxLength={200}
            value={query}
            disabled={busy || disabled}
            onChange={(e) => {
              setQuery(e.target.value)
              setData(null)
            }}
          />
        </div>
        <Button
          variant="outline"
          disabled={busy || disabled}
          onClick={() => void search()}
        >
          <Search aria-hidden="true" className="size-4" />
          Buscar exame TUSS
        </Button>
      </div>
      {busy && (
        <p role="status" className="text-sm">
          Consultando TUSS…
        </p>
      )}
      {error && (
        <ErrorState
          title="Catálogo TUSS indisponível"
          nextStep="Tente novamente antes de selecionar um código. As linhas preenchidas foram mantidas."
          onRetry={() => void search()}
        />
      )}
      {data?.demo && (
        <p className="text-xs text-status-warning-foreground">
          Tabela sintética de desenvolvimento, sem validação clínica para uso
          real.
        </p>
      )}
      {data && !data.items.length && (
        <EmptyState
          title="Nenhum exame TUSS encontrado"
          description="Ajuste a busca ou confira a tabela local com a equipe técnica."
        />
      )}
      {data && (
        <ul
          aria-label="Exames TUSS encontrados"
          className="max-h-80 space-y-3 overflow-y-auto"
        >
          {data.items.map((term) => (
            <li
              key={`${term.code}:${term.version}`}
              className="space-y-3 rounded-xl bg-muted p-3"
            >
              <p className="break-words text-sm font-semibold">
                {term.code} · {term.description}
              </p>
              <p className="break-words text-xs text-muted-foreground">
                {term.source} · {term.version}
              </p>
              <Button
                variant="secondary"
                disabled={disabled}
                onClick={() => onAdd(term)}
              >
                Adicionar exame<span className="sr-only"> {term.code}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {data?.nextCursor && (
        <Button
          variant="outline"
          disabled={busy || disabled}
          onClick={() => void search(true)}
        >
          Mais exames TUSS
        </Button>
      )}
    </section>
  )
}
export function ExamOrderFields({
  form,
  onChange,
  disabled,
  errors,
}: {
  form: ExamForm
  onChange: (value: ExamForm) => void
  disabled: boolean
  errors: Record<string, string>
}) {
  const edit = (
    key: string,
    field: 'description' | 'indication',
    value: string,
  ) =>
    onChange({
      ...form,
      exams: form.exams.map((e) =>
        e.key === key ? { ...e, [field]: value } : e,
      ),
    })
  return (
    <div className="space-y-5">
      {form.exams.map((exam, index) => (
        <fieldset
          key={exam.key}
          aria-label={`Exame ${index + 1}`}
          disabled={disabled}
          className="min-w-0 space-y-4 rounded-xl border border-border p-4"
        >
          <legend className="px-1 text-sm font-semibold">
            Exame {index + 1}
          </legend>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {exam.term && (
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold">
                  {exam.term.code} · {exam.term.description}
                </p>
                <p className="text-xs text-muted-foreground">
                  {exam.term.version}
                  {exam.term.demo ? ' · demonstrativo' : ''}
                </p>
              </div>
            )}
            <Button
              variant="outline"
              aria-label={`Remover exame ${index + 1}`}
              onClick={() =>
                onChange({
                  ...form,
                  exams: form.exams.filter((e) => e.key !== exam.key),
                })
              }
            >
              <Trash2 aria-hidden="true" className="size-4" />
              Remover
            </Button>
          </div>
          {!exam.term && (
            <TextField
              id={`${exam.key}-description`}
              label="Descrição do exame (obrigatória sem TUSS)"
              value={exam.description}
              maxLength={500}
              onChange={(e) => edit(exam.key, 'description', e.target.value)}
              error={errors[`${exam.key}.description`]}
            />
          )}
          {!exam.term && !form.privateVisit && (
            <p role="alert" className="text-sm text-destructive">
              Selecione TUSS para este exame ou marque o pedido como particular.
              Remova esta linha se for selecionar pelo catálogo.
            </p>
          )}
          <div className="grid gap-2">
            <Label htmlFor={`${exam.key}-indication`}>
              Indicação clínica (obrigatória)
            </Label>
            <Textarea
              id={`${exam.key}-indication`}
              maxLength={2000}
              value={exam.indication}
              onChange={(e) => edit(exam.key, 'indication', e.target.value)}
              aria-invalid={!!errors[`${exam.key}.indication`]}
              aria-describedby={
                errors[`${exam.key}.indication`]
                  ? `${exam.key}-indication-error`
                  : undefined
              }
            />
            {errors[`${exam.key}.indication`] && (
              <p
                id={`${exam.key}-indication-error`}
                role="alert"
                className="text-xs text-destructive"
              >
                {errors[`${exam.key}.indication`]}
              </p>
            )}
          </div>
        </fieldset>
      ))}
    </div>
  )
}
export function ExamOrderSummary({ payload }: { payload: ExamOrderPayload }) {
  const entries = useMemo(
    () => payload.exams.map((exam) => ({ key: crypto.randomUUID(), exam })),
    [payload],
  )
  return (
    <div className="space-y-4">
      <p className="text-sm">
        {payload.privateVisit
          ? 'Pedido particular'
          : 'Pedido com codificação TUSS'}
      </p>
      <ol className="space-y-4">
        {entries.map(({ key, exam }, index) => (
          <li key={key} className="space-y-2 rounded-xl bg-muted p-4">
            <h3 className="break-words text-sm font-semibold">
              {index + 1}. {exam.tussCode ? `${exam.tussCode} · ` : ''}
              {exam.description}
            </h3>
            {exam.procedureSnapshot && (
              <p className="break-words text-xs text-muted-foreground">
                {exam.procedureSnapshot.version} ·{' '}
                {exam.procedureSnapshot.source}
                {exam.procedureSnapshot.demo ? ' · demonstrativo' : ''}
              </p>
            )}
            <p className="break-words whitespace-pre-wrap text-sm leading-6">
              <span className="font-semibold">Indicação: </span>
              {exam.indication}
            </p>
          </li>
        ))}
      </ol>
    </div>
  )
}
