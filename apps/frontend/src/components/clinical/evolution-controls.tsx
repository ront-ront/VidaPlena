'use client'
import { Dialog } from '@base-ui/react/dialog'
import { type ReactNode, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ErrorState } from '@/components/ui/feedback'
import { TextField } from '@/components/ui/field'
import {
  clinicalEvolutions,
  type DiagnosisTerm,
  type EvolutionForm,
  evolutionFields,
  evolutionLabels,
} from '@/services/clinical-evolutions'

export function ClinicalConfirmation({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-40 bg-foreground/35" />
        <Dialog.Popup className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 space-y-5 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-(--shadow-3) focus:outline-none">
          <Dialog.Title className="text-lg font-semibold">{title}</Dialog.Title>
          <Dialog.Description className="text-sm leading-6 text-muted-foreground">
            {description}
          </Dialog.Description>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function EvolutionText({ value }: { value: EvolutionForm }) {
  return (
    <dl className="space-y-4">
      {evolutionFields.map((key) => (
        <div key={key}>
          <dt className="text-sm font-semibold">{evolutionLabels[key]}</dt>
          <dd className="mt-1 break-words whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
            {value[key] || 'Não registrado'}
          </dd>
        </div>
      ))}
      <div>
        <dt className="text-sm font-semibold">CID-10</dt>
        <dd className="mt-1 space-y-1 text-sm">
          {value.diagnosisCodes.length
            ? value.diagnosisCodes.map((c) => (
                <p key={c.code} className="break-words">
                  {c.code} · {c.description}{' '}
                  <span className="text-xs text-muted-foreground">
                    ({c.version}
                    {c.demo ? ', demonstrativo' : ''})
                  </span>
                </p>
              ))
            : 'Não associado'}
        </dd>
      </div>
    </dl>
  )
}
export function DiagnosisPicker({
  selected,
  onChange,
  disabled,
}: {
  selected: DiagnosisTerm[]
  onChange: (value: DiagnosisTerm[]) => void
  disabled: boolean
}) {
  const [query, setQuery] = useState(''),
    [data, setData] = useState<Awaited<
      ReturnType<typeof clinicalEvolutions.terms>
    > | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(false)
  async function search(more = false) {
    if (loading) return
    setLoading(true)
    setError(false)
    try {
      const result = await clinicalEvolutions.terms(
        query,
        more ? (data?.nextCursor ?? undefined) : undefined,
      )
      setData(
        more && data
          ? {
              ...result,
              items: [
                ...data.items,
                ...result.items.filter(
                  (t) => !data.items.some((old) => old.code === t.code),
                ),
              ],
            }
          : result,
      )
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }
  return (
    <fieldset
      disabled={disabled}
      className="space-y-3 rounded-xl border border-border p-4"
    >
      <legend className="px-1 text-sm font-semibold">
        Diagnósticos CID-10
      </legend>
      <p className="text-xs leading-5 text-muted-foreground">
        Opcional conforme a política clínica. Associar um código não confirma
        automaticamente um diagnóstico para o paciente.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <TextField
            id="evolution-cid-search"
            disabled={loading}
            label="Buscar código ou descrição"
            value={query}
            maxLength={200}
            onChange={(e) => {
              setQuery(e.target.value)
              setData(null)
            }}
          />
        </div>
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => void search()}
        >
          Buscar CID-10
        </Button>
      </div>
      {loading && (
        <p role="status" className="text-sm">
          Buscando códigos…
        </p>
      )}
      {error && (
        <ErrorState
          title="Catálogo indisponível"
          nextStep="Tente a busca novamente. Nenhum código será criado automaticamente."
          onRetry={() => void search()}
        />
      )}
      {data?.demo && (
        <p className="text-xs text-status-warning-foreground">
          Catálogo demonstrativo para testes; não é uma tabela clínica oficial.
        </p>
      )}
      {data && !data.items.length && (
        <p className="text-sm text-muted-foreground">
          Nenhum código encontrado. Ajuste a busca ou peça à equipe técnica para
          carregar o catálogo local.
        </p>
      )}
      {data && (
        <ul
          aria-label="Resultados da busca CID-10"
          className="max-h-64 space-y-2 overflow-y-auto"
        >
          {data.items.map((term) => (
            <li
              key={`${term.code}:${term.version}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted p-3"
            >
              <span className="min-w-0 break-words text-sm">
                {term.code} · {term.description}
              </span>
              <Button
                variant="secondary"
                disabled={
                  selected.some((c) => c.code === term.code) ||
                  selected.length >= 50
                }
                onClick={() => onChange([...selected, term])}
              >
                Associar <span className="sr-only">{term.code}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
      {data?.nextCursor && (
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => void search(true)}
        >
          Mais códigos
        </Button>
      )}
      <ul aria-label="Diagnósticos associados" className="space-y-2">
        {selected.map((term) => (
          <li
            key={term.code}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-secondary p-3 text-secondary-foreground"
          >
            <span className="min-w-0 break-words text-sm">
              {term.code} · {term.description}
            </span>
            <Button
              variant="ghost"
              onClick={() =>
                onChange(selected.filter((c) => c.code !== term.code))
              }
            >
              Remover <span className="sr-only">{term.code}</span>
            </Button>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
