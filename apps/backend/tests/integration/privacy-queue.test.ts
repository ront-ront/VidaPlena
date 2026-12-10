import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import request from 'supertest'
import {
  consentMetadataResponse,
  subjectQueueResponse,
} from '../../src/shared/infra/http/contracts/subject-requests'
import { createAuditFixture } from '../support/m4-audit'

test('P-100/BE-012: filtro por tipo, resumo completo, cursor e fallback sem acesso a consentimento', async () => {
  const f = await createAuditFixture()
  try {
    const now = Date.now()
    await f.db.dataSubjectRequest.createMany({
      data: Array.from({ length: 55 }, (_, index) => ({
        id: randomUUID(),
        subjectPatientId: f.patient.id,
        requesterUserId: f.manager.user.id,
        kind: index < 52 ? 'access' : 'erasure',
        dueAt: new Date(now + (index < 5 ? -86400000 : 86400000)),
        description: 'DESCRICAO_NAO_DEVE_APARECER',
      })),
    })
    const first = await request(f.app)
      .get('/v1/privacy/subject-requests?kind=access&status=open')
      .set('Authorization', f.dpo.token)
      .expect(200)
    const page = subjectQueueResponse.parse(first.body)
    assert.equal(first.headers['cache-control'], 'no-store')
    assert.equal(page.items.length, 50)
    assert.equal(page.summary.open, 52)
    assert.equal(page.summary.overdue, 5)
    assert.equal(page.dpoDesignated, true)
    assert.equal(page.fallback, false)
    assert.ok(page.nextCursor)
    assert.ok(!JSON.stringify(page).includes('DESCRICAO'))
    const second = await request(f.app)
      .get(
        `/v1/privacy/subject-requests?kind=access&status=open&cursor=${page.nextCursor}`,
      )
      .set('Authorization', f.dpo.token)
      .expect(200)
    assert.equal(second.body.items.length, 2)
    assert.deepEqual(second.body.summary, page.summary)
    assert.equal(second.body.nextCursor, null)
    await request(f.app)
      .get(
        `/v1/privacy/subject-requests?kind=erasure&cursor=${page.nextCursor}`,
      )
      .set('Authorization', f.dpo.token)
      .expect(400)
    const overdue = await request(f.app)
      .get('/v1/privacy/subject-requests?kind=access&overdue=true')
      .set('Authorization', f.dpo.token)
      .expect(200)
    assert.equal(overdue.body.items.length, 5)
    assert.deepEqual(overdue.body.summary, { open: 5, overdue: 5 })
    await request(f.app)
      .get('/v1/privacy/subject-requests')
      .set('Authorization', f.admin.token)
      .expect(403)
    await f.db.userPermissionGrant.updateMany({
      where: { permissionCode: 'privacy.dpo' },
      data: { revokedAt: new Date() },
    })
    const fallback = await request(f.app)
      .get('/v1/privacy/subject-requests')
      .set('Authorization', f.admin.token)
      .expect(200)
    assert.equal(fallback.body.dpoDesignated, false)
    assert.equal(fallback.body.fallback, true)
    assert.equal(fallback.body.summary.open, 55)
    await request(f.app)
      .get('/v1/privacy/consents')
      .set('Authorization', f.admin.token)
      .expect(403)
    await request(f.app)
      .get('/v1/privacy/subject-requests')
      .set('Authorization', f.manager.token)
      .expect(403)
    assert.ok(
      await f.db.auditEvent.findFirst({
        where: {
          action: 'privacy.request_queue_viewed',
          actorUserId: f.admin.user.id,
        },
      }),
    )
  } finally {
    await f.close()
  }
})

test('P-100/BE-012: aprovação concorrente gera somente uma decisão, pacote e auditoria; consentimentos só metadados', async () => {
  const f = await createAuditFixture()
  try {
    const item = await f.db.dataSubjectRequest.create({
      data: {
        subjectPatientId: f.patient.id,
        requesterUserId: f.manager.user.id,
        kind: 'access',
        dueAt: new Date(Date.now() + 86400000),
      },
    })
    const replies = await Promise.all(
      Array.from({ length: 6 }, () =>
        request(f.app)
          .post(`/v1/privacy/subject-requests/${item.id}/resolve`)
          .set('Authorization', f.dpo.token)
          .send({
            decision: 'approved',
            explanation: 'Apuração fictícia autorizada.',
          }),
      ),
    )
    assert.deepEqual(
      replies.map((reply) => reply.status).sort(),
      [200, 409, 409, 409, 409, 409],
    )
    assert.equal(
      await f.db.dataSubjectExport.count({ where: { requestId: item.id } }),
      1,
    )
    assert.equal(
      await f.db.auditEvent.count({
        where: { action: 'privacy.request_resolved', resourceId: item.id },
      }),
      1,
    )
    const row = await f.db.dataSubjectRequest.findUniqueOrThrow({
      where: { id: item.id },
    })
    assert.equal(row.status, 'resolved')
    assert.equal(row.handledBy, f.dpo.user.id)
    assert.ok(row.completedAt)
    const version = await f.db.consentDocumentVersion.create({
      data: {
        kind: 'data',
        version: 'P100-dev',
        bodyReference: 'CORPO_DO_TERMO_NAO_RETORNA',
        effectiveAt: new Date(),
        publishedBy: f.admin.user.id,
      },
    })
    await f.db.consentEvent.create({
      data: {
        patientId: f.patient.id,
        documentVersionId: version.id,
        action: 'revoke',
        actorUserId: f.manager.user.id,
        source: 'portal',
        consentingPersonName: 'NOME_NAO_RETORNA',
      },
    })
    const response = await request(f.app)
      .get(`/v1/privacy/consents?patientId=${f.patient.id}&action=revoke`)
      .set('Authorization', f.dpo.token)
      .expect(200)
    const metadata = consentMetadataResponse.parse(response.body)
    assert.equal(metadata.items.length, 1)
    assert.equal(metadata.items[0].version, 'P100-dev')
    assert.equal(metadata.items[0].action, 'revoke')
    assert.ok(!JSON.stringify(metadata).includes('NAO_RETORNA'))
    assert.ok(
      await f.db.auditEvent.findFirst({
        where: {
          action: 'privacy.consent_metadata_viewed',
          subjectPatientId: f.patient.id,
        },
      }),
    )
  } finally {
    await f.close()
  }
})
