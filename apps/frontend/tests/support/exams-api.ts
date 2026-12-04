import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { examOrderInputSchema } from '../../../backend/src/application/validation/exam-order'
import {
  clinicalDocumentPageResponse,
  clinicalDocumentResponse,
} from '../../../backend/src/shared/infra/http/contracts/clinical-documents'
import { pendingExamOrderResponse } from '../../../backend/src/shared/infra/http/contracts/exam-orders'
import { examResultPage } from '../../../backend/src/shared/infra/http/contracts/exam-results'
import type {
  ExamOrderDocument,
  ExamOrderPayload,
  ExamResult,
} from '../../src/services/exams'
import { id, row } from './agenda-data'
import {
  fixtureRx,
  rxEncounterId,
  rxPatientId,
  rxStamp,
  setupPrescriptionApi,
} from './prescription-api'

export {
  rxEncounterId as examEncounterId,
  rxPatientId as examPatientId,
  rxStamp as examStamp,
}
export const examTerm = {
  code: 'DEV-TUSS-001',
  description: 'Exame sintético Alfa',
  version: 'dev-tuss-1',
  source: 'Tabela sintética de teste',
  demo: true,
}
export const examPdf = (async () => {
  const document = await PDFDocument.create(),
    font = await document.embedFont(StandardFonts.Helvetica),
    page = document.addPage([420, 595])
  page.drawText('Pedido fictício de exame', { x: 32, y: 540, size: 18, font })
  page.drawText('sem validade jurídica', { x: 32, y: 510, size: 16, font })
  page.drawText('Conteúdo sintético para teste.', {
    x: 32,
    y: 480,
    size: 12,
    font,
  })
  return Buffer.from(await document.save())
})()
export const examPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aB8sAAAAASUVORK5CYII=',
  'base64',
)
export function fixtureExam(n = 201): ExamOrderDocument {
  return {
    ...fixtureRx(n),
    typeCode: 'exam_order',
    typeLabel: 'Pedido de exames',
    payload: {
      privateVisit: true,
      exams: [
        {
          description: 'Exame particular fictício',
          indication: 'Indicação clínica de teste',
          procedureSnapshot: null,
        },
      ],
    },
  }
}
export async function issuedExam(
  value = fixtureExam(),
): Promise<ExamOrderDocument> {
  const pdf = await examPdf,
    sha256 = createHash('sha256').update(pdf).digest('hex')
  return {
    ...value,
    status: 'issued_dev',
    issuedAt: rxStamp,
    verificationCode: value.documentId.replaceAll('-', '').padEnd(43, 'a'),
    sha256: 'a'.repeat(64),
    examOrder: {
      id: id(600 + Number(value.documentId.split('-').at(-1))),
      resultReceivedAt: null,
    },
    files: [
      {
        id: id(500 + Number(value.documentId.split('-').at(-1))),
        contentType: 'application/pdf',
        size: pdf.length,
        sha256,
      },
    ],
    signature: {
      provider: 'dev',
      level: 'qualified',
      signer: {
        id: value.authorProfessionalId,
        name: 'Dra. Fictícia',
        council: { type: 'CRM', region: 'CE', number: 'TESTE-001' },
      },
      signedAt: rxStamp,
      version: 'dev-v1',
      sha256: 'a'.repeat(64),
      legalValidity: false,
      seal: 'sem validade jurídica',
    },
  }
}
export async function fixtureResult(
  n: number,
  document?: ExamOrderDocument,
  image = false,
): Promise<ExamResult> {
  const bytes = image ? examPng : await examPdf
  return {
    id: id(n),
    patientId: rxPatientId,
    recordId: id(100),
    orderId: document?.examOrder?.id ?? null,
    orderDocumentId: document?.documentId ?? null,
    requester: document ? { id: id(21), name: 'Dra. Fictícia' } : null,
    submittedBy: id(91),
    receivedAt: rxStamp,
    origin: document ? 'ordered' : 'external',
    file: {
      id: id(n + 1000),
      contentType: image ? 'image/png' : 'application/pdf',
      size: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      scanStatus: 'skipped_dev',
    },
  }
}
export async function setupExamsApi(
  page: Page,
  initial?: ExamOrderDocument | Promise<ExamOrderDocument>,
) {
  const base = await setupPrescriptionApi(page),
    docs = new Map<string, ExamOrderDocument>(),
    first = await initial
  if (first) docs.set(first.documentId, structuredClone(first))
  const state = {
    base,
    docs,
    results: [] as ExamResult[],
    pending: false,
    thresholdDays: 7,
    more: false,
    documentMore: false,
    invalidTuss: false,
    patchConflict: false,
    providerMissing: false,
    issueLost: false,
    wrongResult: false,
    wrongDocument: false,
    downloadExpired: false,
    saveFailure: 0,
    calls: [] as {
      method: string
      path: string
      query: string
      body: Record<string, unknown>
      authorization?: string
    }[],
  }
  const stored = (input: unknown): ExamOrderPayload | null => {
    const parsed = examOrderInputSchema.safeParse(input)
    if (!parsed.success || state.invalidTuss) return null
    return {
      ...parsed.data,
      exams: parsed.data.exams.map((e) =>
        e.tussCode
          ? {
              ...e,
              description: examTerm.description,
              procedureSnapshot: {
                ...examTerm,
                code: e.tussCode,
                version: e.tussVersion ?? examTerm.version,
              },
            }
          : { ...e, procedureSnapshot: null },
      ),
    }
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method()
    if (method === 'OPTIONS') return route.fallback()
    const body = req.postData()
        ? (req.postDataJSON() as Record<string, unknown>)
        : {},
      headers = {
        'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
        'Access-Control-Allow-Credentials': 'true',
        'Access-Control-Allow-Headers':
          'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
        'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
      }
    const json = (value: unknown, status = 200) =>
      route.fulfill({ status, headers, json: value })
    state.calls.push({
      method,
      path,
      query: url.search,
      body,
      authorization: req.headers().authorization,
    })
    if (path === '/v1/document-types')
      return json({
        items: [
          {
            id: id(51),
            code: 'exam_order',
            label: 'Pedido de exames',
            version: 1,
            requiredSignatureLevel: 'qualified',
            templateVersion: '1',
            active: true,
            source: 'seed',
            changedBy: null,
            changedAt: rxStamp,
          },
        ],
        provider: {
          kind: state.providerMissing ? 'disabled' : 'dev',
          developmentOnly: !state.providerMissing,
          legalValidity: false,
        },
      })
    if (path === '/v1/terminologies/tuss')
      return json({
        items: [examTerm],
        nextCursor: null,
        catalogVersion: examTerm.version,
        demo: true,
      })
    if (path === '/v1/agenda/day')
      return json({
        items: [row(1, 'confirmed')],
        nextCursor: null,
        localDate: '2030-05-12',
        clinicTimeZone: 'America/Fortaleza',
        serverNow: rxStamp,
        totals: { all: 1, confirmed: 1, noShow: 0 },
      })
    if (path === '/v1/clinical/exam-orders/pending') {
      const items = [...docs.values()]
        .filter(
          (d) =>
            state.pending &&
            d.examOrder &&
            !d.examOrder.resultReceivedAt &&
            d.status !== 'voided',
        )
        .map((d) => ({
          orderId: d.examOrder?.id,
          documentId: d.documentId,
          patient: { id: rxPatientId, name: 'Mariana Fictícia' },
          orderedAt: d.issuedAt,
          signatureStatus: d.status,
        }))
      return json(
        pendingExamOrderResponse.parse({
          items,
          nextCursor: null,
          thresholdDays: state.thresholdDays,
          asOf: new Date(
            Date.parse(rxStamp) + (state.thresholdDays + 1) * 86400000,
          ).toISOString(),
        }),
      )
    }
    if (path === `/v1/clinical/records/${rxPatientId}/documents`) {
      const status = url.searchParams.get('status'),
        cursor = url.searchParams.get('cursor')
      let items = [...docs.values()].filter(
        (d) => !status || d.status === status,
      )
      if (base.scope === 'emergency')
        items = items.filter((d) => d.status !== 'draft')
      const more = state.documentMore && !cursor && items.length > 1
      return json(
        clinicalDocumentPageResponse.parse({
          items: more ? items.slice(0, 1) : cursor ? items.slice(1) : items,
          nextCursor: more ? items[0].documentId : null,
        }),
      )
    }
    if (path === `/v1/clinical/records/${rxPatientId}/exam-results`) {
      const orderId = url.searchParams.get('orderId'),
        cursor = url.searchParams.get('cursor')
      const items = state.results.filter(
          (r) => !orderId || r.orderId === orderId,
        ),
        more = state.more && !cursor && items.length > 1
      const page = examResultPage.parse({
        items: more ? items.slice(0, 1) : cursor ? items.slice(1) : items,
        nextCursor: more ? items[0].id : null,
      })
      if (state.wrongResult && page.items[0]) page.items[0].patientId = id(12)
      return json(page)
    }
    if (
      path === `/v1/clinical/encounters/${rxEncounterId}/documents/drafts` &&
      method === 'POST'
    ) {
      if (state.saveFailure)
        return json({ error: { code: 'VALIDATION_ERROR' } }, state.saveFailure)
      const payload = stored(body.payload)
      if (!payload) return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
      const value = { ...fixtureExam(docs.size + 201), payload }
      docs.set(value.documentId, value)
      return json(clinicalDocumentResponse.parse(value), 201)
    }
    const match = path.match(
      /^\/v1\/clinical\/documents\/([^/]+)(?:\/(draft|issue|void))?$/,
    )
    if (match) {
      const document = docs.get(match[1])
      if (!document)
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
      if (!match[2])
        return json(
          clinicalDocumentResponse.parse({
            ...document,
            ...(state.wrongDocument ? { patientId: id(12) } : {}),
          }),
        )
      if (match[2] === 'draft') {
        if (state.patchConflict) {
          state.patchConflict = false
          document.version++
          document.payload.exams[0].indication = 'Indicação de outra aba'
          return json({ error: { code: 'CONFLICT' } }, 409)
        }
        const payload = stored(body.payload)
        if (!payload) return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
        if (body.expectedVersion !== document.version)
          return json({ error: { code: 'CONFLICT' } }, 409)
        document.payload = payload
        document.version++
        return json(clinicalDocumentResponse.parse(document))
      }
      if (match[2] === 'issue') {
        if (state.providerMissing)
          return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
        const value = await issuedExam(document)
        docs.set(value.documentId, value)
        if (state.issueLost) {
          state.issueLost = false
          return route.abort('failed')
        }
        return json(clinicalDocumentResponse.parse(value))
      }
      document.status = 'voided'
      document.voidEvent = {
        id: id(930),
        reason: String(body.reason),
        replacementDocumentId: null,
        createdAt: rxStamp,
        authorProfessionalId: id(21),
      }
      return json(clinicalDocumentResponse.parse(document))
    }
    if (path.endsWith('/download-link'))
      return json({
        url: `/v1/file-download/${path.split('/')[3].replaceAll('-', '').padEnd(60, 'a')}`,
        expiresAt: new Date(Date.now() + 120000).toISOString(),
      })
    if (path.startsWith('/v1/file-download/')) {
      if (state.downloadExpired)
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
      const result = state.results.find((r) =>
          path.endsWith(r.file.id.replaceAll('-', '').padEnd(60, 'a')),
        ),
        png = result?.file.contentType === 'image/png'
      return route.fulfill({
        status: 200,
        headers: {
          ...headers,
          'Content-Type': png ? 'image/png' : 'application/pdf',
        },
        body: png ? examPng : await examPdf,
      })
    }
    return route.fallback()
  })
  return state
}
