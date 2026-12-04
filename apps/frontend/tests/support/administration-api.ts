import type { Page } from '@playwright/test'
import { id } from './agenda-data'

export const adminIds = {
  user: id(900),
  account: id(901),
  invited: id(905),
  specialty: id(902),
  professional: id(903),
  term: id(904),
}
export async function setupAdministrationApi(page: Page, role = 'admin') {
  const account = {
    id: adminIds.account,
    fullName: 'Dra. Fictícia',
    email: 'prof@example.test',
    status: 'active',
    roles: ['professional'],
    permissions: [],
    lastLoginAt: null,
    reviewRequiredAt: null,
  }
  const state = {
    calls: [] as {
      path: string
      method: string
      body: Record<string, unknown>
    }[],
    accounts: [account],
    specialties: [
      {
        id: adminIds.specialty,
        code: 'CLINICA',
        name: 'Clínica geral',
        active: true,
        allowedModalities: ['onsite'],
        defaultMinutesFirst: 30,
        defaultMinutesReturn: 20,
        version: 1,
      },
    ],
    professionals: [] as Record<string, unknown>[],
    rules: [] as Record<string, unknown>[],
    version: 1,
    current: null as {
      id: string
      version: string
      body: string
      effectiveAt: string
    } | null,
    usersError: false,
    hold: null as Promise<void> | null,
  }
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname,
      method = request.method()
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const body =
      request.postData() &&
      request.headers()['content-type']?.includes('application/json')
        ? request.postDataJSON()
        : {}
    state.calls.push({ path, method, body })
    if (path === '/v1/auth/refresh')
      return json({
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      })
    if (path === '/v1/me')
      return json({
        id: adminIds.user,
        patientId: null,
        roles: [role],
        permissions: [],
        profile: {
          fullName: 'Gestão Fictícia',
          email: 'admin@example.test',
          phone: null,
        },
        consentState: 'active',
      })
    if (path === '/v1/admin/users') {
      if (method === 'POST') {
        if (state.hold) await state.hold
        state.accounts.push({
          ...account,
          id: adminIds.invited,
          fullName: body.fullName,
          email: body.email,
          status: 'invited',
          roles: [body.role],
        })
        return json(
          {
            userId: adminIds.invited,
            status: 'invited',
            invitationExpiresAt: new Date(Date.now() + 86400000).toISOString(),
          },
          201,
        )
      }
      if (state.usersError)
        return json({ error: { code: 'SERVICE_UNAVAILABLE' } }, 503)
      return json({
        items: state.accounts,
        nextCursor: null,
        dpoDesignated: true,
        dpoHolders: [],
      })
    }
    if (path === '/v1/admin/specialties')
      return json({ items: state.specialties, nextCursor: null })
    if (path === '/v1/admin/professionals') {
      if (method === 'POST') {
        const professional = {
          ...body,
          id: adminIds.professional,
          displayName: 'Dra. Fictícia',
          version: 1,
        }
        state.professionals.push(professional)
        return json(professional, 201)
      }
      return json({ items: state.professionals, nextCursor: null })
    }
    if (path === '/v1/rooms') return json({ items: [], nextCursor: null })
    if (path === '/v1/catalog/professionals')
      return json({
        items: [
          {
            id: adminIds.professional,
            displayName: 'Dra. Fictícia',
            modalities: ['onsite'],
          },
        ],
        nextCursor: null,
      })
    if (path === `/v1/professionals/${adminIds.professional}/schedule/editor`)
      return json({
        professionalId: adminIds.professional,
        version: state.version,
        clinicTimeZone: 'America/Fortaleza',
        rules: state.rules,
        blocks: [],
        affectedAppointments: [],
      })
    if (
      path === `/v1/professionals/${adminIds.professional}/schedule` &&
      method === 'PUT'
    ) {
      state.rules = body.rules
      state.version++
      return json({
        version: state.version,
        affectedAppointments: [],
        affectedAppointmentsResolved: true,
      })
    }
    if (path === '/v1/consent-documents/current')
      return state.current
        ? json(state.current)
        : json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
    if (path === '/v1/admin/consent-documents' && method === 'POST') {
      state.current = {
        id: adminIds.term,
        version: body.version,
        body: body.bodyReference,
        effectiveAt: new Date().toISOString(),
      }
      const { body: _, ...receipt } = state.current
      return json(receipt, 201)
    }
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return state
}
