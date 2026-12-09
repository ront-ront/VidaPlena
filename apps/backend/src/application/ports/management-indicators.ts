import type { IndicatorSnapshot } from '../../domain/rules/management-indicators'

export type {
  IndicatorCell,
  IndicatorMetric,
  IndicatorSnapshot,
} from '../../domain/rules/management-indicators'

import type { Principal } from '../../domain/rules/access'
import type { AuditContext } from './audit-writer'

export type IndicatorFilter = {
  from: string
  to: string
  specialtyId?: string
  professionalId?: string
}
export interface IndicatorStore {
  read(
    actor: Principal,
    filter: IndicatorFilter,
    window: { startsAt: Date; endsAt: Date },
    context: AuditContext,
    now: Date,
  ): Promise<IndicatorSnapshot>
}
