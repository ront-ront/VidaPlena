import { mayAccess, type Principal } from '../../domain/rules/access'
import {
  indicatorMetric,
  indicatorPrivacy,
  sumIndicatorCounts,
} from '../../domain/rules/management-indicators'
import { civilWindow } from '../../domain/rules/schedule'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext } from '../ports/audit-writer'
import type {
  IndicatorFilter,
  IndicatorStore,
} from '../ports/management-indicators'

export class ReadManagementIndicators {
  constructor(
    private readonly store: IndicatorStore,
    private readonly policy: {
      enabled: boolean
      minimum: number | null
      maxWindowDays: number
      timeZone: string
    },
    private readonly now = () => new Date(),
  ) {}
  async execute(
    actor: Principal,
    filter: IndicatorFilter,
    context: AuditContext,
  ) {
    if (!mayAccess(actor, 'management_indicators'))
      throw new ApplicationError('FORBIDDEN')
    if (!this.policy.enabled) throw new ApplicationError('SERVICE_UNAVAILABLE')
    let window: { startsAt: Date; endsAt: Date }
    try {
      window = civilWindow(
        filter.from,
        filter.to,
        this.policy.timeZone,
        this.policy.maxWindowDays,
      )
    } catch {
      throw new ApplicationError('VALIDATION_ERROR', [
        { field: 'to', reason: 'Período inválido ou maior que o permitido.' },
      ])
    }
    const now = this.now()
    const snapshot = await this.store.read(actor, filter, window, context, now)
    const days =
      Math.round(
        (Date.parse(`${filter.to}T00:00:00Z`) -
          Date.parse(`${filter.from}T00:00:00Z`)) /
          86400000,
      ) + 1
    const projection = indicatorPrivacy(snapshot.cells, this.policy.minimum)
    const selected = snapshot.cells.filter(
      (row) =>
        (!filter.specialtyId || row.specialtyId === filter.specialtyId) &&
        (!filter.professionalId ||
          row.professionalId === filter.professionalId),
    )
    const performed = selected.filter((row) => row.status === 'completed')
    const total = sumIndicatorCounts(performed)
    const absent = sumIndicatorCounts(
      selected.filter((row) => row.status === 'no_show'),
    )
    const groups = (
      key: 'specialtyId' | 'professionalId',
      label: 'specialtyLabel' | 'professionalLabel',
    ) => {
      if (projection.suppressed || !total) return []
      const values = new Map<string, { label: string; count: number }>()
      for (const row of performed) {
        const id = row[key]
        if (!id) continue
        const previous = values.get(id)
        values.set(id, {
          label: row[label] ?? '',
          count: (previous?.count ?? 0) + row.count,
        })
      }
      return [...values]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, item]) => ({
          [key]: id,
          label: item.label,
          metric: indicatorMetric(
            item.count,
            key === 'professionalId' ? days : total,
            false,
            false,
          ),
        }))
    }
    return {
      period: {
        from: filter.from,
        to: filter.to,
        timeZone: this.policy.timeZone,
      },
      filters: {
        specialtyId: filter.specialtyId ?? null,
        professionalId: filter.professionalId ?? null,
      },
      occupancy: indicatorMetric(
        snapshot.occupiedMinutes,
        snapshot.capacityKnown && selected.length
          ? snapshot.eligibleMinutes
          : 0,
        projection.suppressed,
      ),
      absence: indicatorMetric(absent, total + absent, projection.suppressed),
      visitsBySpecialty: groups('specialtyId', 'specialtyLabel'),
      visitsByModality:
        projection.suppressed || !total
          ? []
          : (['onsite', 'remote'] as const).map((modality) => ({
              modality,
              label: modality === 'onsite' ? 'Presencial' : 'Online',
              metric: indicatorMetric(
                sumIndicatorCounts(
                  performed.filter((row) => row.modality === modality),
                ),
                total,
                false,
              ),
            })),
      productivity: groups('professionalId', 'professionalLabel'),
      privacy: { suppressed: projection.suppressed, reason: projection.reason },
      formulaVersion: 'm4-dev-1',
      generatedAt: now.toISOString(),
    }
  }
}
