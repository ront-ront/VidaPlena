'use client'
import { CheckCheck, Save, Stethoscope } from 'lucide-react'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { selectClass } from '@/components/ui/select'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import {
  EVOLUTION_AUTOSAVE_MS,
  evolutionWorkspace,
} from '@/lib/evolution-workspace'
import { ApiError } from '@/services/api-client'
import {
  clinicalEvolutions,
  type EvolutionField,
  evolutionFields,
  evolutionLabels,
} from '@/services/clinical-evolutions'
import {
  type ClinicalAppointment,
  clinicalRecords,
} from '@/services/clinical-records'
import { professionalSchedule } from '@/services/schedule'
import { clinicalDate, useClinicalRecord } from './clinical-record-shell'
import {
  ClinicalConfirmation,
  DiagnosisPicker,
  EvolutionText,
} from './evolution-controls'
import { FinalizedEvolutionView } from './evolution-reader'

function StartEncounter({ appointmentId }: { appointmentId?: string }) {
  const { header, clinicTimeZone, reload } = useClinicalRecord()
  const [items, setItems] = useState<ClinicalAppointment[] | null>(null),
    [selected, setSelected] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    [epoch, setEpoch] = useState(0)
  usePanelGuard(false, busy)
  useEffect(() => {
    void epoch
    let active = true
    const controller = new AbortController()
    setItems(null)
    setError('')
    void (async () => {
      // Resolve URL hints against the server's own agenda; never start an arbitrary URL ID.
      let cursor: string | undefined
      const matches: ClinicalAppointment[] = []
      do {
        const page = await clinicalRecords.day(
          undefined,
          cursor,
          controller.signal,
        )
        matches.push(
          ...page.items.filter(
            (a) =>
              a.patient.id === header.patient.id &&
              ['confirmed', 'waiting', 'in_service'].includes(a.status) &&
              Date.parse(a.startsAt) <= Date.parse(page.serverNow) &&
              (a.status === 'in_service' ||
                Date.parse(page.serverNow) < Date.parse(a.endsAt)),
          ),
        )
        cursor = page.nextCursor ?? undefined
      } while (cursor && active)
      if (active) {
        setItems(matches)
        setSelected(
          matches.find((a) => a.id === appointmentId)?.id ??
            matches[0]?.id ??
            '',
        )
      }
    })().catch(() => {
      if (active)
        setError('Não foi possível conferir o atendimento na sua agenda.')
    })
    return () => {
      active = false
      controller.abort()
    }
  }, [header.patient.id, appointmentId, epoch])
  async function start() {
    if (
      busy ||
      !items?.some(
        (a) => a.id === selected && a.patient.id === header.patient.id,
      )
    )
      return
    setBusy(true)
    setError('')
    try {
      const result = await clinicalEvolutions.start(selected)
      if (result.encounter.appointmentId !== selected)
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      setConfirm(false)
      reload()
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : 'Não foi possível iniciar. Confira a agenda e tente novamente.',
      )
      setConfirm(false)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <Stethoscope aria-hidden="true" className="size-5 text-primary" />
        Evolução do atendimento
      </h2>
      <p className="text-sm leading-6 text-muted-foreground">
        Inicie explicitamente o atendimento para registrar a evolução. A
        consulta do histórico não altera a agenda.
      </p>
      {error && (
        <ErrorState
          title="Atendimento indisponível"
          nextStep={error}
          onRetry={() => setEpoch((v) => v + 1)}
        />
      )}
      {!items && !error ? (
        <LoadingState label="Conferindo sua consulta atual…" />
      ) : items?.length ? (
        <>
          <div className="grid gap-2">
            <Label htmlFor="evolution-appointment">
              Sua consulta para este paciente
            </Label>
            <select
              id="evolution-appointment"
              className={selectClass}
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              disabled={busy}
            >
              {items.map((a) => (
                <option key={a.id} value={a.id}>
                  {clinicalDate(a.startsAt, clinicTimeZone)} ·{' '}
                  {a.specialty.name}
                </option>
              ))}
            </select>
          </div>
          <Button disabled={busy || !selected} onClick={() => setConfirm(true)}>
            Iniciar atendimento e evolução
          </Button>
        </>
      ) : (
        !error && (
          <p className="text-sm text-muted-foreground">
            Não há uma consulta sua em horário elegível para iniciar agora.
            Confira a data e o horário na agenda clínica.
          </p>
        )
      )}
      <ClinicalConfirmation
        open={confirm}
        onOpenChange={setConfirm}
        title="Iniciar atendimento?"
        description={`O atendimento de ${header.patient.name} será marcado como em andamento. Isso libera a edição da evolução por você, conforme seu vínculo.`}
      >
        <div className="flex flex-wrap gap-3">
          <Button disabled={busy} onClick={() => void start()}>
            {busy ? 'Iniciando…' : 'Confirmar início'}
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => setConfirm(false)}
          >
            Voltar
          </Button>
        </div>
      </ClinicalConfirmation>
    </section>
  )
}

function DraftEditor({ encounterId }: { encounterId: string }) {
  const { user } = useAuth(),
    { header, clinicTimeZone } = useClinicalRecord()
  const workspace = useMemo(
    () => evolutionWorkspace(user?.id ?? '', header.patient.id, encounterId),
    [user?.id, header.patient.id, encounterId],
  )
  const state = useSyncExternalStore(
    workspace.subscribe,
    workspace.snapshot,
    workspace.snapshot,
  )
  usePanelGuard(false, state.phase === 'finalizing')
  const [context, setContext] = useState<{
      professionalId: string
      requiredFields: EvolutionField[]
    } | null>(null),
    [contextError, setContextError] = useState(false),
    [confirm, setConfirm] = useState(false),
    [validation, setValidation] = useState(''),
    [epoch, setEpoch] = useState(0)
  useEffect(() => {
    void epoch
    let active = true
    const detach = workspace.attach()
    setContext(null)
    setContextError(false)
    void Promise.all([
      professionalSchedule.ownProfile(),
      clinicalEvolutions.policy(),
      workspace.load(),
    ])
      .then(([profile, policy]) => {
        if (active)
          setContext({
            professionalId: profile.id,
            requiredFields: policy.requiredFields,
          })
      })
      .catch(() => {
        if (active) setContextError(true)
      })
    const timer = setInterval(() => {
      void workspace.autoSave()
    }, EVOLUTION_AUTOSAVE_MS)
    return () => {
      active = false
      detach()
      clearInterval(timer)
    }
  }, [workspace, epoch])
  if (contextError)
    return (
      <ErrorState
        title="Editor indisponível"
        nextStep="Não foi possível carregar seu perfil e a política de finalização. Tente novamente."
        onRetry={() => setEpoch((v) => v + 1)}
      />
    )
  if (!context || state.phase === 'loading')
    return <LoadingState label="Recuperando rascunho autorizado…" />
  if (state.phase === 'denied')
    return (
      <ErrorState
        title="Acesso ao editor indisponível"
        nextStep={state.message}
        onRetry={() => setEpoch((v) => v + 1)}
      />
    )
  if (!state.loaded)
    return (
      <ErrorState
        title="Não foi possível recuperar o rascunho"
        nextStep="Nenhum conteúdo clínico foi carregado. Confira a conexão e tente novamente."
        onRetry={() => setEpoch((v) => v + 1)}
      />
    )
  if (state.finalized)
    return (
      <FinalizedEvolutionView
        key={state.finalized.evolutionId}
        initial={state.finalized}
        professionalId={context.professionalId}
        zone={clinicTimeZone}
      />
    )
  const busy = state.phase === 'saving' || state.phase === 'finalizing',
    conflict = state.phase === 'conflict'
  const status = busy
    ? {
        tone: 'info' as const,
        label: state.phase === 'finalizing' ? 'Finalizando…' : 'Salvando…',
      }
    : conflict || state.phase === 'error'
      ? { tone: 'error' as const, label: 'Erro ao salvar' }
      : state.dirty || !state.receipt
        ? { tone: 'warning' as const, label: 'Rascunho' }
        : { tone: 'success' as const, label: 'Salvo' }
  function reviewFinalization() {
    const missing =
      context?.requiredFields.filter((key) => !state.form[key].trim()) ?? []
    if (missing.length) {
      setValidation(
        `Preencha os campos obrigatórios: ${missing.map((key) => evolutionLabels[key]).join(', ')}.`,
      )
      return
    }
    setValidation('')
    setConfirm(true)
  }
  return (
    <section
      aria-labelledby="evolution-editor-title"
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="evolution-editor-title"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <Stethoscope aria-hidden="true" className="size-5 text-primary" />
          Evolução clínica
        </h2>
        <span role="status" aria-live="polite">
          <StatusBadge {...status} />
        </span>
      </div>
      <p className="text-xs leading-5 text-muted-foreground">
        Rascunho salvo automaticamente em até 30 segundos de alterações. Só a
        confirmação do servidor indica “Salvo”. Texto não sincronizado fica
        nesta aba e pode ser perdido ao fechá-la ou recarregá-la.
      </p>
      {state.receipt && (
        <p className="text-xs text-muted-foreground">
          Último salvamento confirmado:{' '}
          {clinicalDate(state.receipt.savedAt, clinicTimeZone)} · versão{' '}
          {state.receipt.draftVersion}
        </p>
      )}
      {state.message && (
        <p
          role="alert"
          className="rounded-xl bg-status-warning-background p-4 text-sm leading-6 text-status-warning-foreground"
        >
          {state.message}
        </p>
      )}
      {conflict && (
        <section
          aria-label="Comparação do rascunho"
          className="space-y-4 rounded-xl border border-border bg-muted p-4"
        >
          <h3 className="font-semibold">Versão persistida no servidor</h3>
          {state.remote ? (
            <>
              <p className="text-xs">
                {state.remote.status === 'finalized'
                  ? 'Original já finalizado; não pode ser substituído.'
                  : `Rascunho, versão ${state.remote.draftVersion}`}
              </p>
              <EvolutionText value={state.remote} />
            </>
          ) : (
            <p className="text-sm">
              Nenhum rascunho persistido neste atendimento.
            </p>
          )}
          <p className="text-sm">
            O seu texto local continua nos campos abaixo. Compare e escolha
            explicitamente como continuar.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => {
                if (
                  window.confirm(
                    'Substituir o texto local pela versão exibida do servidor?',
                  )
                )
                  workspace.adoptServer()
              }}
            >
              Usar versão do servidor
            </Button>
            {state.remote?.status !== 'finalized' && (
              <Button variant="secondary" onClick={() => workspace.keepLocal()}>
                Manter texto local para revisão
              </Button>
            )}
          </div>
        </section>
      )}
      <div className="space-y-5">
        {evolutionFields.map((key) => (
          <div key={key} className="grid gap-2">
            <Label htmlFor={`evolution-${key}`}>
              {evolutionLabels[key]}
              {context.requiredFields.includes(key)
                ? ' (obrigatório para finalizar)'
                : ''}
            </Label>
            <Textarea
              id={`evolution-${key}`}
              value={state.form[key]}
              maxLength={20000}
              disabled={state.phase === 'finalizing'}
              aria-describedby={`evolution-${key}-help`}
              onChange={(e) => {
                workspace.edit({
                  ...workspace.snapshot().form,
                  [key]: e.target.value,
                })
                setValidation('')
              }}
            />
            <p
              id={`evolution-${key}-help`}
              className="text-xs text-muted-foreground"
            >
              Até 20.000 caracteres.{' '}
              {state.form[key].length.toLocaleString('pt-BR')} preenchidos.
            </p>
          </div>
        ))}
      </div>
      <DiagnosisPicker
        selected={state.form.diagnosisCodes}
        disabled={state.phase === 'finalizing'}
        onChange={(diagnosisCodes) =>
          workspace.edit({ ...workspace.snapshot().form, diagnosisCodes })
        }
      />
      {validation && (
        <p role="alert" className="text-sm text-destructive">
          {validation}
        </p>
      )}
      <div className="flex flex-wrap gap-3 border-t border-border pt-5">
        <Button
          variant="secondary"
          disabled={busy || conflict}
          onClick={() => void workspace.save()}
        >
          <Save aria-hidden="true" className="size-4" />
          Salvar rascunho
        </Button>
        {state.phase === 'error' && (
          <Button variant="outline" onClick={() => void workspace.compare()}>
            Recuperar e comparar com servidor
          </Button>
        )}
        <Button disabled={busy || conflict} onClick={reviewFinalization}>
          <CheckCheck aria-hidden="true" className="size-4" />
          Finalizar evolução
        </Button>
      </div>
      <ClinicalConfirmation
        open={confirm}
        onOpenChange={setConfirm}
        title="Finalizar evolução e concluir atendimento?"
        description="O texto será salvo, conferido contra a versão vigente e travado para edição. O atendimento será concluído. Correções futuras serão feitas somente por adendo, preservando o original."
      >
        <p className="text-sm">
          Paciente: <span className="font-semibold">{header.patient.name}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          Não publica o conteúdo no portal e não fornece assinatura jurídica.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={busy}
            onClick={() => {
              setConfirm(false)
              void workspace.finalize()
            }}
          >
            Confirmar finalização
          </Button>
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Continuar editando
          </Button>
        </div>
      </ClinicalConfirmation>
    </section>
  )
}

export function EncounterEvolutionPanel({
  appointmentId,
}: {
  appointmentId?: string
}) {
  const { header } = useClinicalRecord()
  if (
    header.linkBasis.kind !== 'care_link' ||
    header.linkBasis.scope !== 'during'
  )
    return null
  const current = header.currentEncounter
  return current?.status === 'in_progress' ? (
    <DraftEditor key={current.id} encounterId={current.id} />
  ) : (
    <StartEncounter
      appointmentId={
        appointmentId && z.uuid().safeParse(appointmentId).success
          ? appointmentId
          : undefined
      }
    />
  )
}
