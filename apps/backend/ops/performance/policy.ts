import { z } from 'zod'

// Runtime configuration for the keys documented in specs/shared/parameters.md.
const definitions = [
  ['perf.chart_p95_ms', 'PERF_CHART_P95_MS', 2000, 1, 1000000],
  ['perf.heavy_chart_p95_ms', 'PERF_HEAVY_CHART_P95_MS', 4000, 1, 1000000],
  [
    'perf.patient_search_p95_ms',
    'PERF_PATIENT_SEARCH_P95_MS',
    1000,
    1,
    1000000,
  ],
  ['perf.availability_p95_ms', 'PERF_AVAILABILITY_P95_MS', 1500, 1, 1000000],
  ['perf.booking_p95_ms', 'PERF_BOOKING_P95_MS', 1500, 1, 1000000],
  ['perf.read_p95_ms', 'PERF_READ_P95_MS', 1000, 1, 1000000],
  ['perf.write_p95_ms', 'PERF_WRITE_P95_MS', 2000, 1, 1000000],
  ['perf.error_rate_percent_max', 'PERF_ERROR_RATE_PERCENT_MAX', 1, 0, 100],
  ['perf.base_concurrent_users', 'PERF_BASE_CONCURRENT_USERS', 50, 1, 10000],
  ['perf.peak_concurrent_users', 'PERF_PEAK_CONCURRENT_USERS', 150, 1, 10000],
  ['perf.growth_multiplier', 'PERF_GROWTH_MULTIPLIER', 3, 1, 10],
  [
    'perf.growth_degradation_percent_max',
    'PERF_GROWTH_DEGRADATION_PERCENT_MAX',
    20,
    0,
    100,
  ],
  [
    'perf.internal_concurrent_users_min',
    'PERF_INTERNAL_CONCURRENT_USERS_MIN',
    60,
    1,
    10000,
  ],
  [
    'perf.video_concurrent_sessions_min',
    'PERF_VIDEO_CONCURRENT_SESSIONS_MIN',
    40,
    1,
    1000,
  ],
  ['perf.warmup_seconds', 'PERF_WARMUP_SECONDS', 120, 0, 3600],
  ['perf.steady_seconds', 'PERF_STEADY_SECONDS', 600, 1, 86400],
] as const
const shape = Object.fromEntries(
  definitions.map(([, environment, fallback, min, max]) => [
    environment,
    z.coerce.number().int().min(min).max(max).default(fallback),
  ]),
)
export const performancePolicyEnvironment = z.object(shape)
export function loadPerformancePolicy(
  environment: Record<string, string | undefined> = {},
) {
  const parsed = performancePolicyEnvironment.parse(environment)
  return Object.fromEntries(
    definitions.map(([key, env]) => [key, parsed[env]]),
  ) as Record<(typeof definitions)[number][0], number>
}
