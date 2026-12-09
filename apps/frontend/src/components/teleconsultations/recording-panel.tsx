'use client'
import { Circle, Download, RefreshCw, Square } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { StatusBadge } from '@/components/ui/status-badge'
import { usePanelGuard } from '@/components/workspaces/panel-guard'
import { RoomRecording } from '@/lib/recording/room-recording'
import type {
  VideoSessionProvider,
  VideoSnapshot,
} from '@/lib/video/session-provider'
import { type RecordingItem, recordings } from '@/services/recordings'
import type { VideoRole } from '@/services/video-sessions'

export function RecordingPanel({
  appointmentId,
  participantRole,
  snapshot,
  call,
}: {
  appointmentId: string
  participantRole: VideoRole
  snapshot: VideoSnapshot
  call: { current: VideoSessionProvider | null }
}) {
  const { user } = useAuth()
  if (!user || !snapshot.sessionId) return null
  return (
    <RecordingSession
      key={`${user.id}:${appointmentId}:${snapshot.sessionId}:${participantRole}`}
      appointmentId={appointmentId}
      sessionId={snapshot.sessionId}
      userId={user.id}
      participantRole={participantRole}
      snapshot={snapshot}
      call={call}
    />
  )
}
function RecordingSession({
  appointmentId,
  sessionId,
  userId,
  participantRole,
  snapshot,
  call,
}: {
  appointmentId: string
  sessionId: string
  userId: string
  participantRole: VideoRole
  snapshot: VideoSnapshot
  call: { current: VideoSessionProvider | null }
}) {
  const [controller, setController] = useState<RoomRecording | null>(null)
  useEffect(() => {
    const next = new RoomRecording(
      appointmentId,
      sessionId,
      userId,
      participantRole,
    )
    setController(next)
    return () => next.dispose()
  }, [appointmentId, sessionId, userId, participantRole])
  useEffect(() => {
    if (controller && call.current) {
      controller.attach(call.current)
      controller.updateRoom(snapshot)
    }
  }, [controller, call, snapshot])
  return controller ? (
    <RecordingControls controller={controller} room={snapshot} />
  ) : null
}
function RecordingControls({
  controller,
  room,
}: {
  controller: RoomRecording
  room: VideoSnapshot
}) {
  const view = useSyncExternalStore(
    controller.subscribe,
    controller.snapshot,
    controller.snapshot,
  )
  const state = view.state,
    professional = controller.role === 'professional'
  const [selection, setSelection] = useState({ key: '', checked: false })
  const consentKey = `${state?.term.version}:${state?.consent?.eventId}:${state?.control.requestedAt}`
  const accepted = selection.key === consentKey && selection.checked
  const busy =
    view.actionBusy ||
    ['preparing', 'recording', 'stopping', 'uploading'].includes(view.phase)
  const active = professional ? view.localRecording : !!state?.control.capture
  usePanelGuard(view.phase === 'upload_failed', busy)
  if (
    !controller.available &&
    !view.notice &&
    !view.pendingRevocation &&
    !view.items.length &&
    state?.status !== 'accepted' &&
    view.phase === 'idle'
  )
    return null
  return (
    <section
      aria-label="Gravação da teleconsulta"
      className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Gravação opcional</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Material auxiliar. O registro clínico oficial é a evolução escrita e
            assinada.
          </p>
        </div>
        <StatusBadge
          tone={
            active ? 'error' : state?.recordingAllowed ? 'success' : 'neutral'
          }
          label={
            active
              ? 'Gravando áudio e vídeo'
              : view.pendingRevocation
                ? 'Revogação pendente'
                : state?.status === 'accepted'
                  ? 'Consentimento ativo'
                  : state?.status === 'refused'
                    ? 'Gravação recusada'
                    : state?.status === 'revoked'
                      ? 'Gravação revogada'
                      : 'Sem gravação'
          }
        />
      </div>
      {active && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-xl bg-status-error-background p-3 text-sm font-semibold text-status-error-foreground"
        >
          <Circle className="size-4 shrink-0 fill-current" aria-hidden="true" />{' '}
          A teleconsulta está sendo gravada.
          {professional
            ? ` ${Math.floor(view.elapsedMs / 60000)
                .toString()
                .padStart(2, '0')}:${Math.floor((view.elapsedMs / 1000) % 60)
                .toString()
                .padStart(2, '0')}`
            : ''}
        </p>
      )}
      {view.loading && (
        <p role="status" className="text-sm">
          Consultando termo e consentimento da gravação…
        </p>
      )}
      {view.error && (
        <p role="alert" className="text-sm text-destructive">
          {view.error}
        </p>
      )}
      {view.notice && (
        <p role="status" className="rounded-xl bg-muted p-3 text-sm">
          {view.notice}
        </p>
      )}
      {view.pendingRevocation && (
        <div
          role="status"
          className="space-y-2 rounded-xl bg-status-warning-background p-3 text-sm text-status-warning-foreground"
        >
          <p>
            Retirada solicitada. A confirmação do servidor ainda está pendente;
            nenhuma nova gravação será autorizada neste navegador enquanto ela
            não chegar.
          </p>
          {!view.durable && (
            <p>
              A intenção está somente na memória deste navegador. Permaneça
              nesta página até a confirmação.
            </p>
          )}
          <p>A evolução clínica já assinada permanece preservada.</p>
        </div>
      )}
      {state &&
        !professional &&
        state.status === 'accepted' &&
        !view.pendingRevocation && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Você pode retirar o consentimento a qualquer momento. A gravação e
              seus derivados serão bloqueados; a evolução escrita permanece.
            </p>
            <Button variant="destructive" onClick={() => controller.revoke()}>
              Revogar gravação
            </Button>
          </div>
        )}
      {controller.available && !view.pendingRevocation && (
        <>
          {state &&
            !professional &&
            state.control.requestedAt &&
            state.status !== 'accepted' && (
              <div className="space-y-3">
                <p className="text-sm font-semibold">
                  O profissional solicitou permissão para gravar.
                </p>
                <textarea
                  readOnly
                  rows={6}
                  aria-label={`Termo de gravação ${state.term.version}`}
                  className="max-h-60 w-full overflow-y-auto whitespace-pre-wrap rounded-xl border border-border p-3 text-sm leading-6"
                  value={state.term.text}
                />
                <p className="text-xs text-muted-foreground">
                  Versão {state.term.version}. Você pode recusar e continuar a
                  teleconsulta sem gravação.
                </p>
                <label className="flex min-h-11 items-start gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={accepted}
                    disabled={view.actionBusy}
                    onChange={(event) =>
                      setSelection({
                        key: consentKey,
                        checked: event.target.checked,
                      })
                    }
                    className="mt-1 size-4 accent-primary"
                  />
                  Li o termo e autorizo a gravação desta teleconsulta.
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={!accepted || view.actionBusy}
                    onClick={() => void controller.consent(true)}
                  >
                    Aceitar gravação
                  </Button>
                  <Button
                    variant="outline"
                    disabled={view.actionBusy}
                    onClick={() => void controller.consent(false)}
                  >
                    Recusar gravação
                  </Button>
                </div>
              </div>
            )}
          {professional && (
            <div className="space-y-3">
              {state && (
                <p className="text-xs text-muted-foreground">
                  Até {state.policy.maxMinutes.toLocaleString('pt-BR')} min e{' '}
                  {(state.policy.maxBytes / 1024 / 1024).toLocaleString(
                    'pt-BR',
                  )}{' '}
                  MB por gravação; até {state.policy.maxFiles} arquivos por
                  sessão.
                </p>
              )}
              {!view.supported && (
                <p role="status" className="text-sm">
                  A gravação WebM não está disponível neste navegador. A
                  teleconsulta pode continuar sem gravar.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!state || busy || view.phase === 'upload_failed'}
                  onClick={() => void controller.requestConsent()}
                >
                  Solicitar consentimento de gravação
                </Button>
                <Button
                  disabled={
                    !state?.recordingAllowed ||
                    busy ||
                    view.phase !== 'idle' ||
                    !view.supported ||
                    room.phase !== 'connected' ||
                    (!!state && view.items.length >= state.policy.maxFiles)
                  }
                  onClick={() => void controller.start()}
                >
                  <Circle aria-hidden="true" />
                  Iniciar gravação
                </Button>
                {view.phase === 'recording' && (
                  <Button
                    variant="outline"
                    onClick={() => void controller.stop()}
                  >
                    <Square aria-hidden="true" />
                    Parar e enviar gravação
                  </Button>
                )}
                {[
                  'preparing',
                  'recording',
                  'stopping',
                  'upload_failed',
                ].includes(view.phase) && (
                  <Button variant="outline" onClick={() => controller.cancel()}>
                    Descartar gravação
                  </Button>
                )}
              </div>
              {view.phase === 'preparing' && (
                <p role="status" className="text-sm">
                  Preparando a captura e confirmando a autorização…
                </p>
              )}
              {view.phase === 'stopping' && (
                <p role="status" className="text-sm">
                  Finalizando o arquivo da gravação…
                </p>
              )}
            </div>
          )}
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => void controller.refresh()}
          >
            <RefreshCw aria-hidden="true" />
            Atualizar gravação
          </Button>
        </>
      )}
      {view.phase === 'uploading' && (
        <p role="status" className="text-sm">
          Enviando gravação… Aguarde a confirmação antes de encerrar.
        </p>
      )}
      {view.phase === 'upload_failed' && (
        <Button onClick={() => void controller.upload()}>
          Tentar enviar gravação novamente
        </Button>
      )}
      {professional && (
        <div className="space-y-3 border-t border-border pt-3">
          <h3 className="text-sm font-semibold">Gravações recebidas</h3>
          <p className="text-xs text-muted-foreground">
            Acesso exclusivo do profissional que atendeu, enquanto houver
            consentimento e autorização. Este arquivo não é publicado ao
            paciente.
          </p>
          {view.itemsError && (
            <p role="status" className="text-sm text-muted-foreground">
              {view.itemsError}
            </p>
          )}
          {!view.items.length && (
            <p className="text-sm text-muted-foreground">
              Nenhuma gravação disponível.
            </p>
          )}
          {view.items.map((item) => (
            <RecordingDownload
              key={`${item.recordingId}:${state?.consent?.eventId}`}
              item={item}
              controller={controller}
            />
          ))}
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => void controller.loadItems()}
          >
            Atualizar gravações recebidas
          </Button>
        </div>
      )}
    </section>
  )
}
function RecordingDownload({
  item,
  controller,
}: {
  item: RecordingItem
  controller: RoomRecording
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const request = useRef<AbortController | null>(null),
    urls = useRef(new Set<string>())
  usePanelGuard(false, busy)
  useEffect(() => {
    const owned = urls.current
    return () => {
      request.current?.abort()
      for (const url of owned) URL.revokeObjectURL(url)
      owned.clear()
    }
  }, [])
  async function download() {
    if (request.current) return
    const abort = new AbortController()
    request.current = abort
    setBusy(true)
    setError('')
    try {
      const page = await recordings.list(
        controller.appointmentId,
        controller.sessionId,
        abort.signal,
      )
      const fresh = page.items.find(
        (value) => value.recordingId === item.recordingId,
      )
      if (!fresh)
        throw new Error('A gravação não está mais disponível para este acesso.')
      const blob = await recordings.download(fresh, abort.signal)
      if (abort.signal.aborted) return
      const url = URL.createObjectURL(blob)
      urls.current.add(url)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `teleconsulta-${item.recordingId}.webm`
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      setTimeout(() => {
        URL.revokeObjectURL(url)
        urls.current.delete(url)
      }, 1000)
    } catch {
      if (!abort.signal.aborted)
        setError(
          'Não foi possível baixar. Atualize a lista para conferir o acesso.',
        )
    } finally {
      if (request.current === abort) {
        request.current = null
        if (!abort.signal.aborted) setBusy(false)
      }
    }
  }
  return (
    <article className="space-y-2 rounded-xl border border-border p-3">
      <p className="text-sm">
        {new Date(item.startedAt).toLocaleString('pt-BR')} ·{' '}
        {Math.ceil(item.durationMs / 1000)} s ·{' '}
        {(item.file.size / 1024 / 1024).toLocaleString('pt-BR', {
          maximumFractionDigits: 1,
        })}{' '}
        MB
      </p>
      <Button variant="outline" disabled={busy} onClick={() => void download()}>
        <Download aria-hidden="true" />
        {busy ? 'Conferindo gravação…' : 'Baixar gravação'}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </article>
  )
}
