import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { PDFDocument } from 'pdf-lib'
import request from 'supertest'
import { makePerformancePlan } from '../../ops/performance/plan'
import { assertEmptyFixture } from '../../ops/performance/safety'
import { generatePerformanceFixture } from '../../ops/performance/seed'
import { LocalEncryptedFileStorage } from '../../src/infrastructure/files/local-encrypted-file-storage'
import { JwtAccessTokens } from '../../src/infrastructure/security/access-tokens'
import { composeBackendApplication } from '../../src/shared/composition/root'
import { loadConfig } from '../../src/shared/config/environment'
import { createM1Database } from '../support/m1-database'

const baseDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
async function fixture() {
  const ctx = await createM1Database()
  const root = join(dirname(ctx.config.fileStoragePath), 'performance')
  const config = loadConfig({
    APP_ENV: 'test',
    DATABASE_URL: ctx.config.databaseUrl,
    CORS_ORIGINS: 'http://localhost:3000',
    JWT_SECRET: ctx.config.jwtSecret,
    FILE_ENCRYPTION_KEY: ctx.config.encryptionKey.toString('base64'),
    FILE_STORAGE_PATH: join(root, 'files'),
    EMAIL_MAILBOX_PATH: join(root, 'mail'),
    VIDEO_ENABLED: 'false',
    OPS_LOG_LEVEL: 'error',
    NOTIFICATION_POLL_SECONDS: '3600',
    REMINDER_POLL_SECONDS: '3600',
    WAITLIST_POLL_SECONDS: '3600',
    REPORT_WORKER_POLL_SECONDS: '3600',
  })
  return { ...ctx, config, root }
}
async function authorization(
  f: Awaited<ReturnType<typeof fixture>>,
  userId: string,
) {
  const session = await f.db.session.create({
    data: {
      userId,
      refreshTokenHash: randomUUID(),
      expiresAt: new Date(Date.now() + 3600000),
      mfaVerifiedAt: new Date(),
    },
  })
  return `Bearer ${await new JwtAccessTokens(f.config.jwtSecret).issue({ userId, sessionId: session.id }, new Date(Date.now() + 900000))}`
}
test('BE-051: seed real reproduz contagens/IDs/hash, PDFs1MiB e prontuário autorizado', async () => {
  let previous: string | undefined
  for (let run = 0; run < 2; run++) {
    const f = await fixture()
    let runtime:
      | Awaited<ReturnType<typeof composeBackendApplication>>
      | undefined
    try {
      const plan = makePerformancePlan({ profile: 'smoke', baseDate })
      const manifest = await generatePerformanceFixture(
        f.db,
        f.config,
        f.root,
        plan,
      )
      assert.equal(manifest.reference, false)
      assert.deepEqual(manifest.counts, {
        patients: plan.patients,
        professionals: plan.professionals,
        historical: plan.historical,
        future: plan.future,
        evolutions: plan.historical,
        attachments: plan.attachments,
        bytes: plan.attachments * plan.attachmentBytes,
      })
      const actual = JSON.stringify({
        fingerprint: manifest.fingerprint,
        counts: manifest.counts,
        patients: await f.db.patientProfile.findMany({
          select: { id: true },
          orderBy: { id: 'asc' },
        }),
        evolutions: await f.db.clinicalEvolution.findMany({
          select: { id: true, contentHash: true },
          orderBy: { id: 'asc' },
        }),
        links: await f.db.careLink.findMany({
          select: { id: true, sourceAppointmentId: true },
          orderBy: { id: 'asc' },
        }),
      })
      if (previous) assert.equal(actual, previous)
      previous = actual
      const file = await f.db.fileObject.findFirstOrThrow()
      const storage = new LocalEncryptedFileStorage(
        f.config.fileStoragePath,
        f.config.encryptionKey,
      )
      const stream = await storage.read(
        'attachment',
        file.storageKey,
        file.sha256,
      )
      const chunks: Buffer[] = []
      for await (const chunk of stream) chunks.push(chunk)
      const bytes = Buffer.concat(chunks)
      assert.equal(bytes.length, plan.attachmentBytes)
      assert.equal((await PDFDocument.load(bytes)).getPageCount(), 1)
      await assert.rejects(
        generatePerformanceFixture(f.db, f.config, f.root, plan),
        /diretório.*vazio/i,
      )
      const token = await authorization(
        f,
        manifest.actors.professionalUserIds[0],
      )
      runtime = await composeBackendApplication(f.config)
      const access = JSON.parse(
        await readFile(join(f.root, 'fixture-access.json'), 'utf8'),
      ) as {
        accounts: Array<{ purpose: string; email: string; password: string }>
      }
      const account = access.accounts.find(
        (item) => item.purpose === 'professional',
      )
      assert.ok(account)
      const login = await request(runtime.app)
        .post('/v1/auth/login')
        .set('Origin', 'http://localhost:3000')
        .send({ identifier: account.email, password: account.password })
        .expect(202)
      assert.equal(login.body.status, 'mfa_required')
      assert.equal(login.body.enrollmentRequired, true)
      await request(runtime.app)
        .get(`/v1/clinical/records/${manifest.subjects.heavyPatientId}`)
        .set('Authorization', token)
        .expect(200)
      const firstEvolution = await f.db.clinicalEvolution.findFirstOrThrow({
        where: {
          encounter: {
            record: { patientId: manifest.subjects.heavyPatientId },
          },
        },
      })
      await request(runtime.app)
        .get(`/v1/clinical/evolutions/${firstEvolution.id}`)
        .set('Authorization', token)
        .expect(200)
      assert.equal(
        await f.db.clinicalEvolution.count({
          where: {
            encounter: {
              record: { patientId: manifest.subjects.heavyPatientId },
            },
          },
        }),
        plan.heavy,
      )
    } finally {
      await runtime?.close()
      await f.close()
    }
  }
})
test('BE-051: referência sem espaço e banco/diretório existentes são recusados antes de gravar', async () => {
  const f = await fixture()
  try {
    const full = makePerformancePlan({ profile: 'reference-base', baseDate })
    // This machine has insufficient disk; do not allocate the full dataset just to prove rejection.
    const huge = { ...full, estimatedFileBytes: Number.MAX_SAFE_INTEGER }
    await assert.rejects(
      assertEmptyFixture(f.db, f.config, f.root, huge),
      /Espaço insuficiente/,
    )
    assert.equal(await f.db.user.count(), 0)
    await f.account('admin')
    await assert.rejects(
      assertEmptyFixture(
        f.db,
        f.config,
        f.root,
        makePerformancePlan({ profile: 'smoke', baseDate }),
      ),
      /banco.*vazio/i,
    )
  } finally {
    await f.close()
  }
})
