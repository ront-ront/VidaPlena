'use client'
import { FileCheck2, Plus, ShieldCheck } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button, buttonVariants } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label, TextField } from '@/components/ui/field'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import { Textarea } from '@/components/ui/textarea'
import {
  attachAddendum,
  readAddendumBuffer,
  writeAddendumBuffer,
} from '@/lib/evolution-workspace'
import { ApiError } from '@/services/api-client'
import {
  clinicalEvolutions,
  type FinalizedEvolution,
} from '@/services/clinical-evolutions'
import { clinicalRecords } from '@/services/clinical-records'
import { professionalSchedule } from '@/services/schedule'
import { clinicalDate } from './clinical-record-shell'
import { ClinicalConfirmation, EvolutionText } from './evolution-controls'

export function FinalizedEvolutionView({
  initial,
  professionalId,
  zone,
}: {
  initial: FinalizedEvolution
  professionalId: string
  zone: string
}) {
  const { user } = useAuth()
  const bufferKey = `${user?.id}:${initial.evolutionId}`
  const isAuthor = initial.authorProfessionalId === professionalId
  const buffer = isAuthor ? readAddendumBuffer(bufferKey) : undefined
  const [value, setValue] = useState(initial),
    [editing, setEditing] = useState(!!buffer),
    [reason, setReason] = useState(buffer?.reason ?? ''),
    [correction, setCorrection] = useState(buffer?.correction ?? ''),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [denied, setDenied] = useState(false)
  useEffect(() => attachAddendum(bufferKey), [bufferKey])
  useEffect(() => {
    if (user && isAuthor)
      writeAddendumBuffer(bufferKey, user.id, reason, correction)
  }, [bufferKey, user, isAuthor, reason, correction])
  useEffect(() => {
    let active = true
    const check = () => {
      if (document.visibilityState !== 'visible') return
      void clinicalEvolutions
        .read(initial.evolutionId)
        .then((result) => {
          if (!active) return
          if (
            result.status === 'finalized' &&
            result.patientId === initial.patientId
          )
            setValue(result)
          else setDenied(true)
        })
        .catch((error) => {
          if (
            active &&
            error instanceof ApiError &&
            [401, 403, 404].includes(error.status)
          )
            setDenied(true)
        })
    }
    document.addEventListener('visibilitychange', check)
    return () => {
      active = false
      document.removeEventListener('visibilitychange', check)
    }
  }, [initial.evolutionId, initial.patientId])
  async function refresh() {
    let remote: Awaited<ReturnType<typeof clinicalEvolutions.read>>
    try {
      remote = await clinicalEvolutions.read(value.evolutionId)
    } catch (error) {
      if (error instanceof ApiError && [401, 403, 404].includes(error.status))
        setDenied(true)
      throw error
    }
    if (remote.status !== 'finalized' || remote.patientId !== value.patientId)
      throw new ApiError(502, 'SERVICE_UNAVAILABLE')
    setValue(remote)
  }
  async function add() {
    if (busy || !isAuthor || !reason.trim() || !correction.trim()) return
    setBusy(true)
    setConfirm(false)
    setMessage('')
    try {
      const result = await clinicalEvolutions.addendum(
        value.evolutionId,
        reason,
        correction,
      )
      if (
        result.originalEvolutionId !== value.evolutionId ||
        result.authorProfessionalId !== professionalId
      )
        throw new ApiError(502, 'SERVICE_UNAVAILABLE')
      setValue((v) => ({ ...v, addenda: [...v.addenda, result] }))
      setReason('')
      setCorrection('')
      setEditing(false)
      setMessage('Adendo registrado. O original foi preservado.')
    } catch {
      setMessage(
        'Não foi possível confirmar o adendo. Seu texto foi mantido. Confira os adendos atuais antes de enviar novamente.',
      )
      try {
        await refresh()
      } catch {
        /* Explicit retry remains available; no automatic second POST. */
      }
    } finally {
      setBusy(false)
    }
  }
  if (denied)
    return (
      <ErrorState
        title="Evolução indisponível"
        nextStep="Seu acesso atual não permite esta leitura. Volte à agenda para conferir sua autoria ou vínculo."
      />
    )
  return (
    <section
      aria-labelledby="evolution-final-title"
      className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-(--shadow-1)"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="evolution-final-title"
          className="flex items-center gap-2 text-lg font-semibold"
        >
          <FileCheck2 aria-hidden="true" className="size-5 text-primary" />
          Evolução finalizada
        </h2>
        <StatusBadge tone="success" label="Original imutável" />
      </div>
      <p className="text-sm text-muted-foreground">
        Paciente:{' '}
        <span className="font-semibold text-foreground">
          {value.patient.name}
        </span>{' '}
        · nascimento {value.patient.birthDate.split('-').reverse().join('/')}{' '}
        (cadastro atual)
      </p>
      <p className="text-sm text-muted-foreground">
        {value.author.name} · {clinicalDate(value.finalizedAt, zone)}
      </p>
      <EvolutionText value={value} />
      <div className="space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
        <p className="flex gap-2">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          Integridade técnica registrada; assinatura jurídica não fornecida.
        </p>
        <p className="break-all">Hash SHA-256: {value.contentHash}</p>
      </div>
      <section
        aria-label="Adendos vinculados"
        className="space-y-3 border-t border-border pt-4"
      >
        <h3 className="font-semibold">Adendos e retificações</h3>
        {value.addenda.length ? (
          <ol className="space-y-3">
            {value.addenda.map((a) => (
              <li
                key={a.addendumId}
                className="space-y-2 rounded-xl bg-muted p-4"
              >
                <p className="text-sm font-semibold">
                  {a.author.name} · {clinicalDate(a.createdAt, zone)}
                </p>
                <p className="break-words whitespace-pre-wrap text-sm">
                  <span className="font-semibold">Justificativa: </span>
                  {a.reason}
                </p>
                <p className="break-words whitespace-pre-wrap text-sm leading-6">
                  {a.correctionText}
                </p>
                <p className="break-all text-xs text-muted-foreground">
                  Hash do adendo: {a.contentHash}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nenhum adendo registrado.
          </p>
        )}
      </section>
      {message && (
        <p role="status" className="text-sm leading-6">
          {message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => {
            setMessage('')
            void refresh().catch(() =>
              setMessage('Não foi possível atualizar. Tente novamente.'),
            )
          }}
        >
          Atualizar original e adendos
        </Button>
        {value.authorProfessionalId === professionalId && !editing && (
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <Plus aria-hidden="true" className="size-4" />
            Corrigir por adendo
          </Button>
        )}
      </div>
      {editing && isAuthor && (
        <form
          className="space-y-4 rounded-xl border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault()
            if (reason.trim() && correction.trim()) setConfirm(true)
            else setMessage('Informe a justificativa e o texto da correção.')
          }}
        >
          <p className="text-sm text-muted-foreground">
            A correção será anexada ao original, que continuará intacto e
            visível.
          </p>
          <TextField
            id="addendum-reason"
            label="Justificativa (obrigatória)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={1000}
            disabled={busy}
          />
          <div className="grid gap-2">
            <Label htmlFor="addendum-text">
              Texto da retificação (obrigatório)
            </Label>
            <Textarea
              id="addendum-text"
              value={correction}
              onChange={(e) => setCorrection(e.target.value)}
              maxLength={20000}
              disabled={busy}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={busy}>
              {busy ? 'Registrando…' : 'Revisar adendo'}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (
                  (!reason && !correction) ||
                  window.confirm(
                    'Descartar o texto deste adendo ainda não enviado?',
                  )
                ) {
                  setEditing(false)
                  setReason('')
                  setCorrection('')
                }
              }}
            >
              Cancelar adendo
            </Button>
          </div>
        </form>
      )}
      <ClinicalConfirmation
        open={confirm}
        onOpenChange={setConfirm}
        title="Registrar adendo imutável?"
        description="Confira a justificativa e a retificação. Este registro será associado ao original, com sua autoria e data, sem substituí-lo."
      >
        <p className="break-words whitespace-pre-wrap text-sm">{reason}</p>
        <p className="max-h-48 overflow-y-auto break-words whitespace-pre-wrap text-sm">
          {correction}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => void add()} disabled={busy}>
            Confirmar adendo
          </Button>
          <Button variant="outline" onClick={() => setConfirm(false)}>
            Voltar à revisão
          </Button>
        </div>
      </ClinicalConfirmation>
    </section>
  )
}

export function EvolutionReader({ evolutionId }: { evolutionId: string }) {
  const { user } = useAuth(),
    allowed = !!user?.roles.includes('professional')
  const [data, setData] = useState<{
      evolution: FinalizedEvolution
      professionalId: string
      zone: string
    } | null>(null),
    [error, setError] = useState(false),
    [epoch, setEpoch] = useState(0)
  useEffect(() => {
    void epoch
    if (!allowed || !z.uuid().safeParse(evolutionId).success) return
    let active = true
    setData(null)
    setError(false)
    void Promise.all([
      clinicalEvolutions.read(evolutionId),
      professionalSchedule.ownProfile(),
      clinicalRecords.context(),
    ])
      .then(([evolution, profile, context]) => {
        if (!active) return
        if (evolution.status !== 'finalized') {
          setError(true)
          return
        }
        setData({
          evolution,
          professionalId: profile.id,
          zone: context.clinicTimeZone,
        })
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [allowed, evolutionId, epoch])
  if (!user) return <LoadingState />
  if (!allowed) return <ForbiddenState />
  return (
    <div className="space-y-5">
      <Link
        className={buttonVariants({ variant: 'outline' })}
        href="/clinico/agenda"
      >
        Voltar à agenda clínica
      </Link>
      {error || !z.uuid().safeParse(evolutionId).success ? (
        <ErrorState
          title="Evolução indisponível"
          nextStep="Confira sua autoria ou vínculo atual. Rascunhos são recuperados pelo atendimento no prontuário."
          onRetry={() => setEpoch((v) => v + 1)}
        />
      ) : data ? (
        <FinalizedEvolutionView
          key={`${data.evolution.evolutionId}:${epoch}`}
          initial={data.evolution}
          professionalId={data.professionalId}
          zone={data.zone}
        />
      ) : (
        <LoadingState label="Conferindo evolução e permissão atual…" />
      )}
    </div>
  )
}

export function AuthoredEvolutions({ patientId }: { patientId: string }) {
  const { user } = useAuth(),
    allowed = !!user?.roles.includes('professional'),
    valid = z.uuid().safeParse(patientId).success
  const [data, setData] = useState<Awaited<
      ReturnType<typeof clinicalEvolutions.mine>
    > | null>(null),
    [error, setError] = useState(false),
    [busy, setBusy] = useState(false),
    [zone, setZone] = useState('UTC'),
    [epoch, setEpoch] = useState(0)
  useEffect(() => {
    void epoch
    if (!allowed || !valid) return
    let active = true
    setData(null)
    setError(false)
    void Promise.all([
      clinicalEvolutions.mine(patientId),
      clinicalRecords.context(),
    ])
      .then(([value, context]) => {
        if (active) {
          setData(value)
          setZone(context.clinicTimeZone)
        }
      })
      .catch(() => {
        if (active) setError(true)
      })
    return () => {
      active = false
    }
  }, [allowed, valid, patientId, epoch])
  async function next() {
    if (!data?.nextCursor || busy) return
    setBusy(true)
    try {
      const value = await clinicalEvolutions.mine(patientId, data.nextCursor)
      setData((v) =>
        v
          ? {
              ...value,
              items: [
                ...v.items,
                ...value.items.filter(
                  (i) =>
                    !v.items.some((old) => old.evolutionId === i.evolutionId),
                ),
              ],
            }
          : v,
      )
    } catch {
      setData(null)
      setError(true)
    } finally {
      setBusy(false)
    }
  }
  if (!user) return <LoadingState />
  if (!allowed) return <ForbiddenState />
  return (
    <section className="space-y-5">
      <h1 className="text-2xl font-semibold">Evoluções de minha autoria</h1>
      <p className="text-sm text-muted-foreground">
        Somente originais finalizados escritos por você para o paciente
        selecionado. Esta consulta não abre o restante do prontuário.
      </p>
      <Link
        href="/clinico/agenda"
        className={buttonVariants({ variant: 'outline' })}
      >
        Voltar à agenda clínica
      </Link>
      {error || !valid ? (
        <ErrorState
          title="Lista indisponível"
          nextStep="Selecione um paciente pela agenda e tente novamente."
          onRetry={() => setEpoch((v) => v + 1)}
        />
      ) : !data ? (
        <LoadingState />
      ) : !data.items.length ? (
        <EmptyState
          title="Nenhuma evolução de sua autoria"
          description="Rascunhos ficam no atendimento corrente. Nenhum registro de outro profissional será mostrado nesta lista."
        />
      ) : (
        <ul className="space-y-3">
          {data.items.map((row) => (
            <li
              key={row.evolutionId}
              className="space-y-3 rounded-2xl border border-border bg-card p-5"
            >
              <p className="break-words text-sm">{row.summary}</p>
              <p className="text-xs text-muted-foreground">
                {new Date(row.finalizedAt).toLocaleString('pt-BR', {
                  timeZone: zone,
                })}
              </p>
              <Link
                href={`/clinico/evolucoes/${row.evolutionId}`}
                className={buttonVariants({ variant: 'secondary' })}
              >
                Abrir original e adendos
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data?.nextCursor && (
        <Button variant="outline" disabled={busy} onClick={() => void next()}>
          Carregar evoluções anteriores
        </Button>
      )}
    </section>
  )
}
