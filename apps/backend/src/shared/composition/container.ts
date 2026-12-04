import type { DocumentPolicies } from '../../application/ports/clinical-documents'
import type { DocumentArtifactWriter } from '../../application/ports/document-artifacts'
import type {
  CanonicalDocuments,
  SignatureProvider,
} from '../../application/ports/signature-provider'
import { AuthorizeClinical } from '../../application/use-cases/authorize-clinical'
import { ExamOrderPolicy } from '../../application/use-cases/exam-order-policy'
import { FindRoomOptions } from '../../application/use-cases/find-room-options'
import { ImportAppointments } from '../../application/use-cases/import-appointments'
import { ManageCareLinks } from '../../application/use-cases/manage-care-links'
import { ManageClinicalAlerts } from '../../application/use-cases/manage-clinical-alerts'
import { ManageClinicalDocuments } from '../../application/use-cases/manage-clinical-documents'
import { ManageClinicalEvolutions } from '../../application/use-cases/manage-clinical-evolutions'
import { ManageDocumentTypes } from '../../application/use-cases/manage-document-types'
import { ManageEmergencyAccess } from '../../application/use-cases/manage-emergency-access'
import { ManageEvolutionDrafts } from '../../application/use-cases/manage-evolution-drafts'
import { ManageExamResults } from '../../application/use-cases/manage-exam-results'
import { ManageImportedHistory } from '../../application/use-cases/manage-imported-history'
import { ManageMedications } from '../../application/use-cases/manage-medications'
import { ManagePatientPublications } from '../../application/use-cases/manage-patient-publications'
import { ManageTerminologies } from '../../application/use-cases/manage-terminologies'
import { PrescriptionPolicy } from '../../application/use-cases/prescription-policy'
import { ReadClinicalRecord } from '../../application/use-cases/read-clinical-record'
import { ReadPendingExamOrders } from '../../application/use-cases/read-pending-exam-orders'
import { TextDocumentPolicy } from '../../application/use-cases/text-document-policy'
import { textDocumentCodes } from '../../application/validation/text-document'
import { JcsCanonicalDocuments } from '../../infrastructure/documents/canonical-documents'
import { ClinicalDocumentPdfRenderer } from '../../infrastructure/documents/clinical-document-pdf-renderer'
import {
  DevSignatureProvider,
  DisabledSignatureProvider,
} from '../../infrastructure/documents/dev-signature-provider'
import { LocalDocumentArtifactWriter } from '../../infrastructure/documents/document-artifact-writer'
import { ClinicalFilePolicy } from '../../infrastructure/files/clinical-file-policy'
import { DocumentFilePolicy } from '../../infrastructure/files/document-file-policy'
import { EvolutionFilePolicy } from '../../infrastructure/files/evolution-file-policy'
import { ExamResultFilePolicy } from '../../infrastructure/files/exam-result-file-policy'
import { PatientPublicationFilePolicy } from '../../infrastructure/files/patient-publication-file-policy'
import { CsvParseAppointmentParser } from '../../infrastructure/imports/appointment-csv-parser'
import { PrismaAppointmentImportStore } from '../../infrastructure/persistence/prisma/appointment-import-store'
import { PrismaCareLinkStore } from '../../infrastructure/persistence/prisma/care-link-store'
import { PrismaClinicalAlertStore } from '../../infrastructure/persistence/prisma/clinical-alert-store'
import { PrismaClinicalDocumentStore } from '../../infrastructure/persistence/prisma/clinical-document-store'
import { PrismaClinicalEvolutionStore } from '../../infrastructure/persistence/prisma/clinical-evolution-store'
import { PrismaClinicalRecordStore } from '../../infrastructure/persistence/prisma/clinical-record-store'
import { PrismaEmergencyAccessStore } from '../../infrastructure/persistence/prisma/emergency-access-store'
import { PrismaEvolutionDraftStore } from '../../infrastructure/persistence/prisma/evolution-draft-store'
import { PrismaExamOrderStore } from '../../infrastructure/persistence/prisma/exam-order-store'
import { PrismaExamResultStore } from '../../infrastructure/persistence/prisma/exam-result-store'
import { PrismaImportedHistoryStore } from '../../infrastructure/persistence/prisma/imported-history-store'
import { PrismaMedicationStore } from '../../infrastructure/persistence/prisma/medication-store'
import { PrismaPatientPublicationStore } from '../../infrastructure/persistence/prisma/patient-publication-store'
import { PrismaTerminologyStore } from '../../infrastructure/persistence/prisma/terminology-store'
import { HmacCommandFingerprint } from '../../infrastructure/security/command-fingerprint'
import 'reflect-metadata'
import { hkdfSync } from 'node:crypto'
import { hashSync } from 'bcryptjs'
import { container, type DependencyContainer } from 'tsyringe'
import type { AccessStore } from '../../application/ports/access-store'
import type { AuditWriter } from '../../application/ports/audit-writer'
import type {
  AccessTokens,
  AuthStore,
} from '../../application/ports/authentication'
import type { AvailabilityStore } from '../../application/ports/availability'
import type { BookingStore } from '../../application/ports/booking'
import type { CatalogStore } from '../../application/ports/catalog'
import type { ConsentStore } from '../../application/ports/consent'
import type {
  FileAccessPolicy,
  FileDownloadTokens,
  FileRepository,
  FileStorage,
  MalwareScanner,
} from '../../application/ports/files'
import type { MaintenanceStore } from '../../application/ports/maintenance'
import type {
  NotificationChannel,
  NotificationStore,
} from '../../application/ports/notifications'
import type { OpaqueTokens, Passwords } from '../../application/ports/passwords'
import type { PatientRegistrationStore } from '../../application/ports/patient-registration'
import type { ProvisioningStore } from '../../application/ports/provisioning-store'
import type { RecoveryStore } from '../../application/ports/recovery'
import type { ReservationStore } from '../../application/ports/reservations'
import type { RoomStore } from '../../application/ports/rooms'
import type { ScheduleStore } from '../../application/ports/schedule'
import type { SecretBox } from '../../application/ports/secret-box'
import type { SubjectRequestStore } from '../../application/ports/subject-requests'
import type { WaitlistStore } from '../../application/ports/waitlist'
import { AcceptWaitlistOffer } from '../../application/use-cases/accept-waitlist-offer'
import { AdministerAccess } from '../../application/use-cases/administer-access'
import { Authenticate } from '../../application/use-cases/authenticate'
import { Authorize } from '../../application/use-cases/authorize'
import { BookAppointment } from '../../application/use-cases/book-appointment'
import { CancelAppointment } from '../../application/use-cases/cancel-appointment'
import { DispatchNotifications } from '../../application/use-cases/dispatch-notifications'
import { FindAvailability } from '../../application/use-cases/find-availability'
import { ImportPatients } from '../../application/use-cases/import-patients'
import { ListMyAppointments } from '../../application/use-cases/list-my-appointments'
import { ManageAbsences } from '../../application/use-cases/manage-absences'
import { ManageArrivals } from '../../application/use-cases/manage-arrivals'
import { ManageCatalog } from '../../application/use-cases/manage-catalog'
import { ManageConsent } from '../../application/use-cases/manage-consent'
import { ManageFiles } from '../../application/use-cases/manage-files'
import { ManageMaintenance } from '../../application/use-cases/manage-maintenance'
import { ManageRooms } from '../../application/use-cases/manage-rooms'
import { ManageSchedule } from '../../application/use-cases/manage-schedule'
import { ManageSubjectRequests } from '../../application/use-cases/manage-subject-requests'
import { ManageWaitlist } from '../../application/use-cases/manage-waitlist'
import { PreparePatientRegistration } from '../../application/use-cases/prepare-patient-registration'
import { ProcessReminders } from '../../application/use-cases/process-reminders'
import { ProcessWaitlist } from '../../application/use-cases/process-waitlist'
import { ProvisionAccounts } from '../../application/use-cases/provision-accounts'
import { RecoverAccess } from '../../application/use-cases/recover-access'
import { RescheduleAppointment } from '../../application/use-cases/reschedule-appointment'
import { RespondAttendance } from '../../application/use-cases/respond-attendance'
import type { PrismaClient } from '../../generated/prisma/client'
import { ConsentEvidenceFilePolicy } from '../../infrastructure/files/consent-evidence-policy'
import {
  DevMalwareScanner,
  UnavailableMalwareScanner,
} from '../../infrastructure/files/dev-malware-scanner'
import { LocalEncryptedFileStorage } from '../../infrastructure/files/local-encrypted-file-storage'
import { CsvParsePatientParser } from '../../infrastructure/imports/patient-csv-parser'
import {
  DevEmailSender,
  EmailNotificationChannel,
  PortalNotificationChannel,
} from '../../infrastructure/notifications/channels'
import { PrismaAbsenceStore } from '../../infrastructure/persistence/prisma/absence-store'
import { PrismaAccessStore } from '../../infrastructure/persistence/prisma/access-store'
import { PrismaAuditWriter } from '../../infrastructure/persistence/prisma/audit-writer'
import { PrismaAuthStore } from '../../infrastructure/persistence/prisma/auth-store'
import { PrismaAvailabilityStore } from '../../infrastructure/persistence/prisma/availability-store'
import { PrismaBookingStore } from '../../infrastructure/persistence/prisma/booking-store'
import { PrismaCatalogStore } from '../../infrastructure/persistence/prisma/catalog-store'
import { PrismaConsentStore } from '../../infrastructure/persistence/prisma/consent-store'
import { PrismaFileRepository } from '../../infrastructure/persistence/prisma/file-repository'
import { PrismaMaintenanceStore } from '../../infrastructure/persistence/prisma/maintenance-store'
import {
  consentAwareNotificationCheck,
  PrismaNotificationStore,
} from '../../infrastructure/persistence/prisma/notification-store'
import { PrismaOperationalStore } from '../../infrastructure/persistence/prisma/operational-store'
import { PrismaPatientImportStore } from '../../infrastructure/persistence/prisma/patient-import-store'
import { PrismaPatientRegistrationStore } from '../../infrastructure/persistence/prisma/patient-registration-store'
import { PrismaProvisioningStore } from '../../infrastructure/persistence/prisma/provisioning-store'
import { PrismaRecoveryStore } from '../../infrastructure/persistence/prisma/recovery-store'
import { PrismaReminderStore } from '../../infrastructure/persistence/prisma/reminder-store'
import { PrismaReservationStore } from '../../infrastructure/persistence/prisma/reservation-store'
import { PrismaRoomStore } from '../../infrastructure/persistence/prisma/room-store'
import { PrismaScheduleStore } from '../../infrastructure/persistence/prisma/schedule-store'
import { PrismaSubjectRequestStore } from '../../infrastructure/persistence/prisma/subject-request-store'
import { PrismaWaitlistStore } from '../../infrastructure/persistence/prisma/waitlist-store'
import { JwtAccessTokens } from '../../infrastructure/security/access-tokens'
import { AesSecretBox } from '../../infrastructure/security/aes-secret-box'
import { HmacFileDownloadTokens } from '../../infrastructure/security/file-download-tokens'
import {
  BcryptPasswords,
  CryptoOpaqueTokens,
} from '../../infrastructure/security/passwords'
import { AuthenticatorTotp } from '../../infrastructure/security/totp'
import type { AppConfig } from '../config/environment'

/** Tokens are owned by the composition root. The domain and ports never import TSyringe. */
export const services = {
  patientPublicationStore: Symbol('patientPublicationStore'),
  managePatientPublications: Symbol('managePatientPublications'),
  examResultStore: Symbol('examResultStore'),
  manageExamResults: Symbol('manageExamResults'),
  manageCareLinks: Symbol('manageCareLinks'),
  careLinkStore: Symbol('careLinkStore'),
  clinicalRecordStore: Symbol('clinicalRecordStore'),
  importedHistoryStore: Symbol('importedHistoryStore'),
  terminologyStore: Symbol('terminologyStore'),
  evolutionDraftStore: Symbol('evolutionDraftStore'),
  clinicalEvolutionStore: Symbol('clinicalEvolutionStore'),
  manageClinicalEvolutions: Symbol('manageClinicalEvolutions'),
  clinicalAlertStore: Symbol('clinicalAlertStore'),
  manageClinicalAlerts: Symbol('manageClinicalAlerts'),
  signatureProvider: Symbol('signatureProvider'),
  canonicalDocuments: Symbol('canonicalDocuments'),
  documentArtifactWriter: Symbol('documentArtifactWriter'),
  documentPolicies: Symbol('documentPolicies'),
  medicationStore: Symbol('medicationStore'),
  manageMedications: Symbol('manageMedications'),
  clinicalDocumentStore: Symbol('clinicalDocumentStore'),
  manageDocumentTypes: Symbol('manageDocumentTypes'),
  manageClinicalDocuments: Symbol('manageClinicalDocuments'),
  examOrderStore: Symbol('examOrderStore'),
  readPendingExamOrders: Symbol('readPendingExamOrders'),
  manageEvolutionDrafts: Symbol('manageEvolutionDrafts'),
  manageTerminologies: Symbol('manageTerminologies'),
  manageImportedHistory: Symbol('manageImportedHistory'),
  readClinicalRecord: Symbol('readClinicalRecord'),
  emergencyAccessStore: Symbol('emergencyAccessStore'),
  manageEmergencyAccess: Symbol('manageEmergencyAccess'),
  authorizeClinical: Symbol('authorizeClinical'),
  config: Symbol('config'),
  database: Symbol('database'),
  audit: Symbol('audit'),
  accessStore: Symbol('accessStore'),
  authorize: Symbol('authorize'),
  administerAccess: Symbol('administerAccess'),
  notificationStore: Symbol('notificationStore'),
  dispatcher: Symbol('dispatcher'),
  provisioningStore: Symbol('provisioningStore'),
  provisionAccounts: Symbol('provisionAccounts'),
  passwords: Symbol('passwords'),
  opaqueTokens: Symbol('opaqueTokens'),
  secretBox: Symbol('secretBox'),
  authStore: Symbol('authStore'),
  accessTokens: Symbol('accessTokens'),
  authenticate: Symbol('authenticate'),
  recoveryStore: Symbol('recoveryStore'),
  recoverAccess: Symbol('recoverAccess'),
  patientRegistrationStore: Symbol('patientRegistrationStore'),
  preparePatientRegistration: Symbol('preparePatientRegistration'),
  fileStorage: Symbol('fileStorage'),
  malwareScanner: Symbol('malwareScanner'),
  fileRepository: Symbol('fileRepository'),
  filePolicy: Symbol('filePolicy'),
  fileTokens: Symbol('fileTokens'),
  manageFiles: Symbol('manageFiles'),
  consentStore: Symbol('consentStore'),
  manageConsent: Symbol('manageConsent'),
  subjectRequestStore: Symbol('subjectRequestStore'),
  manageSubjectRequests: Symbol('manageSubjectRequests'),
  maintenanceStore: Symbol('maintenanceStore'),
  manageMaintenance: Symbol('manageMaintenance'),
  catalogStore: Symbol('catalogStore'),
  manageCatalog: Symbol('manageCatalog'),
  roomStore: Symbol('roomStore'),
  manageRooms: Symbol('manageRooms'),
  scheduleStore: Symbol('scheduleStore'),
  manageSchedule: Symbol('manageSchedule'),
  availabilityStore: Symbol('availabilityStore'),
  findAvailability: Symbol('findAvailability'),
  reservationStore: Symbol('reservationStore'),
  bookingStore: Symbol('bookingStore'),
  bookAppointment: Symbol('bookAppointment'),
  roomOptions: Symbol('roomOptions'),
  cancelAppointment: Symbol('cancelAppointment'),
  rescheduleAppointment: Symbol('rescheduleAppointment'),
  listMyAppointments: Symbol('listMyAppointments'),
  waitlistStore: Symbol('waitlistStore'),
  processReminders: Symbol('processReminders'),
  respondAttendance: Symbol('respondAttendance'),
  manageArrivals: Symbol('manageArrivals'),
  manageAbsences: Symbol('manageAbsences'),
  importPatients: Symbol('importPatients'),
  importAppointments: Symbol('importAppointments'),
  manageWaitlist: Symbol('manageWaitlist'),
  acceptWaitlistOffer: Symbol('acceptWaitlistOffer'),
  processWaitlist: Symbol('processWaitlist'),
} as const

export function createServiceContainer(
  config: AppConfig,
  database: PrismaClient,
): DependencyContainer {
  const scoped = container.createChildContainer()
  scoped.register<PrismaCareLinkStore>(services.careLinkStore, {
    useFactory: (scope) =>
      new PrismaCareLinkStore(
        scope.resolve<PrismaClient>(services.database),
        config.careLinkPolicy,
        {
          internalMinutes: config.internalIdleMinutes,
          patientMinutes: config.patientIdleMinutes,
        },
        new AesSecretBox(config.encryptionKey, 'care-link'),
      ),
  })
  scoped.register<ManageCareLinks>(services.manageCareLinks, {
    useFactory: (scope) =>
      new ManageCareLinks(
        scope.resolve<PrismaCareLinkStore>(services.careLinkStore),
        scope.resolve<AuditWriter>(services.audit),
        config.careLinkPolicy,
      ),
  })
  scoped.register<PrismaEmergencyAccessStore>(services.emergencyAccessStore, {
    useFactory: (scope) =>
      new PrismaEmergencyAccessStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaCareLinkStore>(services.careLinkStore),
        new AesSecretBox(config.encryptionKey, 'emergency-access'),
      ),
  })
  scoped.register<ManageEmergencyAccess>(services.manageEmergencyAccess, {
    useFactory: (scope) =>
      new ManageEmergencyAccess(
        scope.resolve<PrismaEmergencyAccessStore>(
          services.emergencyAccessStore,
        ),
        scope.resolve<AuditWriter>(services.audit),
        config.emergencyAccessDurationMinutes,
      ),
  })
  scoped.register<AuthorizeClinical>(services.authorizeClinical, {
    useFactory: (scope) =>
      new AuthorizeClinical(
        scope.resolve<PrismaEmergencyAccessStore>(
          services.emergencyAccessStore,
        ),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<PrismaClinicalRecordStore>(services.clinicalRecordStore, {
    useFactory: (scope) =>
      new PrismaClinicalRecordStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaEmergencyAccessStore>(
          services.emergencyAccessStore,
        ),
        new AesSecretBox(config.encryptionKey, 'clinical-record'),
        config.careLinkPolicy,
      ),
  })
  scoped.register<PrismaClinicalAlertStore>(services.clinicalAlertStore, {
    useFactory: (scope) =>
      new PrismaClinicalAlertStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
        new AesSecretBox(config.encryptionKey, 'clinical-record'),
      ),
  })
  scoped.register<ManageClinicalAlerts>(services.manageClinicalAlerts, {
    useFactory: (scope) =>
      new ManageClinicalAlerts(
        scope.resolve<PrismaClinicalAlertStore>(services.clinicalAlertStore),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<SignatureProvider>(services.signatureProvider, {
    useFactory: () =>
      config.signatureProvider === 'dev'
        ? new DevSignatureProvider(config.environment)
        : new DisabledSignatureProvider(),
  })
  scoped.register<CanonicalDocuments>(services.canonicalDocuments, {
    useFactory: () => new JcsCanonicalDocuments(),
  })
  scoped.register<DocumentPolicies>(services.documentPolicies, {
    useFactory: (scope) => {
      const prescription = new PrescriptionPolicy(
        scope.resolve<ManageMedications>(services.manageMedications),
        scope.resolve<CanonicalDocuments>(services.canonicalDocuments),
      )
      const exams = new ExamOrderPolicy(
        scope.resolve<ManageTerminologies>(services.manageTerminologies),
        scope.resolve<CanonicalDocuments>(services.canonicalDocuments),
      )
      const textDocuments = new TextDocumentPolicy()
      return {
        get: (code) =>
          code === 'prescription'
            ? prescription
            : code === 'exam_order'
              ? exams
              : textDocumentCodes.some((c) => c === code)
                ? textDocuments
                : null,
      }
    },
  })
  scoped.register<DocumentArtifactWriter>(services.documentArtifactWriter, {
    useFactory: (scope) =>
      new LocalDocumentArtifactWriter(
        new ClinicalDocumentPdfRenderer(config.frontendOrigin),
        scope.resolve<FileStorage>(services.fileStorage),
        scope.resolve<MalwareScanner>(services.malwareScanner),
        scope.resolve<FileRepository>(services.fileRepository),
        config.fileAttachmentMaxMb * 1024 * 1024,
        config.fileMaxPerRecord,
      ),
  })
  scoped.register<PrismaMedicationStore>(services.medicationStore, {
    useFactory: (scope) =>
      new PrismaMedicationStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaCareLinkStore>(services.careLinkStore),
      ),
  })
  scoped.register<ManageMedications>(services.manageMedications, {
    useFactory: (scope) =>
      new ManageMedications(
        scope.resolve<PrismaMedicationStore>(services.medicationStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<CanonicalDocuments>(services.canonicalDocuments),
        config.environment,
      ),
  })
  scoped.register<PrismaClinicalDocumentStore>(services.clinicalDocumentStore, {
    useFactory: (scope) =>
      new PrismaClinicalDocumentStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
        new AesSecretBox(config.encryptionKey, 'clinical-document'),
        scope.resolve<PrismaMedicationStore>(services.medicationStore),
        scope.resolve<PrismaTerminologyStore>(services.terminologyStore),
      ),
  })
  scoped.register<PrismaExamOrderStore>(services.examOrderStore, {
    useFactory: (scope) =>
      new PrismaExamOrderStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaClinicalDocumentStore>(
          services.clinicalDocumentStore,
        ),
      ),
  })
  scoped.register<ReadPendingExamOrders>(services.readPendingExamOrders, {
    useFactory: (scope) =>
      new ReadPendingExamOrders(
        scope.resolve<PrismaExamOrderStore>(services.examOrderStore),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<AuditWriter>(services.audit),
        config.examPendingResultAlertDays,
      ),
  })
  scoped.register<PrismaExamResultStore>(services.examResultStore, {
    useFactory: (scope) =>
      new PrismaExamResultStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
        config.environment,
      ),
  })
  scoped.register<ManageExamResults>(services.manageExamResults, {
    useFactory: (scope) =>
      new ManageExamResults(
        scope.resolve<PrismaExamResultStore>(services.examResultStore),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<AuditWriter>(services.audit),
        config.clinicalRetentionYears,
      ),
  })
  scoped.register<ManageDocumentTypes>(services.manageDocumentTypes, {
    useFactory: (scope) =>
      new ManageDocumentTypes(
        scope.resolve<PrismaClinicalDocumentStore>(
          services.clinicalDocumentStore,
        ),
        scope.resolve<SignatureProvider>(services.signatureProvider),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<ManageClinicalDocuments>(services.manageClinicalDocuments, {
    useFactory: (scope) =>
      new ManageClinicalDocuments(
        scope.resolve<PrismaClinicalDocumentStore>(
          services.clinicalDocumentStore,
        ),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<SignatureProvider>(services.signatureProvider),
        scope.resolve<CanonicalDocuments>(services.canonicalDocuments),
        scope.resolve<OpaqueTokens>(services.opaqueTokens),
        scope.resolve<DocumentPolicies>(services.documentPolicies),
        scope.resolve<DocumentArtifactWriter>(services.documentArtifactWriter),
        undefined,
        config.clinicalRetentionYears,
      ),
  })
  scoped.register<ReadClinicalRecord>(services.readClinicalRecord, {
    useFactory: (scope) =>
      new ReadClinicalRecord(
        scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<PrismaPatientPublicationStore>(
    services.patientPublicationStore,
    {
      useFactory: (scope) =>
        new PrismaPatientPublicationStore(
          scope.resolve<PrismaClient>(services.database),
          scope.resolve<PrismaClinicalDocumentStore>(
            services.clinicalDocumentStore,
          ),
          scope.resolve<PrismaClinicalEvolutionStore>(
            services.clinicalEvolutionStore,
          ),
          scope.resolve<PrismaExamResultStore>(services.examResultStore),
          new AesSecretBox(config.encryptionKey, 'patient-publication'),
        ),
    },
  )
  scoped.register<ManagePatientPublications>(
    services.managePatientPublications,
    {
      useFactory: (scope) =>
        new ManagePatientPublications(
          scope.resolve<PrismaPatientPublicationStore>(
            services.patientPublicationStore,
          ),
          scope.resolve<ManageCareLinks>(services.manageCareLinks),
          scope.resolve<ManageClinicalDocuments>(
            services.manageClinicalDocuments,
          ),
          scope.resolve<AuditWriter>(services.audit),
        ),
    },
  )
  scoped.register<PrismaImportedHistoryStore>(services.importedHistoryStore, {
    useFactory: (scope) =>
      new PrismaImportedHistoryStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
        new AesSecretBox(config.encryptionKey, 'imported-history'),
        config.environment,
      ),
  })
  scoped.register<ManageImportedHistory>(services.manageImportedHistory, {
    useFactory: (scope) =>
      new ManageImportedHistory(
        scope.resolve<PrismaImportedHistoryStore>(
          services.importedHistoryStore,
        ),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<AuditWriter>(services.audit),
        config.clinicTimeZone,
      ),
  })
  scoped.register<PrismaTerminologyStore>(services.terminologyStore, {
    useFactory: (scope) =>
      new PrismaTerminologyStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaCareLinkStore>(services.careLinkStore),
      ),
  })
  scoped.register<ManageTerminologies>(services.manageTerminologies, {
    useFactory: (scope) =>
      new ManageTerminologies(
        scope.resolve<PrismaTerminologyStore>(services.terminologyStore),
        scope.resolve<AuditWriter>(services.audit),
        config.environment,
      ),
  })
  scoped.register<PrismaEvolutionDraftStore>(services.evolutionDraftStore, {
    useFactory: (scope) =>
      new PrismaEvolutionDraftStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
        scope.resolve<PrismaTerminologyStore>(services.terminologyStore),
        new AesSecretBox(config.encryptionKey, 'clinical-evolution'),
      ),
  })
  scoped.register<ManageEvolutionDrafts>(services.manageEvolutionDrafts, {
    useFactory: (scope) =>
      new ManageEvolutionDrafts(
        scope.resolve<PrismaEvolutionDraftStore>(services.evolutionDraftStore),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<ManageTerminologies>(services.manageTerminologies),
        new HmacCommandFingerprint(config.encryptionKey),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<PrismaClinicalEvolutionStore>(
    services.clinicalEvolutionStore,
    {
      useFactory: (scope) =>
        new PrismaClinicalEvolutionStore(
          scope.resolve<PrismaClient>(services.database),
          scope.resolve<PrismaEvolutionDraftStore>(
            services.evolutionDraftStore,
          ),
          new AesSecretBox(config.encryptionKey, 'evolution-addendum'),
          config.careLinkPolicy,
        ),
    },
  )
  scoped.register<ManageClinicalEvolutions>(services.manageClinicalEvolutions, {
    useFactory: (scope) =>
      new ManageClinicalEvolutions(
        scope.resolve<PrismaClinicalEvolutionStore>(
          services.clinicalEvolutionStore,
        ),
        scope.resolve<ManageEvolutionDrafts>(services.manageEvolutionDrafts),
        scope.resolve<ManageCareLinks>(services.manageCareLinks),
        scope.resolve<AuthorizeClinical>(services.authorizeClinical),
        scope.resolve<AuditWriter>(services.audit),
        config.evolutionRequiredFields,
        config.clinicalRetentionYears,
      ),
  })
  scoped.register<ImportAppointments>(services.importAppointments, {
    useFactory: (scope) =>
      new ImportAppointments(
        new PrismaAppointmentImportStore(
          scope.resolve<PrismaClient>(services.database),
          new AesSecretBox(config.encryptionKey, 'import'),
          {
            timeoutMs: config.importTransactionTimeoutMs,
            maxWaitMs: config.reservationTxMaxWaitMs,
            retryAttempts: config.reservationTxRetryAttempts,
            internalMinutes: config.internalIdleMinutes,
            patientMinutes: config.patientIdleMinutes,
            reminderScheduleHours: config.reminderScheduleHoursBefore,
            careLinks: config.careLinkPolicy,
          },
        ),
        new CsvParseAppointmentParser(),
        scope.resolve<AuditWriter>(services.audit),
        {
          maxRows: config.importMaxRows,
          maxBytes: config.importMaxFileMb * 1024 * 1024,
          ttlMinutes: config.importPreviewTtlMinutes,
          cutoffDate: config.migrationCutoffDate,
          timeZone: config.clinicTimeZone,
        },
      ),
  })
  scoped.register<ImportPatients>(services.importPatients, {
    useFactory: (scope) =>
      new ImportPatients(
        new PrismaPatientImportStore(
          scope.resolve<PrismaClient>(services.database),
          new AesSecretBox(config.encryptionKey, 'import'),
          {
            timeoutMs: config.importTransactionTimeoutMs,
            maxWaitMs: config.reservationTxMaxWaitMs,
            internalMinutes: config.internalIdleMinutes,
            patientMinutes: config.patientIdleMinutes,
          },
        ),
        new CsvParsePatientParser(),
        scope.resolve<AuditWriter>(services.audit),
        {
          maxRows: config.importMaxRows,
          maxBytes: config.importMaxFileMb * 1024 * 1024,
          ttlMinutes: config.importPreviewTtlMinutes,
          cutoffDate: config.migrationCutoffDate,
          timeZone: config.clinicTimeZone,
        },
      ),
  })
  scoped.register<ManageAbsences>(services.manageAbsences, {
    useFactory: (scope) =>
      new ManageAbsences(
        new PrismaAbsenceStore(
          scope.resolve<PrismaClient>(services.database),
          {
            timeoutMs: config.reservationTxTimeoutMs,
            maxWaitMs: config.reservationTxMaxWaitMs,
            retryAttempts: config.reservationTxRetryAttempts,
            internalMinutes: config.internalIdleMinutes,
            patientMinutes: config.patientIdleMinutes,
            reminderScheduleHours: config.reminderScheduleHoursBefore,
            careLinks: config.careLinkPolicy,
          },
          new AesSecretBox(config.encryptionKey, 'absence'),
        ),
        scope.resolve<AuditWriter>(services.audit),
        {
          timeZone: config.clinicTimeZone,
          afterMinutes: config.appointmentNoshowAfterMinutes,
        },
      ),
  })
  scoped.register<ManageArrivals>(services.manageArrivals, {
    useFactory: (scope) =>
      new ManageArrivals(
        new PrismaOperationalStore(
          scope.resolve<PrismaClient>(services.database),
          {
            timeoutMs: config.reservationTxTimeoutMs,
            maxWaitMs: config.reservationTxMaxWaitMs,
            retryAttempts: config.reservationTxRetryAttempts,
            internalMinutes: config.internalIdleMinutes,
            patientMinutes: config.patientIdleMinutes,
            reminderScheduleHours: config.reminderScheduleHoursBefore,
            careLinks: config.careLinkPolicy,
          },
          config.appointmentNoshowAfterMinutes,
        ),
        scope.resolve<AuditWriter>(services.audit),
        {
          timeZone: config.clinicTimeZone,
          lateToleranceMinutes: config.appointmentLateToleranceMinutes,
        },
      ),
  })
  scoped.register<ProcessReminders>(services.processReminders, {
    useFactory: (scope) =>
      new ProcessReminders(
        new PrismaReminderStore(
          scope.resolve<PrismaClient>(services.database),
          scope.resolve<SecretBox>(services.secretBox),
          {
            hoursBefore: config.reminderScheduleHoursBefore,
            timeZone: config.clinicTimeZone,
            onsiteAddress: config.clinicOnsiteAddress,
          },
        ),
        config.reminderWorkerBatchSize,
      ),
  })
  scoped.register<RespondAttendance>(services.respondAttendance, {
    useFactory: (scope) =>
      new RespondAttendance(
        scope.resolve<BookingStore>(services.bookingStore),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<WaitlistStore>(services.waitlistStore, {
    useFactory: (scope) => {
      const config = scope.resolve<AppConfig>(services.config)
      return new PrismaWaitlistStore(
        scope.resolve<PrismaClient>(services.database),
        {
          timeoutMs: config.reservationTxTimeoutMs,
          maxWaitMs: config.reservationTxMaxWaitMs,
          retryAttempts: config.reservationTxRetryAttempts,
          internalMinutes: config.internalIdleMinutes,
          patientMinutes: config.patientIdleMinutes,
          reminderScheduleHours: config.reminderScheduleHoursBefore,
          careLinks: config.careLinkPolicy,
        },
      )
    },
  })
  scoped.register<ManageWaitlist>(services.manageWaitlist, {
    useFactory: (scope) => {
      const config = scope.resolve<AppConfig>(services.config)
      return new ManageWaitlist(
        scope.resolve<WaitlistStore>(services.waitlistStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<FindAvailability>(services.findAvailability),
        config.clinicTimeZone,
        config.waitlistMaxWindowDays,
        config.availabilityMaxWindowDays,
      )
    },
  })
  scoped.register<AcceptWaitlistOffer>(services.acceptWaitlistOffer, {
    useFactory: (scope) =>
      new AcceptWaitlistOffer(
        scope.resolve<WaitlistStore>(services.waitlistStore),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<ProcessWaitlist>(services.processWaitlist, {
    useFactory: (scope) => {
      const config = scope.resolve<AppConfig>(services.config)
      return new ProcessWaitlist(
        scope.resolve<WaitlistStore>(services.waitlistStore),
        config.clinicTimeZone,
        config.waitlistOfferTtlMinutes,
        config.waitlistWorkerBatchSize,
      )
    },
  })
  scoped.register<AppConfig>(services.config, { useValue: config })
  scoped.register<PrismaClient>(services.database, { useValue: database })
  scoped.register<BookingStore>(services.bookingStore, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new PrismaBookingStore(
        scope.resolve<PrismaClient>(services.database),
        {
          timeoutMs: options.reservationTxTimeoutMs,
          maxWaitMs: options.reservationTxMaxWaitMs,
          retryAttempts: options.reservationTxRetryAttempts,
          internalMinutes: options.internalIdleMinutes,
          patientMinutes: options.patientIdleMinutes,
          reminderScheduleHours: options.reminderScheduleHoursBefore,
          careLinks: options.careLinkPolicy,
        },
      )
    },
  })
  scoped.register<FindRoomOptions>(services.roomOptions, {
    useFactory: (scope) =>
      new FindRoomOptions(
        scope.resolve<BookingStore>(services.bookingStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<AppConfig>(services.config).clinicTimeZone,
      ),
  })
  scoped.register<BookAppointment>(services.bookAppointment, {
    useFactory: (scope) =>
      new BookAppointment(
        scope.resolve<BookingStore>(services.bookingStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<FindAvailability>(services.findAvailability),
      ),
  })
  scoped.register<RescheduleAppointment>(services.rescheduleAppointment, {
    useFactory: (scope) =>
      new RescheduleAppointment(
        scope.resolve<BookingStore>(services.bookingStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<FindAvailability>(services.findAvailability),
      ),
  })
  scoped.register<CancelAppointment>(services.cancelAppointment, {
    useFactory: (scope) =>
      new CancelAppointment(
        scope.resolve<BookingStore>(services.bookingStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<FindAvailability>(services.findAvailability),
      ),
  })
  scoped.register<ListMyAppointments>(services.listMyAppointments, {
    useFactory: (scope) =>
      new ListMyAppointments(
        scope.resolve<BookingStore>(services.bookingStore),
        scope.resolve<AppConfig>(services.config).clinicTimeZone,
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<ReservationStore>(services.reservationStore, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new PrismaReservationStore(
        scope.resolve<PrismaClient>(services.database),
        {
          timeoutMs: options.reservationTxTimeoutMs,
          maxWaitMs: options.reservationTxMaxWaitMs,
          retryAttempts: options.reservationTxRetryAttempts,
        },
      )
    },
  })
  scoped.register<AvailabilityStore>(services.availabilityStore, {
    useFactory: (scope) =>
      new PrismaAvailabilityStore(
        scope.resolve<PrismaClient>(services.database),
      ),
  })
  scoped.register<FindAvailability>(services.findAvailability, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new FindAvailability(
        scope.resolve<AvailabilityStore>(services.availabilityStore),
        options.clinicTimeZone,
        options.availabilityMaxWindowDays,
        options.availabilityLookaheadDays,
      )
    },
  })
  scoped.register<ScheduleStore>(services.scheduleStore, {
    useFactory: (scope) =>
      new PrismaScheduleStore(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<ManageSchedule>(services.manageSchedule, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new ManageSchedule(
        scope.resolve<ScheduleStore>(services.scheduleStore),
        options.clinicTimeZone,
        options.scheduleMaxWindowDays,
      )
    },
  })
  scoped.register<RoomStore>(services.roomStore, {
    useFactory: (scope) =>
      new PrismaRoomStore(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<ManageRooms>(services.manageRooms, {
    useFactory: (scope) =>
      new ManageRooms(scope.resolve<RoomStore>(services.roomStore)),
  })
  scoped.register<CatalogStore>(services.catalogStore, {
    useFactory: (scope) =>
      new PrismaCatalogStore(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<ManageCatalog>(services.manageCatalog, {
    useFactory: (scope) =>
      new ManageCatalog(
        scope.resolve<CatalogStore>(services.catalogStore),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<AuditWriter>(services.audit, {
    useFactory: (scope) =>
      new PrismaAuditWriter(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<AccessStore>(services.accessStore, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new PrismaAccessStore(
        scope.resolve<PrismaClient>(services.database),
        {
          internalMinutes: options.internalIdleMinutes,
          patientMinutes: options.patientIdleMinutes,
        },
      )
    },
  })
  scoped.register<Authorize>(services.authorize, {
    useFactory: (scope) =>
      new Authorize(
        scope.resolve<AccessStore>(services.accessStore),
        scope.resolve<AuditWriter>(services.audit),
      ),
  })
  scoped.register<AdministerAccess>(services.administerAccess, {
    useFactory: (scope) =>
      new AdministerAccess(scope.resolve<AccessStore>(services.accessStore)),
  })
  scoped.register<NotificationStore>(services.notificationStore, {
    useFactory: (scope) =>
      new PrismaNotificationStore(
        scope.resolve<PrismaClient>(services.database),
        consentAwareNotificationCheck,
        scope.resolve<SecretBox>(services.secretBox),
      ),
  })
  scoped.register<SecretBox>(services.secretBox, {
    useFactory: (scope) =>
      new AesSecretBox(
        scope.resolve<AppConfig>(services.config).encryptionKey,
        'notification',
      ),
  })
  scoped.register<DispatchNotifications>(services.dispatcher, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      const channels: NotificationChannel[] = [new PortalNotificationChannel()]
      if (options.emailSender === 'dev')
        channels.push(
          new EmailNotificationChannel(
            new DevEmailSender(
              options.emailMailboxPath,
              options.environment,
              options.frontendOrigin,
            ),
          ),
        )
      return new DispatchNotifications(
        scope.resolve<NotificationStore>(services.notificationStore),
        channels,
        scope.resolve<SecretBox>(services.secretBox),
        {
          retrySeconds: options.notificationRetrySeconds,
          maxAttempts: options.notificationMaxAttempts,
        },
      )
    },
  })
  scoped.register<ProvisioningStore>(services.provisioningStore, {
    useFactory: (scope) =>
      new PrismaProvisioningStore(
        scope.resolve<PrismaClient>(services.database),
      ),
  })
  scoped.register<Passwords>(services.passwords, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new BcryptPasswords(
        options.passwordMinLength,
        options.passwordCommonListEnabled,
        options.bcryptRounds,
      )
    },
  })
  scoped.register<OpaqueTokens>(services.opaqueTokens, {
    useFactory: () => new CryptoOpaqueTokens(),
  })
  scoped.register<ProvisionAccounts>(services.provisionAccounts, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new ProvisionAccounts(
        scope.resolve<ProvisioningStore>(services.provisioningStore),
        scope.resolve<Passwords>(services.passwords),
        scope.resolve<OpaqueTokens>(services.opaqueTokens),
        scope.resolve<SecretBox>(services.secretBox),
        options.inviteLinkHours,
        options.accountInactivityReviewDays,
      )
    },
  })
  scoped.register<AuthStore>(services.authStore, {
    useFactory: (scope) =>
      new PrismaAuthStore(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<AccessTokens>(services.accessTokens, {
    useFactory: (scope) =>
      new JwtAccessTokens(scope.resolve<AppConfig>(services.config).jwtSecret),
  })
  scoped.register<Authenticate>(services.authenticate, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new Authenticate(
        scope.resolve<AuthStore>(services.authStore),
        scope.resolve<Passwords>(services.passwords),
        scope.resolve<OpaqueTokens>(services.opaqueTokens),
        scope.resolve<AccessTokens>(services.accessTokens),
        new AuthenticatorTotp(),
        new AesSecretBox(options.encryptionKey, 'mfa'),
        {
          accessMinutes: options.accessTokenMinutes,
          refreshDays: options.refreshTokenDays,
          internalIdleMinutes: options.internalIdleMinutes,
          patientIdleMinutes: options.patientIdleMinutes,
          failedLimit: options.failedLoginLimit,
          lockMinutes: options.lockMinutes,
          challengeMinutes: options.mfaChallengeMinutes,
        },
        hashSync('senha-ficticia-do-sistema', options.bcryptRounds),
      )
    },
  })
  scoped.register<RecoveryStore>(services.recoveryStore, {
    useFactory: (scope) =>
      new PrismaRecoveryStore(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<RecoverAccess>(services.recoverAccess, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new RecoverAccess(
        scope.resolve<RecoveryStore>(services.recoveryStore),
        scope.resolve<AuthStore>(services.authStore),
        scope.resolve<AuditWriter>(services.audit),
        scope.resolve<Passwords>(services.passwords),
        scope.resolve<OpaqueTokens>(services.opaqueTokens),
        scope.resolve<SecretBox>(services.secretBox),
        {
          resetMinutes: options.resetLinkMinutes,
          verifyHours: options.emailVerifyLinkHours,
          requestsPerHour: options.resetRequestsPerHour,
          historyCount: options.passwordHistoryCount,
        },
      )
    },
  })
  scoped.register<PatientRegistrationStore>(services.patientRegistrationStore, {
    useFactory: (scope) =>
      new PrismaPatientRegistrationStore(
        scope.resolve<PrismaClient>(services.database),
        scope.resolve<SecretBox>(services.secretBox),
      ),
  })
  scoped.register<PreparePatientRegistration>(
    services.preparePatientRegistration,
    {
      useFactory: (scope) =>
        new PreparePatientRegistration(
          scope.resolve<PatientRegistrationStore>(
            services.patientRegistrationStore,
          ),
          scope.resolve<AppConfig>(services.config).patientLegalAdultAgeYears,
        ),
    },
  )
  scoped.register<FileStorage>(services.fileStorage, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new LocalEncryptedFileStorage(
        options.fileStoragePath,
        options.encryptionKey,
      )
    },
  })
  scoped.register<MalwareScanner>(services.malwareScanner, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return options.malwareScanner === 'dev'
        ? new DevMalwareScanner(options.environment)
        : new UnavailableMalwareScanner()
    },
  })
  scoped.register<FileRepository>(services.fileRepository, {
    useFactory: (scope) =>
      new PrismaFileRepository(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<FileAccessPolicy>(services.filePolicy, {
    useFactory: (scope) =>
      new PatientPublicationFilePolicy(
        scope.resolve<ManagePatientPublications>(
          services.managePatientPublications,
        ),
        new ExamResultFilePolicy(
          scope.resolve<ManageExamResults>(services.manageExamResults),
          new DocumentFilePolicy(
            scope.resolve<ManageClinicalDocuments>(
              services.manageClinicalDocuments,
            ),
            new EvolutionFilePolicy(
              scope.resolve<ManageClinicalEvolutions>(
                services.manageClinicalEvolutions,
              ),
              new ClinicalFilePolicy(
                scope.resolve<PrismaClient>(services.database),
                scope.resolve<PrismaClinicalRecordStore>(
                  services.clinicalRecordStore,
                ),
                scope.resolve<AuthorizeClinical>(services.authorizeClinical),
                scope.resolve<AuditWriter>(services.audit),
                new ConsentEvidenceFilePolicy(
                  scope.resolve<PrismaClient>(services.database),
                  config.environment,
                ),
                config.environment,
              ),
              config.environment,
            ),
            config.environment,
          ),
          config.environment,
        ),
        config.environment,
      ),
  })
  scoped.register<FileDownloadTokens>(services.fileTokens, {
    useFactory: (scope) => {
      const key = hkdfSync(
        'sha256',
        scope.resolve<AppConfig>(services.config).encryptionKey,
        Buffer.from('VidaPlena'),
        Buffer.from('file-download-token-v1'),
        32,
      )
      return new HmacFileDownloadTokens(Buffer.from(key))
    },
  })
  scoped.register<ManageFiles>(services.manageFiles, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new ManageFiles(
        scope.resolve<FileStorage>(services.fileStorage),
        scope.resolve<MalwareScanner>(services.malwareScanner),
        scope.resolve<FileRepository>(services.fileRepository),
        scope.resolve<FileAccessPolicy>(services.filePolicy),
        scope.resolve<FileDownloadTokens>(services.fileTokens),
        {
          attachmentMaxMb: options.fileAttachmentMaxMb,
          resultMaxMb: options.fileResultMaxMb,
          resultFormats: options.fileResultFormats,
          recordingMaxMb: options.fileRecordingMaxMb,
          maxPerRecord: options.fileMaxPerRecord,
          signedUrlTtlSeconds: options.fileSignedUrlTtlSeconds,
        },
      )
    },
  })
  scoped.register<ConsentStore>(services.consentStore, {
    useFactory: (scope) =>
      new PrismaConsentStore(scope.resolve<PrismaClient>(services.database)),
  })
  scoped.register<ManageConsent>(services.manageConsent, {
    useFactory: (scope) =>
      new ManageConsent(
        scope.resolve<ConsentStore>(services.consentStore),
        scope.resolve<PatientRegistrationStore>(
          services.patientRegistrationStore,
        ),
        scope.resolve<PreparePatientRegistration>(
          services.preparePatientRegistration,
        ),
        scope.resolve<Passwords>(services.passwords),
        scope.resolve<OpaqueTokens>(services.opaqueTokens),
        scope.resolve<AppConfig>(services.config).inviteLinkHours,
      ),
  })
  scoped.register<SubjectRequestStore>(services.subjectRequestStore, {
    useFactory: (scope) =>
      new PrismaSubjectRequestStore(
        scope.resolve<PrismaClient>(services.database),
        new AesSecretBox(
          scope.resolve<AppConfig>(services.config).encryptionKey,
          'subject-export',
        ),
      ),
  })
  scoped.register<ManageSubjectRequests>(services.manageSubjectRequests, {
    useFactory: (scope) =>
      new ManageSubjectRequests(
        scope.resolve<SubjectRequestStore>(services.subjectRequestStore),
        scope.resolve<AppConfig>(services.config).subjectRequestDays,
      ),
  })
  scoped.register<MaintenanceStore>(services.maintenanceStore, {
    useFactory: (scope) =>
      new PrismaMaintenanceStore(
        scope.resolve<PrismaClient>(services.database),
      ),
  })
  scoped.register<ManageMaintenance>(services.manageMaintenance, {
    useFactory: (scope) => {
      const options = scope.resolve<AppConfig>(services.config)
      return new ManageMaintenance(
        scope.resolve<MaintenanceStore>(services.maintenanceStore),
        options.opsMaintenanceMaxHoursMonth,
        options.opsMaintenanceNoticeHours,
      )
    },
  })
  return scoped
}
