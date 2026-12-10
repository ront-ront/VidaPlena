import type { Page } from '@playwright/test'
import { reportCatalog } from '../../../backend/src/domain/rules/reports'
import {
  reportHistoryResponse,
  reportJobResponse,
  reportRequestResponse,
  reportTypesResponse,
} from '../../../backend/src/shared/infra/http/contracts/reports'
import { id } from './agenda-data'
import { setupManagementApi } from './management-api'

export const reportIds = { job: id(960), other: id(961), last: id(962) }
export function readyReport(jobId = reportIds.job) {
  return reportJobResponse.parse({
    jobId,
    type: 'indicators',
    status: 'ready',
    requestedAt: '2026-12-09T18:00:00.000Z',
    filters: { from: '2026-12-01', to: '2026-12-31' },
    expiresAt: '2099-12-31T18:00:00.000Z',
    rowCount: 120,
    preview: {
      columns: [
        'indicador',
        'dimensao',
        'valor',
        'denominador',
        'suprimido',
        'dados_insuficientes',
      ],
      rows: Array.from({ length: 12 }, (_, index) => [
        `Métrica ${index + 1}`,
        'Geral',
        '0,5',
        '20',
        'não',
        'não',
      ]),
    },
    downloadToken: {
      url: `/v1/file-download/${'a'.repeat(64)}`,
      expiresAt: '2099-12-31T18:00:00.000Z',
    },
  })
}
export async function setupReportsApi(page: Page, role = 'manager') {
  await setupManagementApi(page, role)
  const state = {
    posts: [] as { key: string; body: Record<string, unknown> }[],
    getReads: [] as string[],
    historyReads: [] as string[],
    downloads: 0,
    mode: 'sync',
    postStatus: 200,
    jobStatus: 200,
    catalogStatus: 200,
    historyStatus: 200,
    linkExpiresOnce: false,
    mime: 'text/csv; charset=utf-8',
    unexpected: false,
    hold: null as Promise<void> | null,
    job: readyReport(),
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
    const failure = (status: number) =>
      json(
        {
          error: {
            code:
              status === 403
                ? 'FORBIDDEN'
                : status === 404
                  ? 'NOT_FOUND_OR_FORBIDDEN'
                  : 'SERVICE_UNAVAILABLE',
          },
        },
        status,
      )
    if (request.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    if (path === '/v1/management/reports/types') {
      if (state.catalogStatus !== 200) return failure(state.catalogStatus)
      return json(
        reportTypesResponse.parse({
          version: 'operational-v1',
          types: reportCatalog.filter((item) => item.id !== 'audit'),
          policy: {
            syncMaxRows: 5000,
            syncTimeoutSeconds: 10,
            previewMaxRows: 20,
          },
          timeZone: 'America/Fortaleza',
        }),
      )
    }
    if (path === '/v1/management/reports' && request.method() === 'POST') {
      const body = request.postDataJSON()
      state.posts.push({ key: request.headers()['idempotency-key'], body })
      if (state.hold) await state.hold
      if (state.postStatus !== 200) return failure(state.postStatus)
      state.job = reportJobResponse.parse({
        ...state.job,
        type: body.type,
        filters: body.filters,
      })
      if (state.mode === 'async') {
        state.job = reportJobResponse.parse({
          jobId: state.job.jobId,
          type: body.type,
          status: 'queued',
          requestedAt: state.job.requestedAt,
          filters: body.filters,
        })
        return json(
          reportRequestResponse.parse({
            mode: 'async',
            jobId: state.job.jobId,
            status: 'queued',
          }),
          202,
        )
      }
      return json(
        reportRequestResponse.parse({
          ...state.job,
          mode: 'sync',
          status: 'ready',
        }),
      )
    }
    if (path === '/v1/management/reports') {
      state.historyReads.push(url.search)
      if (state.historyStatus !== 200) return failure(state.historyStatus)
      const job = url.searchParams.has('cursor')
        ? readyReport(reportIds.last)
        : state.job
      return json(
        reportHistoryResponse.parse({
          items: [
            {
              jobId: job.jobId,
              type: job.type,
              status: job.status,
              filters: job.filters,
              requestedAt: job.requestedAt,
              expiresAt: job.expiresAt ?? null,
            },
          ],
          nextCursor: url.searchParams.has('cursor') ? null : reportIds.job,
        }),
      )
    }
    if (path.startsWith('/v1/management/reports/')) {
      state.getReads.push(path.split('/').at(-1) ?? '')
      if (state.jobStatus !== 200) return failure(state.jobStatus)
      if (path.endsWith(reportIds.other)) return failure(404)
      return json({
        ...state.job,
        ...(state.unexpected ? { patientName: 'SEGREDO INESPERADO' } : {}),
      })
    }
    if (path.startsWith('/v1/file-download/')) {
      state.downloads++
      if (state.linkExpiresOnce && state.downloads === 1)
        return json({ error: { code: 'TOKEN_EXPIRED' } }, 410)
      return route.fulfill({
        headers: {
          ...headers,
          'Content-Type': state.mime,
          'Content-Disposition': 'attachment; filename="relatorio.csv"',
        },
        body: '\uFEFFindicador;valor\r\nOcupação;0,5\r\n',
      })
    }
    return route.fallback()
  })
  return state
}
