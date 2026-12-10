import { randomUUID } from 'node:crypto'
import type { Server } from 'node:http'
import { Router } from 'express'
import type { AccessStore } from '../../application/ports/access-store'
import type { AuditWriter } from '../../application/ports/audit-writer'
import type {
  AccessTokens,
  AuthStore,
} from '../../application/ports/authentication'
import type { NotificationStore } from '../../application/ports/notifications'
import type { PatientRegistrationStore } from '../../application/ports/patient-registration'
import type { ProvisioningStore } from '../../application/ports/provisioning-store'
import type { RecordingSuppression } from '../../application/ports/recording-deletion'
import type { AcceptWaitlistOffer } from '../../application/use-cases/accept-waitlist-offer'
import type { AdministerAccess } from '../../application/use-cases/administer-access'
import type { Authenticate } from '../../application/use-cases/authenticate'
import type { Authorize } from '../../application/use-cases/authorize'
import type { BookAppointment } from '../../application/use-cases/book-appointment'
import type { CancelAppointment } from '../../application/use-cases/cancel-appointment'
import type { DispatchNotifications } from '../../application/use-cases/dispatch-notifications'
import type { FindAvailability } from '../../application/use-cases/find-availability'
import type { FindRoomOptions } from '../../application/use-cases/find-room-options'
import type { ImportAppointments } from '../../application/use-cases/import-appointments'
import type { ImportPatients } from '../../application/use-cases/import-patients'
import type { ListMyAppointments } from '../../application/use-cases/list-my-appointments'
import type { ManageAbsences } from '../../application/use-cases/manage-absences'
import type { ManageArrivals } from '../../application/use-cases/manage-arrivals'
import type { ManageCareLinks } from '../../application/use-cases/manage-care-links'
import type { ManageCatalog } from '../../application/use-cases/manage-catalog'
import type { ManageClinicalAlerts } from '../../application/use-cases/manage-clinical-alerts'
import type { ManageClinicalDocuments } from '../../application/use-cases/manage-clinical-documents'
import type { ManageClinicalEvolutions } from '../../application/use-cases/manage-clinical-evolutions'
import type { ManageConsent } from '../../application/use-cases/manage-consent'
import type { ManageDocumentTypes } from '../../application/use-cases/manage-document-types'
import type { ManageEmergencyAccess } from '../../application/use-cases/manage-emergency-access'
import type { ManageEvolutionDrafts } from '../../application/use-cases/manage-evolution-drafts'
import type { ManageExamResults } from '../../application/use-cases/manage-exam-results'
import type { ManageFiles } from '../../application/use-cases/manage-files'
import type { ManageImportedHistory } from '../../application/use-cases/manage-imported-history'
import type { ManageMaintenance } from '../../application/use-cases/manage-maintenance'
import type { ManageMedications } from '../../application/use-cases/manage-medications'
import type { ManagePatientPublications } from '../../application/use-cases/manage-patient-publications'
import type { ManageRecordingConsent } from '../../application/use-cases/manage-recording-consent'
import type { ManageRecordingDeletion } from '../../application/use-cases/manage-recording-deletion'
import type { ManageRecordings } from '../../application/use-cases/manage-recordings'
import type { ManageReports } from '../../application/use-cases/manage-reports'
import type { ManageRooms } from '../../application/use-cases/manage-rooms'
import type { ManageSchedule } from '../../application/use-cases/manage-schedule'
import type { ManageSessionFiles } from '../../application/use-cases/manage-session-files'
import type { ManageSubjectRequests } from '../../application/use-cases/manage-subject-requests'
import type { ManageTeleconsultConsent } from '../../application/use-cases/manage-teleconsult-consent'
import type { ManageTerminologies } from '../../application/use-cases/manage-terminologies'
import type { ManageVideoSessions } from '../../application/use-cases/manage-video-sessions'
import type { ManageWaitlist } from '../../application/use-cases/manage-waitlist'
import type { ProcessReminders } from '../../application/use-cases/process-reminders'
import type { ProcessWaitlist } from '../../application/use-cases/process-waitlist'
import type { ProvisionAccounts } from '../../application/use-cases/provision-accounts'
import type { ReadAuditEvents } from '../../application/use-cases/read-audit-events'
import type { ReadClinicalRecord } from '../../application/use-cases/read-clinical-record'
import type { ReadManagementIndicators } from '../../application/use-cases/read-management-indicators'
import type { ReadPendingExamOrders } from '../../application/use-cases/read-pending-exam-orders'
import type { RecoverAccess } from '../../application/use-cases/recover-access'
import type { RescheduleAppointment } from '../../application/use-cases/reschedule-appointment'
import type { RespondAttendance } from '../../application/use-cases/respond-attendance'
import { ConsentEvidenceReconciler } from '../../infrastructure/jobs/consent-evidence-reconciler'
import { startNotificationWorker } from '../../infrastructure/jobs/notification-worker'
import { startRecordingDeletionWorker } from '../../infrastructure/jobs/recording-deletion-worker'
import { RecordingOrphanReconciler } from '../../infrastructure/jobs/recording-orphan-reconciler'
import { startReminderWorker } from '../../infrastructure/jobs/reminder-worker'
import { startWaitlistWorker } from '../../infrastructure/jobs/waitlist-worker'
import { OperationalTelemetry } from '../../infrastructure/observability/operational-telemetry'
import { requireAppendOnlyRuntimeRole } from '../../infrastructure/persistence/prisma/audit-runtime-role'
import { PrismaAuditWriter } from '../../infrastructure/persistence/prisma/audit-writer'
import { createPrismaClient } from '../../infrastructure/persistence/prisma/client'
import type { WsVideoSessionProvider } from '../../infrastructure/video/ws-video-session-provider'
import type { AppConfig } from '../config/environment'
import { createAbsenceRouter } from '../infra/http/absence-router'
import { createAccessRouter } from '../infra/http/access-router'
import { createApp } from '../infra/http/app'
import { createAppointmentRouter } from '../infra/http/appointment-router'
import { createAuditQueryRouter } from '../infra/http/audit-query-router'
import { createAuthRouter } from '../infra/http/auth-router'
import { createAvailabilityRouter } from '../infra/http/availability-router'
import { createCareLinkRouter } from '../infra/http/care-link-router'
import { createCatalogRouter } from '../infra/http/catalog-router'
import { createClinicalAlertRouter } from '../infra/http/clinical-alert-router'
import { createClinicalDocumentRouter } from '../infra/http/clinical-document-router'
import { createClinicalEvolutionRouter } from '../infra/http/clinical-evolution-router'
import { createClinicalRecordRouter } from '../infra/http/clinical-record-router'
import { createConsentRouter } from '../infra/http/consent-router'
import { maintenanceBody } from '../infra/http/contracts/maintenance'
import { createEmergencyAccessRouter } from '../infra/http/emergency-access-router'
import { createEvolutionDraftRouter } from '../infra/http/evolution-draft-router'
import { createExamOrderRouter } from '../infra/http/exam-order-router'
import { createExamResultRouter } from '../infra/http/exam-result-router'
import { createFileRouter } from '../infra/http/file-router'
import { createImportRouter } from '../infra/http/import-router'
import { createImportedHistoryRouter } from '../infra/http/imported-history-router'
import { createManagementIndicatorRouter } from '../infra/http/management-indicator-router'
import { createMedicationRouter } from '../infra/http/medication-router'
import {
  accessGuard,
  auditContext,
  principalOf,
} from '../infra/http/middleware/access'
import { createNotificationRouter } from '../infra/http/notification-router'
import { registerApiDocumentation } from '../infra/http/openapi'
import { createOperationalRouter } from '../infra/http/operational-router'
import { parseInput } from '../infra/http/parse-input'
import { createPatientPublicationRouter } from '../infra/http/patient-publication-router'
import { createPatientRouter } from '../infra/http/patient-router'
import { createProvisioningRouter } from '../infra/http/provisioning-router'
import { createRecordingConsentRouter } from '../infra/http/recording-consent-router'
import { createRecordingRouter } from '../infra/http/recording-router'
import { createRecoveryRouter } from '../infra/http/recovery-router'
import { createReportRouter } from '../infra/http/report-router'
import { createRoomRouter } from '../infra/http/room-router'
import { createScheduleRouter } from '../infra/http/schedule-router'
import { createSessionFileRouter } from '../infra/http/session-file-router'
import { createSubjectRequestRouter } from '../infra/http/subject-request-router'
import { createTeleconsultConsentRouter } from '../infra/http/teleconsult-consent-router'
import { createTerminologyRouter } from '../infra/http/terminology-router'
import { createVideoSessionRouter } from '../infra/http/video-session-router'
import { createWaitlistRouter } from '../infra/http/waitlist-router'
import { createServiceContainer, services } from './container'
import { managementServices, registerManagementServices } from './management'
import {
  registerTeleconsultationServices,
  teleconsultationServices,
} from './teleconsultations'

export interface ManagedResource {
  close(): Promise<void>
}

export function composeApplication(
  config: AppConfig,
  resources: ManagedResource[] = [],
  routes?: Router,
  telemetry?: OperationalTelemetry,
  readinessCheck?: () => Promise<boolean>,
  realtime?: { attach(server: Server): void; close(): Promise<void> },
) {
  return {
    attachRealtime: (server: Server) => realtime?.attach(server),
    stopRealtime: async () => {
      await realtime?.close()
    },
    app: createApp(
      config,
      routes,
      telemetry?.unexpectedError.bind(telemetry),
      telemetry,
      readinessCheck,
    ),
    async close() {
      await realtime?.close()
      const results = await Promise.allSettled(
        resources.map((resource) => resource.close()),
      )
      if (results.some((result) => result.status === 'rejected'))
        throw new Error('Falha ao encerrar recursos da aplicação.')
    },
  }
}

export async function composeBackendApplication(config: AppConfig) {
  const db = createPrismaClient(config.databaseUrl)
  let management: ReturnType<typeof registerManagementServices> | undefined
  try {
    await db.$connect()
    await requireAppendOnlyRuntimeRole(db, config.environment)
    const scope = createServiceContainer(config, db)
    management = registerManagementServices(scope, config, db)
    registerTeleconsultationServices(scope, config, db)
    if (config.video.enabled)
      await scope
        .resolve<RecordingSuppression>(teleconsultationServices.suppression)
        .initialize()
    const tokens = scope.resolve<AccessTokens>(services.accessTokens)
    const authorize = scope.resolve<Authorize>(services.authorize)
    const accessStore = scope.resolve<AccessStore>(services.accessStore)
    const authStore = scope.resolve<AuthStore>(services.authStore)
    const telemetry = OperationalTelemetry.create({
      slowRequestMs: config.opsSlowRequestMs,
      alertsEnabled: config.opsAlertsEnabled,
      logLevel: config.opsLogLevel,
    })
    try {
      const { count } = await scope
        .resolve<ManageCareLinks>(services.manageCareLinks)
        .reconcile({
          requestId: randomUUID(),
          actorRoles: [],
          originClient: 'startup',
          authorizationBasis: 'care_link_reconciliation',
        })
      telemetry.jobResult('care_link_reconcile', 'succeeded', count)
    } catch (error) {
      telemetry.jobResult('care_link_reconcile', 'failed', 0)
      throw error
    }
    const routes = Router()
    routes.use(
      createAuditQueryRouter(
        tokens,
        authorize,
        scope.resolve<ReadAuditEvents>(managementServices.audit),
        scope.resolve<ManageReports>(managementServices.reports),
      ),
    )
    routes.use(
      createReportRouter(
        tokens,
        authorize,
        scope.resolve<ManageReports>(managementServices.reports),
      ),
    )
    routes.use(
      createManagementIndicatorRouter(
        tokens,
        authorize,
        scope.resolve<ReadManagementIndicators>(managementServices.indicators),
      ),
    )
    routes.use(
      createRecordingRouter(
        tokens,
        authorize,
        scope.resolve<ManageRecordings>(teleconsultationServices.recordings),
        scope.resolve<ManageFiles>(services.manageFiles),
        config.fileRecordingMaxMb * 1024 * 1024,
        scope.resolve<ManageRecordingDeletion>(
          teleconsultationServices.deletion,
        ),
      ),
    )
    routes.use(
      createRecordingConsentRouter(
        tokens,
        authorize,
        scope.resolve<ManageRecordingConsent>(
          teleconsultationServices.recordingConsent,
        ),
      ),
    )
    routes.use(
      createSessionFileRouter(
        tokens,
        authorize,
        scope.resolve<ManageSessionFiles>(teleconsultationServices.files),
        scope.resolve<ManageFiles>(services.manageFiles),
        config.fileAttachmentMaxMb * 1024 * 1024,
      ),
    )
    routes.use(
      createVideoSessionRouter(
        tokens,
        authorize,
        scope.resolve<ManageVideoSessions>(teleconsultationServices.video),
        config.video,
        new PrismaAuditWriter(db),
      ),
    )
    routes.use(
      createTeleconsultConsentRouter(
        tokens,
        authorize,
        scope.resolve<ManageTeleconsultConsent>(
          teleconsultationServices.consent,
        ),
      ),
    )
    registerApiDocumentation(routes)
    routes.use(
      createPatientPublicationRouter(
        tokens,
        authorize,
        scope.resolve<ManagePatientPublications>(
          services.managePatientPublications,
        ),
      ),
    )
    routes.use(
      createExamResultRouter(
        tokens,
        authorize,
        scope.resolve<ManageExamResults>(services.manageExamResults),
        scope.resolve<ManageFiles>(services.manageFiles),
        config.fileResultMaxMb * 1024 * 1024,
      ),
    )
    routes.use(
      createExamOrderRouter(
        tokens,
        authorize,
        scope.resolve<ReadPendingExamOrders>(services.readPendingExamOrders),
      ),
    )
    routes.use(
      createMedicationRouter(
        tokens,
        authorize,
        scope.resolve<ManageMedications>(services.manageMedications),
      ),
    )
    routes.use(
      createClinicalDocumentRouter(
        tokens,
        authorize,
        scope.resolve<ManageDocumentTypes>(services.manageDocumentTypes),
        scope.resolve<ManageClinicalDocuments>(
          services.manageClinicalDocuments,
        ),
        authStore,
        scope.resolve<AuditWriter>(services.audit),
        config.documentVerifyRequestsPerMinute,
      ),
    )
    routes.use(
      createClinicalAlertRouter(
        tokens,
        authorize,
        scope.resolve<ManageClinicalAlerts>(services.manageClinicalAlerts),
      ),
    )
    routes.use(
      createClinicalEvolutionRouter(
        tokens,
        authorize,
        scope.resolve<ManageClinicalEvolutions>(
          services.manageClinicalEvolutions,
        ),
      ),
    )
    routes.use(
      createEvolutionDraftRouter(
        tokens,
        authorize,
        scope.resolve<ManageEvolutionDrafts>(services.manageEvolutionDrafts),
      ),
    )
    routes.use(
      createTerminologyRouter(
        tokens,
        authorize,
        scope.resolve<ManageTerminologies>(services.manageTerminologies),
      ),
    )
    routes.use(
      createImportedHistoryRouter(
        tokens,
        authorize,
        scope.resolve<ManageImportedHistory>(services.manageImportedHistory),
        scope.resolve<ManageFiles>(services.manageFiles),
        config.fileAttachmentMaxMb * 1024 * 1024,
      ),
    )
    routes.use(
      createClinicalRecordRouter(
        tokens,
        authorize,
        scope.resolve<ReadClinicalRecord>(services.readClinicalRecord),
      ),
    )
    routes.use(
      createEmergencyAccessRouter(
        tokens,
        authorize,
        scope.resolve<ManageEmergencyAccess>(services.manageEmergencyAccess),
      ),
    )
    routes.use(
      createCareLinkRouter(
        tokens,
        authorize,
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
      ),
    )
    routes.use(
      createImportRouter(
        tokens,
        authorize,
        scope.resolve<ImportPatients>(services.importPatients),
        scope.resolve<ImportAppointments>(services.importAppointments),
        config.importMaxFileMb * 1024 * 1024,
      ),
    )
    routes.use(
      createAbsenceRouter(
        tokens,
        authorize,
        scope.resolve<ManageAbsences>(services.manageAbsences),
      ),
    )
    routes.use(
      createOperationalRouter(
        tokens,
        authorize,
        scope.resolve<ManageArrivals>(services.manageArrivals),
      ),
    )
    routes.use(
      createWaitlistRouter(
        tokens,
        authorize,
        scope.resolve<ManageWaitlist>(services.manageWaitlist),
        scope.resolve<AcceptWaitlistOffer>(services.acceptWaitlistOffer),
        scope.resolve<BookAppointment>(services.bookAppointment),
      ),
    )
    routes.use(
      createAppointmentRouter(
        tokens,
        authorize,
        scope.resolve<BookAppointment>(services.bookAppointment),
        scope.resolve<RescheduleAppointment>(services.rescheduleAppointment),
        scope.resolve<ListMyAppointments>(services.listMyAppointments),
        scope.resolve<CancelAppointment>(services.cancelAppointment),
        scope.resolve<RespondAttendance>(services.respondAttendance),
        scope.resolve<FindRoomOptions>(services.roomOptions),
      ),
    )
    routes.use(
      createAvailabilityRouter(
        tokens,
        authorize,
        scope.resolve<FindAvailability>(services.findAvailability),
      ),
    )
    routes.use(
      createScheduleRouter(
        tokens,
        authorize,
        scope.resolve<ManageSchedule>(services.manageSchedule),
      ),
    )
    routes.use(
      createRoomRouter(
        tokens,
        authorize,
        scope.resolve<ManageRooms>(services.manageRooms),
      ),
    )
    routes.use(
      createCatalogRouter(
        tokens,
        authorize,
        scope.resolve<ManageCatalog>(services.manageCatalog),
      ),
    )
    const maintenance = scope.resolve<ManageMaintenance>(
      services.manageMaintenance,
    )
    const adminGuard = accessGuard(tokens, authorize, 'admin_users')
    routes.post(
      '/admin/ops/maintenance-windows',
      adminGuard,
      async (req, res) => {
        const input = parseInput(maintenanceBody, req.body)
        res
          .status(201)
          .json(
            await maintenance.register(
              principalOf(res),
              new Date(input.startsAt),
              new Date(input.endsAt),
              input.noticeReference,
              auditContext(req, res),
            ),
          )
      },
    )
    routes.get(
      '/admin/ops/maintenance-windows',
      adminGuard,
      async (_req, res) => {
        res.setHeader('Cache-Control', 'no-store')
        res.json(await maintenance.list())
      },
    )
    routes.get(
      '/admin/ops/metrics',
      accessGuard(tokens, authorize, 'admin_users'),
      async (_req, res) => {
        telemetry.setNotificationBacklog(
          await db.notification.count({
            where: { deliveryStatus: { in: ['queued', 'retry'] } },
          }),
        )
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Content-Type', telemetry.contentType())
        res.send(await telemetry.metrics())
      },
    )
    routes.use(
      createAuthRouter(
        config,
        scope.resolve<Authenticate>(services.authenticate),
        authStore,
        tokens,
        authorize,
        scope.resolve<AuditWriter>(services.audit),
      ),
    )
    routes.use(
      createProvisioningRouter(
        tokens,
        authorize,
        scope.resolve<ProvisionAccounts>(services.provisionAccounts),
        scope.resolve<ProvisioningStore>(services.provisioningStore),
        accessStore,
      ),
    )
    routes.use(
      createRecoveryRouter(
        tokens,
        authorize,
        scope.resolve<RecoverAccess>(services.recoverAccess),
      ),
    )
    routes.use(
      createAccessRouter(
        tokens,
        authorize,
        scope.resolve<AdministerAccess>(services.administerAccess),
        accessStore,
      ),
    )
    routes.use(
      createNotificationRouter(
        tokens,
        authorize,
        scope.resolve<NotificationStore>(services.notificationStore),
      ),
    )
    routes.use(
      createPatientRouter(
        tokens,
        authorize,
        scope.resolve<PatientRegistrationStore>(
          services.patientRegistrationStore,
        ),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<ProvisionAccounts>(services.provisionAccounts),
      ),
    )
    routes.use(
      createFileRouter(
        tokens,
        authorize,
        scope.resolve<ManageFiles>(services.manageFiles),
      ),
    )
    routes.use(
      createConsentRouter(
        config,
        tokens,
        authorize,
        authStore,
        scope.resolve<ManageConsent>(services.manageConsent),
        scope.resolve<ManageFiles>(services.manageFiles),
        config.fileAttachmentMaxMb * 1024 * 1024,
      ),
    )
    routes.use(
      createSubjectRequestRouter(
        tokens,
        authorize,
        scope.resolve<ManageSubjectRequests>(services.manageSubjectRequests),
      ),
    )
    const reconciler = new ConsentEvidenceReconciler(
      db,
      scope.resolve<ManageFiles>(services.manageFiles),
      config.fileOrphanReconcileMinutes,
    )
    try {
      const count = await reconciler.runOnce()
      telemetry.jobResult('consent_evidence_reconcile', 'succeeded', count)
    } catch (error) {
      telemetry.jobResult('consent_evidence_reconcile', 'failed', 0)
      throw error
    }
    const timer = setInterval(() => {
      void reconciler.runOnce().then(
        (count) =>
          telemetry.jobResult('consent_evidence_reconcile', 'succeeded', count),
        () => telemetry.jobResult('consent_evidence_reconcile', 'failed', 0),
      )
    }, 15 * 60_000)
    timer.unref()
    const recordingOrphans = new RecordingOrphanReconciler(
      config.fileStoragePath,
      async (storageKey) =>
        !!(await db.fileObject.findFirst({
          where: { category: 'recording', storageKey },
          select: { id: true },
        })),
      config.fileOrphanReconcileMinutes,
    )
    const recordingWorker = config.video.enabled
      ? startRecordingDeletionWorker(
          scope.resolve<ManageRecordingDeletion>(
            teleconsultationServices.deletion,
          ),
          config.recordingPurge.pollSeconds,
          (status, count) =>
            telemetry.jobResult('recording_deletion', status, count),
          config.recordingPurge.enabled
            ? () => recordingOrphans.runOnce()
            : undefined,
        )
      : undefined
    management.start((status, count) =>
      telemetry.jobResult('report_generation', status, count),
    )
    const notificationWorker = startNotificationWorker(
      scope.resolve<DispatchNotifications>(services.dispatcher),
      config.notificationPollSeconds,
      () => telemetry.jobResult('notification_dispatch', 'failed', 0),
    )
    const waitlistWorker = startWaitlistWorker(
      scope.resolve<ProcessWaitlist>(services.processWaitlist),
      config.waitlistPollSeconds,
      (status, count) => telemetry.jobResult('waitlist_process', status, count),
    )
    const reminderWorker = startReminderWorker(
      scope.resolve<ProcessReminders>(services.processReminders),
      config.reminderPollSeconds,
      (status, count) => telemetry.jobResult('reminder_process', status, count),
    )
    return composeApplication(
      config,
      [
        { close: async () => clearInterval(timer) },
        {
          close: async () => {
            await management?.close()
            await recordingWorker?.close()
            await reminderWorker.close()
            await waitlistWorker.close()
            await notificationWorker.close()
            await db.$disconnect()
          },
        },
      ],
      routes,
      telemetry,
      async () => {
        let timeout: ReturnType<typeof setTimeout> | undefined
        try {
          return await Promise.race([
            db.$queryRaw`SELECT 1`.then(() => true),
            new Promise<boolean>((resolve) => {
              timeout = setTimeout(
                () => resolve(false),
                config.opsReadinessTimeoutMs,
              )
            }),
          ])
        } finally {
          if (timeout) clearTimeout(timeout)
        }
      },
      scope.resolve<WsVideoSessionProvider>(teleconsultationServices.transport),
    )
  } catch (error) {
    await management?.close()
    await db.$disconnect()
    throw error
  }
}
