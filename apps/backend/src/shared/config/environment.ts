import { hkdfSync } from 'node:crypto'
import { resolve, sep } from 'node:path'
import { z } from 'zod'
import { evolutionTextFields } from '../../application/ports/evolution-drafts'
import { civilDate } from '../../domain/rules/patient-identity'

export class ConfigurationError extends Error {
  constructor(readonly fields: string[]) {
    super(`Configuração inválida: ${fields.join(', ')}. Confira o ambiente.`)
    this.name = 'ConfigurationError'
  }
}

const requiredText = z.string().trim().min(1)
const provider = z.enum(['dev', 'disabled'])
const origin = requiredText
  .pipe(z.url({ protocol: /^https?$/ }))
  .refine(
    (value) => URL.canParse(value) && new URL(value).origin === value,
    'Informe apenas a origem, sem caminho, credenciais ou query.',
  )
const integer = (fallback: number, minimum: number, maximum: number) =>
  requiredText
    .transform((value) => Number(value))
    .pipe(z.number().int().min(minimum).max(maximum))
    .default(fallback)

export const environmentSchema = z
  .object({
    APP_ENV: z
      .enum(['development', 'test', 'staging', 'production'])
      .default('development'),
    ENVIRONMENT_ID: requiredText.optional(),
    DATA_REGION_COUNTRY: requiredText.optional(),
    HOST: requiredText.default('127.0.0.1'),
    PORT: integer(3333, 1, 65535),
    CLINIC_TIME_ZONE: requiredText
      .refine((value) => {
        try {
          new Intl.DateTimeFormat('pt-BR', { timeZone: value })
          return value.includes('/') || value === 'UTC'
        } catch {
          return false
        }
      })
      .default('America/Fortaleza'),
    VIDEO_ENABLED: z.enum(['true', 'false']).optional(),
    VIDEO_TICKET_TTL_SECONDS: integer(60, 5, 300),
    VIDEO_SESSION_TTL_MINUTES: integer(120, 1, 720),
    VIDEO_PRETEST_MAX_AGE_SECONDS: integer(600, 10, 3600),
    VIDEO_MIN_UPLOAD_MBPS: integer(2, 2, 100000),
    VIDEO_MIN_DOWNLOAD_MBPS: integer(2, 2, 100000),
    VIDEO_RECONNECT_SECONDS: integer(60, 60, 600),
    VIDEO_HEARTBEAT_SECONDS: integer(10, 1, 30),
    VIDEO_REVALIDATE_INTERVAL_MS: integer(1000, 100, 10000),
    VIDEO_SIGNAL_MAX_BYTES: integer(65536, 1024, 262144),
    VIDEO_SIGNAL_MESSAGES_PER_SECOND: integer(30, 1, 1000),
    VIDEO_SIGNAL_MAX_BUFFERED_BYTES: integer(262144, 65536, 1048576),
    VIDEO_PROBE_BYTES: integer(1048576, 65536, 4194304),
    VIDEO_PROBE_REQUESTS_PER_MINUTE: integer(12, 2, 120),
    VIDEO_TURN_CREDENTIAL_TTL_SECONDS: integer(7200, 60, 86400),
    VIDEO_ICE_URLS: requiredText
      .transform((value): unknown => {
        try {
          return JSON.parse(value)
        } catch {
          return null
        }
      })
      .pipe(
        z
          .array(
            z
              .string()
              .max(300)
              .regex(
                /^(?:stun|stuns|turn|turns):(?:[a-zA-Z0-9.-]+|\[[0-9A-Fa-f:]+\])(?::[0-9]{1,5})?(?:\?transport=(?:udp|tcp))?$/,
              ),
          )
          .max(16),
      )
      .default([]),
    VIDEO_TURN_SECRET: requiredText
      .refine((value) => Buffer.byteLength(value) >= 32)
      .optional(),
    SCHEDULE_MAX_WINDOW_DAYS: integer(93, 1, 366),
    MANAGEMENT_INDICATORS_ENABLED: z.enum(['true', 'false']).optional(),
    REPORT_AGGREGATION_MIN_SUBJECTS: integer(5, 2, 100000),
    REPORT_MAX_WINDOW_DAYS: integer(366, 1, 366),
    MANAGEMENT_REPORTS_ENABLED: z.enum(['true', 'false']).optional(),
    REPORT_SYNC_MAX_ROWS: integer(5000, 1, 100000),
    REPORT_SYNC_TIMEOUT_SECONDS: integer(10, 1, 120),
    REPORT_PREVIEW_MAX_ROWS: integer(20, 1, 100),
    REPORT_HISTORY_PAGE_SIZE: integer(20, 1, 100),
    REPORT_FILE_MAX_MB: integer(50, 1, 1024),
    REPORT_FILE_RETENTION_HOURS: integer(24, 1, 720),
    REPORT_WORKER_POLL_SECONDS: integer(5, 1, 3600),
    REPORT_WORKER_LEASE_SECONDS: integer(180, 10, 3600),
    REPORT_GENERATION_TIMEOUT_SECONDS: integer(120, 1, 1800),
    REPORT_RETRY_SECONDS: integer(30, 1, 3600),
    REPORT_MAX_ATTEMPTS: integer(3, 1, 10),
    REPORT_FETCH_BATCH_ROWS: integer(200, 1, 1000),
    AUDIT_PAGE_SIZE: integer(50, 1, 100),
    AUDIT_CURSOR_TTL_MINUTES: integer(30, 1, 1440),
    REPORT_CONNECTION_LIMIT: integer(2, 1, 10),
    REPORT_FILE_STORAGE_PATH: requiredText.optional(),
    AVAILABILITY_MAX_WINDOW_DAYS: integer(31, 1, 93),
    AVAILABILITY_LOOKAHEAD_DAYS: integer(30, 0, 93),
    RESERVATION_TX_TIMEOUT_MS: integer(10000, 1000, 60000),
    RESERVATION_TX_MAX_WAIT_MS: integer(5000, 100, 30000),
    RESERVATION_TX_RETRY_ATTEMPTS: integer(3, 1, 10),
    WAITLIST_OFFER_TTL_MINUTES: integer(30, 1, 1440),
    WAITLIST_MAX_WINDOW_DAYS: integer(93, 1, 366),
    WAITLIST_POLL_SECONDS: integer(5, 1, 3600),
    WAITLIST_WORKER_BATCH_SIZE: integer(10, 1, 100),
    REMINDER_SCHEDULE_HOURS_BEFORE: requiredText
      .transform((value): unknown => {
        try {
          return JSON.parse(value)
        } catch {
          return null
        }
      })
      .pipe(
        z
          .array(z.number().positive().max(8760))
          .min(1)
          .max(2)
          .refine((values) => new Set(values).size === values.length),
      )
      .default([24, 2]),
    REMINDER_POLL_SECONDS: integer(5, 1, 3600),
    REMINDER_WORKER_BATCH_SIZE: integer(50, 1, 100),
    APPOINTMENT_LATE_TOLERANCE_MINUTES: integer(15, 0, 1440),
    APPOINTMENT_NOSHOW_AFTER_MINUTES: integer(30, 0, 10080),
    EMERGENCY_ACCESS_DURATION_MINUTES: integer(60, 1, 1440),
    ACCESS_LINK_PRE_HOURS: integer(24, 0, 8760),
    ACCESS_LINK_POST_DAYS: integer(30, 1, 3650),
    ACCESS_LINK_NOSHOW_DAYS: integer(1, 1, 365),
    ACCESS_SHARED_CASE_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    IMPORT_MAX_FILE_MB: integer(5, 1, 100),
    IMPORT_MAX_ROWS: integer(500, 1, 10000),
    IMPORT_PREVIEW_TTL_MINUTES: integer(60, 1, 10080),
    IMPORT_TRANSACTION_TIMEOUT_MS: integer(30000, 1000, 120000),
    MIGRATION_CUTOFF_DATE: z
      .string()
      .refine((value) => !!civilDate(value))
      .optional(),
    CLINIC_ONSITE_ADDRESS: requiredText
      .max(500)
      .default('Endereço a confirmar com a recepção'),
    AUTH_PASSWORD_MIN_LENGTH: integer(10, 1, 72),
    AUTH_PASSWORD_COMMON_LIST_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    AUTH_BCRYPT_ROUNDS: integer(12, 10, 16),
    AUTH_ACCESS_TOKEN_MINUTES: integer(15, 1, 1440),
    AUTH_REFRESH_TOKEN_DAYS: integer(7, 1, 90),
    AUTH_INTERNAL_IDLE_MINUTES: integer(30, 1, 1440),
    AUTH_PATIENT_IDLE_MINUTES: integer(60, 1, 1440),
    AUTH_FAILED_LOGIN_LIMIT: integer(5, 1, 100),
    AUTH_LOCK_MINUTES: integer(15, 1, 1440),
    AUTH_MFA_METHOD: z.literal('TOTP').default('TOTP'),
    AUTH_MFA_CHALLENGE_MINUTES: integer(5, 1, 30),
    AUTH_REQUESTS_PER_MINUTE: integer(30, 1, 1000),
    AUTH_RESET_LINK_MINUTES: integer(30, 1, 1440),
    AUTH_EMAIL_VERIFY_LINK_HOURS: integer(48, 1, 720),
    AUTH_RESET_REQUESTS_PER_HOUR: integer(3, 1, 100),
    AUTH_PASSWORD_HISTORY_COUNT: integer(5, 1, 20),
    PATIENT_LEGAL_ADULT_AGE_YEARS: integer(18, 16, 21),
    AUTH_INVITE_LINK_HOURS: integer(48, 1, 720),
    ACCOUNT_INACTIVITY_REVIEW_DAYS: integer(90, 1, 3650),
    DATABASE_URL: requiredText.pipe(z.url({ protocol: /^postgres(?:ql)?$/ })),
    CORS_ORIGINS: requiredText
      .transform((value) => value.split(',').map((item) => item.trim()))
      .pipe(z.array(origin).min(1)),
    JWT_SECRET: requiredText.refine(
      (value) => Buffer.byteLength(value) >= 32,
      'Segredo insuficiente.',
    ),
    FILE_ENCRYPTION_KEY: requiredText
      .pipe(z.base64())
      .refine((value) => {
        const key = Buffer.from(value, 'base64')
        return key.length === 32 && key.toString('base64') === value
      }, 'Informe chave base64 canônica de 32 bytes.')
      .transform((value) => Buffer.from(value, 'base64')),
    EXAM_PENDING_RESULT_ALERT_DAYS: integer(7, 1, 36500),
    DOCUMENT_VERIFY_REQUESTS_PER_MINUTE: integer(30, 1, 1000),
    SIGNATURE_PROVIDER: provider.default('dev'),
    MALWARE_SCANNER: provider.default('dev'),
    EMAIL_SENDER: provider.optional(),
    EMAIL_MAILBOX_PATH: requiredText.default('var/mailbox'),
    FRONTEND_ORIGIN: origin.optional(),
    SHUTDOWN_TIMEOUT_MS: integer(10000, 1, 120000),
    CLINICAL_RETENTION_YEARS: integer(20, 20, 1000),
    EVOLUTION_REQUIRED_FIELDS: requiredText
      .transform((value): unknown => {
        try {
          return JSON.parse(value)
        } catch {
          return null
        }
      })
      .pipe(
        z
          .array(z.enum(evolutionTextFields))
          .min(1)
          .max(5)
          .refine((fields) => new Set(fields).size === fields.length),
      )
      .default(['complaint', 'conduct']),
    AUDIT_RETENTION_YEARS: integer(5, 5, Number.MAX_SAFE_INTEGER),
    NOTIFICATION_RETRY_SECONDS: integer(60, 1, 86400),
    NOTIFICATION_MAX_ATTEMPTS: integer(3, 1, 100),
    NOTIFICATION_POLL_SECONDS: integer(5, 1, 3600),
    FILE_STORAGE_PATH: requiredText.default('var/files'),
    FILE_ATTACHMENT_MAX_MB: integer(10, 1, 1024),
    FILE_RESULT_MAX_MB: integer(20, 1, 1024),
    FILE_RESULT_FORMATS: requiredText
      .transform((value) =>
        value.split(',').map((item) => item.trim().toLowerCase()),
      )
      .pipe(
        z.array(z.enum(['application/pdf', 'image/jpeg', 'image/png'])).min(1),
      )
      .transform((values) => [...new Set(values)])
      .default(['application/pdf', 'image/jpeg', 'image/png']),
    FILE_RECORDING_MAX_MB: integer(500, 1, 2048),
    FILE_RECORDING_MAX_MINUTES: integer(60, 1, 720),
    RECORDING_PURGE_ENABLED: z.enum(['true', 'false']).optional(),
    RECORDING_DELETE_AFTER_REVOCATION_DAYS: integer(7, 1, 365),
    BACKUP_REVOKED_CONTENT_ROTATION_DAYS: integer(30, 1, 365),
    RECORDING_PURGE_POLL_SECONDS: integer(30, 1, 3600),
    RECORDING_PURGE_LEASE_SECONDS: integer(300, 30, 3600),
    RECORDING_PURGE_RETRY_SECONDS: integer(60, 1, 3600),
    RECORDING_SUPPRESSION_PATH: requiredText.optional(),
    BACKUP_FILE_REPO_PATH: requiredText.optional(),
    BACKUP_FILE_KEY: z
      .base64()
      .refine((value) => {
        const key = Buffer.from(value, 'base64')
        return key.length === 32 && key.toString('base64') === value
      })
      .optional(),
    RECORDING_RETENTION_DAYS: integer(30, 1, 3650),
    RECORDING_CONTAINER_MAX_BUFFER_MB: integer(8, 1, 64),
    RECORDING_CONTAINER_MAX_ELEMENTS: integer(2000000, 1000, 10000000),
    RECORDING_CONTAINER_MAX_DEPTH: integer(32, 4, 128),
    RECORDING_DURATION_TOLERANCE_SECONDS: integer(2, 0, 30),
    RECORDING_UPLOAD_GRACE_MINUTES: integer(10, 1, 120),
    RECORDING_CAPTURE_LEASE_HEARTBEATS: integer(2, 2, 6),
    FILE_MAX_PER_RECORD: integer(10, 1, 100),
    FILE_SIGNED_URL_TTL_SECONDS: integer(120, 1, 3600),
    FILE_ORPHAN_RECONCILE_MINUTES: integer(60, 5, 10080),
    PRIVACY_SUBJECT_REQUEST_DAYS: integer(15, 1, 365),
    OPS_SLOW_REQUEST_MS: integer(2000, 100, 120000),
    OPS_READINESS_TIMEOUT_MS: integer(2000, 100, 30000),
    OPS_ALERTS_ENABLED: z
      .enum(['true', 'false'])
      .default('true')
      .transform((value) => value === 'true'),
    OPS_LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    OPS_MAINTENANCE_MAX_HOURS_MONTH: integer(2, 1, 24),
    OPS_MAINTENANCE_NOTICE_HOURS: integer(48, 1, 720),
  })
  .superRefine((env, ctx) => {
    const reject = (field: string) =>
      ctx.addIssue({
        code: 'custom',
        path: [field],
        message: 'Configuração incompatível com o ambiente.',
      })
    const deployed = env.APP_ENV === 'staging' || env.APP_ENV === 'production'
    if (deployed && env.MANAGEMENT_REPORTS_ENABLED === 'true')
      reject('MANAGEMENT_REPORTS_ENABLED')
    if (
      env.REPORT_GENERATION_TIMEOUT_SECONDS >= env.REPORT_WORKER_LEASE_SECONDS
    )
      reject('REPORT_WORKER_LEASE_SECONDS')
    if (env.REPORT_SYNC_TIMEOUT_SECONDS >= env.REPORT_WORKER_LEASE_SECONDS)
      reject('REPORT_SYNC_TIMEOUT_SECONDS')
    if (
      env.FILE_ORPHAN_RECONCILE_MINUTES * 60 <=
      env.REPORT_GENERATION_TIMEOUT_SECONDS
    )
      reject('FILE_ORPHAN_RECONCILE_MINUTES')
    if (deployed && env.MANAGEMENT_INDICATORS_ENABLED === 'true')
      reject('MANAGEMENT_INDICATORS_ENABLED')
    const videoEnabled = env.VIDEO_ENABLED
      ? env.VIDEO_ENABLED === 'true'
      : !deployed
    const hasTurn = env.VIDEO_ICE_URLS.some((url) => /^turns?:/.test(url))
    if (deployed && videoEnabled) {
      for (const field of [
        'BACKUP_FILE_KEY',
        'BACKUP_FILE_REPO_PATH',
        'RECORDING_SUPPRESSION_PATH',
      ] as const)
        if (!env[field]) reject(field)
    }
    if (deployed && env.RECORDING_PURGE_ENABLED === 'true')
      reject('RECORDING_PURGE_ENABLED')
    if (
      env.BACKUP_FILE_KEY &&
      Buffer.from(env.BACKUP_FILE_KEY, 'base64').equals(env.FILE_ENCRYPTION_KEY)
    )
      reject('BACKUP_FILE_KEY')
    const directories = [
      env.FILE_STORAGE_PATH,
      env.REPORT_FILE_STORAGE_PATH ?? `${env.FILE_STORAGE_PATH}.reports`,
      env.RECORDING_SUPPRESSION_PATH ?? `${env.FILE_STORAGE_PATH}.suppression`,
      env.BACKUP_FILE_REPO_PATH ?? `${env.FILE_STORAGE_PATH}.recording-backups`,
    ].map((p) => resolve(p))
    if (
      directories.some((a, i) =>
        directories.some(
          (b, j) => i !== j && (a === b || a.startsWith(`${b}${sep}`)),
        ),
      )
    )
      reject('RECORDING_SUPPRESSION_PATH')
    if (hasTurn && !env.VIDEO_TURN_SECRET) reject('VIDEO_TURN_SECRET')
    if (videoEnabled && deployed && !hasTurn) reject('VIDEO_ICE_URLS')
    if (
      env.VIDEO_TURN_CREDENTIAL_TTL_SECONDS <
      env.VIDEO_SESSION_TTL_MINUTES * 60
    )
      reject('VIDEO_TURN_CREDENTIAL_TTL_SECONDS')
    if (env.VIDEO_HEARTBEAT_SECONDS * 2 > env.VIDEO_RECONNECT_SECONDS)
      reject('VIDEO_HEARTBEAT_SECONDS')
    if (env.VIDEO_SIGNAL_MAX_BUFFERED_BYTES < env.VIDEO_SIGNAL_MAX_BYTES)
      reject('VIDEO_SIGNAL_MAX_BUFFERED_BYTES')
    if (env.ENVIRONMENT_ID && !env.ENVIRONMENT_ID.startsWith(`${env.APP_ENV}-`))
      reject('ENVIRONMENT_ID')
    if (env.FRONTEND_ORIGIN && !env.CORS_ORIGINS.includes(env.FRONTEND_ORIGIN))
      reject('FRONTEND_ORIGIN')
    if (deployed) {
      if (!env.ENVIRONMENT_ID) reject('ENVIRONMENT_ID')
      if (env.DATA_REGION_COUNTRY !== 'BR') reject('DATA_REGION_COUNTRY')
      if (env.CORS_ORIGINS.some((value) => !value.startsWith('https://')))
        reject('CORS_ORIGINS')
      for (const field of [
        'SIGNATURE_PROVIDER',
        'MALWARE_SCANNER',
        'EMAIL_SENDER',
      ] as const) {
        if (env[field] === 'dev') reject(field)
      }
    }
  })
  .transform((env) => {
    const deployed = env.APP_ENV === 'staging' || env.APP_ENV === 'production'
    return {
      environment: env.APP_ENV,
      environmentId: env.ENVIRONMENT_ID ?? `${env.APP_ENV}-local`,
      host: env.HOST,
      port: env.PORT,
      clinicTimeZone: env.CLINIC_TIME_ZONE,
      video: {
        enabled: env.VIDEO_ENABLED ? env.VIDEO_ENABLED === 'true' : !deployed,
        ticketTtlSeconds: env.VIDEO_TICKET_TTL_SECONDS,
        sessionTtlMinutes: env.VIDEO_SESSION_TTL_MINUTES,
        pretestMaxAgeSeconds: env.VIDEO_PRETEST_MAX_AGE_SECONDS,
        minUploadMbps: env.VIDEO_MIN_UPLOAD_MBPS,
        minDownloadMbps: env.VIDEO_MIN_DOWNLOAD_MBPS,
        reconnectSeconds: env.VIDEO_RECONNECT_SECONDS,
        heartbeatSeconds: env.VIDEO_HEARTBEAT_SECONDS,
        revalidateIntervalMs: env.VIDEO_REVALIDATE_INTERVAL_MS,
        signalMaxBytes: env.VIDEO_SIGNAL_MAX_BYTES,
        signalMessagesPerSecond: env.VIDEO_SIGNAL_MESSAGES_PER_SECOND,
        signalMaxBufferedBytes: env.VIDEO_SIGNAL_MAX_BUFFERED_BYTES,
        probeBytes: env.VIDEO_PROBE_BYTES,
        probeRequestsPerMinute: env.VIDEO_PROBE_REQUESTS_PER_MINUTE,
        turnCredentialTtlSeconds: env.VIDEO_TURN_CREDENTIAL_TTL_SECONDS,
        iceUrls: env.VIDEO_ICE_URLS,
        turnSecret: env.VIDEO_TURN_SECRET ?? null,
      },
      scheduleMaxWindowDays: env.SCHEDULE_MAX_WINDOW_DAYS,
      managementIndicators: {
        enabled: !deployed && env.MANAGEMENT_INDICATORS_ENABLED !== 'false',
        minimum: env.REPORT_AGGREGATION_MIN_SUBJECTS,
        maxWindowDays: env.REPORT_MAX_WINDOW_DAYS,
      },
      auditQueries: {
        pageSize: env.AUDIT_PAGE_SIZE,
        cursorTtlMinutes: env.AUDIT_CURSOR_TTL_MINUTES,
      },
      reports: {
        enabled: !deployed && env.MANAGEMENT_REPORTS_ENABLED !== 'false',
        syncMaxRows: env.REPORT_SYNC_MAX_ROWS,
        syncTimeoutSeconds: env.REPORT_SYNC_TIMEOUT_SECONDS,
        previewMaxRows: env.REPORT_PREVIEW_MAX_ROWS,
        historyPageSize: env.REPORT_HISTORY_PAGE_SIZE,
        maxBytes: env.REPORT_FILE_MAX_MB * 1024 * 1024,
        retentionHours: env.REPORT_FILE_RETENTION_HOURS,
        pollSeconds: env.REPORT_WORKER_POLL_SECONDS,
        leaseSeconds: env.REPORT_WORKER_LEASE_SECONDS,
        generationTimeoutSeconds: env.REPORT_GENERATION_TIMEOUT_SECONDS,
        retrySeconds: env.REPORT_RETRY_SECONDS,
        maxAttempts: env.REPORT_MAX_ATTEMPTS,
        fetchBatchRows: env.REPORT_FETCH_BATCH_ROWS,
        connectionLimit: env.REPORT_CONNECTION_LIMIT,
        storagePath:
          env.REPORT_FILE_STORAGE_PATH ?? `${env.FILE_STORAGE_PATH}.reports`,
      },
      availabilityMaxWindowDays: env.AVAILABILITY_MAX_WINDOW_DAYS,
      availabilityLookaheadDays: env.AVAILABILITY_LOOKAHEAD_DAYS,
      reservationTxTimeoutMs: env.RESERVATION_TX_TIMEOUT_MS,
      reservationTxMaxWaitMs: env.RESERVATION_TX_MAX_WAIT_MS,
      reservationTxRetryAttempts: env.RESERVATION_TX_RETRY_ATTEMPTS,
      waitlistOfferTtlMinutes: env.WAITLIST_OFFER_TTL_MINUTES,
      waitlistMaxWindowDays: env.WAITLIST_MAX_WINDOW_DAYS,
      waitlistPollSeconds: env.WAITLIST_POLL_SECONDS,
      waitlistWorkerBatchSize: env.WAITLIST_WORKER_BATCH_SIZE,
      reminderScheduleHoursBefore: env.REMINDER_SCHEDULE_HOURS_BEFORE,
      reminderPollSeconds: env.REMINDER_POLL_SECONDS,
      reminderWorkerBatchSize: env.REMINDER_WORKER_BATCH_SIZE,
      appointmentLateToleranceMinutes: env.APPOINTMENT_LATE_TOLERANCE_MINUTES,
      appointmentNoshowAfterMinutes: env.APPOINTMENT_NOSHOW_AFTER_MINUTES,
      emergencyAccessDurationMinutes: env.EMERGENCY_ACCESS_DURATION_MINUTES,
      careLinkPolicy: {
        preHours: env.ACCESS_LINK_PRE_HOURS,
        postDays: env.ACCESS_LINK_POST_DAYS,
        noShowDays: env.ACCESS_LINK_NOSHOW_DAYS,
        sharedCaseEnabled: env.ACCESS_SHARED_CASE_ENABLED,
        timeZone: env.CLINIC_TIME_ZONE,
      },
      importMaxFileMb: env.IMPORT_MAX_FILE_MB,
      importMaxRows: env.IMPORT_MAX_ROWS,
      importPreviewTtlMinutes: env.IMPORT_PREVIEW_TTL_MINUTES,
      importTransactionTimeoutMs: env.IMPORT_TRANSACTION_TIMEOUT_MS,
      migrationCutoffDate: env.MIGRATION_CUTOFF_DATE ?? null,
      clinicOnsiteAddress: env.CLINIC_ONSITE_ADDRESS,
      passwordMinLength: env.AUTH_PASSWORD_MIN_LENGTH,
      passwordCommonListEnabled: env.AUTH_PASSWORD_COMMON_LIST_ENABLED,
      bcryptRounds: env.AUTH_BCRYPT_ROUNDS,
      accessTokenMinutes: env.AUTH_ACCESS_TOKEN_MINUTES,
      refreshTokenDays: env.AUTH_REFRESH_TOKEN_DAYS,
      internalIdleMinutes: env.AUTH_INTERNAL_IDLE_MINUTES,
      patientIdleMinutes: env.AUTH_PATIENT_IDLE_MINUTES,
      failedLoginLimit: env.AUTH_FAILED_LOGIN_LIMIT,
      lockMinutes: env.AUTH_LOCK_MINUTES,
      mfaMethod: env.AUTH_MFA_METHOD,
      mfaChallengeMinutes: env.AUTH_MFA_CHALLENGE_MINUTES,
      authRequestsPerMinute: env.AUTH_REQUESTS_PER_MINUTE,
      resetLinkMinutes: env.AUTH_RESET_LINK_MINUTES,
      emailVerifyLinkHours: env.AUTH_EMAIL_VERIFY_LINK_HOURS,
      resetRequestsPerHour: env.AUTH_RESET_REQUESTS_PER_HOUR,
      passwordHistoryCount: env.AUTH_PASSWORD_HISTORY_COUNT,
      patientLegalAdultAgeYears: env.PATIENT_LEGAL_ADULT_AGE_YEARS,
      inviteLinkHours: env.AUTH_INVITE_LINK_HOURS,
      accountInactivityReviewDays: env.ACCOUNT_INACTIVITY_REVIEW_DAYS,
      databaseUrl: env.DATABASE_URL,
      corsOrigins: env.CORS_ORIGINS,
      jwtSecret: env.JWT_SECRET,
      encryptionKey: env.FILE_ENCRYPTION_KEY,
      cookieSecure: deployed,
      cookieSameSite: 'lax' as const,
      examPendingResultAlertDays: env.EXAM_PENDING_RESULT_ALERT_DAYS,
      documentVerifyRequestsPerMinute: env.DOCUMENT_VERIFY_REQUESTS_PER_MINUTE,
      signatureProvider: env.SIGNATURE_PROVIDER,
      malwareScanner: env.MALWARE_SCANNER,
      shutdownTimeoutMs: env.SHUTDOWN_TIMEOUT_MS,
      clinicalRetentionYears: env.CLINICAL_RETENTION_YEARS,
      evolutionRequiredFields: env.EVOLUTION_REQUIRED_FIELDS,
      auditRetentionYears: env.AUDIT_RETENTION_YEARS,
      emailSender:
        env.EMAIL_SENDER ??
        (deployed ? ('disabled' as const) : ('dev' as const)),
      emailMailboxPath: env.EMAIL_MAILBOX_PATH,
      frontendOrigin: env.FRONTEND_ORIGIN ?? env.CORS_ORIGINS[0],
      notificationRetrySeconds: env.NOTIFICATION_RETRY_SECONDS,
      notificationMaxAttempts: env.NOTIFICATION_MAX_ATTEMPTS,
      notificationPollSeconds: env.NOTIFICATION_POLL_SECONDS,
      fileStoragePath: env.FILE_STORAGE_PATH,
      fileAttachmentMaxMb: env.FILE_ATTACHMENT_MAX_MB,
      fileResultMaxMb: env.FILE_RESULT_MAX_MB,
      fileResultFormats: env.FILE_RESULT_FORMATS,
      fileRecordingMaxMb: env.FILE_RECORDING_MAX_MB,
      fileRecordingMaxMinutes: env.FILE_RECORDING_MAX_MINUTES,
      recordingPurge: {
        enabled: !deployed && env.RECORDING_PURGE_ENABLED !== 'false',
        deleteDays: env.RECORDING_DELETE_AFTER_REVOCATION_DAYS,
        backupDays: env.BACKUP_REVOKED_CONTENT_ROTATION_DAYS,
        pollSeconds: env.RECORDING_PURGE_POLL_SECONDS,
        leaseSeconds: env.RECORDING_PURGE_LEASE_SECONDS,
        retrySeconds: env.RECORDING_PURGE_RETRY_SECONDS,
        suppressionPath:
          env.RECORDING_SUPPRESSION_PATH ??
          `${env.FILE_STORAGE_PATH}.suppression`,
        backupPath:
          env.BACKUP_FILE_REPO_PATH ??
          `${env.FILE_STORAGE_PATH}.recording-backups`,
        key: env.BACKUP_FILE_KEY
          ? Buffer.from(env.BACKUP_FILE_KEY, 'base64')
          : Buffer.from(
              hkdfSync(
                'sha256',
                env.FILE_ENCRYPTION_KEY,
                'vidaplena',
                'recording-suppression-dev',
                32,
              ),
            ),
      },
      recording: {
        retentionDays: env.RECORDING_RETENTION_DAYS,
        containerMaxBufferMb: env.RECORDING_CONTAINER_MAX_BUFFER_MB,
        containerMaxElements: env.RECORDING_CONTAINER_MAX_ELEMENTS,
        containerMaxDepth: env.RECORDING_CONTAINER_MAX_DEPTH,
        durationToleranceSeconds: env.RECORDING_DURATION_TOLERANCE_SECONDS,
        uploadGraceMinutes: env.RECORDING_UPLOAD_GRACE_MINUTES,
        captureLeaseHeartbeats: env.RECORDING_CAPTURE_LEASE_HEARTBEATS,
      },
      fileMaxPerRecord: env.FILE_MAX_PER_RECORD,
      fileSignedUrlTtlSeconds: env.FILE_SIGNED_URL_TTL_SECONDS,
      fileOrphanReconcileMinutes: env.FILE_ORPHAN_RECONCILE_MINUTES,
      subjectRequestDays: env.PRIVACY_SUBJECT_REQUEST_DAYS,
      opsSlowRequestMs: env.OPS_SLOW_REQUEST_MS,
      opsReadinessTimeoutMs: env.OPS_READINESS_TIMEOUT_MS,
      opsAlertsEnabled: env.OPS_ALERTS_ENABLED,
      opsLogLevel: env.OPS_LOG_LEVEL,
      opsMaintenanceMaxHoursMonth: env.OPS_MAINTENANCE_MAX_HOURS_MONTH,
      opsMaintenanceNoticeHours: env.OPS_MAINTENANCE_NOTICE_HOURS,
    }
  })

export type AppConfig = z.output<typeof environmentSchema>

export function loadConfig(env: NodeJS.ProcessEnv): AppConfig {
  const parsed = environmentSchema.safeParse(env)
  // ZodError can contain received values: expose only field names, never the error itself.
  if (!parsed.success)
    throw new ConfigurationError([
      ...new Set(
        parsed.error.issues.map((issue) => String(issue.path[0] ?? 'ENV')),
      ),
    ])
  return parsed.data
}
