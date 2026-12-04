import type { Page } from '@playwright/test'
import {
  examResultMetadata,
  examResultReceipt,
} from '../../../backend/src/shared/infra/http/contracts/exam-results'
import {
  patientHistoryResponse,
  publishedDocumentResponse,
} from '../../../backend/src/shared/infra/http/contracts/patient-publications'
import { portalId as id, setupBookingApi } from './portal-booking-api'

export async function setupPatientWorkspaceApi(page: Page, consent = 'active') {
  const bookingOptions = { dependent: true, consent }
  const booking = await setupBookingApi(page, bookingOptions)
  const stamp = '2030-05-12T12:00:00.000Z'
  const publication = publishedDocumentResponse.parse({
    publicationId: id(501),
    patientId: id(4),
    resourceType: 'ClinicalDocument',
    resourceId: id(201),
    type: 'exam_order',
    label: 'Pedido publicado para dependente',
    date: stamp,
    publishedAt: stamp,
    signatureStatus: 'issued_dev',
    legalValidity: false,
    seal: 'sem validade jurídica',
    files: [],
  })
  const state = {
    booking,
    bookingOptions,
    publication,
    reads: [] as { path: string; query: URLSearchParams }[],
    uploads: [] as Record<string, unknown>[],
    cancelled: false,
    denied: false,
    failed: false,
    role: 'patient',
    uploadGate: null as Promise<void> | null,
  }
  function appointment() {
    const last = booking.calls.at(-1)?.body
    return last
      ? {
          id: id(8),
          patientId: last.patientId,
          professionalId: id(2),
          specialtyId: id(6),
          roomId: id(9),
          roomName: 'Sala Ipê',
          professionalName: 'Dra. Fictícia',
          specialtyName: 'Cardiologia',
          modality: last.modality,
          visitType: last.visitType,
          startsAt: last.startsAt,
          endsAt: '2030-05-12T13:00:00.000Z',
          durationMinutes: 60,
          version: state.cancelled ? 2 : 1,
          status: state.cancelled ? 'cancelled' : 'confirmed',
          bookingSource: 'portal',
          attendanceResponse: null,
        }
      : null
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (method === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    state.reads.push({ path, query: url.searchParams })
    if (path === '/v1/me' && state.role !== 'patient')
      return json({
        id: id(1),
        patientId: null,
        roles: [state.role],
        permissions: [],
        profile: {
          fullName: 'Pessoa Fictícia',
          email: 'pessoa@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/me/appointments') {
      if (state.failed)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      if (state.denied)
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 403)
      const row = appointment(),
        history = url.searchParams.get('view') === 'history'
      return json({
        items:
          row && history === state.cancelled
            ? [
                {
                  ...row,
                  selfService: {
                    deadline: '2030-05-11T12:00:00.000Z',
                    cancelAllowed: !state.cancelled,
                    rescheduleAllowed: !state.cancelled,
                  },
                  lastChange: state.cancelled
                    ? {
                        action: 'cancelled',
                        origin: 'patient',
                        occurredAt: stamp,
                      }
                    : null,
                },
              ]
            : [],
        nextCursor: null,
        serverNow: '2030-05-01T12:00:00.000Z',
        clinicTimeZone: 'America/Fortaleza',
      })
    }
    if (path === `/v1/appointments/${id(8)}/cancel`) {
      state.cancelled = true
      return json({ appointment: appointment(), notificationState: 'queued' })
    }
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        localDate: '2030-05-12',
      })
    if (path === '/v1/me/consents') return json({ items: [] })
    if (path === '/v1/me/subject-requests')
      return method === 'POST'
        ? json({ requestId: id(600), dueAt: '2030-06-01T12:00:00.000Z' }, 201)
        : json({ items: [] })
    if (path === '/v1/consent-documents/current')
      return json({
        id: id(700),
        version: 'v1',
        body: 'Termo fictício de dados.',
        effectiveAt: '2030-01-01T12:00:00.000Z',
      })
    if (path === '/v1/me/clinical-history') {
      if (url.searchParams.get('patientId') !== id(4))
        return json({ items: [], nextCursor: null })
      if (state.denied)
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 403)
      return json(
        patientHistoryResponse.parse({
          items: [
            {
              id: id(501),
              type: 'document',
              date: stamp,
              publishedAt: stamp,
              professional: { id: id(2), name: 'Dra. Fictícia' },
              specialty: { id: id(6), name: 'Cardiologia' },
              modality: 'onsite',
              summary: 'Pedido disponibilizado pela equipe',
              publishedDocument: publication,
            },
          ],
          nextCursor: null,
        }),
      )
    }
    if (path.startsWith('/v1/me/clinical-documents/'))
      return path.endsWith(id(501)) && !state.denied
        ? json(publication)
        : json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
    if (path.endsWith('/upload-context'))
      return state.denied
        ? json({ error: { code: 'CONSENT_REQUIRED' } }, 409)
        : json({
            patientId: url.searchParams.get('patientId'),
            formats: ['application/pdf', 'image/jpeg', 'image/png'],
            maxBytes: 20 * 1024 * 1024,
            maxFiles: 1,
            parameterKey: 'file.result_max_mb',
          })
    if (path.endsWith('/order-candidates'))
      return json({
        patientId: url.searchParams.get('patientId'),
        items: [
          {
            id: id(202),
            documentId: id(201),
            issuedAt: stamp,
            requester: { id: id(2), name: 'Dra. Fictícia' },
            signatureStatus: 'issued_dev',
          },
        ],
        nextCursor: null,
      })
    if (path === '/v1/clinical/exam-results' && method === 'POST') {
      await state.uploadGate
      if (state.denied)
        return json({ error: { code: 'CONSENT_REQUIRED' } }, 409)
      const raw = (request.postData() ?? '').match(
        /name="data"\r\n\r\n([\s\S]*?)\r\n--/,
      )?.[1]
      const metadata = examResultMetadata.parse(JSON.parse(raw ?? '{}'))
      state.uploads.push(metadata)
      return json(
        examResultReceipt.parse({
          resultId: id(801),
          fileId: id(802),
          patientId: metadata.patientId,
          origin: metadata.origin,
          orderId: metadata.orderId ?? null,
          receivedAt: stamp,
        }),
        201,
      )
    }
    return route.fallback()
  })
  return state
}
