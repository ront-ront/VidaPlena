import type { Page } from '@playwright/test'
import {
  auditAcceptedResponse,
  auditExportResponse,
  auditListResponse,
} from '../../../backend/src/shared/infra/http/contracts/audit-queries'
import { adminIds } from './administration-api'
import { id } from './agenda-data'
import { setupManagementApi } from './management-api'

export const auditIds = { event: id(970), patient: id(971), job: id(972) }
export function readyAuditJob() {
  return auditExportResponse.parse({
    jobId: auditIds.job,
    type: 'audit',
    status: 'ready',
    requestedAt: '2026-12-09T18:00:00.000Z',
    rowCount: 3,
    expiresAt: '2099-12-31T18:00:00.000Z',
    preview: {
      columns: ['evento'],
      rows: [['CONTEÚDO DA PRÉVIA QUE NÃO DEVE APARECER']],
    },
    downloadToken: {
      url: `/v1/file-download/${'b'.repeat(64)}`,
      expiresAt: '2099-12-31T18:00:00.000Z',
    },
  })
}
export async function setupAuditApi(page: Page, role = 'manager', dpo = true) {
  await setupManagementApi(page, role)
  const event = {
    id: auditIds.event,
    occurredAt: '2026-12-09T17:00:00.000Z',
    actor: { id: adminIds.user, roles: [role] },
    action: 'emergency_access.requested',
    resource: { type: 'EmergencyGrant', id: id(973) },
    origin: { ip: '127.0.0.1', client: 'FixtureBrowser' },
    requestId: id(974),
    authorizationBasis: 'audit',
    metadata: { count: 1 },
    urgency: true,
    permissionChange: false,
  }
  const state = {
    reads: [] as URLSearchParams[],
    posts: [] as { key: string; body: Record<string, unknown> }[],
    downloads: 0,
    jobReads: 0,
    status: 200,
    postStatus: 202,
    jobStatus: 200,
    empty: false,
    unexpected: false,
    linkExpiresOnce: false,
    hold: null as null | { eventType: string; promise: Promise<void> },
    postHold: null as Promise<void> | null,
    job: auditExportResponse.parse({
      jobId: auditIds.job,
      type: 'audit',
      status: 'queued',
      requestedAt: '2026-12-09T18:00:00.000Z',
    }),
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      headers = {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
        'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    const fail = (status: number) =>
      json(
        {
          error: {
            code:
              status === 403
                ? 'FORBIDDEN'
                : status === 400
                  ? 'VALIDATION_ERROR'
                  : status === 404
                    ? 'NOT_FOUND_OR_FORBIDDEN'
                    : 'SERVICE_UNAVAILABLE',
          },
        },
        status,
      )
    if (request.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    if (path === '/v1/me')
      return json({
        id: adminIds.user,
        patientId: null,
        roles: [role],
        permissions: dpo ? ['privacy.dpo'] : [],
        profile: {
          fullName: 'DPO Fictício',
          email: 'dpo@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/admin/audit-events') {
      const query = new URLSearchParams(url.searchParams)
      state.reads.push(query)
      const status = state.status
      if (state.hold?.eventType === query.get('eventType'))
        await state.hold.promise
      if (status !== 200) return fail(status)
      const items = state.empty
        ? []
        : query.has('cursor')
          ? [
              {
                ...event,
                id: id(975),
                action: 'audit.events_read',
                urgency: false,
              },
            ]
          : [
              event,
              {
                ...event,
                id: id(976),
                action: 'access.roles_changed',
                urgency: false,
                permissionChange: true,
              },
            ]
      const result = auditListResponse.parse({
        items,
        nextCursor:
          state.empty || query.has('cursor')
            ? null
            : `cursor.${'a'.repeat(80)}`,
      })
      return json(
        state.unexpected
          ? { ...result, clinicalContent: 'SEGREDO CLÍNICO' }
          : result,
      )
    }
    if (path === '/v1/admin/audit-exports') {
      state.posts.push({
        key: request.headers()['idempotency-key'],
        body: request.postDataJSON(),
      })
      if (state.postHold) await state.postHold
      if (state.postStatus !== 202) return fail(state.postStatus)
      return json(
        auditAcceptedResponse.parse({
          jobId: auditIds.job,
          status: state.job.status,
        }),
        202,
      )
    }
    if (path.startsWith('/v1/admin/audit-exports/')) {
      state.jobReads++
      if (state.jobStatus !== 200) return fail(state.jobStatus)
      return json(state.job)
    }
    if (path.startsWith('/v1/file-download/')) {
      state.downloads++
      if (state.linkExpiresOnce && state.downloads === 1)
        return json({ error: { code: 'TOKEN_EXPIRED' } }, 410)
      return route.fulfill({
        headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8' },
        body: '\uFEFFevento;acao\r\nfixture;audit.events_read\r\n',
      })
    }
    return route.fallback()
  })
  return state
}
