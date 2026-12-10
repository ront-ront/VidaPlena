'use client'

import type { FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { FieldError, Label, TextField } from '@/components/ui/field'
import type { IndicatorOption } from '@/services/management-indicators'
import type { ReportCatalog } from '@/services/reports'

export type ReportDraft = {
  type: 'indicators' | 'appointments'
  from: string
  to: string
  specialtyId: string
  professionalId: string
  acknowledge: boolean
}
export function ReportForm({
  catalog,
  options,
  timeZone,
  draft,
  setDraft,
  busy,
  error,
  submit,
}: {
  catalog: ReportCatalog
  options: { specialties: IndicatorOption[]; professionals: IndicatorOption[] }
  timeZone: string
  draft: ReportDraft
  setDraft: (draft: ReportDraft) => void
  busy: boolean
  error: string
  submit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const selected = catalog.types.find((item) => item.id === draft.type),
    selectClass =
      'min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
  return (
    <Card>
      <form
        aria-label="Gerar relatório"
        onSubmit={submit}
        noValidate
        className="space-y-5"
      >
        <h2 className="font-heading text-xl font-semibold">Novo relatório</h2>
        <fieldset
          disabled={busy}
          className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4"
        >
          <legend className="sr-only">Tipo e filtros do novo relatório</legend>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="report-type">Tipo de relatório</Label>
            <select
              id="report-type"
              className={selectClass}
              value={draft.type}
              onChange={(event) =>
                setDraft({
                  ...draft,
                  type: event.target.value as ReportDraft['type'],
                  acknowledge: false,
                })
              }
            >
              {catalog.types.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
          </div>
          <TextField
            id="report-from"
            label="Data inicial"
            type="date"
            value={draft.from}
            onChange={(event) =>
              setDraft({ ...draft, from: event.target.value })
            }
            required
          />
          <TextField
            id="report-to"
            label="Data final"
            type="date"
            value={draft.to}
            onChange={(event) => setDraft({ ...draft, to: event.target.value })}
            required
          />
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="report-specialty">Especialidade</Label>
            <select
              id="report-specialty"
              className={selectClass}
              value={draft.specialtyId}
              onChange={(event) =>
                setDraft({ ...draft, specialtyId: event.target.value })
              }
            >
              <option value="">Todas as especialidades</option>
              {options.specialties.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.label}
                  {item.active ? '' : ' (inativa)'}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2 sm:col-span-2">
            <Label htmlFor="report-professional">Profissional</Label>
            <select
              id="report-professional"
              className={selectClass}
              value={draft.professionalId}
              onChange={(event) =>
                setDraft({ ...draft, professionalId: event.target.value })
              }
            >
              <option value="">Todos os profissionais</option>
              {options.professionals.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.label}
                  {item.active ? '' : ' (inativo)'}
                </option>
              ))}
            </select>
          </div>
        </fieldset>
        {selected?.containsPersonalData ? (
          <div className="rounded-xl border border-border bg-muted p-4 text-sm">
            <p className="font-semibold">
              Este relatório contém dados pessoais
            </p>
            <label
              htmlFor="report-acknowledge"
              className="mt-3 flex min-h-11 cursor-pointer items-start gap-3 leading-6"
            >
              <input
                id="report-acknowledge"
                type="checkbox"
                className="mt-1 size-4 shrink-0 accent-primary"
                checked={draft.acknowledge}
                disabled={busy}
                onChange={(event) =>
                  setDraft({ ...draft, acknowledge: event.target.checked })
                }
              />
              Estou ciente de que devo usar e guardar os dados pessoais somente
              para a finalidade autorizada.
            </label>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Visão agregada, com proteção de grupos pequenos aplicada pela API.
          </p>
        )}
        {error && <FieldError>{error}</FieldError>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">
            Datas inclusivas · fuso da clínica: {timeZone} · formato CSV
          </p>
          <Button className="w-full sm:w-auto" type="submit" disabled={busy}>
            {busy ? 'Aguarde…' : 'Gerar relatório'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
