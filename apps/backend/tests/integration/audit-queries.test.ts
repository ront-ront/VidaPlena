import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { parse } from 'csv-parse/sync'
import request from 'supertest'
import { createAuditFixture } from '../support/m4-audit'

async function fixture(
  run: (f: Awaited<ReturnType<typeof createAuditFixture>>) => Promise<void>,
  overrides: Record<string, string> = {},
) {
  const f = await createAuditFixture(overrides)
  try {
    await run(f)
  } finally {
    await f.close()
  }
}
const search = (
  f: Awaited<ReturnType<typeof createAuditFixture>>,
  extra = {},
  token = f.dpo.token,
) =>
  request(f.app)
    .get('/v1/admin/audit-events')
    .set('Authorization', token)
    .query({ ...f.filters, ...extra })
const issue = (
  f: Awaited<ReturnType<typeof createAuditFixture>>,
  extra = {},
  key = randomUUID(),
  token = f.dpo.token,
) =>
  request(f.app)
    .post('/v1/admin/audit-exports')
    .set('Authorization', token)
    .set('Origin', 'http://localhost:3000')
    .set('Idempotency-Key', key)
    .send({
      ...f.filters,
      reason: 'Apuração fictícia de desenvolvimento',
      ...extra,
    })
async function ready(
  f: Awaited<ReturnType<typeof createAuditFixture>>,
  id: string,
) {
  const end = Date.now() + 15000
  while (true) {
    const response = await request(f.app)
      .get(`/v1/admin/audit-exports/${id}`)
      .set('Authorization', f.dpo.token)
      .expect(200)
    if (response.body.status === 'ready') return response.body
    assert.notEqual(
      response.body.status,
      'failed',
      JSON.stringify(response.body),
    )
    assert.ok(Date.now() < end, 'Job deve concluir')
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
}

test('BE-050: pesquisa paginada cronológica sem recursão, com filtros, flags e metadados seguros', async () =>
  fixture(async (f) => {
    const items: Array<{
      id: string
      occurredAt: string
      action: string
      urgency: boolean
      permissionChange: boolean
    }> = []
    let cursor: string | undefined
    do {
      const response = await search(f, cursor ? { cursor } : {}).expect(200)
      assert.equal(response.headers['cache-control'], 'no-store')
      assert.ok(response.body.items.length <= f.config.auditQueries.pageSize)
      items.push(...response.body.items)
      cursor = response.body.nextCursor ?? undefined
      const text = JSON.stringify(response.body)
      assert.ok(!text.includes('NAO_EXIBIR'))
      assert.ok(!text.includes(f.patient.cpf))
    } while (cursor)
    assert.equal(items.length, 10)
    assert.equal(new Set(items.map((item) => item.id)).size, 10)
    assert.deepEqual(
      items.map((item) => item.id),
      [...f.ids].sort(),
    )
    assert.ok(
      items.find((item) => item.action === 'emergency_access.granted')?.urgency,
    )
    assert.ok(
      items.find((item) => item.action === 'access.roles_changed')
        ?.permissionChange,
    )
    assert.ok(
      items.find((item) => item.action === 'clinical.record_header_read')
        ?.urgency,
    )
    assert.ok(!items.some((item) => item.action === 'audit.events_read'))
    assert.equal(
      await f.db.auditEvent.count({
        where: { action: 'audit.events_read', actorUserId: f.dpo.user.id },
      }),
      4,
    )
    const filtered = await search(f, {
      actorId: f.admin.user.id,
      patientId: f.patient.id,
      eventType: 'emergency_access.granted',
    }).expect(200)
    assert.equal(filtered.body.items.length, 1)
    assert.equal(filtered.body.items[0].urgency, true)
    const initial = await search(f).expect(200)
    await search(f, {
      cursor: initial.body.nextCursor,
      eventType: 'patient.registered',
    }).expect(400)
    await search(f, { cursor: initial.body.nextCursor }, f.admin.token).expect(
      400,
    )
    await search(f, {
      cursor: `${initial.body.nextCursor.slice(0, -8)}AAAAAAAA`,
    }).expect(400)
    await search(f, { eventType: 'unknown.event' })
      .expect(200)
      .then((r) => assert.deepEqual(r.body.items, []))
    await search(f, { patientId: 'invalid' }).expect(400)
    await search(f, { from: '2027-01-01', to: '2026-01-01' }).expect(400)
  }))

test('BE-050: exportação persistida, CSV sem conteúdo, motivo cifrado e permissão DPO atual', async () =>
  fixture(
    async (f) => {
      const key = randomUUID()
      await issue(f, { reason: '' }).expect(400)
      assert.equal(await f.db.reportJob.count(), 0)
      const { body } = await issue(f, {}, key).expect(202)
      assert.ok(['queued', 'running'].includes(body.status))
      const result = await ready(f, body.jobId)
      assert.equal(result.type, 'audit')
      assert.equal(result.rowCount, 10)
      await issue(f, {}, key).expect(202)
      assert.equal(await f.db.reportJob.count(), 1)
      await issue(
        f,
        { reason: 'Outro motivo fictício para apuração' },
        key,
      ).expect(409)
      const job = await f.db.reportJob.findUniqueOrThrow({
        where: { id: body.jobId },
      })
      assert.ok(job.reasonEncrypted)
      assert.ok(!job.reasonEncrypted.includes('Apuração'))
      const file = await f.db.fileObject.findUniqueOrThrow({
        where: { id: job.fileId ?? '' },
      })
      const download = await request(f.app)
        .get(result.downloadToken.url)
        .set('Authorization', f.dpo.token)
        .expect(200)
      const csv = download.text ?? download.body.toString('utf8')
      const rows = parse(csv, {
        bom: true,
        delimiter: ';',
        relax_column_count: true,
      }) as string[][]
      assert.equal(rows[0][0], '#metadata')
      assert.ok(rows[0][1].includes('audit-v1'))
      assert.equal(rows.length, 12)
      assert.ok(rows.slice(2).every((row) => row[9] === "'  =1+1"))
      assert.ok(!csv.includes('NAO_EXIBIR'))
      assert.ok(!csv.includes('Apuração'))
      assert.ok(!csv.includes('audit.export_requested'))
      assert.ok(!csv.includes('audit.export_generated'))
      assert.equal(
        await f.db.notification.count({
          where: { templateKey: 'audit.export_ready', userId: f.dpo.user.id },
        }),
        1,
      )
      assert.equal(
        await f.db.auditEvent.count({
          where: { action: 'audit.export_requested', resourceId: body.jobId },
        }),
        1,
      )
      assert.equal(
        await f.db.auditEvent.count({
          where: { action: 'audit.export_generated', resourceId: body.jobId },
        }),
        1,
      )
      assert.equal(
        await f.db.auditEvent.count({
          where: { action: 'file.downloaded', resourceId: file.id },
        }),
        1,
      )
      await request(f.app)
        .get(`/v1/admin/audit-exports/${body.jobId}`)
        .set('Authorization', f.admin.token)
        .expect(404)
      await request(f.app)
        .get(`/v1/management/reports/${body.jobId}`)
        .set('Authorization', f.dpo.token)
        .expect(404)
      await f.db.userPermissionGrant.updateMany({
        where: { userId: f.dpo.user.id },
        data: { revokedAt: new Date() },
      })
      await search(f).expect(403)
      await request(f.app)
        .get(`/v1/admin/audit-exports/${body.jobId}`)
        .set('Authorization', f.dpo.token)
        .expect(403)
      await request(f.app)
        .get(result.downloadToken.url)
        .set('Authorization', f.dpo.token)
        .expect(404)
    },
    { REPORT_WORKER_POLL_SECONDS: '1', REPORT_FETCH_BATCH_ROWS: '2' },
  ))

test('BE-050: RBAC/MFA, rotas sem mutação e banco append-only com role runtime restrita', async () =>
  fixture(async (f) => {
    for (const role of ['patient', 'receptionist', 'professional'] as const) {
      const actor = await f.account(role)
      await search(f, {}, actor.token).expect(403)
      await issue(f, {}, randomUUID(), actor.token).expect(403)
    }
    await search(f, {}, f.manager.token).expect(403)
    await search(f, {}, f.admin.token).expect(200)
    await f.db.session.update({
      where: { id: f.dpo.session.id },
      data: { mfaVerifiedAt: null },
    })
    await search(f).expect(401)
    for (const method of ['put', 'patch', 'delete'] as const)
      await request(f.app)
        [method](`/v1/admin/audit-events/${f.ids[0]}`)
        .set('Authorization', f.admin.token)
        .set('Origin', 'http://localhost:3000')
        .send({ action: 'changed' })
        .expect(404)
    await assert.rejects(
      f.db.auditEvent.update({
        where: { id: f.ids[0] },
        data: { action: 'changed' },
      }),
    )
    await assert.rejects(f.db.auditEvent.delete({ where: { id: f.ids[0] } }))
    await assert.rejects(f.db.$executeRawUnsafe('TRUNCATE TABLE "AuditEvent"'))
    const { auditRuntimeRoleIsSafe, requireAppendOnlyRuntimeRole } =
      await import(
        '../../src/infrastructure/persistence/prisma/audit-runtime-role'
      )
    assert.equal(await auditRuntimeRoleIsSafe(f.db), false)
    await assert.rejects(requireAppendOnlyRuntimeRole(f.db, 'production'))
    const roleName = `vp_m4_audit_${randomUUID().replaceAll('-', '')}`
    try {
      await f.db.$executeRawUnsafe(
        `CREATE ROLE "${roleName}" NOLOGIN NOSUPERUSER NOCREATEROLE NOREPLICATION`,
      )
      await f.db.$executeRawUnsafe(
        `GRANT USAGE ON SCHEMA public TO "${roleName}"`,
      )
      await f.db.$executeRawUnsafe(
        `GRANT SELECT,INSERT ON TABLE "AuditEvent" TO "${roleName}"`,
      )
      await f.db.$executeRawUnsafe(
        `GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO "${roleName}"`,
      )
      await f.db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL ROLE "${roleName}"`)
        assert.equal(await auditRuntimeRoleIsSafe(tx), true)
        await requireAppendOnlyRuntimeRole(tx, 'production')
        assert.ok((await tx.auditEvent.count()) >= 10)
        await tx.auditEvent.create({
          data: {
            actorRoles: [],
            action: 'fixture.runtime_insert',
            resourceType: 'Fixture',
            resourceId: 'test',
            requestId: randomUUID(),
            authorizationBasis: 'test',
            metadataSafe: {},
          },
        })
      })
      for (const sql of [
        'UPDATE "AuditEvent" SET action=\'changed\'',
        'DELETE FROM "AuditEvent"',
        'TRUNCATE TABLE "AuditEvent"',
      ]) {
        await assert.rejects(
          f.db.$transaction(async (tx) => {
            await tx.$executeRawUnsafe(`SET LOCAL ROLE "${roleName}"`)
            await tx.$executeRawUnsafe(sql)
          }),
          /permission denied/i,
        )
      }
      const api = (await request(f.app).get('/v1/openapi.json').expect(200))
        .body
      assert.ok(api.paths['/admin/audit-events'].get)
      assert.ok(api.paths['/admin/audit-exports'].post)
      assert.equal(api.paths['/admin/audit-events'].delete, undefined)
    } finally {
      await f.db.$executeRawUnsafe(`DROP OWNED BY "${roleName}"`)
      await f.db.$executeRawUnsafe(`DROP ROLE "${roleName}"`)
    }
  }))

test('BE-050: nonce legado BE-049 permanece compatível e exportação fica no portão P-14', async () =>
  fixture(async (f) => {
    const { createHash } = await import('node:crypto')
    const key = randomUUID(),
      filters = { from: f.filters.from, to: f.filters.from }
    const digest = (value: unknown) =>
      createHash('sha256').update(JSON.stringify(value)).digest('hex')
    const legacy = await f.db.reportJob.create({
      data: {
        requesterId: f.manager.user.id,
        requestedSessionId: f.manager.session.id,
        requestId: randomUUID(),
        requestKey: digest([f.manager.user.id, key]),
        requestHash: digest({
          type: 'appointments',
          filters: { ...filters, specialtyId: null, professionalId: null },
          format: 'csv',
          acknowledgePersonalData: true,
        }),
        type: 'appointments',
        catalogVersion: 'operational-v1',
        filters,
        acknowledgePersonalData: true,
        nextAttemptAt: new Date(Date.now() + 3600000),
      },
    })
    const response = await request(f.app)
      .post('/v1/management/reports')
      .set('Authorization', f.manager.token)
      .set('Origin', 'http://localhost:3000')
      .set('Idempotency-Key', key)
      .send({
        type: 'appointments',
        filters,
        format: 'csv',
        acknowledgePersonalData: true,
      })
      .expect(202)
    assert.equal(response.body.jobId, legacy.id)
    const { composeBackendApplication } = await import(
      '../../src/shared/composition/root'
    )
    const blocked = await composeBackendApplication({
      ...f.config,
      reports: { ...f.config.reports, enabled: false },
    })
    try {
      await search({ ...f, app: blocked.app }).expect(200)
      await issue({ ...f, app: blocked.app }).expect(503)
    } finally {
      await blocked.close()
    }
  }))
