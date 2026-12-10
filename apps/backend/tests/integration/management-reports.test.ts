import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { parse } from 'csv-parse/sync'
import request from 'supertest'
import { createIndicatorFixture } from '../support/m4-indicators'

async function fixture(
  run: (f: Awaited<ReturnType<typeof createIndicatorFixture>>) => Promise<void>,
  overrides: Record<string, string> = {},
) {
  const f = await createIndicatorFixture({
    REPORT_WORKER_POLL_SECONDS: '3600',
    ...overrides,
  })
  try {
    await run(f)
  } finally {
    await f.close()
  }
}
const issue = (
  f: Awaited<ReturnType<typeof createIndicatorFixture>>,
  changes = {},
  key = randomUUID(),
) =>
  request(f.app)
    .post('/v1/management/reports')
    .set('Authorization', f.manager.token)
    .set('Origin', 'http://localhost:3000')
    .set('Idempotency-Key', key)
    .send({
      type: 'appointments',
      filters: { from: f.date, to: f.date },
      format: 'csv',
      acknowledgePersonalData: true,
      ...changes,
    })

test('BE-049: CSV real, preview limitada, ciência, ciphertext e download auditado', async () =>
  fixture(
    async (f) => {
      const { body: catalog } = await request(f.app)
        .get('/v1/management/reports/types')
        .set('Authorization', f.manager.token)
        .expect(200)
      assert.equal(catalog.version, 'operational-v1')
      await issue(f, { acknowledgePersonalData: false }).expect(409)
      assert.equal(await f.db.reportJob.count(), 0)
      const name = '  =HYPERLINK("https://example.test");\nPessoa'
      await f.db.patientProfile.update({
        where: { id: f.patients[0].profile.id },
        data: { fullName: name },
      })
      const { body } = await issue(f).expect(200)
      assert.equal(body.mode, 'sync')
      assert.equal(body.rowCount, f.appointments.length)
      assert.equal(body.preview.rows.length, 3)
      const file = await f.db.fileObject.findFirstOrThrow({
        where: { linkedResourceId: body.jobId },
      })
      assert.equal(file.scanStatus, 'trusted_generated_csv')
      assert.ok(file.storageKey.startsWith('report:'))
      const bytes = await readFile(
        join(
          f.config.reports.storagePath,
          'attachment',
          file.storageKey.slice(7),
        ),
      )
      assert.ok(!bytes.includes(Buffer.from('NAO_SERIALIZAR_PACIENTE')))
      const job = await f.db.reportJob.findUniqueOrThrow({
        where: { id: body.jobId },
      })
      assert.ok(!job.previewEncrypted?.includes('NAO_SERIALIZAR_PACIENTE'))
      const downloaded = await request(f.app)
        .get(body.downloadToken.url)
        .set('Authorization', f.manager.token)
        .expect(200)
      assert.match(downloaded.headers['content-type'], /text\/csv/)
      const csv = downloaded.text ?? downloaded.body.toString('utf8')
      const rows = parse(csv, {
        bom: true,
        delimiter: ';',
        relax_column_count: true,
      }) as string[][]
      assert.equal(rows[0][0], '#metadata')
      assert.deepEqual(rows[1], catalog.types[1].columns)
      assert.equal(rows.length, f.appointments.length + 2)
      assert.ok(rows.some((row) => row[3] === `'${name}`))
      assert.ok(!csv.includes('NAO_SERIALIZAR_NOTA_ADMINISTRATIVA'))
      for (const patient of f.patients) {
        assert.ok(!csv.includes(patient.profile.id))
        assert.ok(!csv.includes(patient.profile.cpf))
      }
      assert.equal(
        await f.db.auditEvent.count({
          where: { action: 'file.downloaded', resourceId: file.id },
        }),
        1,
      )
      assert.equal(
        (await readdir(join(f.config.reports.storagePath, 'attachment')))
          .length,
        1,
      )
    },
    { REPORT_PREVIEW_MAX_ROWS: '3' },
  ))

async function eventually<T>(
  run: () => Promise<T>,
  ready: (value: T) => boolean,
): Promise<T> {
  const until = Date.now() + 15000
  while (true) {
    const value = await run()
    if (ready(value)) return value
    if (Date.now() > until)
      throw new Error('Estado esperado não chegou no prazo do teste')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

test('BE-049: RBAC/MFA, filtros estritos e nonce idempotente sob concorrência', async () =>
  fixture(async (f) => {
    for (const role of ['patient', 'receptionist', 'professional'] as const) {
      const actor = await f.account(role)
      await request(f.app)
        .get('/v1/management/reports/types')
        .set('Authorization', actor.token)
        .expect(403)
    }
    await request(f.app).get('/v1/management/reports/types').expect(401)
    await issue(f, {
      filters: { from: f.date, to: f.date, patientId: randomUUID() },
    }).expect(400)
    await issue(f, { filters: { from: '2026-11-04', to: f.date } }).expect(400)
    const key = randomUUID()
    const responses = await Promise.all([issue(f, {}, key), issue(f, {}, key)])
    for (const response of responses)
      assert.ok(
        [200, 202].includes(response.status),
        JSON.stringify(response.body),
      )
    assert.equal(new Set(responses.map((r) => r.body.jobId)).size, 1)
    assert.equal(await f.db.reportJob.count(), 1)
    const ready = await eventually(
      () =>
        request(f.app)
          .get(`/v1/management/reports/${responses[0].body.jobId}`)
          .set('Authorization', f.manager.token),
      (r) => r.body.status === 'ready',
    )
    await issue(f, { type: 'indicators' }, key).expect(409)
    await issue(f, {}, key).expect(200)
    assert.equal(
      await f.db.fileObject.count({
        where: { linkedResourceType: 'ReportJob' },
      }),
      1,
    )
    await request(f.app)
      .get(`/v1/management/reports/${ready.body.jobId}`)
      .set('Authorization', f.admin.token)
      .expect(404)
    await request(f.app)
      .get(ready.body.downloadToken.url)
      .set('Authorization', f.admin.token)
      .expect(403)
    await f.db.userRoleAssignment.updateMany({
      where: { userId: f.manager.user.id },
      data: { revokedAt: new Date() },
    })
    await request(f.app)
      .get(ready.body.downloadToken.url)
      .set('Authorization', f.manager.token)
      .expect(404)
    await f.db.session.update({
      where: { id: f.admin.session.id },
      data: { mfaVerifiedAt: null },
    })
    await request(f.app)
      .get('/v1/management/reports/types')
      .set('Authorization', f.admin.token)
      .expect(401)
  }))

test('BE-049: limite de linhas envia job persistido ao worker e aviso só ao solicitante', async () =>
  fixture(
    async (f) => {
      const key = randomUUID()
      const { body } = await issue(f, {}, key).expect(202)
      assert.equal(body.mode, 'async')
      const final = await eventually(
        () =>
          request(f.app)
            .get(`/v1/management/reports/${body.jobId}`)
            .set('Authorization', f.manager.token),
        (r) => r.body.status === 'ready',
      )
      assert.equal(final.body.rowCount, f.appointments.length)
      await eventually(
        () =>
          f.db.notification.findMany({
            where: { templateKey: 'report.ready' },
          }),
        (rows) => rows.some((r) => r.deliveryStatus === 'sent'),
      )
      const messages = await f.db.notification.findMany({
        where: { templateKey: 'report.ready' },
      })
      assert.equal(messages.length, 1)
      assert.equal(messages[0].userId, f.manager.user.id)
      assert.equal(messages[0].payloadEncrypted, null)
      const { body: list } = await request(f.app)
        .get('/v1/me/notifications')
        .set('Authorization', f.manager.token)
        .expect(200)
      assert.ok(JSON.stringify(list).includes('Seu relatório está pronto'))
      assert.ok(!JSON.stringify(list).includes('NAO_SERIALIZAR'))
      await issue(f, {}, key).expect(200)
      assert.equal(await f.db.reportJob.count(), 1)
      assert.equal(
        await f.db.fileObject.count({
          where: { linkedResourceType: 'ReportJob' },
        }),
        1,
      )
    },
    {
      REPORT_SYNC_MAX_ROWS: '3',
      REPORT_WORKER_POLL_SECONDS: '1',
      NOTIFICATION_POLL_SECONDS: '1',
    },
  ))

test('BE-049: timeout real de consulta muda para async sem publicar arquivo duplicado', async () =>
  fixture(
    async (f) => {
      const { Pool } = await import('pg')
      const pool = new Pool({ connectionString: f.config.databaseUrl, max: 1 })
      const blocker = await pool.connect()
      try {
        await blocker.query('BEGIN')
        await blocker.query('LOCK TABLE "Appointment" IN ACCESS EXCLUSIVE MODE')
        const started = Date.now()
        const { body } = await issue(f).expect(202)
        assert.ok(
          Date.now() - started < 4000,
          'Timeout síncrono não espera liberação do lock',
        )
        await blocker.query('COMMIT')
        const ready = await eventually(
          () =>
            request(f.app)
              .get(`/v1/management/reports/${body.jobId}`)
              .set('Authorization', f.manager.token),
          (r) => r.body.status === 'ready',
        )
        assert.equal(ready.body.rowCount, f.appointments.length)
        assert.equal(await f.db.reportJob.count(), 1)
        assert.equal(
          await f.db.fileObject.count({
            where: { linkedResourceType: 'ReportJob' },
          }),
          1,
        )
        assert.equal(
          (await readdir(join(f.config.reports.storagePath, 'attachment')))
            .length,
          1,
        )
        assert.equal(
          await f.db.notification.count({
            where: { templateKey: 'report.ready' },
          }),
          1,
        )
      } finally {
        await blocker.query('ROLLBACK').catch(() => undefined)
        blocker.release()
        await pool.end()
      }
    },
    { REPORT_SYNC_TIMEOUT_SECONDS: '1', REPORT_WORKER_POLL_SECONDS: '1' },
  ))

test('BE-049: expiração, arquivo ausente e mudança de consentimento removem prévia e invalidam links', async () =>
  fixture(async (f) => {
    const expired = (await issue(f).expect(200)).body
    await f.db.reportJob.update({
      where: { id: expired.jobId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    })
    const old = await request(f.app)
      .get(`/v1/management/reports/${expired.jobId}`)
      .set('Authorization', f.manager.token)
      .expect(200)
    assert.equal(old.body.errorCode, 'EXPIRED')
    assert.equal(old.body.preview, undefined)
    await request(f.app)
      .get(expired.downloadToken.url)
      .set('Authorization', f.manager.token)
      .expect(404)
    const missing = (await issue(f).expect(200)).body
    const missingFile = await f.db.fileObject.findFirstOrThrow({
      where: { linkedResourceId: missing.jobId },
    })
    const { unlink } = await import('node:fs/promises')
    await unlink(
      join(
        f.config.reports.storagePath,
        'attachment',
        missingFile.storageKey.slice(7),
      ),
    )
    const unavailable = await request(f.app)
      .get(`/v1/management/reports/${missing.jobId}`)
      .set('Authorization', f.manager.token)
      .expect(200)
    assert.equal(unavailable.body.errorCode, 'FILE_UNAVAILABLE')
    const revoked = (await issue(f).expect(200)).body
    await f.db.consentEvent.create({
      data: {
        patientId: f.patients[0].profile.id,
        documentVersionId: f.document.id,
        actorUserId: f.patients[0].user.id,
        source: 'portal',
        action: 'revoke',
        consentingPersonName: 'Fictício',
      },
    })
    await request(f.app)
      .get(revoked.downloadToken.url)
      .set('Authorization', f.manager.token)
      .expect(404)
    const invalid = await request(f.app)
      .get(`/v1/management/reports/${revoked.jobId}`)
      .set('Authorization', f.manager.token)
      .expect(200)
    assert.equal(invalid.body.errorCode, 'AUTHORIZATION_CHANGED')
    assert.equal(invalid.body.preview, undefined)
    assert.equal(invalid.body.downloadToken, undefined)
    const newReport = (await issue(f).expect(200)).body
    assert.equal(newReport.rowCount, f.appointments.length - 1)
    await f.db.consentDocumentVersion.create({
      data: {
        kind: 'data',
        version: 'm4-new',
        bodyReference: 'Novo termo fictício',
        effectiveAt: new Date(Date.now() - 1000),
        publishedBy: f.admin.user.id,
      },
    })
    await request(f.app)
      .get(newReport.downloadToken.url)
      .set('Authorization', f.manager.token)
      .expect(404)
    const afterNewTerm = (await issue(f).expect(200)).body
    assert.equal(afterNewTerm.rowCount, 0)
  }))

test('BE-049: CSV agregado conserva fórmulas e supressão sem dados identificáveis', async () =>
  fixture(async (f) => {
    const initial = (
      await issue(f, {
        type: 'indicators',
        acknowledgePersonalData: false,
      }).expect(200)
    ).body
    const rows = initial.preview.rows as string[][]
    assert.equal(
      rows.find((row) => row[0] === 'ocupacao')?.[2],
      String(225 / 480),
    )
    assert.ok(!JSON.stringify(initial).includes('NAO_SERIALIZAR'))
    await f.appointment({ professionalId: f.professionals[1].id, hour: 10 })
    const suppressed = (await issue(f, { type: 'indicators' }).expect(200)).body
    assert.equal(suppressed.rowCount, 2)
    for (const row of suppressed.preview.rows) {
      assert.equal(row[2], '')
      assert.equal(row[3], '')
      assert.equal(row[4], 'true')
    }
  }))

test('BE-049: fencing entre workers, rollback de auditoria/outbox e expurgo do temporário', async () =>
  fixture(
    async (f) => {
      const { hkdfSync } = await import('node:crypto')
      const { Readable } = await import('node:stream')
      const { LocalEncryptedFileStorage } = await import(
        '../../src/infrastructure/files/local-encrypted-file-storage'
      )
      const { ReportFileStorage } = await import(
        '../../src/infrastructure/files/report-file-storage'
      )
      const { PrismaReportStore } = await import(
        '../../src/infrastructure/persistence/prisma/report-store'
      )
      const { AesSecretBox } = await import(
        '../../src/infrastructure/security/aes-secret-box'
      )
      const storage = new ReportFileStorage(
        new LocalEncryptedFileStorage(
          f.config.reports.storagePath,
          Buffer.from(
            hkdfSync(
              'sha256',
              f.config.encryptionKey,
              'vidaplena-reports-v1',
              'storage',
              32,
            ),
          ),
        ),
        f.config.reports.storagePath,
      )
      const store = new PrismaReportStore(
        f.db,
        new AesSecretBox(f.config.encryptionKey, 'reports'),
        storage,
        {
          ...f.config.reports,
          internalMinutes: f.config.internalIdleMinutes,
          patientMinutes: f.config.patientIdleMinutes,
        },
      )
      const { body } = await issue(f).expect(202)
      const old = await store.claim(body.jobId)
      assert.ok(old)
      await f.db.reportJob.update({
        where: { id: body.jobId },
        data: { leaseUntil: new Date(Date.now() - 1000) },
      })
      const current = await store.claim()
      assert.ok(current)
      assert.notEqual(old.runToken, current.runToken)
      const saved = await storage.write(
        'attachment',
        Readable.from(['#metadata;teste\r\ncoluna\r\nvalor\r\n']),
        1024,
      )
      const preview = { columns: ['coluna'], rows: [['valor']] }
      const stamp = await store.stamp()
      assert.equal(await store.complete(old, saved, 1, preview, stamp), false)
      await f.db.$executeRawUnsafe(`CREATE FUNCTION reject_report_audit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
    IF NEW.action='management.report_generated' THEN RAISE EXCEPTION 'audit test failure'; END IF; RETURN NEW; END $$`)
      await f.db.$executeRawUnsafe(
        'CREATE TRIGGER reject_report_audit BEFORE INSERT ON "AuditEvent" FOR EACH ROW EXECUTE FUNCTION reject_report_audit()',
      )
      await assert.rejects(store.complete(current, saved, 1, preview, stamp))
      assert.equal(
        await f.db.fileObject.count({
          where: { linkedResourceType: 'ReportJob' },
        }),
        0,
      )
      assert.equal(
        await f.db.notification.count({
          where: { templateKey: 'report.ready' },
        }),
        0,
      )
      assert.equal((await store.get(body.jobId))?.status, 'running')
      await f.db.$executeRawUnsafe(
        'DROP TRIGGER reject_report_audit ON "AuditEvent"',
      )
      assert.equal(
        await store.complete(current, saved, 1, preview, stamp),
        true,
      )
      assert.equal(
        await store.complete(current, saved, 1, preview, stamp),
        false,
      )
      assert.equal(
        await f.db.fileObject.count({
          where: { linkedResourceType: 'ReportJob' },
        }),
        1,
      )
      assert.equal(
        await f.db.notification.count({
          where: { templateKey: 'report.ready' },
        }),
        1,
      )
      await assert.rejects(
        f.db.reportJob.update({
          where: { id: body.jobId },
          data: { requesterId: f.admin.user.id },
        }),
      )
      await f.db.reportJob.update({
        where: { id: body.jobId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      })
      assert.equal(await store.cleanup(), 1)
      assert.equal(
        (await readdir(join(f.config.reports.storagePath, 'attachment')))
          .length,
        0,
      )
      const purged = await f.db.reportJob.findUniqueOrThrow({
        where: { id: body.jobId },
      })
      assert.equal(purged.status, 'failed')
      assert.equal(purged.errorCode, 'EXPIRED')
      assert.equal(purged.previewEncrypted, null)
      assert.ok(purged.filePurgedAt)
      assert.equal(
        await f.db.auditEvent.count({
          where: {
            action: 'management.report_generated',
            resourceId: body.jobId,
          },
        }),
        1,
      )
    },
    { REPORT_SYNC_MAX_ROWS: '3' },
  ))
