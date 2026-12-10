import { hkdfSync } from 'node:crypto'
import type { DependencyContainer } from 'tsyringe'
import type {
  FileAccessPolicy,
  FileStorage,
} from '../../application/ports/files'
import type { ManageFiles } from '../../application/use-cases/manage-files'
import { ManageReports } from '../../application/use-cases/manage-reports'
import { ReadAuditEvents } from '../../application/use-cases/read-audit-events'
import { ReadManagementIndicators } from '../../application/use-cases/read-management-indicators'
import type { PrismaClient } from '../../generated/prisma/client'
import { LocalEncryptedFileStorage } from '../../infrastructure/files/local-encrypted-file-storage'
import { ReportFilePolicy } from '../../infrastructure/files/report-file-policy'
import {
  ReportFileStorage,
  SegregatedFileStorage,
} from '../../infrastructure/files/report-file-storage'
import { PrismaAuditQueryStore } from '../../infrastructure/persistence/prisma/audit-query-store'
import { PrismaIndicatorStore } from '../../infrastructure/persistence/prisma/management-indicator-store'
import { ReportCsvRenderer } from '../../infrastructure/persistence/prisma/report-csv-renderer'
import { PrismaReportStore } from '../../infrastructure/persistence/prisma/report-store'
import { AesSecretBox } from '../../infrastructure/security/aes-secret-box'
import type { AppConfig } from '../config/environment'
import { services } from './container'

export const managementServices = {
  indicators: Symbol('management.indicators'),
  reports: Symbol('management.reports'),
  audit: Symbol('management.audit'),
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
  scope.registerInstance(
    managementServices.audit,
    new ReadAuditEvents(
      new PrismaAuditQueryStore(db, config.jwtSecret, {
        ...config.auditQueries,
        internalMinutes: config.internalIdleMinutes,
        patientMinutes: config.patientIdleMinutes,
      }),
      {
        timeZone: config.clinicTimeZone,
        maxWindowDays: config.managementIndicators.maxWindowDays,
      },
    ),
  )
  const temporary = new ReportFileStorage(
    new LocalEncryptedFileStorage(
      config.reports.storagePath,
      Buffer.from(
        hkdfSync(
          'sha256',
          config.encryptionKey,
          'vidaplena-reports-v1',
          'storage',
          32,
        ),
      ),
    ),
    config.reports.storagePath,
  )
  const store = new PrismaReportStore(
    db,
    new AesSecretBox(config.encryptionKey, 'reports'),
    temporary,
    {
      ...config.reports,
      internalMinutes: config.internalIdleMinutes,
      patientMinutes: config.patientIdleMinutes,
    },
  )
  const renderer = new ReportCsvRenderer(
    config.databaseUrl,
    db,
    temporary,
    scope.resolve<ReadManagementIndicators>(managementServices.indicators),
    {
      ...config.reports,
      timeZone: config.clinicTimeZone,
      maxWindowDays: config.managementIndicators.maxWindowDays,
    },
  )
  const previousStorage = scope.resolve<FileStorage>(services.fileStorage)
  const previousPolicy = scope.resolve<FileAccessPolicy>(services.filePolicy)
  scope.registerInstance(
    services.fileStorage,
    new SegregatedFileStorage(previousStorage, temporary),
  )
  scope.registerInstance(
    services.filePolicy,
    new ReportFilePolicy(
      previousPolicy,
      store,
      renderer,
      config.reports.enabled,
    ),
  )
  const reports = new ManageReports(
    store,
    renderer,
    scope.resolve<ManageFiles>(services.manageFiles),
    {
      ...config.reports,
      timeZone: config.clinicTimeZone,
      maxWindowDays: config.managementIndicators.maxWindowDays,
    },
  )
  scope.registerInstance(managementServices.reports, reports)
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<unknown> = Promise.resolve()
  let stopped = false
  return {
    start(report: (status: 'succeeded' | 'failed', count: number) => void) {
      const tick = () => {
        running = (async () => {
          const count = await reports.runOnce()
          await temporary.reconcile(
            config.fileOrphanReconcileMinutes,
            async (storageKey) =>
              !!(await db.fileObject.findUnique({
                where: { storageKey },
                select: { id: true },
              })),
          )
          return count
        })()
          .then(
            (count) => report('succeeded', count),
            () => report('failed', 0),
          )
          .finally(() => {
            if (!stopped) {
              timer = setTimeout(tick, config.reports.pollSeconds * 1000)
              timer.unref()
            }
          })
      }
      if (config.reports.enabled) {
        timer = setTimeout(tick, config.reports.pollSeconds * 1000)
        timer.unref()
      }
    },
    async close() {
      stopped = true
      if (timer) clearTimeout(timer)
      await reports.close()
      await running
      await renderer.close()
    },
  }
}
