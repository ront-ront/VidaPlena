'use client'
import { Camera, CameraOff, Mic, MicOff, PhoneOff, Video } from 'lucide-react'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { useAuth } from '@/components/auth-provider'
import { Button } from '@/components/ui/button'
import { LoadingState } from '@/components/ui/feedback'
import { ForbiddenState } from '@/components/ui/forbidden-state'
import { StatusBadge } from '@/components/ui/status-badge'
import {
  BrowserVideoSessionProvider,
  initialVideoSnapshot,
  type VideoSnapshot,
} from '@/lib/video/session-provider'
import { PreparationPage } from './preparation-page'
import { VideoElement } from './video-element'
import { useVideoEntry } from './video-entry-provider'

export function PatientVideoRoomPage({
  appointmentId,
}: {
  appointmentId: string
}) {
  const { user } = useAuth()
  if (!user) return <LoadingState />
  if (
    !user.roles.includes('patient') ||
    !z.uuid().safeParse(appointmentId).success
  )
    return <ForbiddenState />
  return (
    <PatientRoom
      key={`${user.id}:${appointmentId}`}
      appointmentId={appointmentId}
    />
  )
}
function PatientRoom({ appointmentId }: { appointmentId: string }) {
  const handoff = useVideoEntry(),
    [entry, setEntry] = useState(() => handoff.peek()),
    [snapshot, setSnapshot] = useState<VideoSnapshot>(initialVideoSnapshot)
  const call = useRef<BrowserVideoSessionProvider | null>(null)
  useEffect(() => {
    if (!entry) return
    let active = true
    const provider = new BrowserVideoSessionProvider(
      appointmentId,
      'patient',
      (value) => {
        if (active) setSnapshot(value)
      },
    )
    call.current = provider
    handoff.clear()
    void provider.start(entry.check, entry.termVersion)
    return () => {
      active = false
      provider.dispose()
      if (call.current === provider) call.current = null
    }
  }, [entry, appointmentId, handoff])
  if (!entry)
    return <PreparationPage appointmentId={appointmentId} onEnter={setEntry} />
  return (
    <div className="mx-auto min-w-0 max-w-6xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            Atendimento online
          </p>
          <h1 className="font-heading text-3xl font-semibold">
            Sala da teleconsulta
          </h1>
          <p className="text-sm text-muted-foreground">
            Atendimento {appointmentId.slice(0, 8)}
          </p>
        </div>
        <StatusBadge
          tone={
            snapshot.phase === 'connected'
              ? 'success'
              : ['ended', 'error'].includes(snapshot.phase)
                ? 'neutral'
                : 'info'
          }
          label={
            {
              joining: 'Entrando',
              waiting: 'Sala de espera',
              connecting: 'Conectando',
              connected: 'Conectada',
              reconnecting: 'Reconectando',
              ended: 'Encerrada',
              error: 'Conexão indisponível',
            }[snapshot.phase]
          }
        />
      </header>
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl bg-muted p-4 text-sm leading-6"
      >
        {snapshot.message}
        {snapshot.phase === 'waiting' && (
          <p>
            Você está na sala de espera. O atendimento começa quando o
            profissional entrar.
          </p>
        )}
        {snapshot.phase === 'reconnecting' && (
          <p>
            A mídia foi interrompida. Tentamos recuperar esta mesma sessão no
            prazo permitido pela clínica.
          </p>
        )}
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <section
          aria-label="Vídeo do profissional"
          className="min-w-0 rounded-2xl border border-border bg-card p-3"
        >
          {snapshot.remote ? (
            <VideoElement
              stream={snapshot.remote}
              label="Vídeo e áudio do profissional"
            />
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center gap-3 rounded-xl bg-muted px-4 text-center">
              <Video
                aria-hidden="true"
                className="size-10 text-muted-foreground"
              />
              <p className="font-semibold">
                {snapshot.phase === 'waiting'
                  ? 'Aguardando o profissional'
                  : 'Aguardando conexão de vídeo'}
              </p>
              <p className="text-sm text-muted-foreground">
                O vídeo aparece após a entrada autorizada de ambos.
              </p>
            </div>
          )}
        </section>
        <section
          aria-label="Sua câmera"
          className="min-w-0 space-y-2 rounded-2xl border border-border bg-card p-3"
        >
          <h2 className="text-sm font-semibold">Você</h2>
          {snapshot.local ? (
            <VideoElement
              stream={snapshot.local}
              local
              label="Prévia da sua câmera"
            />
          ) : (
            <p className="text-sm text-muted-foreground">
              Sua câmera está desligada.
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            {snapshot.local
              ? `${snapshot.microphone ? 'Microfone ligado' : 'Microfone desligado'} · ${snapshot.camera ? 'Câmera ligada' : 'Câmera desligada'}`
              : 'Microfone e câmera desligados'}
          </p>
        </section>
      </div>
      {!['ended', 'error'].includes(snapshot.phase) && (
        <section
          aria-label="Controles da chamada"
          className="flex flex-wrap justify-center gap-3 rounded-2xl border border-border bg-card p-4"
        >
          <Button
            type="button"
            variant="outline"
            aria-label={
              snapshot.microphone ? 'Desativar microfone' : 'Ativar microfone'
            }
            aria-pressed={!snapshot.microphone}
            disabled={!snapshot.local}
            onClick={() => call.current?.toggleMicrophone()}
          >
            {snapshot.microphone ? (
              <Mic aria-hidden="true" />
            ) : (
              <MicOff aria-hidden="true" />
            )}
            {snapshot.microphone ? 'Microfone ligado' : 'Microfone desligado'}
          </Button>
          <Button
            type="button"
            variant="outline"
            aria-label={snapshot.camera ? 'Desativar câmera' : 'Ativar câmera'}
            aria-pressed={!snapshot.camera}
            disabled={!snapshot.local}
            onClick={() => call.current?.toggleCamera()}
          >
            {snapshot.camera ? (
              <Camera aria-hidden="true" />
            ) : (
              <CameraOff aria-hidden="true" />
            )}
            {snapshot.camera ? 'Câmera ligada' : 'Câmera desligada'}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              void call.current?.leave()
            }}
          >
            <PhoneOff aria-hidden="true" />
            Sair da chamada
          </Button>
          {snapshot.phase === 'reconnecting' && (
            <Button
              type="button"
              variant="outline"
              onClick={() => call.current?.retry()}
            >
              Tentar reconectar agora
            </Button>
          )}
        </section>
      )}
      {snapshot.endPending && (
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void call.current?.leave()
          }}
        >
          Confirmar encerramento na plataforma
        </Button>
      )}
      {['ended', 'error'].includes(snapshot.phase) && (
        <div className="flex flex-wrap gap-3">
          <Button
            nativeButton={false}
            render={<Link href={`/teleconsultas/${appointmentId}/preparo`} />}
          >
            Voltar ao preparo
          </Button>
          <Link
            href="/minhas-consultas"
            className="inline-flex min-h-11 items-center font-semibold text-primary underline"
          >
            Consultar atendimento presencial
          </Link>
        </div>
      )}
      <p className="text-xs leading-5 text-muted-foreground">
        Converse em um local reservado. Se a conexão cair, o sistema tentará
        recuperar a chamada.
      </p>
    </div>
  )
}
