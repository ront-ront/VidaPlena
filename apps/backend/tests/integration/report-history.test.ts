import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import request from 'supertest'
import { createAuditFixture } from '../support/m4-audit'

test('P-97/BE-049: histórico exclusivo, paginado, auditado e sem prévia/token ou exportações audit', async () => {
  const f = await createAuditFixture({ REPORT_HISTORY_PAGE_SIZE: '2' })
  try {
    const own = []
    for (let index = 0; index < 5; index++) {
      const account = index === 3 ? f.manager : f.admin
      const row = await f.db.reportJob.create({
        data: {
          requesterId: account.user.id,
          requestedSessionId: account.session.id,
          requestKey: randomUUID(),
          requestHash: 'a'.repeat(64),
          type: index === 4 ? 'audit' : 'indicators',
          catalogVersion: 'operational-v1',
          filters: f.filters,
          acknowledgePersonalData: false,
          requestId: randomUUID(),
          requestedAt: new Date(
            Date.parse('2026-11-04T12:00:00Z') + index * 1000,
          ),
          ...(index === 4
            ? { reasonEncrypted: 'fixture-not-read', snapshotSequence: 0n }
            : {}),
          previewEncrypted: 'PREVIEW_MUST_NOT_BE_DECRYPTED_OR_LISTED',
        },
      })
      if (index < 3) own.push(row.id)
    }
    const first = await request(f.app)
      .get('/v1/management/reports')
      .set('Authorization', f.admin.token)
      .expect(200)
    assert.equal(first.headers['cache-control'], 'no-store')
    assert.deepEqual(
      first.body.items.map((row: { jobId: string }) => row.jobId),
      [own[2], own[1]],
    )
    assert.equal(first.body.nextCursor, own[1])
    for (const row of first.body.items) {
      assert.deepEqual(Object.keys(row).sort(), [
        'expiresAt',
        'filters',
        'jobId',
        'requestedAt',
        'status',
        'type',
      ])
      assert.deepEqual(row.filters, f.filters)
    }
    assert.ok(!JSON.stringify(first.body).includes('PREVIEW'))
    const second = await request(f.app)
      .get(`/v1/management/reports?cursor=${first.body.nextCursor}`)
      .set('Authorization', f.admin.token)
      .expect(200)
    assert.deepEqual(
      second.body.items.map((row: { jobId: string }) => row.jobId),
      [own[0]],
    )
    assert.equal(second.body.nextCursor, null)
    const manager = await request(f.app)
      .get('/v1/management/reports')
      .set('Authorization', f.manager.token)
      .expect(200)
    assert.equal(manager.body.items.length, 1)
    await request(f.app)
      .get(`/v1/management/reports?cursor=${manager.body.items[0].jobId}`)
      .set('Authorization', f.admin.token)
      .expect(404)
    const audit = await f.db.reportJob.findFirstOrThrow({
      where: { type: 'audit' },
    })
    await request(f.app)
      .get(`/v1/management/reports?cursor=${audit.id}`)
      .set('Authorization', f.admin.token)
      .expect(404)
    await request(f.app)
      .get('/v1/management/reports?cursor=invalid')
      .set('Authorization', f.admin.token)
      .expect(400)
    await request(f.app)
      .get('/v1/management/reports?requesterId=other')
      .set('Authorization', f.admin.token)
      .expect(400)
    assert.equal(
      await f.db.auditEvent.count({
        where: { action: 'management.report_history_read' },
      }),
      3,
    )
    const reception = await f.account('receptionist')
    await request(f.app)
      .get('/v1/management/reports')
      .set('Authorization', reception.token)
      .expect(403)
    await f.db.session.update({
      where: { id: f.admin.session.id },
      data: { mfaVerifiedAt: null },
    })
    await request(f.app)
      .get('/v1/management/reports')
      .set('Authorization', f.admin.token)
      .expect(401)
  } finally {
    await f.close()
  }
})
test('P-97/BE-049: resultado operacional informa escopo imutável e outro dono continua negado', async () => {
  const f = await createAuditFixture()
  try {
    const response = await request(f.app)
      .post('/v1/management/reports')
      .set('Authorization', f.admin.token)
      .set('Idempotency-Key', randomUUID())
      .send({ type: 'indicators', filters: f.filters, format: 'csv' })
      .expect(200)
    assert.deepEqual(response.body.filters, f.filters)
    const read = await request(f.app)
      .get(`/v1/management/reports/${response.body.jobId}`)
      .set('Authorization', f.admin.token)
      .expect(200)
    assert.deepEqual(read.body.filters, f.filters)
    await request(f.app)
      .get(`/v1/management/reports/${response.body.jobId}`)
      .set('Authorization', f.manager.token)
      .expect(404)
    await f.db.user.update({
      where: { id: f.admin.user.id },
      data: { status: 'inactive' },
    })
    await request(f.app)
      .get('/v1/management/reports')
      .set('Authorization', f.admin.token)
      .expect(401)
  } finally {
    await f.close()
  }
})
