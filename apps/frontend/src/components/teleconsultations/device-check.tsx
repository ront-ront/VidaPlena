'use client'
import { Camera, Mic, Wifi } from 'lucide-react'
import Link from 'next/link'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  ErrorState,
  LoadingState,
  SuccessNotice,
} from '@/components/ui/feedback'
import { StatusBadge } from '@/components/ui/status-badge'
import { ApiError } from '@/services/api-client'
import {
  type DeviceCheckResult,
  teleconsultations,
  type VideoPolicy,
} from '@/services/teleconsultations'

export function DeviceCheck({
  appointmentId,
  onResult,
  disabled = false,
  fallbackHref = '/minhas-consultas',
}: {
  appointmentId?: string
  onResult: (result: DeviceCheckResult | null) => void
  disabled?: boolean
  fallbackHref?: string
}) {
  const [policy, setPolicy] = useState<VideoPolicy | null>(null),
    [loading, setLoading] = useState(true),
    [reload, setReload] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [result, setResult] = useState<DeviceCheckResult | null>(null),
    [stream, setStream] = useState<MediaStream | null>(null)
  const video = useRef<HTMLVideoElement>(null),
    media = useRef<MediaStream | null>(null),
    request = useRef<AbortController | null>(null),
    generation = useRef(0),
    heading = useId()
  const notify = useRef(onResult)
  useEffect(() => {
    notify.current = onResult
  }, [onResult])
  const release = useCallback(() => {
    request.current?.abort()
    request.current = null
    for (const track of media.current?.getTracks() ?? []) track.stop()
    media.current = null
  }, [])
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload solicita uma nova leitura explícita do servidor.
  useEffect(() => {
    const controller = new AbortController()
    let active = true
    generation.current++
    release()
    setStream(null)
    setResult(null)
    notify.current(null)
    setBusy(false)
    setLoading(true)
    setPolicy(null)
    setError('')
    teleconsultations
      .devicePolicy(appointmentId, controller.signal)
      .then((value) => {
        if (active) setPolicy(value)
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof ApiError
              ? cause.message
              : 'Não foi possível carregar o teste. Tente novamente.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [appointmentId, reload, release])
  useEffect(
    () => () => {
      generation.current++
      release()
      notify.current(null)
    },
    [release],
  )
  useEffect(() => {
    if (video.current) video.current.srcObject = stream
  }, [stream])
  useEffect(() => {
    if (!result) return
    const timer = setTimeout(
      () => {
        generation.current++
        release()
        setStream(null)
        setResult(null)
        notify.current(null)
        setError('O teste expirou. Teste novamente antes de continuar.')
      },
      Math.max(
        1,
        result.policy.pretestMaxAgeSeconds * 1000 -
          (performance.now() - result.checkedAt),
      ),
    )
    return () => clearTimeout(timer)
  }, [result, release])
  function cancel() {
    generation.current++
    release()
    setStream(null)
    setResult(null)
    notify.current(null)
    setBusy(false)
    setError(
      'Teste interrompido. Você pode tentar novamente ou solicitar atendimento presencial.',
    )
  }
  async function test() {
    if (!policy || disabled) return
    const current = ++generation.current
    release()
    setStream(null)
    setResult(null)
    notify.current(null)
    setError('')
    setBusy(true)
    const controller = new AbortController()
    request.current = controller
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
        throw new Error(
          'Use HTTPS ou localhost em um navegador com acesso à câmera e ao microfone.',
        )
      const captured = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30 },
        },
        audio: true,
      })
      if (current !== generation.current) {
        for (const track of captured.getTracks()) track.stop()
        return
      }
      media.current = captured
      setStream(captured)
      const camera = captured
          .getVideoTracks()
          .some((t) => t.readyState === 'live'),
        microphone = captured
          .getAudioTracks()
          .some((t) => t.readyState === 'live')
      if (!camera || !microphone)
        throw new Error(
          'Câmera ou microfone indisponível. Conecte os dispositivos e tente novamente.',
        )
      for (const track of captured.getTracks())
        track.addEventListener(
          'ended',
          () => {
            if (current === generation.current) {
              generation.current++
              release()
              setStream(null)
              setResult(null)
              notify.current(null)
              setBusy(false)
              setError(
                'Um dispositivo foi desconectado. Conecte-o e teste novamente.',
              )
            }
          },
          { once: true },
        )
      const network = await teleconsultations.measure(
        policy,
        appointmentId,
        controller.signal,
      )
      if (current !== generation.current) return
      if (
        network.uploadMbps < policy.minUploadMbps ||
        network.downloadMbps < policy.minDownloadMbps
      ) {
        throw new Error(
          `Conexão abaixo do mínimo: envio ${network.uploadMbps.toFixed(1)} Mbps e recebimento ${network.downloadMbps.toFixed(1)} Mbps. Use uma rede mais estável e teste novamente.`,
        )
      }
      const checked = {
        camera,
        microphone,
        ...network,
        testedAt: new Date().toISOString(),
        checkedAt: performance.now(),
        policy,
      }
      setResult(checked)
      notify.current(checked)
    } catch (cause) {
      if (current !== generation.current) return
      release()
      setStream(null)
      const denied =
        cause instanceof DOMException &&
        ['NotAllowedError', 'PermissionDeniedError'].includes(cause.name)
      setError(
        denied
          ? 'Acesso à câmera ou ao microfone negado. Autorize os dispositivos nas permissões do navegador e teste novamente.'
          : cause instanceof ApiError
            ? cause.message
            : cause instanceof DOMException
              ? 'Não foi possível acessar os dispositivos. Confira se estão conectados e livres em outro aplicativo.'
              : cause instanceof Error
                ? cause.message
                : 'Não foi possível testar os dispositivos. Confira as conexões e tente novamente.',
      )
    } finally {
      if (current === generation.current) setBusy(false)
    }
  }
  return (
    <section
      aria-labelledby={heading}
      className="min-w-0 space-y-4 rounded-2xl border border-border bg-card p-5"
    >
      <div className="space-y-2">
        <h2 id={heading} className="font-heading text-xl font-semibold">
          Confira seus dispositivos
        </h2>
        <p className="text-sm leading-6 text-muted-foreground">
          Use um local reservado. Este teste liga sua câmera e seu microfone
          apenas neste navegador, sem gravar ou enviar imagem e áudio.
        </p>
      </div>
      {loading ? (
        <LoadingState label="Carregando o teste de conexão…" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { name: 'Câmera', Icon: Camera },
              { name: 'Microfone', Icon: Mic },
              { name: 'Conexão', Icon: Wifi },
            ].map(({ name, Icon }) => (
              <div key={name} className="space-y-2 rounded-xl bg-muted p-3">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  <Icon aria-hidden="true" className="size-4" />
                  {name}
                </p>
                <StatusBadge
                  tone={result ? 'success' : busy ? 'info' : 'neutral'}
                  label={
                    result
                      ? name === 'Conexão'
                        ? 'Mínimo atendido'
                        : 'Autorizado'
                      : busy
                        ? 'Testando…'
                        : 'Aguardando teste'
                  }
                />
              </div>
            ))}
          </div>
          {stream && (
            <video
              ref={video}
              muted
              autoPlay
              playsInline
              aria-label="Prévia local da câmera"
              className="aspect-video max-h-64 w-full rounded-xl bg-foreground object-contain"
            />
          )}
          {policy && (
            <p className="text-sm text-muted-foreground">
              Mínimo: {policy.minUploadMbps} Mbps de envio e{' '}
              {policy.minDownloadMbps} Mbps de recebimento. A estimativa mede a
              conexão com a plataforma; a qualidade da chamada também depende da
              outra pessoa e da rede.
            </p>
          )}
          {result && (
            <SuccessNotice
              title="Dispositivos e conexão verificados"
              description={`Envio ${result.uploadMbps.toFixed(1)} Mbps · recebimento ${result.downloadMbps.toFixed(1)} Mbps. Um novo teste será solicitado ao entrar na chamada.`}
            />
          )}
          {error && (
            <ErrorState
              title="Não foi possível concluir o teste"
              nextStep={error}
              onRetry={!policy ? () => setReload((v) => v + 1) : undefined}
            />
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              disabled={!policy || busy || disabled}
              onClick={test}
            >
              {result || error
                ? 'Testar novamente'
                : 'Testar câmera, microfone e conexão'}
            </Button>
            {busy && (
              <Button type="button" variant="outline" onClick={cancel}>
                Cancelar teste
              </Button>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            Se não puder usar câmera, microfone ou uma conexão adequada,{' '}
            <Link
              href={fallbackHref}
              className="font-semibold text-primary underline"
            >
              solicite atendimento presencial
            </Link>
            . A modalidade da consulta não muda automaticamente.
          </p>
        </>
      )}
    </section>
  )
}
