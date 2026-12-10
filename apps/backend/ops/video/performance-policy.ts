import { z } from 'zod'
import { loadPerformancePolicy } from '../performance/policy'

const positive = z.coerce.number().positive()
export const videoPerformanceEnvironment = z.object({
  PERF_OUTPUT_DIR: z.string().min(1),
  PERF_PLAYWRIGHT_CLI: z.string().min(1).default('playwright-cli'),
  PERF_CHROMIUM_EXECUTABLE: z.string().min(1),
  PERF_VIDEO_MODE: z.enum(['smoke', 'reference']).default('smoke'),
  PERF_VIDEO_PAIRS: z.coerce.number().int().min(1).max(1000).optional(),
  PERF_VIDEO_WIDTH_MIN: positive.int().default(1280),
  PERF_VIDEO_HEIGHT_MIN: positive.int().default(720),
  PERF_VIDEO_FPS_MIN: positive.min(5).max(60).default(30),
  PERF_VIDEO_BANDWIDTH_MBPS: positive.default(1.5),
  PERF_VIDEO_E2E_LATENCY_MS_MAX: positive.default(300),
  PERF_VIDEO_SAMPLE_INTERVAL_MS: positive.int().min(500).default(1000),
  PERF_VIDEO_CONNECT_TIMEOUT_SECONDS: positive.int().max(300).default(30),
  PERF_SMOKE_SECONDS: positive.int().min(3).max(60).default(5),
  PERF_VIDEO_EXERCISE_RECOVERY: z.enum(['true', 'false']).default('true'),
  PERF_VIDEO_FORCE_RELAY: z.enum(['true', 'false']).default('false'),
  PERF_VIDEO_ICE_URLS: z.string().default('[]'),
  PERF_VIDEO_TURN_SECRET: z.string().min(32).optional(),
})
export function videoPerformancePolicy(
  environment: Record<string, string | undefined>,
) {
  const env = videoPerformanceEnvironment.parse(environment)
  const common = loadPerformancePolicy(environment)
  const pairs =
    env.PERF_VIDEO_PAIRS ??
    (env.PERF_VIDEO_MODE === 'smoke'
      ? 1
      : common['perf.video_concurrent_sessions_min'])
  if (
    env.PERF_VIDEO_MODE === 'reference' &&
    pairs < common['perf.video_concurrent_sessions_min']
  )
    throw new Error(
      'Referência exige perf.video_concurrent_sessions_min pares distintos.',
    )
  if (
    env.PERF_VIDEO_FORCE_RELAY === 'true' &&
    (!env.PERF_VIDEO_TURN_SECRET || env.PERF_VIDEO_ICE_URLS === '[]')
  )
    throw new Error(
      'Relay exige TURN próprio explicitamente configurado para a fixture.',
    )
  return {
    env,
    pairs,
    warmupSeconds:
      env.PERF_VIDEO_MODE === 'smoke' ? 0 : common['perf.warmup_seconds'],
    steadySeconds:
      env.PERF_VIDEO_MODE === 'smoke'
        ? env.PERF_SMOKE_SECONDS
        : common['perf.steady_seconds'],
    targets: {
      'perf.video_concurrent_sessions_min':
        common['perf.video_concurrent_sessions_min'],
      'perf.video_width_min': env.PERF_VIDEO_WIDTH_MIN,
      'perf.video_height_min': env.PERF_VIDEO_HEIGHT_MIN,
      'perf.video_fps_min': env.PERF_VIDEO_FPS_MIN,
      'perf.video_bandwidth_mbps': env.PERF_VIDEO_BANDWIDTH_MBPS,
      'perf.video_e2e_latency_ms_max': env.PERF_VIDEO_E2E_LATENCY_MS_MAX,
      'perf.video_sample_interval_ms': env.PERF_VIDEO_SAMPLE_INTERVAL_MS,
      'perf.video_connect_timeout_seconds':
        env.PERF_VIDEO_CONNECT_TIMEOUT_SECONDS,
    },
  }
}
