import { z } from 'zod'
import type { videoPerformancePolicy } from './performance-policy'

const statistic = z.strictObject({
  count: z.number().int().nonnegative(),
  p50: z.number().nullable(),
  p95: z.number().nullable(),
  p99: z.number().nullable(),
  min: z.number().nullable(),
  max: z.number().nullable(),
})
export const videoMeasurementSchema = z.strictObject({
  browserVersion: z.string(),
  requestedPairs: z.number().int().positive(),
  connectedInitially: z.number().int().nonnegative(),
  failedPairs: z.number().int().nonnegative(),
  failureRatePercent: z.number().min(0).max(100),
  simultaneousPairs: z.strictObject({
    min: z.number().nullable(),
    max: z.number().nullable(),
  }),
  observedSteadySamples: z.number().int().nonnegative(),
  disconnectedPairSamples: z.number().int().nonnegative().default(0),
  steadyEndedAt: z.iso.datetime(),
  endpoints: z.array(
    z.strictObject({
      pair: z.number().int().nonnegative(),
      role: z.enum(['patient', 'professional']),
      pretest: z
        .strictObject({
          pretest: z.strictObject({
            uploadMbps: z.number(),
            downloadMbps: z.number(),
          }),
          heartbeatSeconds: z.number(),
          reconnectSeconds: z.number(),
        })
        .nullable(),
      connectedSamples: z.number().int().nonnegative(),
      totalSamples: z.number().int().nonnegative(),
      connectionMs: statistic,
      iceRttMs: statistic,
      videoFps: statistic,
      width: statistic,
      height: statistic,
      videoJitterMs: statistic,
      audioJitterMs: statistic,
      packetsLost: statistic,
      audioReceived: z.boolean(),
      phases: z
        .array(
          z.enum([
            'joining',
            'waiting',
            'connecting',
            'connected',
            'reconnecting',
            'ended',
            'error',
          ]),
        )
        .default([]),
      mediaErrors: z
        .array(
          z.enum([
            'NotAllowedError',
            'NotFoundError',
            'NotReadableError',
            'OverconstrainedError',
            'AbortError',
            'SecurityError',
            'OtherError',
          ]),
        )
        .default([]),
      httpFailureStatuses: z
        .array(z.number().int().min(0).max(599))
        .default([]),
      dtlsStates: z.array(
        z.enum(['new', 'connecting', 'connected', 'closed', 'failed']),
      ),
      candidateTypes: z.array(z.enum(['host', 'srflx', 'prflx', 'relay'])),
      audioPrioritySamples: z.number().int().nonnegative(),
    }),
  ),
  adaptation: z.strictObject({
    scope: z.literal('instrumented_estimate'),
    state: z.enum(['not_run', 'verified', 'failed']),
    audioPreserved: z.boolean().nullable(),
    videoPaused: z.boolean().nullable(),
  }),
  recovery: z.strictObject({
    scope: z.literal('browser_offline'),
    state: z.enum(['not_run', 'verified', 'failed']),
    observedOfflinePhase: z.string().nullable(),
    recoveredMs: z.number().nullable(),
    deadlineSeconds: z.number().nullable(),
  }),
})
export function summarizeVideo(
  raw: unknown,
  policy: ReturnType<typeof videoPerformancePolicy>,
) {
  const measurement = videoMeasurementSchema.parse(raw)
  if (
    measurement.requestedPairs !== policy.pairs ||
    measurement.endpoints.length !== policy.pairs * 2 ||
    new Set(measurement.endpoints.map((row) => `${row.pair}:${row.role}`))
      .size !==
      policy.pairs * 2
  )
    throw new Error(
      'Medição incompleta: participantes distintos divergentes do roteiro.',
    )
  const comparisons = measurement.endpoints.map((endpoint) => ({
    pair: endpoint.pair,
    role: endpoint.role,
    width: {
      targetKey: 'perf.video_width_min',
      observedMin: endpoint.width.min,
      met:
        endpoint.width.min === null
          ? null
          : endpoint.width.min >= policy.targets['perf.video_width_min'],
    },
    height: {
      targetKey: 'perf.video_height_min',
      observedMin: endpoint.height.min,
      met:
        endpoint.height.min === null
          ? null
          : endpoint.height.min >= policy.targets['perf.video_height_min'],
    },
    fps: {
      targetKey: 'perf.video_fps_min',
      observedMin: endpoint.videoFps.min,
      met:
        endpoint.videoFps.min === null
          ? null
          : endpoint.videoFps.min >= policy.targets['perf.video_fps_min'],
    },
  }))
  return {
    format: 'vidaplena.video-performance.v1',
    state: 'parcial',
    referenceConformity: false,
    mode: policy.env.PERF_VIDEO_MODE,
    targets: policy.targets,
    warmupSeconds: policy.warmupSeconds,
    steadySeconds: policy.steadySeconds,
    ...measurement,
    steadyFailureRatePercent: measurement.observedSteadySamples
      ? (measurement.disconnectedPairSamples /
          (measurement.observedSteadySamples * policy.pairs)) *
        100
      : null,
    requestedCapacityMaintained:
      measurement.simultaneousPairs.min === policy.pairs &&
      measurement.observedSteadySamples > 0,
    comparisons,
    capacity: {
      targetKey: 'perf.video_concurrent_sessions_min',
      observedMin: measurement.simultaneousPairs.min,
      localTargetMet:
        measurement.simultaneousPairs.min === null
          ? null
          : measurement.simultaneousPairs.min >=
            policy.targets['perf.video_concurrent_sessions_min'],
      status:
        policy.env.PERF_VIDEO_MODE === 'smoke'
          ? 'pendente de ambiente'
          : 'parcial',
    },
    mediaNetwork: {
      status: 'pendente de ambiente',
      targetKey: 'perf.video_bandwidth_mbps',
      applied: false,
      reason:
        'Loopback/flags de mídia sintética não comprovam banda UDP; aplicar rede externa isolada e anexar evidência.',
    },
    endToEndLatency: {
      status: 'pendente de ambiente',
      targetKey: 'perf.video_e2e_latency_ms_max',
      valueMs: null,
      reason:
        'RTT ICE não é latência de captura até apresentação; requer relógios/metodologia óptica documentada.',
    },
    security: {
      RNF014: 'parcial',
      transport: 'DTLS-SRTP nativo',
      fullE2E: false,
      gate: 'P-04',
    },
    compatibility: ['Chrome', 'Edge', 'Firefox', 'Safari'].map((browser) => ({
      browser,
      versionsRequired: 2,
      status: 'pendente de ambiente',
    })),
    limits: [
      'Cliente de produto e API reais com contas fictícias; dispositivos sintéticos Chromium não homologam observação clínica.',
      'Adaptação por estimativa injetada prova somente o ramo de áudio prioritário; não simula rede UDP.',
      'Pré-teste exige video.min_upload_mbps; RNF-011 usa outro perfil de banda, cujo conflito continua P-95.',
      'RNF-023 requer produtos e versões instalados; engine de automação não substitui matriz de compatibilidade.',
    ],
  }
}
