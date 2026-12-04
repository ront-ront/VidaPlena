import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { textDocumentSchema } from '../../../backend/src/application/validation/text-document'
import {
  clinicalDocumentPageResponse,
  clinicalDocumentResponse,
} from '../../../backend/src/shared/infra/http/contracts/clinical-documents'
import {
  documentContextResponse,
  documentEncounterPageResponse,
} from '../../../backend/src/shared/infra/http/contracts/text-documents'
import {
  type TextDocument,
  type TextDocumentCode,
  textDocumentCodes,
  textDocumentLabels,
} from '../../src/services/text-documents'
import { id } from './agenda-data'
import {
  fixtureRx,
  rxEncounterId,
  rxPatientId,
  rxStamp,
  setupPrescriptionApi,
} from './prescription-api'

export {
  rxEncounterId as textEncounterId,
  rxPatientId as textPatientId,
  rxStamp as textStamp,
}

const textPdf = (async () => {
  const doc = await PDFDocument.create(),
    font = await doc.embedFont(StandardFonts.Helvetica),
    page = doc.addPage([420, 595])
  page.drawText('Documento clínico fictício', { x: 30, y: 540, size: 18, font })
  page.drawText('sem validade jurídica', { x: 30, y: 500, size: 16, font })
  return Buffer.from(await doc.save())
})()
export function fixtureText(
  code: TextDocumentCode = 'certificate',
  n = 201,
): TextDocument {
  return {
    ...fixtureRx(n),
    typeCode: code,
    typeLabel: textDocumentLabels[code],
    requiredSignatureLevel: code === 'declaration' ? 'simple' : 'qualified',
    payload: {
      templateVersion: '1',
      body: 'Conteúdo clínico fictício do documento.',
    },
  }
}
export async function issuedText(value = fixtureText()): Promise<TextDocument> {
  const pdf = await textPdf
  return {
    ...value,
    status: 'issued_dev',
    issuedAt: rxStamp,
    sha256: 'a'.repeat(64),
    verificationCode: value.documentId.replaceAll('-', '').padEnd(43, 'a'),
    files: [
      {
        id: id(500 + Number(value.documentId.split('-').at(-1))),
        contentType: 'application/pdf',
        size: pdf.length,
        sha256: createHash('sha256').update(pdf).digest('hex'),
      },
    ],
    signature: {
      provider: 'dev',
      level: value.requiredSignatureLevel,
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
export async function setupTextDocumentsApi(
  page: Page,
  initial?: TextDocument | Promise<TextDocument>,
) {
  const base = await setupPrescriptionApi(page),
    docs = new Map<string, TextDocument>(),
    first = await initial
  if (first) docs.set(first.documentId, structuredClone(first))
  const state = {
    base,
    docs,
    completed: false,
    moreEncounters: false,
    writerDenied: false,
    wrongContext: false,
    providerMissing: false,
    modelMissing: false,
    typeVersion: 1,
    declarationQualified: false,
    patchConflict: false,
    saveFailure: 0,
    issueLost: false,
    headerDenied: false,
    downloadExpired: false,
    calls: [] as {
      method: string
      path: string
      query: string
      body: Record<string, unknown>
      authorization?: string
    }[],
  }
  const type = (code: TextDocumentCode) => ({
    id: id(50 + textDocumentCodes.indexOf(code)),
    code,
    label: textDocumentLabels[code],
    version: state.typeVersion,
    requiredSignatureLevel:
      code === 'declaration' && !state.declarationQualified
        ? ('simple' as const)
        : ('qualified' as const),
    templateVersion: '1',
    active: true,
    source: 'seed' as const,
    changedBy: null,
    changedAt: rxStamp,
  })
  const encounter = (n = 200) => ({
    id: id(n),
    status: state.completed ? ('completed' as const) : ('in_progress' as const),
    appointmentId: id(n - 199),
    startedAt: n === 202 ? '2030-05-11T12:10:00.000Z' : rxStamp,
    endedAt: state.completed ? rxStamp : null,
    appointmentStartsAt: n === 202 ? '2030-05-11T12:10:00.000Z' : rxStamp,
    appointmentEndsAt: '2030-05-12T13:10:00.000Z',
    specialtyId: id(50),
    modality: 'onsite' as const,
  })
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
    if (path === `/v1/clinical/records/${rxPatientId}` && state.headerDenied)
      return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
    if (path === '/v1/document-types')
      return json({
        items: textDocumentCodes.map(type),
        provider: {
          kind: state.providerMissing ? 'disabled' : 'dev',
          developmentOnly: !state.providerMissing,
          legalValidity: false,
        },
      })
    if (path === `/v1/clinical/records/${rxPatientId}/document-encounters`)
      return json(
        documentEncounterPageResponse.parse({
          patientId: rxPatientId,
          items:
            state.moreEncounters && url.searchParams.has('cursor')
              ? [encounter(202)]
              : [encounter()],
          nextCursor:
            state.moreEncounters && !url.searchParams.has('cursor')
              ? rxEncounterId
              : null,
        }),
      )
    const ctx = path.match(
      /^\/v1\/clinical\/encounters\/([^/]+)\/document-context$/,
    )
    if (ctx) {
      if (state.writerDenied)
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
      if (state.modelMissing)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      const code = url.searchParams.get('typeCode') as TextDocumentCode
      return json(
        documentContextResponse.parse({
          patient: {
            id: state.wrongContext ? id(12) : rxPatientId,
            name: 'Mariana Fictícia',
            birthDate: '1990-06-15',
          },
          recordNumber: 'VP-TESTE-001',
          encounter: encounter(Number(ctx[1].split('-').at(-1))),
          signer: {
            id: id(21),
            name: 'Dra. Fictícia',
            council: { type: 'CRM', number: 'TESTE-001', region: 'CE' },
          },
          type: type(code),
          initialPayload: { templateVersion: '1', body: '' },
        }),
      )
    }
    if (path === `/v1/clinical/records/${rxPatientId}/documents`) {
      const code = url.searchParams.get('typeCode'),
        status = url.searchParams.get('status')
      let items = [...docs.values()].filter(
        (d) =>
          (!code || d.typeCode === code) && (!status || d.status === status),
      )
      if (base.scope === 'emergency')
        items = items.filter((d) => d.status !== 'draft')
      return json(
        clinicalDocumentPageResponse.parse({ items, nextCursor: null }),
      )
    }
    const create = path.match(
      /^\/v1\/clinical\/encounters\/([^/]+)\/documents\/(drafts|reuse)$/,
    )
    if (create && method === 'POST') {
      if (state.saveFailure)
        return json({ error: { code: 'VALIDATION_ERROR' } }, state.saveFailure)
      const source = body.sourceDocumentId
          ? docs.get(String(body.sourceDocumentId))
          : null,
        payload = textDocumentSchema.safeParse(source?.payload ?? body.payload),
        code = (source?.typeCode ?? body.typeCode) as TextDocumentCode
      if (!payload.success)
        return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
      const value = {
        ...fixtureText(code, docs.size + 201),
        encounterId: create[1],
        typeVersion: state.typeVersion,
        requiredSignatureLevel: type(code).requiredSignatureLevel,
        payload: payload.data,
        copiedFromDocumentId: source?.documentId ?? null,
      }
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
      if (!match[2]) return json(clinicalDocumentResponse.parse(document))
      if (match[2] === 'draft') {
        if (state.patchConflict) {
          state.patchConflict = false
          document.version++
          document.payload.body = 'Conteúdo salvo por outra aba.'
          return json({ error: { code: 'CONFLICT' } }, 409)
        }
        const payload = textDocumentSchema.safeParse(body.payload)
        if (!payload.success || state.saveFailure)
          return json(
            { error: { code: 'VALIDATION_ERROR' } },
            state.saveFailure || 400,
          )
        if (body.expectedVersion !== document.version)
          return json({ error: { code: 'CONFLICT' } }, 409)
        document.payload = payload.data
        document.version++
        document.typeVersion = state.typeVersion
        document.requiredSignatureLevel = type(
          document.typeCode,
        ).requiredSignatureLevel
        return json(clinicalDocumentResponse.parse(document))
      }
      if (match[2] === 'issue') {
        if (state.providerMissing)
          return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
        if (!document.payload.body.trim())
          return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
        if (document.typeVersion !== state.typeVersion)
          return json({ error: { code: 'CONFLICT' } }, 409)
        const value = await issuedText(document)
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
        replacementDocumentId: body.replacementDocumentId
          ? String(body.replacementDocumentId)
          : null,
        createdAt: rxStamp,
        authorProfessionalId: id(21),
      }
      return json(clinicalDocumentResponse.parse(document))
    }
    if (path.endsWith('/download-link'))
      return json({
        url: `/v1/file-download/${'a'.repeat(60)}`,
        expiresAt: new Date(Date.now() + 120000).toISOString(),
      })
    if (path.startsWith('/v1/file-download/'))
      return state.downloadExpired
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : route.fulfill({
            status: 200,
            headers: { ...headers, 'Content-Type': 'application/pdf' },
            body: await textPdf,
          })
    return route.fallback()
  })
  return state
}
