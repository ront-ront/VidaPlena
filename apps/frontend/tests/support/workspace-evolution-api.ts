import type { Page } from '@playwright/test'
import { id, row } from './agenda-data'

const patientId = id(11),
  encounterId = id(200),
  evolutionId = id(201)
const stamp = '2030-05-12T12:10:00.000Z',
  hash = 'a'.repeat(64)
function draft() {
  return {
    evolutionId,
    encounterId,
    patientId,
    authorProfessionalId: id(21),
    status: 'draft' as const,
    draftVersion: 1,
    savedAt: stamp,
    complaint: 'Queixa persistida fictícia',
    history: '',
    physicalExam: '',
    diagnosticHypotheses: '',
    conduct: 'Conduta persistida fictícia',
    diagnosisCodes: [] as {
      code: string
      version: string
      description: string
      source: string
      demo: boolean
    }[],
  }
}
function finalized(value: Omit<ReturnType<typeof draft>, 'status'> = draft()) {
  return {
    ...value,
    status: 'finalized' as const,
    patient: {
      id: patientId,
      name: 'Mariana Fictícia',
      birthDate: '1990-06-15',
    },
    author: { id: id(21), name: 'Dra. Fictícia' },
    finalizedAt: stamp,
    contentHash: hash,
    integrityVersion: 1,
    attachments: [],
    addenda: [] as {
      addendumId: string
      originalEvolutionId: string
      authorProfessionalId: string
      author: { id: string; name: string }
      reason: string
      correctionText: string
      createdAt: string
      contentHash: string
    }[],
    legalSignatureStatus: 'not_provided',
  }
}
export async function setupEvolutionApi(page: Page) {
  const state = {
    appointmentId: id(1),
    value: draft() as ReturnType<typeof draft> | ReturnType<typeof finalized>,
    role: 'professional',
    scope: 'during',
    userId: id(90),
    professionalId: id(21),
    current: true,
    recordDenied: false,
    lookupWrong: false,
    missing: false,
    sessionExpired: false,
    failure: '' as '' | 'network' | 'lost' | 'conflict' | 'invalid' | 'session',
    finalizeLost: false,
    hold: null as Promise<void> | null,
    calls: [] as {
      method: string
      path: string
      body: Record<string, unknown>
      nonce?: string
    }[],
    updates: 0,
  }
  const replays = new Map<string, unknown>()
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname,
      method = req.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (method === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    const body = req.postData()
      ? (req.postDataJSON() as Record<string, unknown>)
      : {}
    state.calls.push({
      method,
      path,
      body,
      nonce: req.headers()['idempotency-key'],
    })
    if (path === '/v1/auth/refresh')
      return state.sessionExpired
        ? json({ error: { code: 'UNAUTHENTICATED' } }, 401)
        : json({
            accessToken: 'test-only',
            expiresAt: new Date(Date.now() + 3600000).toISOString(),
          })
    if (path === '/v1/auth/login') {
      state.sessionExpired = false
      return json({
        status: 'authenticated',
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      })
    }
    if (path === '/v1/me')
      return json({
        id: state.userId,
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
        id: state.professionalId,
        displayName: 'Dra. Fictícia',
        modalities: ['onsite'],
      })
    if (path === '/v1/scheduling/context')
      return json({
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        localDate: '2030-05-12',
      })
    if (path === '/v1/clinical/evolution-policy')
      return json({ requiredFields: ['complaint', 'conduct'] })
    if (path === `/v1/clinical/records/${patientId}`)
      return state.recordDenied
        ? json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
        : json({
            recordId: id(100),
            recordNumber: 'VP-TESTE-001',
            patient: {
              id: patientId,
              name: 'Mariana Fictícia',
              birthDate: '1990-06-15',
            },
            lastEncounterAt: stamp,
            firstVisit: false,
            alerts: [],
            currentEncounter: state.current
              ? {
                  id: encounterId,
                  appointmentId: state.appointmentId,
                  status:
                    state.value.status === 'finalized'
                      ? 'completed'
                      : 'in_progress',
                  startedAt: stamp,
                  endedAt: state.value.status === 'finalized' ? stamp : null,
                }
              : null,
            linkBasis: {
              id: id(101),
              kind: 'care_link',
              scope: state.scope,
              expiresAt: new Date(Date.parse(stamp) + 3600000).toISOString(),
            },
          })
    if (path === `/v1/clinical/records/${patientId}/timeline`)
      return json({ items: [], nextCursor: null, restricted: false })
    if (path === '/v1/catalog/specialties')
      return json({ items: [], nextCursor: null })
    if (path === '/v1/agenda/day')
      return json({
        items: [row(1)],
        nextCursor: null,
        localDate: '2030-05-12',
        clinicTimeZone: 'America/Fortaleza',
        serverNow: stamp,
        totals: { all: 1, confirmed: 1, noShow: 0 },
      })
    if (path === '/v1/clinical/encounters' && method === 'POST') {
      state.current = true
      return json(
        {
          encounter: {
            id: encounterId,
            appointmentId: state.appointmentId,
            status: 'in_progress',
            startedAt: stamp,
            endedAt: null,
          },
        },
        201,
      )
    }
    if (
      path === `/v1/clinical/encounters/${encounterId}/evolutions/draft` &&
      method === 'GET'
    ) {
      if (state.value.status === 'finalized')
        return json(
          {
            error: {
              code: 'CONFLICT',
              draftConflict: {
                evolutionId,
                currentDraftVersion: state.value.draftVersion,
                savedAt: stamp,
                status: 'finalized',
              },
            },
          },
          409,
        )
      return json({
        evolution: state.missing
          ? null
          : {
              ...state.value,
              ...(state.lookupWrong ? { patientId: id(12) } : {}),
            },
      })
    }
    const receipt = () => ({
      evolutionId,
      draftVersion: state.value.draftVersion,
      savedAt: stamp,
      status: 'draft',
    })
    if (
      (path === `/v1/clinical/evolutions/${evolutionId}/draft` &&
        method === 'PATCH') ||
      (path === `/v1/clinical/encounters/${encounterId}/evolutions/draft` &&
        method === 'POST')
    ) {
      if (state.hold) await state.hold
      const nonce = req.headers()['idempotency-key']
      if (nonce && replays.has(nonce)) return json(replays.get(nonce))
      if (state.failure === 'session') {
        state.sessionExpired = true
        state.failure = ''
        return json({ error: { code: 'UNAUTHENTICATED' } }, 401)
      }
      if (state.failure === 'network') return route.abort('failed')
      if (state.failure === 'invalid')
        return json({ error: { code: 'VALIDATION_ERROR' } }, 400)
      if (state.failure === 'conflict') {
        state.failure = ''
        state.value = {
          ...draft(),
          draftVersion: 2,
          conduct: 'Conduta de outra aba',
        }
        return json(
          {
            error: {
              code: 'CONFLICT',
              draftConflict: {
                evolutionId,
                currentDraftVersion: 2,
                savedAt: stamp,
                status: 'draft',
              },
            },
          },
          409,
        )
      }
      if (
        method === 'PATCH' &&
        body.expectedDraftVersion !== state.value.draftVersion
      )
        return json({ error: { code: 'CONFLICT' } }, 409)
      const { expectedDraftVersion: _version, diagnosisCodes, ...texts } = body
      state.value = {
        ...state.value,
        ...texts,
        draftVersion: method === 'POST' ? 1 : state.value.draftVersion + 1,
        diagnosisCodes: diagnosisCodes
          ? (diagnosisCodes as { code: string; version: string }[]).map(
              (c) => ({
                ...c,
                description: 'Diagnóstico sintético de teste',
                source: 'Catálogo fictício',
                demo: true,
              }),
            )
          : state.value.diagnosisCodes,
      }
      state.missing = false
      state.updates++
      const saved = receipt()
      if (nonce) replays.set(nonce, saved)
      if (state.failure === 'lost') {
        state.failure = ''
        return route.abort('failed')
      }
      return json(saved, method === 'POST' ? 201 : 200)
    }
    if (path === `/v1/clinical/evolutions/${evolutionId}/finalize`) {
      if (body.expectedDraftVersion !== state.value.draftVersion)
        return json({ error: { code: 'CONFLICT' } }, 409)
      state.value = finalized(state.value)
      if (state.finalizeLost) {
        state.finalizeLost = false
        return route.abort('failed')
      }
      return json({
        evolutionId,
        status: 'finalized',
        finalizedAt: stamp,
        contentHash: hash,
        integrityVersion: 1,
        legalSignatureStatus: 'not_provided',
      })
    }
    if (path === `/v1/clinical/evolutions/${evolutionId}` && method === 'GET')
      return json(state.value)
    if (path === `/v1/clinical/evolutions/${evolutionId}/addenda`) {
      if (state.value.status !== 'finalized')
        return json({ error: { code: 'CONFLICT' } }, 409)
      const result = {
        addendumId: id(300 + state.value.addenda.length),
        originalEvolutionId: evolutionId,
        authorProfessionalId: id(21),
        author: { id: id(21), name: 'Dra. Fictícia' },
        reason: String(body.reason),
        correctionText: String(body.correctionText),
        createdAt: stamp,
        contentHash: 'b'.repeat(64),
      }
      state.value.addenda.push(result)
      return json(result, 201)
    }
    if (path === '/v1/clinical/evolutions/mine')
      return json({
        items: [
          {
            evolutionId,
            encounterId,
            patientId,
            finalizedAt: stamp,
            summary: 'Evolução de autoria própria',
          },
        ],
        nextCursor: null,
      })
    if (path === '/v1/terminologies/cid10')
      return json({
        items: [
          {
            code: 'DEV-CID-001',
            description: 'Diagnóstico sintético de teste',
            version: 'dev-1',
            source: 'Catálogo fictício',
            demo: true,
          },
        ],
        nextCursor: null,
        catalogVersion: 'dev-1',
        demo: true,
      })
    return route.fallback()
  })
  return state
}
