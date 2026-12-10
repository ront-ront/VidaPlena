import { z } from 'zod'
import { operationTargets } from './report'

const measurement = z.object({
  operation: z.string(),
  p95Ms: z.number().nonnegative().nullable(),
  count: z.number().nonnegative(),
  targetP95Ms: z.number().positive(),
})
const report = z.object({
  format: z.literal('vidaplena.performance.v1'),
  scenario: z.string(),
  policy: z.record(z.string(), z.number()),
  operations: z.array(measurement),
  dataset: z.object({
    fingerprint: z.string(),
    schema: z.string(),
    counts: z.object({
      patients: z.number(),
      historical: z.number(),
      future: z.number(),
    }),
  }),
})
export function compareGrowth(
  baselineInput: unknown | null,
  loadInput: unknown | null,
  dataInput: unknown | null,
) {
  const baseline = baselineInput === null ? null : report.parse(baselineInput)
  const candidates = [
    { scenario: 'load-3x', input: loadInput },
    { scenario: 'data-3x', input: dataInput },
  ]
  return {
    format: 'vidaplena.growth-comparison.v1',
    referenceConformity: false,
    comparisons: candidates.map((candidate) => {
      const current =
        candidate.input === null ? null : report.parse(candidate.input)
      const samePolicy =
        !!baseline &&
        !!current &&
        Object.entries(baseline.policy).every(
          ([key, value]) => current.policy[key] === value,
        )
      const sameSchema = baseline?.dataset.schema === current?.dataset.schema
      const massMatches =
        !!baseline &&
        !!current &&
        (candidate.scenario === 'load-3x'
          ? baseline.dataset.fingerprint === current.dataset.fingerprint
          : ['patients', 'historical', 'future'].every(
              (key) =>
                current.dataset.counts[
                  key as keyof typeof current.dataset.counts
                ] ===
                baseline.dataset.counts[
                  key as keyof typeof baseline.dataset.counts
                ] *
                  baseline.policy['perf.growth_multiplier'],
            ))
      const comparable =
        !!baseline &&
        !!current &&
        baseline.scenario === 'base' &&
        current.scenario === candidate.scenario &&
        samePolicy &&
        sameSchema &&
        massMatches
      const operations = Object.entries(operationTargets).map(
        ([operation, targetKey]) => {
          const base = baseline?.operations.find(
              (row) => row.operation === operation,
            ),
            next = current?.operations.find(
              (row) => row.operation === operation,
            )
          const measurable =
            comparable &&
            !!base &&
            !!next &&
            base.count > 0 &&
            next.count > 0 &&
            base.p95Ms !== null &&
            base.p95Ms > 0 &&
            next.p95Ms !== null
          const change =
            measurable &&
            base?.p95Ms &&
            next?.p95Ms !== null &&
            next?.p95Ms !== undefined
              ? (next.p95Ms / base.p95Ms - 1) * 100
              : null
          return {
            operation,
            targetKey,
            baseP95Ms: base?.p95Ms ?? null,
            currentP95Ms: next?.p95Ms ?? null,
            degradationPercent: change,
            degradationLimitKey: 'perf.growth_degradation_percent_max',
            degradationLimitPercent:
              baseline?.policy['perf.growth_degradation_percent_max'] ?? null,
            withinDegradationLimit:
              change === null || !baseline
                ? null
                : change <=
                  baseline.policy['perf.growth_degradation_percent_max'],
            withinAbsoluteTarget:
              measurable && next?.p95Ms !== null && next?.p95Ms !== undefined
                ? next.p95Ms <= (baseline?.policy[targetKey] ?? -1)
                : null,
          }
        },
      )
      return {
        scenario: candidate.scenario,
        state:
          !comparable ||
          operations.some((row) => row.degradationPercent === null)
            ? 'pendente de ambiente'
            : operations.every(
                  (row) =>
                    row.withinDegradationLimit && row.withinAbsoluteTarget,
                )
              ? 'verificado localmente'
              : 'falhou',
        comparable,
        operations,
      }
    }),
    limitation:
      'Comparação matemática local não certifica infraestrutura/rede, disponibilidade, backup ou homologação P-07.',
  }
}
