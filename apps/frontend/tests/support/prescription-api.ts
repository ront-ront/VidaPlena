import { createHash } from 'node:crypto'
import type { Page } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import {
  clinicalDocumentPageResponse,
  clinicalDocumentResponse,
} from '../../../backend/src/shared/infra/http/contracts/clinical-documents'
import type { ClinicalDocument } from '../../src/services/clinical-documents'
import type {
  Medication,
  PrescriptionPayload,
} from '../../src/services/prescriptions'
import { id } from './agenda-data'
export const rxPatientId = id(11),
  rxEncounterId = id(200),
  rxStamp = '2030-05-12T12:10:00.000Z'
export const rxMedication: Medication = {
  code: 'DEV-MED-001',
  name: 'Medicamento sintético Alfa',
  activeSubstances: [
    { code: 'DEV-SUB-001', description: 'Substância sintética Alfa' },
  ],
  active: true,
  controlled: false,
  version: 'dev-1',
  source: 'Catálogo sintético de testes',
  demo: true,
}
export const rxPdf = (async () => {
  const document = await PDFDocument.create(),
    font = await document.embedFont(StandardFonts.Helvetica)
  const page = document.addPage([420, 595])
  page.drawText('Prescrição fictícia para teste de interface', {
    x: 32,
    y: 540,
    size: 15,
    font,
  })
  page.drawText('sem validade jurídica', { x: 32, y: 505, size: 18, font })
  page.drawText('Paciente e medicamento inteiramente fictícios.', {
    x: 32,
    y: 470,
    size: 12,
    font,
  })
  return Buffer.from(await document.save())
})()
export type RxFixtureDocument = ClinicalDocument & {
  payload: PrescriptionPayload
}
export function fixtureRx(n = 201): RxFixtureDocument {
  return {
    documentId: id(n),
    patientId: rxPatientId,
    encounterId: rxEncounterId,
    authorProfessionalId: id(21),
    typeCode: 'prescription',
    typeLabel: 'Prescrição',
    typeVersion: 1,
    templateVersion: '1',
    requiredSignatureLevel: 'qualified',
    examOrder: null,
    copiedFromDocumentId: null,
    files: [],
    allergyAcknowledgements: [],
    payloadVersion: 1,
    payload: {
      items: [
        {
          medicationCode: rxMedication.code,
          medicationVersion: rxMedication.version,
          medicationSnapshot: rxMedication,
          mappingStatus: 'catalog',
          name: rxMedication.name,
          activeSubstance: rxMedication.activeSubstances[0].description,
          dose: '1 unidade fictícia',
          route: 'Via de teste',
          frequency: 'Frequência de teste',
          quantity: '1 caixa fictícia',
          instructions: 'Orientação de teste',
        },
      ],
    },
    version: 1,
    status: 'draft',
    savedAt: rxStamp,
    createdAt: rxStamp,
    issuedAt: null,
    signature: null,
    verificationCode: null,
    sha256: null,
    voidEvent: null,
  }
}
export async function issuedRx(
  value = fixtureRx(),
): Promise<RxFixtureDocument> {
  const pdf = await rxPdf
  return {
    ...value,
    status: 'issued_dev',
    issuedAt: rxStamp,
    verificationCode: value.documentId.replaceAll('-', '').padEnd(43, 'a'),
    sha256: 'a'.repeat(64),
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
export async function setupPrescriptionApi(
  page: Page,
  initial?: RxFixtureDocument | Promise<RxFixtureDocument>,
) {
  const docs = new Map<string, RxFixtureDocument>()
  const first = await initial
  if (first) docs.set(first.documentId, structuredClone(first))
  const state = {
    docs,
    role: 'professional',
    scope: 'during',
    current: true,
    wrong: false,
    headerFailure: 0,
    providerMissing: false,
    patchConflict: false,
    issueConflict: false,
    extraAllergy: false,
    issueLost: false,
    saveFailure: 0,
    downloadExpired: false,
    controlled: false,
    hasAllergy: true,
    more: false,
    calls: [] as {
      method: string
      path: string
      query: string
      body: Record<string, unknown>
      authorization?: string
    }[],
  }
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (method === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const body = req.postData()
      ? (req.postDataJSON() as Record<string, unknown>)
      : {}
    state.calls.push({
      method,
      path,
      query: url.search,
      body,
      authorization: req.headers().authorization,
    })
    if (path === '/v1/auth/refresh')
      return json({
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      })
    if (path === '/v1/me')
      return json({
        id: id(90),
        patientId: null,
        roles: [state.role],
        permissions: [],
        profile: {
          fullName: 'Dra. Fictícia',
          email: 'prof@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/professionals/me/profile')
      return json({
        id: id(21),
        displayName: 'Dra. Fictícia',
        modalities: ['onsite'],
      })
    if (path === `/v1/clinical/records/${rxPatientId}/timeline`)
      return json({ items: [], nextCursor: null, restricted: false })
    if (
      path === '/v1/catalog/specialties' ||
      path === `/v1/clinical/records/${rxPatientId}/alerts`
    )
      return json({ items: [], nextCursor: null })
    if (path === '/v1/clinical/evolution-policy')
      return json({ requiredFields: ['complaint', 'conduct'] })
    if (path === `/v1/clinical/encounters/${rxEncounterId}/evolutions/draft`)
      return json({ evolution: null })
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: rxStamp,
        localDate: '2030-05-12',
      })
    if (path === `/v1/clinical/records/${rxPatientId}` && state.headerFailure)
      return json(
        { error: { code: 'NOT_FOUND_OR_FORBIDDEN' } },
        state.headerFailure,
      )
    if (path === `/v1/clinical/records/${rxPatientId}`)
      return json({
        recordId: id(100),
        recordNumber: 'VP-TESTE-001',
        patient: {
          id: rxPatientId,
          name: 'Mariana Fictícia',
          birthDate: '1990-06-15',
        },
        lastEncounterAt: rxStamp,
        firstVisit: false,
        alerts: state.hasAllergy
          ? [
              {
                id: id(60),
                patientId: rxPatientId,
                kind: 'allergy',
                term: 'Alerta sintético Alfa',
                substanceCode: 'DEV-SUB-001',
                verificationState: 'reported',
                active: true,
                version: 1,
                author: { id: id(21), name: 'Dra. Fictícia' },
                date: rxStamp,
              },
            ]
          : [],
        currentEncounter:
          state.current && state.scope === 'during'
            ? {
                id: rxEncounterId,
                appointmentId: id(1),
                status: 'in_progress',
                startedAt: rxStamp,
                endedAt: null,
              }
            : null,
        linkBasis: {
          id: id(101),
          expiresAt: new Date(Date.parse(rxStamp) + 3600000).toISOString(),
          kind: state.scope === 'emergency' ? 'emergency' : 'care_link',
          scope: state.scope,
        },
      })
    if (path === '/v1/document-types')
      return json({
        items: [
          {
            id: id(50),
            code: 'prescription',
            label: 'Prescrição',
            version: 1,
            requiredSignatureLevel: 'qualified',
            templateVersion: '1',
            active: true,
            source: 'seed',
            changedBy: null,
            changedAt: rxStamp,
          },
        ],
        provider: { kind: 'dev', developmentOnly: true, legalValidity: false },
      })
    if (path === '/v1/terminologies/medications')
      return json({
        items: [{ ...rxMedication, controlled: state.controlled }],
        nextCursor: null,
        catalogVersion: 'dev-1',
        demo: true,
      })
    if (path === `/v1/clinical/records/${rxPatientId}/documents`) {
      let items = [...docs.values()]
      if (state.scope === 'emergency')
        items = items.filter((d) => d.status !== 'draft')
      const status = url.searchParams.get('status')
      if (status) items = items.filter((d) => d.status === status)
      return json(
        clinicalDocumentPageResponse.parse({ items, nextCursor: null }),
      )
    }
    if (
      path === `/v1/clinical/encounters/${rxEncounterId}/documents/drafts` ||
      path === `/v1/clinical/encounters/${rxEncounterId}/documents/reuse`
    ) {
      if (state.saveFailure)
        return json({ error: { code: 'VALIDATION_ERROR' } }, state.saveFailure)
      let n = 201
      while (docs.has(id(n))) n++
      const source = body.sourceDocumentId
        ? docs.get(String(body.sourceDocumentId))
        : null
      const payload = source
        ? structuredClone(source.payload)
        : (body.payload as PrescriptionPayload)
      const value = fixtureRx(n)
      value.payload = {
        items: payload.items.map((item) => ({
          ...item,
          ...(item.medicationCode
            ? {
                medicationSnapshot: rxMedication,
                mappingStatus: 'catalog',
                name: rxMedication.name,
                activeSubstance: rxMedication.activeSubstances[0].description,
              }
            : { mappingStatus: 'unverified' }),
        })),
      }
      value.copiedFromDocumentId = source?.documentId ?? null
      docs.set(value.documentId, value)
      return json(clinicalDocumentResponse.parse(value), 201)
    }
    const match = path.match(
      /^\/v1\/clinical\/documents\/([^/]+)(?:\/(draft|allergy-check|issue|void))?$/,
    )
    if (match) {
      const value = docs.get(match[1]),
        action = match[2]
      if (!value)
        return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
      if (!action)
        return json(
          clinicalDocumentResponse.parse({
            ...value,
            patientId: state.wrong ? id(12) : rxPatientId,
          }),
        )
      if (action === 'draft') {
        if (state.patchConflict) {
          state.patchConflict = false
          value.version++
          value.payload.items[0].dose = 'Dose de outra aba'
          return json({ error: { code: 'CONFLICT' } }, 409)
        }
        if (body.expectedVersion !== value.version)
          return json({ error: { code: 'CONFLICT' } }, 409)
        value.payload = {
          items: (body.payload as PrescriptionPayload).items.map((item) => ({
            ...item,
            ...(item.medicationCode
              ? {
                  medicationSnapshot: rxMedication,
                  mappingStatus: 'catalog',
                  name: rxMedication.name,
                  activeSubstance: rxMedication.activeSubstances[0].description,
                }
              : { mappingStatus: 'unverified' }),
          })),
        }
        value.version++
        return json(clinicalDocumentResponse.parse(value))
      }
      if (action === 'allergy-check') {
        const allergies = state.hasAllergy
          ? [
              {
                id: id(60),
                term: 'Alerta sintético Alfa',
                verificationState: 'reported',
                version: 1,
                match: 'matched_substance',
                requiresAcknowledgement: true,
              },
              ...(state.extraAllergy
                ? [
                    {
                      id: id(61),
                      term: 'Novo alerta sintético',
                      verificationState: 'reported',
                      version: 1,
                      match: 'unmapped_alert',
                      requiresAcknowledgement: true,
                    },
                  ]
                : []),
            ]
          : []
        return json({
          documentId: value.documentId,
          version: value.version,
          allergies,
          requiredAlertIds: allergies.map((a) => a.id),
          demo: true,
        })
      }
      if (action === 'issue') {
        if (state.providerMissing)
          return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
        if (state.issueConflict) {
          state.issueConflict = false
          state.extraAllergy = true
          return json(
            {
              error: {
                code: 'CONFLICT',
                allergyConflict: {
                  documentId: value.documentId,
                  requiredAlertIds: [id(60), id(61)],
                },
              },
            },
            409,
          )
        }
        const ids = (body.acknowledgedAllergyIds ?? []) as string[]
        if (
          state.hasAllergy &&
          (!ids.includes(id(60)) ||
            (state.extraAllergy && !ids.includes(id(61))))
        )
          return json({ error: { code: 'CONFLICT' } }, 409)
        const issued = await issuedRx(value)
        issued.allergyAcknowledgements = ids.map((alertId) => ({
          alertId,
          alertVersion: 1,
          professionalId: id(21),
          acknowledgedAt: rxStamp,
        }))
        docs.set(value.documentId, issued)
        if (state.issueLost) {
          state.issueLost = false
          return route.abort('failed')
        }
        return json(clinicalDocumentResponse.parse(issued))
      }
      if (action === 'void') {
        value.status = 'voided'
        value.voidEvent = {
          id: id(700),
          reason: String(body.reason),
          replacementDocumentId: body.replacementDocumentId
            ? String(body.replacementDocumentId)
            : null,
          createdAt: rxStamp,
          authorProfessionalId: id(21),
        }
        return json(clinicalDocumentResponse.parse(value))
      }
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
            body: await rxPdf,
          })
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
