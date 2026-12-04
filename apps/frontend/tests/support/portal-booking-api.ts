import { expect, type Page } from '@playwright/test'

export const portalId = (n: number) =>
  `40000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const id = portalId
const slot = {
  professionalId: id(2),
  startsAt: '2030-05-12T12:00:00.000Z',
  endsAt: '2030-05-12T13:00:00.000Z',
  roomAvailable: true,
}
const later = {
  ...slot,
  startsAt: '2030-05-12T15:00:00.000Z',
  endsAt: '2030-05-12T16:00:00.000Z',
}
export async function setupBookingApi(
  page: Page,
  options: {
    consent?: string
    self?: boolean
    dependent?: boolean
    remote?: boolean
  } = {},
) {
  const calls: { key: string; body: Record<string, unknown> }[] = [],
    keys = new Map<string, unknown>()
  let mode = 'success',
    delay = false
  await page
    .context()
    .addCookies([
      { name: 'vp_csrf', value: 'test-only', url: 'http://127.0.0.1:3400' },
    ])
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token,idempotency-key',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers, json: body })
    if (req.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers })
    if (path === '/v1/auth/refresh')
      return json({
        accessToken: 'test-only',
        expiresAt: new Date(Date.now() + 600000).toISOString(),
      })
    if (path === '/v1/me')
      return json({
        id: id(1),
        patientId: options.self === false ? null : id(3),
        roles: ['patient'],
        permissions: [],
        profile: {
          fullName: 'Ana Fictícia',
          email: 'ana@example.test',
          phone: null,
        },
        consentState: options.consent ?? 'active',
      })
    if (path === '/v1/me/dependents')
      return json({
        items: options.dependent
          ? [
              {
                patientId: id(4),
                fullName: 'Dependente Fictício',
                relationship: 'mãe',
                status: 'active',
              },
              {
                patientId: id(5),
                fullName: 'Vínculo encerrado',
                relationship: 'mãe',
                status: 'inactive',
              },
            ]
          : [],
      })
    if (path === '/v1/catalog/specialties')
      return json({
        items: [
          {
            id: id(6),
            name: 'Cardiologia',
            code: 'CARDIO',
            modalities: options.remote ? ['remote'] : ['onsite'],
            durations: { first: 60, return: 30 },
          },
        ],
        nextCursor: null,
      })
    if (path === '/v1/catalog/professionals')
      return json({
        items: [
          {
            id: id(2),
            displayName: 'Dra. Fictícia',
            specialtyIds: [id(6)],
            modalities: ['onsite', 'remote'],
          },
        ],
        nextCursor: null,
      })
    if (path === '/v1/availability')
      return json({
        days: [{ localDate: '2030-05-12', slots: [slot] }],
        nearestAvailableAt: slot.startsAt,
        clinicTimeZone: 'America/Fortaleza',
      })
    if (path === '/v1/appointments' && req.method() === 'POST') {
      const key = req.headers()['idempotency-key'],
        body = req.postDataJSON()
      calls.push({ key, body })
      if (mode === 'lost') {
        keys.set(key, body)
        return route.abort('failed')
      }
      if (mode === 'duplicate' && !body.confirmDuplicateSpecialty)
        return json(
          {
            error: {
              code: 'DUPLICATE_SPECIALTY_WARNING',
              duplicateAppointments: [
                { id: id(7), startsAt: '2030-06-01T12:00:00.000Z' },
              ],
            },
          },
          409,
        )
      if (mode === 'slot' && body.startsAt === slot.startsAt)
        return json(
          { error: { code: 'SLOT_UNAVAILABLE', alternatives: [later] } },
          409,
        )
      if (
        ['CONSENT_REQUIRED', 'AUTO_BOOKING_SUSPENDED', 'FORBIDDEN'].includes(
          mode,
        )
      )
        return json(
          { error: { code: mode } },
          mode === 'CONSENT_REQUIRED' ? 409 : 403,
        )
      if (delay) await new Promise((resolve) => setTimeout(resolve, 700))
      const existing = keys.get(key)
      if (existing) expect(existing).toEqual(body)
      keys.set(key, body)
      return json(
        {
          appointment: {
            id: id(8),
            patientId: body.patientId,
            professionalId: id(2),
            specialtyId: id(6),
            roomId: options.remote ? null : id(9),
            roomName: options.remote ? null : 'Sala Ipê',
            professionalName: 'Dra. Fictícia',
            specialtyName: 'Cardiologia',
            modality: body.modality,
            visitType: body.visitType,
            startsAt: body.startsAt,
            endsAt:
              body.startsAt === slot.startsAt ? slot.endsAt : later.endsAt,
            durationMinutes: 60,
            version: 1,
            status: mode === 'cancelled' ? 'cancelled' : 'confirmed',
            bookingSource: 'portal',
            attendanceResponse: null,
          },
          notificationState: 'queued',
        },
        mode === 'bad-status' ? 200 : 201,
      )
    }
    return json({ error: { code: 'NOT_FOUND_OR_FORBIDDEN' } }, 404)
  })
  return {
    calls,
    keys,
    setMode: (value: string) => {
      mode = value
    },
    setDelay: () => {
      delay = true
    },
  }
}
