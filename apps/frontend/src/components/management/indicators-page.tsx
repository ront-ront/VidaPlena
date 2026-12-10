'use client'

import { CalendarRange, ShieldCheck } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { FieldError, Label, TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { ApiError } from '@/services/api-client'
import {
  type IndicatorFilters,
  type IndicatorOption,
  type Indicators,
  indicatorFiltersSchema,
  managementIndicators,
  monthPeriod,
} from '@/services/management-indicators'
import {
  IndicatorCard,
  IndicatorProductivity,
  IndicatorVolumes,
  metricVisible,
} from './indicator-metrics'

type Options = {
  specialties: IndicatorOption[]
  professionals: IndicatorOption[]
}
function civil(value: string) {
  return value.split('-').reverse().join('/')
}
function IndicatorSkeleton() {
  return (
    <div role="status" aria-live="polite" className="space-y-5">
      <span className="sr-only">Atualizando indicadores…</span>
      <div aria-hidden="true" className="grid gap-5 sm:grid-cols-2">
        {['occupancy', 'absence'].map((key) => (
          <Card key={key} className="space-y-5">
            <div className="h-5 w-40 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <div className="h-10 w-24 animate-pulse rounded bg-muted motion-reduce:animate-none" />
            <div className="h-4 w-48 max-w-full animate-pulse rounded bg-muted motion-reduce:animate-none" />
          </Card>
        ))}
      </div>
    </div>
  )
}
function Panel() {
  const [options, setOptions] = useState<Options | null>(null),
    [timeZone, setTimeZone] = useState('')
  const [draft, setDraft] = useState({
    from: '',
    to: '',
    specialtyId: '',
    professionalId: '',
  })
  const [applied, setApplied] = useState<IndicatorFilters | null>(null),
    [data, setData] = useState<Indicators | null>(null)
  const [bootAttempt, setBootAttempt] = useState(0),
    [readAttempt, setReadAttempt] = useState(0)
  const [booting, setBooting] = useState(true),
    [reading, setReading] = useState(false)
  const [error, setError] = useState(''),
    [validation, setValidation] = useState(''),
    [denied, setDenied] = useState(false)
  // biome-ignore lint/correctness/useExhaustiveDependencies: bootAttempt repete explicitamente a preparação após falha.
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setBooting(true)
    setError('')
    setData(null)
    setApplied(null)
    void Promise.all([
      managementIndicators.context(controller.signal),
      managementIndicators.options(controller.signal),
    ])
      .then(([context, loaded]) => {
        if (!active) return
        const period = monthPeriod(context.localDate)
        setTimeZone(context.clinicTimeZone)
        setOptions(loaded)
        setDraft({ ...period, specialtyId: '', professionalId: '' })
        setApplied(period)
      })
      .catch((error) => {
        if (!active) return
        if (error instanceof ApiError && [401, 403].includes(error.status))
          setDenied(true)
        else
          setError(
            'Não foi possível preparar o painel. Tente novamente para carregar o período e os filtros.',
          )
      })
      .finally(() => {
        if (active) setBooting(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [bootAttempt])
  // biome-ignore lint/correctness/useExhaustiveDependencies: readAttempt renova a fotografia dos mesmos filtros por ação do usuário.
  useEffect(() => {
    if (!applied || denied) return
    let active = true
    const controller = new AbortController()
    setReading(true)
    setError('')
    setData(null)
    void managementIndicators
      .read(applied, controller.signal)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((error) => {
        if (!active) return
        setData(null)
        if (error instanceof ApiError && [401, 403].includes(error.status)) {
          setDenied(true)
          setOptions(null)
        } else
          setError(
            error instanceof ApiError && error.status === 400
              ? 'Confira os filtros e tente um período menor. Nenhum resultado anterior está sendo exibido.'
              : 'Os indicadores não estão disponíveis agora. Tente novamente ou fale com a administração.',
          )
      })
      .finally(() => {
        if (active) setReading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [applied, readAttempt, denied])
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = indicatorFiltersSchema.safeParse({
      from: draft.from,
      to: draft.to,
      ...(draft.specialtyId ? { specialtyId: draft.specialtyId } : {}),
      ...(draft.professionalId ? { professionalId: draft.professionalId } : {}),
    })
    if (!parsed.success) {
      setValidation(
        'Informe datas válidas, com a data final igual ou posterior à inicial.',
      )
      return
    }
    setValidation('')
    setData(null)
    setApplied(parsed.data)
  }
  if (denied) return <ForbiddenState />
  const hasData =
    data &&
    [
      data.occupancy,
      data.absence,
      ...data.visitsBySpecialty.map((row) => row.metric),
      ...data.visitsByModality.map((row) => row.metric),
      ...data.productivity.map((row) => row.metric),
    ].some(metricVisible)
  const selectClass =
    'min-h-11 w-full min-w-0 rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50'
  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl space-y-2">
          <p className="text-sm font-medium text-muted-foreground">
            Gestão da clínica
          </p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Indicadores
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Acompanhe a ocupação da agenda, as ausências e os atendimentos
            concluídos no período.
          </p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-2 text-xs font-medium text-secondary-foreground">
          <ShieldCheck aria-hidden="true" className="size-4" />
          Visão agregada
        </span>
      </div>
      {booting && <LoadingState label="Preparando período e filtros…" />}
      {!booting && options && (
        <Card>
          <form
            aria-label="Filtros dos indicadores"
            onSubmit={apply}
            className="space-y-4"
            noValidate
          >
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <TextField
                id="indicator-from"
                label="Data inicial"
                type="date"
                value={draft.from}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    from: event.target.value,
                  }))
                }
                required
              />
              <TextField
                id="indicator-to"
                label="Data final"
                type="date"
                value={draft.to}
                onChange={(event) =>
                  setDraft((previous) => ({
                    ...previous,
                    to: event.target.value,
                  }))
                }
                required
              />
              <div className="grid gap-2">
                <Label htmlFor="indicator-specialty">Especialidade</Label>
                <select
                  id="indicator-specialty"
                  className={selectClass}
                  value={draft.specialtyId}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      specialtyId: event.target.value,
                    }))
                  }
                >
                  <option value="">Todas as especialidades</option>
                  {options.specialties.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                      {option.active ? '' : ' (inativa)'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="indicator-professional">Profissional</Label>
                <select
                  id="indicator-professional"
                  className={selectClass}
                  value={draft.professionalId}
                  onChange={(event) =>
                    setDraft((previous) => ({
                      ...previous,
                      professionalId: event.target.value,
                    }))
                  }
                >
                  <option value="">Todos os profissionais</option>
                  {options.professionals.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.label}
                      {option.active ? '' : ' (inativo)'}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {validation && (
              <FieldError id="indicator-filter-error">{validation}</FieldError>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-5 text-muted-foreground">
                Datas inclusivas · fuso da clínica: {timeZone}
              </p>
              <Button type="submit" className="w-full sm:w-auto">
                Aplicar filtros
              </Button>
            </div>
          </form>
        </Card>
      )}
      {!booting && error && (
        <ErrorState
          title="Painel indisponível"
          nextStep={error}
          onRetry={() =>
            options
              ? setReadAttempt((value) => value + 1)
              : setBootAttempt((value) => value + 1)
          }
        />
      )}
      {!booting && !error && (reading || !data) && options && (
        <IndicatorSkeleton />
      )}
      {data && !reading && !error && (
        <div className="space-y-5">
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground"
          >
            <p className="inline-flex items-center gap-2">
              <CalendarRange aria-hidden="true" className="size-4" />
              {civil(data.period.from)} a {civil(data.period.to)}
            </p>
            <p>
              Atualizado em{' '}
              {new Intl.DateTimeFormat('pt-BR', {
                dateStyle: 'short',
                timeStyle: 'short',
                timeZone: data.period.timeZone,
              }).format(new Date(data.generatedAt))}
            </p>
          </div>
          {data.privacy.suppressed ? (
            <EmptyState
              title="Dados insuficientes para exibição"
              description="Para proteger a privacidade, os valores e as distribuições deste período estão ocultos. Experimente um período mais amplo."
            />
          ) : (
            <>
              {!hasData && (
                <EmptyState
                  title="Sem dados suficientes no período"
                  description="Não há base suficiente para calcular os indicadores. Ajuste o período ou os filtros para consultar outro intervalo."
                />
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <IndicatorCard
                  title="Ocupação da agenda"
                  metric={data.occupancy}
                  denominator="minutos de grade elegível"
                />
                <IndicatorCard
                  title="Índice de ausências"
                  metric={data.absence}
                  denominator="consultas concluídas ou com falta"
                />
              </div>
              <IndicatorVolumes data={data} />
              <IndicatorProductivity data={data} />
            </>
          )}
        </div>
      )}
    </div>
  )
}
export function ManagementIndicatorsPage() {
  const { status, user } = useAuth()
  if (status !== 'authenticated' || !user) return <LoadingState />
  if (!user.roles.some((role) => role === 'admin' || role === 'manager'))
    return <ForbiddenState />
  return <Panel key={`${user.id}:${user.roles.join(',')}`} />
}
