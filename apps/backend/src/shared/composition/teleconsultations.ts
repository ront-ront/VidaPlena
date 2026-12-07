import { randomUUID } from 'node:crypto'
import type { DependencyContainer } from 'tsyringe'
import type {
  FileAccessPolicy,
  FileStorage,
} from '../../application/ports/files'
import type { SecretBox } from '../../application/ports/secret-box'
import type { AuthorizeClinical } from '../../application/use-cases/authorize-clinical'
import type { ManageCareLinks } from '../../application/use-cases/manage-care-links'
import { ManageRecordingConsent } from '../../application/use-cases/manage-recording-consent'
import { ManageRecordingDeletion } from '../../application/use-cases/manage-recording-deletion'
import { ManageRecordings } from '../../application/use-cases/manage-recordings'
import { ManageSessionFiles } from '../../application/use-cases/manage-session-files'
import { ManageTeleconsultConsent } from '../../application/use-cases/manage-teleconsult-consent'
import { ManageVideoSessions } from '../../application/use-cases/manage-video-sessions'
import type { PrismaClient } from '../../generated/prisma/client'
import { LocalRecordingStorage } from '../../infrastructure/files/local-recording-storage'
import { RecordingFilePolicy } from '../../infrastructure/files/recording-file-policy'
import { LocalRecordingSuppression } from '../../infrastructure/files/recording-suppression'
import { SessionFilePolicy } from '../../infrastructure/files/session-file-policy'
import { WebmRecordingInspector } from '../../infrastructure/files/webm-recording-inspector'
import { PrismaAuditWriter } from '../../infrastructure/persistence/prisma/audit-writer'
import type { PrismaClinicalRecordStore } from '../../infrastructure/persistence/prisma/clinical-record-store'
import { PrismaRecordingConsentStore } from '../../infrastructure/persistence/prisma/recording-consent-store'
import { PrismaRecordingDeletionStore } from '../../infrastructure/persistence/prisma/recording-deletion-store'
import { PrismaRecordingStore } from '../../infrastructure/persistence/prisma/recording-store'
import { PrismaSessionFileStore } from '../../infrastructure/persistence/prisma/session-file-store'
import { PrismaTeleconsultConsentStore } from '../../infrastructure/persistence/prisma/teleconsult-consent-store'
import { PrismaVideoSessionStore } from '../../infrastructure/persistence/prisma/video-session-store'
import { CryptoOpaqueTokens } from '../../infrastructure/security/passwords'
import { CoturnCredentials } from '../../infrastructure/video/turn-credentials'
import { WsVideoSessionProvider } from '../../infrastructure/video/ws-video-session-provider'
import type { AppConfig } from '../config/environment'
import { services } from './container'

export const teleconsultationServices = {
  consent: Symbol('teleconsult.consent'),
  video: Symbol('teleconsult.video'),
  transport: Symbol('teleconsult.transport'),
  files: Symbol('teleconsult.files'),
  recordingConsent: Symbol('teleconsult.recordingConsent'),
  recordings: Symbol('teleconsult.recordings'),
  deletion: Symbol('teleconsult.deletion'),
  suppression: Symbol('teleconsult.suppression'),
}
export function registerTeleconsultationServices(
  scope: DependencyContainer,
  config: AppConfig,
  db: PrismaClient,
) {
  const audit = new PrismaAuditWriter(db)
  const transport = new WsVideoSessionProvider(
    config.video,
    config.corsOrigins,
    audit,
  )
  const videoStore = new PrismaVideoSessionStore(
    db,
    {
      internalMinutes: config.internalIdleMinutes,
      patientMinutes: config.patientIdleMinutes,
    },
    {
      maxWait: config.reservationTxMaxWaitMs,
      timeout: config.reservationTxTimeoutMs,
    },
  )
  const video = new ManageVideoSessions(
    videoStore,
    transport,
    new CryptoOpaqueTokens(),
    new CoturnCredentials(config.video.iceUrls, config.video.turnSecret),
    config.video,
    config.patientLegalAdultAgeYears,
    randomUUID,
  )
  transport.bind(video)
  scope.registerInstance(teleconsultationServices.video, video)
  scope.registerInstance(teleconsultationServices.transport, transport)
  const recordingConsentStore = new PrismaRecordingConsentStore(videoStore)
  const files = new ManageSessionFiles(
    new PrismaSessionFileStore(
      db,
      videoStore,
      scope.resolve<PrismaClinicalRecordStore>(services.clinicalRecordStore),
      scope.resolve<SecretBox>(services.secretBox),
    ),
    scope.resolve<AuthorizeClinical>(services.authorizeClinical),
    scope.resolve<ManageCareLinks>(services.manageCareLinks),
    audit,
    {
      enabled: config.video.enabled,
      adultAgeYears: config.patientLegalAdultAgeYears,
      retentionYears: config.clinicalRetentionYears,
      environment: config.environment,
      maxBytes: config.fileAttachmentMaxMb * 1024 * 1024,
      maxFiles: config.fileMaxPerRecord,
    },
    randomUUID,
  )
  const previousPolicy = scope.resolve<FileAccessPolicy>(services.filePolicy)
  scope.registerInstance(
    services.filePolicy,
    new SessionFilePolicy(files, previousPolicy),
  )
  scope.registerInstance(teleconsultationServices.files, files)
  const storage = new LocalRecordingStorage(
    scope.resolve<FileStorage>(services.fileStorage),
  )
  const suppression = new LocalRecordingSuppression(
    config.recordingPurge.suppressionPath,
    config.recordingPurge.backupPath,
    config.recordingPurge.key,
    !['staging', 'production'].includes(config.environment),
  )
  scope.registerInstance(teleconsultationServices.suppression, suppression)
  scope.registerInstance(
    teleconsultationServices.recordingConsent,
    new ManageRecordingConsent(
      recordingConsentStore,
      audit,
      {
        enabled: config.video.enabled,
        adultAgeYears: config.patientLegalAdultAgeYears,
        maxBytes: config.fileRecordingMaxMb * 1024 * 1024,
        maxMinutes: config.fileRecordingMaxMinutes,
        maxFiles: config.fileMaxPerRecord,
        heartbeatSeconds: config.video.heartbeatSeconds,
        captureLeaseSeconds:
          config.recording.captureLeaseHeartbeats *
          config.video.heartbeatSeconds,
        uploadGraceMinutes: config.recording.uploadGraceMinutes,
        durationToleranceSeconds: config.recording.durationToleranceSeconds,
        retrySeconds: config.recordingPurge.retrySeconds,
      },
      suppression,
      transport,
    ),
  )
  scope.registerInstance(
    teleconsultationServices.deletion,
    new ManageRecordingDeletion(
      new PrismaRecordingDeletionStore(db, videoStore),
      suppression,
      storage,
      transport,
      audit,
      {
        ...config.recordingPurge,
        adultAgeYears: config.patientLegalAdultAgeYears,
      },
    ),
  )
  const recordings = new ManageRecordings(
    new PrismaRecordingStore(db, recordingConsentStore),
    new WebmRecordingInspector(storage, {
      maxBytes: config.fileRecordingMaxMb * 1024 * 1024,
      maxMinutes: config.fileRecordingMaxMinutes,
      maxBufferMb: config.recording.containerMaxBufferMb,
      maxElements: config.recording.containerMaxElements,
      maxDepth: config.recording.containerMaxDepth,
    }),
    audit,
    {
      enabled: config.video.enabled,
      maxMinutes: config.fileRecordingMaxMinutes,
      maxPerSession: config.fileMaxPerRecord,
      retentionDays: config.recording.retentionDays,
      durationToleranceSeconds: config.recording.durationToleranceSeconds,
      uploadGraceMinutes: config.recording.uploadGraceMinutes,
      environment: config.environment,
    },
    randomUUID,
    suppression,
  )
  scope.registerInstance(
    services.filePolicy,
    new RecordingFilePolicy(
      recordings,
      scope.resolve<FileAccessPolicy>(services.filePolicy),
    ),
  )
  scope.registerInstance(teleconsultationServices.recordings, recordings)
  scope.register(teleconsultationServices.consent, {
    useFactory: () =>
      new ManageTeleconsultConsent(
        new PrismaTeleconsultConsentStore(db, {
          internalMinutes: config.internalIdleMinutes,
          patientMinutes: config.patientIdleMinutes,
        }),
        new PrismaAuditWriter(db),
        config.patientLegalAdultAgeYears,
      ),
  })
}
