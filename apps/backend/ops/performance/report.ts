import { z } from 'zod'

const values = z.record(z.string(), z.number())
export const k6SummarySchema = z.object({
  format: z.literal('vidaplena.k6.v1'),
  runId: z.string(),
  scenario: z.string(),
  profile: z.string(),
  reference: z.boolean(),
  users: z.number(),
  warmupSeconds: z.number(),
  steadySeconds: z.number(),
  startedAt: z.string(),
  policy: values,
  metrics: z.record(
    z.string(),
    z
      .object({
        values,
        thresholds: z
          .record(z.string(), z.object({ ok: z.boolean() }))
          .optional(),
      })
      .passthrough(),
  ),
  state: z.unknown().optional(),
})
export const operationTargets = {
  chart: 'perf.chart_p95_ms',
  heavy_chart: 'perf.heavy_chart_p95_ms',
  patient_search: 'perf.patient_search_p95_ms',
  availability: 'perf.availability_p95_ms',
  booking: 'perf.booking_p95_ms',
  agenda: 'perf.read_p95_ms',
  report_request: 'perf.write_p95_ms',
} as const
export function summarizePerformance(raw: unknown) {
  const source = k6SummarySchema.parse(raw)
  const operations = Object.entries(operationTargets).map(([name, key]) => {
    const metric = source.metrics[`perf_${name}_ms{phase:steady}`]?.values
    const count =
      source.metrics[`perf_${name}_samples{phase:steady}`]?.values.count ?? 0
    return {
      operation: name,
      targetKey: key,
      targetP95Ms: source.policy[key],
      count,
      p50Ms: metric?.['p(50)'] ?? metric?.med ?? null,
      p95Ms: metric?.['p(95)'] ?? null,
      p99Ms: metric?.['p(99)'] ?? null,
      throughputPerSecond: count / source.steadySeconds,
      targetMet: !!metric && count > 0 && metric['p(95)'] <= source.policy[key],
    }
  })
  const errorRate =
    source.metrics['perf_unexpected_errors{phase:steady}']?.values.rate
  const complete =
    operations.every(
      (op) =>
        op.count > 0 &&
        op.p50Ms !== null &&
        op.p95Ms !== null &&
        op.p99Ms !== null,
    ) && errorRate !== undefined
  return {
    format: 'vidaplena.performance.v1',
    runId: source.runId,
    scenario: source.scenario,
    profile: source.profile,
    state: !source.reference ? 'parcial' : 'pendente de ambiente',
    localMeasurementsComplete: complete,
    referenceConformity: false,
    startedAt: source.startedAt,
    users: source.users,
    warmupSeconds: source.warmupSeconds,
    steadySeconds: source.steadySeconds,
    policy: source.policy,
    operations,
    errorRatePercent: errorRate === undefined ? null : errorRate * 100,
    errorTargetKey: 'perf.error_rate_percent_max',
    errorTargetMet:
      errorRate !== undefined &&
      errorRate * 100 <= source.policy['perf.error_rate_percent_max'],
    limits: [
      'Sem equivalência de infraestrutura/rede e aprovação P-07, metas locais não comprovam conformidade.',
      'chart inclui header e todas as páginas da timeline; não baixa todos os anexos/detalhes.',
      'report_request mede resposta200/202, não conclusão do worker.',
    ],
  }
}
export function serverTimingSummary(
  jsonLines: string,
  from: number,
  to: number,
) {
  const groups = new Map<string, number[]>()
  for (const line of jsonLines.split('\n')) {
    try {
      const row = JSON.parse(line)
      if (
        row.event !== 'http.request' ||
        typeof row.time !== 'number' ||
        row.time < from ||
        row.time > to ||
        typeof row.durationMs !== 'number' ||
        typeof row.route !== 'string'
      )
        continue
      const values = groups.get(row.route) ?? []
      values.push(row.durationMs)
      groups.set(row.route, values)
    } catch {
      /* Truncated/non-JSON logs do not become measurements. */
    }
  }
  return [...groups].map(([route, observations]) => {
    const ordered = observations.sort((a, b) => a - b)
    const p = (quantile: number) =>
      ordered[Math.max(0, Math.ceil(ordered.length * quantile) - 1)]
    return {
      route,
      count: ordered.length,
      p50Ms: p(0.5),
      p95Ms: p(0.95),
      p99Ms: p(0.99),
    }
  })
}
