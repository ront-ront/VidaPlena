'use client'
import { Plus, Search, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import {
  type Medication,
  medicationSchema,
  type PrescriptionPayload,
  prescriptions,
} from '@/services/prescriptions'

export const prescriptionRowsSchema = z
  .array(
    z.object({
      key: z.uuid(),
      medication: medicationSchema.nullable(),
      name: z.string(),
      activeSubstance: z.string(),
      dose: z.string(),
      route: z.string(),
      frequency: z.string(),
      quantity: z.string(),
      instructions: z.string(),
    }),
  )
  .max(30)
export type PrescriptionRow = z.infer<typeof prescriptionRowsSchema>[number]
export function newPrescriptionRow(
  medication: Medication | null = null,
): PrescriptionRow {
  return {
    key: crypto.randomUUID(),
    medication,
    name: medication?.name ?? '',
    activeSubstance:
      medication?.activeSubstances.map((s) => s.description).join(', ') ?? '',
    dose: '',
    route: '',
    frequency: '',
    quantity: '',
    instructions: '',
  }
}
export function prescriptionRows(
  payload: PrescriptionPayload,
): PrescriptionRow[] {
  return payload.items.map((item) => ({
    ...newPrescriptionRow(item.medicationSnapshot ?? null),
    name: item.name ?? item.medicationSnapshot?.name ?? '',
    activeSubstance: item.activeSubstance ?? '',
    dose: item.dose,
    route: item.route,
    frequency: item.frequency,
    quantity: item.quantity,
    instructions: item.instructions,
  }))
}
export function prescriptionPayload(rows: PrescriptionRow[]) {
  return {
    items: rows.map((r) => ({
      ...(r.medication
        ? {
            medicationCode: r.medication.code,
            medicationVersion: r.medication.version,
          }
        : {
            name: r.name,
            ...(r.activeSubstance
              ? { activeSubstance: r.activeSubstance }
              : {}),
          }),
      dose: r.dose,
      route: r.route,
      frequency: r.frequency,
      quantity: r.quantity,
      instructions: r.instructions,
    })),
  }
}
export function MedicationSearch({
  onSelect,
  disabled,
  allowManual,
  onManual,
}: {
  onSelect: (item: Medication) => void
  disabled: boolean
  allowManual: boolean
  onManual: () => void
}) {
  const [query, setQuery] = useState(''),
    [data, setData] = useState<Awaited<
      ReturnType<typeof prescriptions.medications>
    > | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false)
  async function search(more = false) {
    if (busy || disabled) return
    setBusy(true)
    setError(false)
    try {
      const value = await prescriptions.medications(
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
      className="space-y-4 rounded-xl border border-border p-4"
      aria-label="Busca de medicamentos"
    >
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
          <TextField
            id="medication-search"
            label="Medicamento ou princípio ativo"
            value={query}
            maxLength={200}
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
          Buscar medicamento
        </Button>
      </div>
      {busy && (
        <p role="status" className="text-sm">
          Buscando medicamentos…
        </p>
      )}
      {error && (
        <ErrorState
          title="Não foi possível consultar o catálogo"
          nextStep="Tente a busca novamente. Nenhuma dose ou medicamento será preenchido automaticamente."
          onRetry={() => void search()}
        />
      )}
      {data?.demo && (
        <p className="text-xs leading-5 text-status-warning-foreground">
          Catálogo sintético para testes; não contém orientação terapêutica
          oficial.
        </p>
      )}
      {data && !data.items.length && (
        <EmptyState
          title="Nenhum medicamento encontrado"
          description="Ajuste o termo ou peça à equipe técnica para conferir o catálogo local."
        />
      )}
      {data && (
        <ul
          aria-label="Medicamentos encontrados"
          className="max-h-80 space-y-3 overflow-y-auto"
        >
          {data.items.map((item) => (
            <li
              key={`${item.code}:${item.version}`}
              className="space-y-2 rounded-xl bg-muted p-3"
            >
              <p className="break-words text-sm font-semibold">{item.name}</p>
              <p className="break-words text-xs text-muted-foreground">
                {item.activeSubstances.map((s) => s.description).join(' · ')} ·{' '}
                {item.source} · {item.version}
              </p>
              {item.controlled && (
                <StatusBadge
                  tone="warning"
                  label="Controlado — emissão indisponível nesta versão"
                />
              )}
              <Button
                variant="secondary"
                disabled={disabled || item.controlled || !item.active}
                onClick={() => onSelect(item)}
              >
                <Plus aria-hidden="true" className="size-4" />
                Adicionar<span className="sr-only"> {item.name}</span>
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
          Mais medicamentos
        </Button>
      )}
      {allowManual && (
        <Button
          className="h-auto min-h-11 max-w-full whitespace-normal text-left"
          variant="outline"
          disabled={disabled}
          onClick={onManual}
        >
          Inserir medicamento manual para simulação
        </Button>
      )}
    </section>
  )
}
export function PrescriptionItems({
  rows,
  onChange,
  disabled,
  errors,
}: {
  rows: PrescriptionRow[]
  onChange: (rows: PrescriptionRow[]) => void
  disabled: boolean
  errors: Record<string, string>
}) {
  function edit(
    key: string,
    field: keyof Omit<PrescriptionRow, 'key' | 'medication'>,
    value: string,
  ) {
    onChange(
      rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    )
  }
  return (
    <div className="space-y-5">
      {rows.map((row, index) => (
        <fieldset
          key={row.key}
          disabled={disabled}
          aria-label={`Medicamento ${index + 1}`}
          className="min-w-0 space-y-4 rounded-xl border border-border p-4"
        >
          <legend className="px-1 text-sm font-semibold">
            Medicamento {index + 1}
          </legend>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {row.medication && (
              <p className="break-words text-sm font-semibold">
                {row.medication.name}{' '}
                <span className="text-xs font-normal text-muted-foreground">
                  · {row.medication.version}
                  {row.medication.demo ? ' · demonstrativo' : ''}
                </span>
              </p>
            )}
            <Button
              variant="outline"
              aria-label={`Remover medicamento ${index + 1}`}
              onClick={() => onChange(rows.filter((r) => r.key !== row.key))}
            >
              <Trash2 aria-hidden="true" className="size-4" />
              Remover
            </Button>
          </div>
          {!row.medication && (
            <>
              <TextField
                id={`${row.key}-name`}
                label="Nome do medicamento (obrigatório)"
                value={row.name}
                onChange={(e) => edit(row.key, 'name', e.target.value)}
                maxLength={300}
                error={errors[`${row.key}.name`]}
              />
              <TextField
                id={`${row.key}-substance`}
                label="Princípio ativo informado (opcional)"
                value={row.activeSubstance}
                onChange={(e) =>
                  edit(row.key, 'activeSubstance', e.target.value)
                }
                maxLength={300}
              />
              <p className="text-xs text-muted-foreground">
                Item manual não tem classificação clínica verificada e serve
                somente à simulação.
              </p>
            </>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {(['dose', 'route', 'frequency', 'quantity'] as const).map(
              (field) => (
                <TextField
                  key={field}
                  id={`${row.key}-${field}`}
                  label={
                    {
                      dose: 'Dose e unidade (obrigatório)',
                      route: 'Via de administração (obrigatório)',
                      frequency: 'Frequência (obrigatório)',
                      quantity: 'Quantidade e unidade (obrigatório)',
                    }[field]
                  }
                  value={row[field]}
                  onChange={(e) => edit(row.key, field, e.target.value)}
                  maxLength={
                    field === 'route' || field === 'quantity' ? 100 : 200
                  }
                  error={errors[`${row.key}.${field}`]}
                />
              ),
            )}
          </div>
          <div className="grid gap-2">
            <Label htmlFor={`${row.key}-instructions`}>Orientações</Label>
            <Textarea
              id={`${row.key}-instructions`}
              value={row.instructions}
              onChange={(e) => edit(row.key, 'instructions', e.target.value)}
              maxLength={2000}
            />
          </div>
        </fieldset>
      ))}
    </div>
  )
}
export function PrescriptionSummary({
  payload,
}: {
  payload: PrescriptionPayload
}) {
  const entries = useMemo(
    () => payload.items.map((item) => ({ key: crypto.randomUUID(), item })),
    [payload],
  )
  return (
    <ol className="space-y-4">
      {entries.map(({ item, key }, index) => (
        <li key={key} className="space-y-2 rounded-xl bg-muted p-4">
          <h3 className="break-words text-sm font-semibold">
            {index + 1}. {item.name ?? item.medicationSnapshot?.name}
          </h3>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold">Dose e unidade</dt>
              <dd className="break-words">{item.dose}</dd>
            </div>
            <div>
              <dt className="font-semibold">Via</dt>
              <dd className="break-words">{item.route}</dd>
            </div>
            <div>
              <dt className="font-semibold">Frequência</dt>
              <dd className="break-words">{item.frequency}</dd>
            </div>
            <div>
              <dt className="font-semibold">Quantidade e unidade</dt>
              <dd className="break-words">{item.quantity}</dd>
            </div>
          </dl>
          {item.instructions && (
            <p className="break-words whitespace-pre-wrap text-sm leading-6">
              {item.instructions}
            </p>
          )}
        </li>
      ))}
    </ol>
  )
}
