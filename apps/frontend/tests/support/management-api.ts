import type { Page } from '@playwright/test'
import { indicatorsResponse } from '../../../backend/src/shared/infra/http/contracts/management-indicators'
import { adminIds, setupAdministrationApi } from './administration-api'
import { id } from './agenda-data'

export const managementIds = {
  specialty: adminIds.specialty,
  otherSpecialty: id(940),
  professional: id(941),
  inactiveProfessional: id(942),
}
function metric(value: number | null, denominator: number | null) {
  return {
    value,
    denominator,
    suppressed: false,
    insufficientData: value === null || denominator === null,
  }
}
export function indicatorFixture(query: URLSearchParams) {
  const filtered = !!query.get('professionalId')
  return indicatorsResponse.parse({
    period: {
      from: query.get('from'),
      to: query.get('to'),
      timeZone: 'America/Fortaleza',
    },
    filters: {
      specialtyId: query.get('specialtyId'),
      professionalId: query.get('professionalId'),
    },
    occupancy: metric(filtered ? 0.75 : 0.5, filtered ? 400 : 600),
    absence: metric(0.1, 10),
    visitsBySpecialty: [
      {
        specialtyId: managementIds.specialty,
        label: 'Clínica geral',
        metric: metric(filtered ? 7 : 20, filtered ? 7 : 20),
      },
    ],
    visitsByModality: [
      { modality: 'onsite', label: 'Presencial', metric: metric(0.6, 20) },
      { modality: 'remote', label: 'Online', metric: metric(0.4, 20) },
    ],
    productivity: [
      {
        professionalId: managementIds.professional,
        label: 'Dra. Fictícia',
        metric: metric(filtered ? 7 : 20, 31),
      },
    ],
    privacy: { suppressed: false, reason: null },
    formulaVersion: 'm4-dev-1',
    generatedAt: '2026-12-09T18:00:00.000Z',
  })
}
export async function setupManagementApi(page: Page, role = 'manager') {
  await setupAdministrationApi(page, role)
  const state = {
    reads: [] as URLSearchParams[],
    status: 200,
    mode: 'normal',
    contextReads: 0,
    hold: null as null | { from: string; promise: Promise<void> },
    professionalPages: 0,
  }
  await page.route('http://127.0.0.1:3434/v1/**', async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname
    const headers = {
      'Access-Control-Allow-Origin': 'http://127.0.0.1:3400',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'authorization,content-type,x-request-id,x-csrf-token',
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    }
    const json = (body: unknown, status = 200) =>
      route.fulfill({ headers, status, json: body })
    if (request.method() === 'OPTIONS')
      return route.fulfill({ headers, status: 204 })
    if (path === '/v1/scheduling/context') {
      state.contextReads++
      return json({
        localDate: '2026-12-09',
        clinicTimeZone: 'America/Fortaleza',
        serverNow: '2026-12-09T18:00:00.000Z',
      })
    }
    if (path === '/v1/admin/professionals') {
      state.professionalPages++
      return json(
        url.searchParams.has('cursor')
          ? {
              items: [
                {
                  id: managementIds.inactiveProfessional,
                  displayName: 'Profissional anterior',
                  active: false,
                },
              ],
              nextCursor: null,
            }
          : {
              items: [
                {
                  id: managementIds.professional,
                  displayName: 'Dra. Fictícia',
                  active: true,
                },
              ],
              nextCursor: 'next-professional',
            },
      )
    }
    if (path === '/v1/admin/specialties')
      return json({
        items: [
          { id: managementIds.specialty, name: 'Clínica geral', active: true },
        ],
        nextCursor: null,
      })
    if (path === '/v1/management/indicators') {
      state.reads.push(new URLSearchParams(url.searchParams))
      const status = state.status,
        mode = state.mode
      if (state.hold?.from === url.searchParams.get('from'))
        await state.hold.promise
      if (status !== 200)
        return json(
          {
            error: {
              code:
                status === 403
                  ? 'FORBIDDEN'
                  : status === 400
                    ? 'VALIDATION_ERROR'
                    : 'SERVICE_UNAVAILABLE',
            },
          },
          status,
        )
      const data = indicatorFixture(url.searchParams)
      if (mode === 'suppressed') {
        // Deliberately inconsistent values prove the family privacy flag always wins in the UI.
        data.privacy = { suppressed: true, reason: 'small_group' }
        data.occupancy = metric(999, 456789)
        data.productivity[0].label = 'GRUPO PROTEGIDO QUE NÃO DEVE APARECER'
      }
      if (mode === 'empty') {
        data.occupancy = metric(null, null)
        data.absence = metric(null, null)
        data.visitsBySpecialty = []
        data.visitsByModality = []
        data.productivity = []
      }
      if (mode === 'cell-suppressed')
        data.absence = {
          value: 999,
          denominator: 654321,
          suppressed: true,
          insufficientData: false,
        }
      if (mode === 'mismatch') data.period.from = '2026-01-01'
      if (mode === 'unexpected')
        return json({
          ...data,
          patientName: 'NOME CLÍNICO QUE NÃO DEVE APARECER',
        })
      return json(data)
    }
    return route.fallback()
  })
  return state
}
