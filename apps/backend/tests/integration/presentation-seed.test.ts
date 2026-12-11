import assert from 'node:assert/strict'
import test from 'node:test'
import { Secret, TOTP } from 'otpauth'
import request from 'supertest'
import {
  createDemoManifest,
  demoAccounts,
  demoId,
  demoIndicatorPeriod,
} from '../../ops/demo/plan'
import { seedPresentation } from '../../ops/demo/seed'
import { LocalEncryptedFileStorage } from '../../src/infrastructure/files/local-encrypted-file-storage'
import { composeBackendApplication } from '../../src/shared/composition/root'
import { createM1Database } from '../support/m1-database'

test('seed de apresentação preserva o banco e produz jornadas legíveis e idempotentes', {
  skip: !process.env.TEST_DATABASE_URL,
}, async (t) => {
  const f = await createM1Database({
    VIDEO_ENABLED: 'false',
    AUTH_BCRYPT_ROUNDS: '10',
  })
  let runtime: Awaited<ReturnType<typeof composeBackendApplication>> | undefined
  try {
    const manifest = createDemoManifest(f.config.clinicTimeZone)
    await t.test(
      'recusa produção antes de escrever e não cria admin',
      async () => {
        await assert.rejects(
          seedPresentation(
            f.db,
            { ...f.config, environment: 'production' },
            manifest,
          ),
          /somente/,
        )
        await assert.rejects(
          seedPresentation(f.db, f.config, manifest),
          /primeiro o seed do admin/,
        )
        assert.equal(await f.db.user.count(), 0)
        assert.equal(await f.db.auditEvent.count(), 0)
      },
    )
    const admin = await f.account('admin')
    const originalAdmin = await f.db.user.findUniqueOrThrow({
      where: { id: admin.user.id },
    })
    const patient = await f.db.patientProfile.create({
      data: {
        fullName: 'Cadastro preexistente',
        cpf: '52998224725',
        birthDate: new Date('1990-01-01'),
      },
    })
    await t.test(
      'gera agenda, clínica, arquivos e documentos usando regras existentes',
      async () => {
        const result = await seedPresentation(f.db, f.config, manifest)
        assert.equal(result.created, true)
        assert.deepEqual(result.counts, {
          patients: 30,
          professionals: 5,
          appointments: 215,
          evolutions: 121,
          results: 10,
          documents: 5,
        })
        assert.deepEqual(
          await f.db.user.findUniqueOrThrow({ where: { id: admin.user.id } }),
          originalAdmin,
        )
        assert.deepEqual(
          await f.db.patientProfile.findUniqueOrThrow({
            where: { id: patient.id },
          }),
          patient,
        )
        assert.equal(
          await f.db.userRoleAssignment.count({ where: { roleCode: 'admin' } }),
          1,
        )
        assert.equal(
          await f.db.clinicalEvolution.count({
            where: { status: 'finalized' },
          }),
          120,
        )
        assert.equal(await f.db.guardianLink.count(), 1)
        assert.equal(await f.db.evolutionAddendum.count(), 5)
        assert.equal(await f.db.clinicalAlert.count(), 10)
        assert.equal(await f.db.waitlistEntry.count(), 5)
        assert.equal(await f.db.dataSubjectRequest.count(), 3)
        assert.equal(await f.db.teleconsultConsent.count(), 0)
        assert.equal(await f.db.recordingConsentEvent.count(), 0)
        const files = await f.db.fileObject.findMany()
        assert.equal(files.length, 15)
        const storage = new LocalEncryptedFileStorage(
          f.config.fileStoragePath,
          f.config.encryptionKey,
        )
        for (const file of files) {
          const stream = await storage.read(
            file.category as 'result' | 'attachment',
            file.storageKey,
            file.sha256,
          )
          const chunks: Buffer[] = []
          for await (const chunk of stream) chunks.push(Buffer.from(chunk))
          assert.equal(Buffer.concat(chunks).subarray(0, 5).toString(), '%PDF-')
        }
        const conflicts = await f.db.$queryRaw<
          Array<{ count: bigint }>
        >`SELECT count(*) FROM "SlotReservation" a JOIN "SlotReservation" b ON a."id"<b."id" AND a."professionalId"=b."professionalId" AND tstzrange(a."startsAt",a."endsAt",'[)') && tstzrange(b."startsAt",b."endsAt",'[)') WHERE a."state"='confirmed' AND b."state"='confirmed'`
        assert.equal(conflicts[0].count, 0n)
      },
    )
    await t.test(
      'portal, vínculo, evolução e indicadores leem os registros de verdade',
      async () => {
        runtime = await composeBackendApplication(f.config)
        const app = runtime.app
        const login = async (email: string) => {
          const initial = await request(app)
            .post('/v1/auth/login')
            .set('Origin', 'http://localhost:3000')
            .send({ identifier: email, password: manifest.password })
          if (initial.status === 200) return initial.body.accessToken as string
          assert.equal(initial.status, 202)
          const actor = demoAccounts.find((a) => a.email === email)
          assert.ok(actor)
          // A previous authenticated seed operation may have consumed this step.
          // The real verifier permits the normal one-step clock-skew window.
          const last = await f.db.user.findUniqueOrThrow({
            where: { id: actor.id },
            select: { mfaLastUsedStep: true },
          })
          const step = Math.max(
            Math.floor(Date.now() / 30000),
            (last.mfaLastUsedStep ?? 0) + 1,
          )
          const code = new TOTP({
            secret: Secret.fromBase32(manifest.mfa[actor.id]),
            algorithm: 'SHA1',
            digits: 6,
            period: 30,
          }).generate({ timestamp: step * 30000 })
          const verified = await request(app)
            .post('/v1/auth/mfa/verify')
            .set('Origin', 'http://localhost:3000')
            .send({ challengeId: initial.body.challengeId, code })
            .expect(200)
          return verified.body.accessToken as string
        }
        const patientToken = await login(
          'paciente01@presentation.vidaplena.test',
        )
        const history = await request(app)
          .get('/v1/me/clinical-history')
          .query({ patientId: demoId('patient') })
          .set('Authorization', `Bearer ${patientToken}`)
          .expect(200)
        assert.ok(
          history.body.items.some(
            (i: { type: string }) => i.type === 'orientation',
          ),
        )
        assert.ok(
          history.body.items.some(
            (i: { type: string }) => i.type === 'exam_result',
          ),
        )
        const professionalToken = await login(
          'helena@presentation.vidaplena.test',
        )
        const header = await request(app)
          .get(`/v1/clinical/records/${demoId('patient')}`)
          .set('Authorization', `Bearer ${professionalToken}`)
          .expect(200)
        assert.ok(header.body.alerts.length)
        const evolutionId = demoId(`evolution-${demoId('history-3')}`)
        await request(app)
          .get(`/v1/clinical/evolutions/${evolutionId}`)
          .set('Authorization', `Bearer ${professionalToken}`)
          .expect(200)
        const document = await f.db.clinicalDocument.findFirstOrThrow()
        assert.equal(document.status, 'issued_dev')
        const documentToken = await login(
          'paciente06@presentation.vidaplena.test',
        )
        const docs = await request(app)
          .get('/v1/me/clinical-history')
          .query({ patientId: demoId('patient', 5) })
          .set('Authorization', `Bearer ${documentToken}`)
          .expect(200)
        assert.ok(
          docs.body.items.some((i: { type: string }) => i.type === 'document'),
        )
        const managerToken = await login('gestao@presentation.vidaplena.test')
        const indicators = await request(app)
          .get('/v1/management/indicators')
          .query(demoIndicatorPeriod(manifest))
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(200)
        assert.equal(indicators.body.privacy.suppressed, false)
        assert.equal(indicators.body.visitsBySpecialty.length, 3)
        assert.ok(indicators.body.occupancy.value > 0)
        // The small current in-service groups must still be protected.
        const current = await request(app)
          .get('/v1/management/indicators')
          .query({ from: manifest.baseDate, to: manifest.baseDate })
          .set('Authorization', `Bearer ${managerToken}`)
          .expect(200)
        assert.equal(current.body.privacy.suppressed, true)
      },
    )
    await t.test(
      'reexecução não duplica e preserva alterações posteriores',
      async () => {
        const id = demoId('patient-user')
        await f.db.user.update({
          where: { id },
          data: { phone: '85999990000' },
        })
        const before = await f.db.clinicalEvolution.findUniqueOrThrow({
          where: { id: demoId(`evolution-${demoId('history-3')}`) },
        })
        const users = await f.db.user.count()
        const files = await f.db.fileObject.count()
        const result = await seedPresentation(f.db, f.config, manifest)
        assert.equal(result.created, false)
        assert.equal(await f.db.user.count(), users)
        assert.equal(await f.db.fileObject.count(), files)
        assert.equal(
          (await f.db.user.findUniqueOrThrow({ where: { id } })).phone,
          '85999990000',
        )
        assert.deepEqual(
          await f.db.clinicalEvolution.findUniqueOrThrow({
            where: { id: before.id },
          }),
          before,
        )
        await assert.rejects(
          seedPresentation(f.db, f.config, {
            ...manifest,
            owner: demoId('different-owner'),
          }),
          /outro manifesto/,
        )
      },
    )
  } finally {
    await runtime?.close()
    await f.close()
  }
})
