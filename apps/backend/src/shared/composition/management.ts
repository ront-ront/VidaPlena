import type { DependencyContainer } from 'tsyringe'
import { ReadManagementIndicators } from '../../application/use-cases/read-management-indicators'
import type { PrismaClient } from '../../generated/prisma/client'
import { PrismaIndicatorStore } from '../../infrastructure/persistence/prisma/management-indicator-store'
import type { AppConfig } from '../config/environment'

export const managementServices = {
  indicators: Symbol('management.indicators'),
}
export function registerManagementServices(
  scope: DependencyContainer,
  config: AppConfig,
  db: PrismaClient,
) {
  scope.registerInstance(
    managementServices.indicators,
    new ReadManagementIndicators(
      new PrismaIndicatorStore(db, {
        internalMinutes: config.internalIdleMinutes,
        patientMinutes: config.patientIdleMinutes,
      }),
      { ...config.managementIndicators, timeZone: config.clinicTimeZone },
    ),
  )
}
