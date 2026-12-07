'use client'
import { FileUp, Paperclip } from 'lucide-react'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback'
import { Label } from '@/components/ui/field'
import { StatusBadge } from '@/components/ui/status-badge'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import type { VideoSnapshot } from '@/lib/video/session-provider'
import { ApiError } from '@/services/api-client'
import {
  type SessionFile,
  type SessionFilePage,
  sessionFiles,
  validateSessionFile,
} from '@/services/session-files'
import type { VideoRole } from '@/services/video-sessions'
import { SessionFileDownload } from './session-file-download'
import { SessionFileIncorporation } from './session-file-incorporation'
export function SessionFilesPanel({
  appointmentId,
  participantRole,
  snapshot,
}: {
  appointmentId: string
  participantRole: VideoRole
  snapshot: VideoSnapshot
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    heading = useId()
  const active =
    !!snapshot.sessionId &&
    snapshot.summary?.status === 'active' &&
    ['connecting', 'connected'].includes(snapshot.phase)
  return (
    <section
      className="space-y-4 rounded-2xl border border-border bg-card p-4"
      aria-labelledby={heading}
    >
      <h2 id={heading}>
        <Button
          type="button"
          variant="outline"
          disabled={!active || busy}
          aria-expanded={open && active}
          onClick={() => setOpen((value) => !value)}
        >
          <Paperclip aria-hidden="true" />
          Arquivos da sessão
        </Button>
      </h2>
      <p className="text-xs leading-5 text-muted-foreground">
        Arquivos enviados aqui ficam visíveis aos dois participantes. A
        incorporação ao prontuário é uma decisão explícita do profissional.
      </p>
      {!active ? (
        <p className="text-sm text-muted-foreground">
          Os arquivos ficam disponíveis enquanto os dois participantes estão
          conectados à sessão.
        </p>
      ) : open && snapshot.sessionId && snapshot.summary ? (
        <ActiveSessionFiles
          key={snapshot.sessionId}
          appointmentId={appointmentId}
          sessionId={snapshot.sessionId}
          participantRole={participantRole}
          patientId={snapshot.clinicalPatientId}
          heartbeatSeconds={snapshot.summary.policy.heartbeatSeconds}
          onBusy={setBusy}
        />
      ) : null}
    </section>
  )
}
function ActiveSessionFiles({
  appointmentId,
  sessionId,
  participantRole,
  patientId,
  heartbeatSeconds,
  onBusy,
}: {
  appointmentId: string
  sessionId: string
  participantRole: VideoRole
  patientId: string | null
  heartbeatSeconds: number
  onBusy: (busy: boolean) => void
}) {
  const { user } = useAuth()
  const [data, setData] = useState<SessionFilePage | null>(null),
    [loading, setLoading] = useState(true),
    [listError, setListError] = useState(''),
    [error, setError] = useState(''),
    [message, setMessage] = useState(''),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [incorporating, setIncorporating] = useState<SessionFile | null>(null)
  const alive = useRef(false),
    readVersion = useRef(0),
    read = useRef<AbortController | null>(null),
    command = useRef<AbortController | null>(null),
    input = useRef<HTMLInputElement>(null),
    inputId = useId()
  usePanelGuard(false, busy)
  useEffect(() => {
    onBusy(busy)
    return () => onBusy(false)
  }, [busy, onBusy])
  const unavailable = useCallback((cause: unknown) => {
    if (
      cause instanceof ApiError &&
      ([401, 403, 404].includes(cause.status) ||
        cause.code === 'VIDEO_SESSION_GONE')
    ) {
      setData(null)
      setIncorporating(null)
      setFile(null)
      if (input.current) input.current.value = ''
      setListError(
        'Seu acesso aos arquivos não está disponível. Confira a sessão antes de tentar novamente.',
      )
    }
  }, [])
  const reload = useCallback(async () => {
    const version = ++readVersion.current,
      controller = new AbortController()
    read.current?.abort()
    read.current = controller
    try {
      const value = await sessionFiles.list(
        appointmentId,
        sessionId,
        controller.signal,
      )
      if (
        alive.current &&
        !controller.signal.aborted &&
        version === readVersion.current
      ) {
        setData(value)
        setListError('')
      }
    } catch (cause) {
      if (
        alive.current &&
        !controller.signal.aborted &&
        version === readVersion.current
      ) {
        setData(null)
        setIncorporating(null)
        setFile(null)
        if (input.current) input.current.value = ''
        setListError(
          cause instanceof ApiError
            ? cause.message
            : 'Não foi possível listar os arquivos. Tente novamente.',
        )
      }
    } finally {
      if (
        alive.current &&
        !controller.signal.aborted &&
        version === readVersion.current
      )
        setLoading(false)
    }
  }, [appointmentId, sessionId])
  useEffect(() => {
    alive.current = true
    void reload()
    const timer = setInterval(() => void reload(), heartbeatSeconds * 1000)
    return () => {
      alive.current = false
      readVersion.current++
      read.current?.abort()
      command.current?.abort()
      clearInterval(timer)
    }
  }, [reload, heartbeatSeconds])
  async function upload() {
    if (!file || !data || command.current) return
    const problem = validateSessionFile(file, data.policy)
    if (problem) {
      setError(problem)
      return
    }
    if (data.items.length >= data.policy.maxFiles) {
      setError('O limite de arquivos desta sessão foi atingido.')
      return
    }
    const controller = new AbortController()
    command.current = controller
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await sessionFiles.upload(
        appointmentId,
        sessionId,
        file,
        controller.signal,
      )
      if (!alive.current || controller.signal.aborted) return
      setFile(null)
      if (input.current) input.current.value = ''
      setMessage('Arquivo enviado aos participantes.')
      await reload()
    } catch (cause) {
      if (alive.current && !controller.signal.aborted) {
        setError(
          cause instanceof ApiError
            ? cause.message
            : 'Não foi possível enviar. Confira a conexão e tente novamente.',
        )
        unavailable(cause)
      }
    } finally {
      if (command.current === controller) {
        command.current = null
        if (alive.current) setBusy(false)
      }
    }
  }
  if (loading) return <LoadingState label="Carregando arquivos da sessão…" />
  if (!data)
    return (
      <ErrorState
        title="Arquivos indisponíveis"
        nextStep={listError || 'Tente atualizar a sessão.'}
        onRetry={() => {
          setLoading(true)
          void reload()
        }}
      />
    )
  const accept = data.policy.formats
    .flatMap((format) => format.extensions)
    .join(',')
  return (
    <div className="space-y-5">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault()
          void upload()
        }}
      >
        <Label htmlFor={inputId}>Selecionar anexo</Label>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={accept}
          disabled={busy || data.items.length >= data.policy.maxFiles}
          className="block min-h-11 w-full min-w-0 rounded-xl border border-border bg-background p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-secondary file:p-2 file:text-secondary-foreground"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null)
            setError('')
            setMessage('')
          }}
        />
        <p className="text-xs leading-5 text-muted-foreground">
          {data.policy.formats
            .flatMap((format) => format.extensions)
            .join(', ')}{' '}
          · até {(data.policy.maxBytes / 1024 / 1024).toLocaleString('pt-BR')}{' '}
          MB · {data.items.length}/{data.policy.maxFiles} arquivos nesta sessão.
          Use arquivos nos formatos indicados.
        </p>
        <Button
          type="submit"
          disabled={!file || busy || data.items.length >= data.policy.maxFiles}
        >
          <FileUp aria-hidden="true" />
          {busy ? 'Enviando arquivo…' : 'Enviar arquivo'}
        </Button>
        {busy && (
          <div role="status" className="space-y-2 text-sm">
            <progress
              aria-label="Envio de arquivo em andamento"
              className="w-full"
            />
            Aguarde a confirmação do envio.
          </div>
        )}
      </form>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm font-semibold text-primary">
          {message}
        </p>
      )}
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void reload()}
      >
        Atualizar arquivos
      </Button>
      {data.items.length === 0 ? (
        <EmptyState
          title="Nenhum arquivo compartilhado"
          description="Selecione um anexo para compartilhá-lo com a outra pessoa nesta chamada."
        />
      ) : (
        <ul aria-label="Arquivos compartilhados" className="space-y-3">
          {data.items.map((item, index) => (
            <li
              key={item.sharedFileId}
              className="min-w-0 space-y-3 rounded-xl border border-border p-4"
            >
              <h3 className="text-sm font-semibold">
                Anexo {index + 1} ·{' '}
                {item.contentType === 'application/pdf'
                  ? 'PDF'
                  : item.contentType === 'image/png'
                    ? 'PNG'
                    : 'JPG'}
              </h3>
              <p className="text-xs leading-5 text-muted-foreground">
                Enviado por{' '}
                {item.uploadedBy === user?.id
                  ? 'você'
                  : participantRole === 'professional'
                    ? 'paciente ou responsável'
                    : 'profissional'}{' '}
                ·{' '}
                <time dateTime={item.sharedAt}>
                  {new Date(item.sharedAt).toLocaleString('pt-BR')}
                </time>{' '}
                ·{' '}
                {(item.size / 1024 / 1024).toLocaleString('pt-BR', {
                  maximumFractionDigits: 2,
                })}{' '}
                MB
              </p>
              <StatusBadge
                tone={item.incorporation ? 'success' : 'neutral'}
                label={
                  item.incorporation
                    ? 'Incorporado ao prontuário'
                    : 'Compartilhado nesta sessão'
                }
              />
              <div className="flex flex-wrap items-start gap-3">
                <SessionFileDownload file={item} onUnavailable={unavailable} />
                {participantRole === 'professional' &&
                  patientId &&
                  !item.incorporation && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => setIncorporating(item)}
                    >
                      Incorporar ao prontuário
                    </Button>
                  )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {incorporating && patientId && (
        <SessionFileIncorporation
          appointmentId={appointmentId}
          sessionId={sessionId}
          patientId={patientId}
          file={incorporating}
          onClose={() => setIncorporating(null)}
          onUnavailable={unavailable}
          onSaved={() => {
            setIncorporating(null)
            setMessage(
              'Arquivo incorporado ao prontuário. Atualize o histórico clínico para consultá-lo.',
            )
            void reload()
          }}
        />
      )}
    </div>
  )
}
