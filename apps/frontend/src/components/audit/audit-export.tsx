'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import {
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { FieldError, Label } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import { ApiError } from '@/services/api-client'
import {
  type AuditCommand,
  type AuditFilters,
  type AuditJob,
  audit,
  auditReasonSchema,
} from '@/services/audit'
import { publicEnv } from '@/services/env'

const failures = {
  EXPIRED: 'O arquivo expirou. Solicite outra exportação com motivo.',
  AUTHORIZATION_CHANGED:
    'A autorização mudou. Revise suas permissões antes de solicitar outra exportação.',
  FILE_UNAVAILABLE: 'O arquivo não está disponível. Solicite outra exportação.',
  FILE_TOO_LARGE: 'Reduza o período da pesquisa antes de exportar novamente.',
  GENERATION_FAILED:
    'A exportação falhou. Tente um novo pedido ou procure a administração.',
}
export function AuditExport({
  filters,
  onDenied,
}: {
  filters: AuditFilters
  onDenied: () => void
}) {
  const router = useRouter(),
    search = useSearchParams(),
    rawId = search.get('jobId'),
    parsedId = z.uuid().safeParse(rawId),
    id = parsedId.success ? parsedId.data : null
  const [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [jobError, setJobError] = useState(''),
    [validation, setValidation] = useState(''),
    [pending, setPending] = useState<AuditCommand | null>(null),
    [posting, setPosting] = useState(false),
    [job, setJob] = useState<AuditJob | null>(null),
    [reading, setReading] = useState(false),
    [working, setWorking] = useState(false),
    [revision, setRevision] = useState(0)
  const alive = useRef(false),
    post = useRef<AbortController | null>(null),
    download = useRef<AbortController | null>(null),
    lock = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      post.current?.abort()
      download.current?.abort()
    }
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: revision revalida o mesmo protocolo por ação explícita.
  useEffect(() => {
    setJob(null)
    setJobError('')
    download.current?.abort()
    setWorking(false)
    if (!id) return
    let active = true
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    async function read() {
      if (!id) return
      setReading(true)
      try {
        const result = await audit.get(id, controller.signal)
        if (!active) return
        setJob(result)
        setJobError('')
        if (result.status === 'queued' || result.status === 'running')
          timer = setTimeout(() => {
            void read()
          }, publicEnv.NEXT_PUBLIC_REPORT_POLL_SECONDS * 1000)
      } catch (failure) {
        if (!active) return
        setJob(null)
        if (failure instanceof ApiError && [401, 403].includes(failure.status))
          onDenied()
        else
          setJobError(
            failure instanceof ApiError && failure.status === 404
              ? 'Esta exportação não está disponível para sua conta.'
              : 'Não foi possível consultar a exportação. Atualize o pedido.',
          )
      } finally {
        if (active) setReading(false)
      }
    }
    void read()
    return () => {
      active = false
      controller.abort()
      download.current?.abort()
      if (timer) clearTimeout(timer)
    }
  }, [id, revision, onDenied])
  async function send(command: AuditCommand) {
    if (lock.current) return
    lock.current = true
    setPosting(true)
    setError('')
    setValidation('')
    const controller = new AbortController()
    post.current = controller
    try {
      const result = await audit.request(command, controller.signal)
      if (!alive.current || controller.signal.aborted) return
      setPending(null)
      setReason('')
      router.replace(`/admin/auditoria?jobId=${result.jobId}`, {
        scroll: false,
      })
      setRevision((value) => value + 1)
    } catch (failure) {
      if (!alive.current || controller.signal.aborted) return
      if (failure instanceof ApiError && [401, 403].includes(failure.status))
        onDenied()
      else if (
        failure instanceof ApiError &&
        failure.status >= 400 &&
        failure.status < 500
      ) {
        setPending(null)
        setValidation(
          'Confira os filtros e informe um motivo válido para exportar.',
        )
      } else {
        setPending(command)
        setError(
          'Não recebemos a confirmação. Repita o mesmo pedido para evitar duplicidade. A consulta de eventos continua disponível; a exportação pode estar temporariamente bloqueada.',
        )
      }
    } finally {
      if (alive.current) {
        lock.current = false
        setPosting(false)
      }
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending || lock.current) return
    const parsed = auditReasonSchema.safeParse(reason)
    if (!parsed.success)
      return setValidation(
        'Informe um motivo de 10 a 500 caracteres para esta apuração.',
      )
    void send({
      key: crypto.randomUUID(),
      body: { ...filters, reason: parsed.data },
    })
  }
  async function save() {
    if (!id || lock.current || working || reading) return
    setWorking(true)
    setJob(null)
    setJobError('')
    const controller = new AbortController()
    download.current = controller
    try {
      const result = await audit.download(id, controller.signal)
      if (!alive.current || controller.signal.aborted) return
      setJob(result.job)
      if (result.blob) {
        const url = URL.createObjectURL(result.blob),
          anchor = document.createElement('a')
        anchor.href = url
        anchor.download = 'auditoria.csv'
        anchor.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (failure) {
      if (!alive.current || controller.signal.aborted) return
      if (failure instanceof ApiError && [401, 403].includes(failure.status))
        onDenied()
      else
        setJobError(
          'Não foi possível baixar o arquivo. Atualize o pedido e tente novamente.',
        )
    } finally {
      if (alive.current) setWorking(false)
    }
  }
  return (
    <Card className="space-y-5">
      <form
        onSubmit={submit}
        aria-label="Exportar auditoria"
        className="space-y-4"
        noValidate
      >
        <h2 className="font-heading text-xl font-semibold">
          Exportar para apuração
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          A exportação usa os filtros da pesquisa aplicada, sem incluir
          consultas e alterações feitas depois da solicitação. O pedido e o
          download são auditados.
        </p>
        <div className="grid gap-2">
          <Label htmlFor="audit-reason">Motivo da exportação</Label>
          <Textarea
            id="audit-reason"
            value={reason}
            maxLength={500}
            disabled={posting || !!pending}
            onChange={(event) => setReason(event.target.value)}
            aria-describedby="audit-reason-help"
          />
          <p id="audit-reason-help" className="text-xs text-muted-foreground">
            Descreva a finalidade da apuração, sem inserir conteúdo clínico. De
            10 a 500 caracteres.
          </p>
        </div>
        {validation && <FieldError>{validation}</FieldError>}
        <Button type="submit" disabled={posting || !!pending || working}>
          {posting ? 'Solicitando…' : 'Solicitar exportação CSV'}
        </Button>
      </form>
      {error && (
        <ErrorState
          title="Exportação indisponível"
          nextStep={error}
          onRetry={pending && !posting ? () => void send(pending) : undefined}
          retryLabel={
            pending ? 'Repetir o mesmo pedido' : 'Atualizar exportação'
          }
        />
      )}
      {jobError && (
        <ErrorState
          title="Consulta da exportação indisponível"
          nextStep={jobError}
          onRetry={
            !reading && !working
              ? () => setRevision((value) => value + 1)
              : undefined
          }
          retryLabel="Atualizar exportação"
        />
      )}
      {pending && (
        <Button
          variant="outline"
          disabled={posting}
          onClick={() => {
            setPending(null)
            setError('')
          }}
        >
          Preparar outra solicitação
        </Button>
      )}
      {rawId && !id && (
        <ErrorState
          title="Protocolo inválido"
          nextStep="Use o protocolo retornado ao solicitar uma exportação."
        />
      )}
      {(reading || working) && (
        <LoadingState label="Conferindo a exportação…" />
      )}
      {job && !working && (
        <div className="space-y-3 border-t border-border pt-4">
          <p className="break-all text-xs text-muted-foreground">
            Protocolo da exportação: {job.jobId}
          </p>
          {(job.status === 'queued' || job.status === 'running') && (
            <p role="status" aria-live="polite" className="text-sm">
              Exportação em preparação. Aguarde o aviso de pronto ou volte a
              esta URL para acompanhar.
            </p>
          )}
          {job.status === 'ready' && (
            <>
              <SuccessNotice
                title="Exportação de auditoria pronta"
                description={`${job.rowCount?.toLocaleString('pt-BR')} eventos no arquivo. O download revalida suas permissões.`}
              />
              <Button
                disabled={working || reading || posting}
                onClick={() => void save()}
              >
                Baixar auditoria CSV
              </Button>
            </>
          )}
          {job.status === 'failed' && (
            <ErrorState
              title="Arquivo indisponível"
              nextStep={failures[job.errorCode ?? 'GENERATION_FAILED']}
            />
          )}
        </div>
      )}
    </Card>
  )
}
