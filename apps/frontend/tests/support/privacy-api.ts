import type { Page } from '@playwright/test'
import {
  consentMetadataResponse,
  subjectQueueResponse,
  subjectResolvedResponse,
} from '../../../backend/src/shared/infra/http/contracts/subject-requests'
import { adminIds } from './administration-api'
import { id } from './agenda-data'
import { setupAuditApi } from './audit-api'

export const privacyIds = {
  access: id(980),
  correction: id(981),
  erasure: id(982),
  export: id(983),
  patient: id(984),
}
export async function setupPrivacyApi(
  page: Page,
  role = 'manager',
  dpo = true,
) {
  await setupAuditApi(page, role, dpo)
  const records = Array.from({ length: 56 }, (_, index) => ({
    id:
      index < 4
        ? [
            privacyIds.access,
            privacyIds.correction,
            privacyIds.erasure,
            privacyIds.export,
          ][index]
        : id(1000 + index),
    subjectPatientId: privacyIds.patient,
    requesterUserId: adminIds.user,
    kind: (index < 4
      ? ['access', 'correction', 'erasure', 'export'][index]
      : 'access') as 'access' | 'correction' | 'erasure' | 'export',
    status: 'open',
    submittedAt: '2026-12-01T15:00:00.000Z',
    dueAt: index < 2 ? '2026-12-08T18:00:00.000Z' : '2026-12-20T18:00:00.000Z',
    handledBy: null as string | null,
    completedAt: null as string | null,
    resolution: null as null | {
      decision: string
      explanation: string
      deleted: string[]
      preserved: string[]
    },
  }))
  const state = {
    records,
    queueReads: [] as URLSearchParams[],
    consentReads: [] as URLSearchParams[],
    posts: [] as { id: string; body: Record<string, string> }[],
    status: 200,
    consentStatus: 200,
    postStatus: 200,
    fallback: role === 'admin' && !dpo,
    unexpected: false,
    consentMismatch: false,
    hold: null as null | { kind: string; promise: Promise<void> },
    postHold: null as Promise<void> | null,
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      headers = {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization,content-type,x-request-id,x-csrf-token',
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
                : status === 409
                  ? 'CONFLICT'
                  : 'SERVICE_UNAVAILABLE',
          },
        },
        status,
      )
    if (request.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    if (path === '/v1/privacy/subject-requests') {
      const query = new URLSearchParams(url.searchParams)
      state.queueReads.push(query)
      const status = state.status
      if (state.hold?.kind === query.get('kind')) await state.hold.promise
      if (status !== 200) return fail(status)
      if (!dpo && !state.fallback) return fail(403)
      const rows = state.records.filter(
        (item) =>
          (!query.get('kind') || query.get('kind') === item.kind) &&
          (!query.get('status') || query.get('status') === item.status) &&
          (query.get('overdue') !== 'true' ||
            (item.status === 'open' &&
              item.dueAt < '2026-12-09T18:00:00.000Z')),
      )
      const start = query.has('cursor')
        ? Math.max(
            0,
            rows.findIndex((row) => row.id === query.get('cursor')) + 1,
          )
        : 0
      const items = rows.slice(start, start + 2)
      const response = subjectQueueResponse.parse({
        items,
        nextCursor: rows.length > start + 2 ? items.at(-1)?.id : null,
        summary: {
          open: rows.filter((row) => row.status === 'open').length,
          overdue: rows.filter(
            (row) =>
              row.status === 'open' && row.dueAt < '2026-12-09T18:00:00.000Z',
          ).length,
        },
        serverNow: '2026-12-09T18:00:00.000Z',
        dpoDesignated: !state.fallback,
        fallback: state.fallback,
      })
      return json(
        state.unexpected
          ? { ...response, clinicalNote: 'SEGREDO NÃO PERMITIDO' }
          : response,
      )
    }
    if (path === '/v1/privacy/consents') {
      state.consentReads.push(new URLSearchParams(url.searchParams))
      if (state.consentStatus !== 200) return fail(state.consentStatus)
      const cursor = url.searchParams.has('cursor')
      const row = {
        id: id(cursor ? 990 : 989),
        patientId: state.consentMismatch
          ? id(988)
          : url.searchParams.get('patientId'),
        action:
          url.searchParams.get('action') || (cursor ? 'accept' : 'revoke'),
        actorUserId: adminIds.user,
        source: 'portal',
        occurredAt: '2026-12-09T17:00:00.000Z',
        version: cursor ? 'v1' : 'v2',
      }
      return json(
        consentMetadataResponse.parse({
          items: [row],
          nextCursor: cursor ? null : row.id,
        }),
      )
    }
    if (/\/privacy\/subject-requests\/[^/]+\/resolve$/.test(path)) {
      const body = request.postDataJSON(),
        requestId = path.split('/').at(-2) ?? ''
      state.posts.push({ id: requestId, body })
      if (state.postHold) await state.postHold
      const item = state.records.find((item) => item.id === requestId)
      if (!item) return fail(404)
      if ([200, 409, 503].includes(state.postStatus)) {
        item.status = 'resolved'
        item.handledBy = adminIds.user
        item.completedAt = '2026-12-09T18:00:00.000Z'
        item.resolution = {
          decision: body.decision,
          explanation: body.explanation,
          deleted: [],
          preserved:
            item.kind === 'erasure'
              ? ['clinical.record', 'consent.history']
              : [],
        }
      }
      if (state.postStatus !== 200) return fail(state.postStatus)
      return json(
        subjectResolvedResponse.parse({
          requestId,
          status: 'resolved',
          resolution: item.resolution,
          exportReady:
            ['access', 'export'].includes(item.kind) &&
            body.decision === 'approved',
        }),
      )
    }
    return route.fallback()
  })
  return state
}
