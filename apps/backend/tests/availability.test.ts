import assert from 'node:assert/strict'
import { test } from 'node:test'
import type {
  AvailabilityData,
  AvailabilityQuery,
} from '../src/application/ports/availability'
import { FindAvailability } from '../src/application/use-cases/find-availability'
import type { Principal } from '../src/domain/rules/access'

const patient: Principal = {
  userId: 'u',
  sessionId: 's',
  roles: ['patient'],
  permissions: [],
  mfaVerified: false,
  consentState: 'active',
}
const reception: Principal = {
  ...patient,
  roles: ['receptionist'],
  mfaVerified: true,
}
const query: AvailabilityQuery = {
  specialtyId: 'spec',
  modality: 'onsite',
  visitType: 'first',
  from: '2026-11-09',
  to: '2026-11-09',
}
function fixture(): AvailabilityData {
  return {
    specialty: { modalities: ['onsite', 'remote'], first: 60, return: 30 },
    roomIds: ['room'],
    occupied: [],
    professionals: [
      {
        id: 'pro',
        modalities: ['onsite', 'remote'],
        schedule: {
          professionalId: 'pro',
          version: 1,
          clinicTimeZone: 'America/Fortaleza',
          rules: [
            {
              weekday: 1,
              localStart: '08:00',
              localEnd: '12:00',
              effectiveFrom: '2026-01-01',
              effectiveTo: null,
              modality: 'onsite',
            },
          ],
          blocks: [],
        },
      },
    ],
  }
}
function service(data: AvailabilityData) {
  return new FindAvailability(
    { load: async () => data },
    'America/Fortaleza',
    31,
    30,
    () => new Date('2026-11-09T10:00:00Z'),
  )
}
test('disponibilidade aplica antecedência de paciente, bloqueio, ocupação profissional e intervalos adjacentes', async () => {
  const data = fixture()
  data.professionals[0].schedule?.blocks.push({
    startsAt: '2026-11-09T13:00:00Z',
    endsAt: '2026-11-09T14:00:00Z',
    kind: 'vacation',
    reason: 'Teste',
  })
  data.occupied.push({
    professionalId: 'pro',
    roomId: 'room',
    startsAt: new Date('2026-11-09T14:00:00Z'),
    endsAt: new Date('2026-11-09T15:00:00Z'),
  })
  const portal = await service(data).execute(patient, query)
  assert.deepEqual(
    portal.days[0].slots.map((s) => s.startsAt),
    ['2026-11-09T12:00:00.000Z'],
  )
  const internal = await service(data).execute(reception, query)
  assert.deepEqual(
    internal.days[0].slots.map((s) => s.startsAt),
    ['2026-11-09T11:00:00.000Z', '2026-11-09T12:00:00.000Z'],
  )
  assert.equal(JSON.stringify(portal).includes('patientId'), false)
})
test('sala ocupada retira presencial; remoto dispensa sala e filtra modalidade', async () => {
  const data = fixture()
  data.occupied.push({
    professionalId: 'other',
    roomId: 'room',
    startsAt: new Date('2026-11-09T00:00:00Z'),
    endsAt: new Date('2026-11-10T00:00:00Z'),
  })
  assert.equal((await service(data).execute(reception, query)).days.length, 0)
  if (data.professionals[0].schedule)
    data.professionals[0].schedule.rules[0].modality = 'remote'
  const remote = await service(data).execute(reception, {
    ...query,
    modality: 'remote',
  })
  assert.equal(remote.days[0].slots.length, 4)
  if (data.specialty) data.specialty.modalities = ['onsite']
  await assert.rejects(
    service(data).execute(reception, { ...query, modality: 'remote' }),
    { code: 'VALIDATION_ERROR' },
  )
})
test('janela vazia só aponta próxima data verificada e usa duração de retorno', async () => {
  const data = fixture()
  const next = await service(data).execute(patient, {
    ...query,
    from: '2026-11-10',
    to: '2026-11-10',
  })
  assert.equal(next.days.length, 0)
  assert.equal(next.nearestAvailableAt, '2026-11-16T11:00:00.000Z')
  const returns = await service(data).execute(reception, {
    ...query,
    visitType: 'return',
  })
  assert.equal(returns.days[0].slots.length, 8)
  data.professionals = []
  assert.equal(
    (await service(data).execute(patient, query)).nearestAvailableAt,
    null,
  )
  await assert.rejects(
    service(data).execute(patient, { ...query, to: '2027-01-01' }),
    { code: 'VALIDATION_ERROR' },
  )
})

function fixedService(data: AvailabilityData, timeZone = 'America/Fortaleza') {
  return new FindAvailability(
    { load: async () => data },
    timeZone,
    31,
    0,
    () => new Date('2026-01-01T00:00:00Z'),
  )
}

test('mesmo horário em datas e fusos diferentes mantém instantes e ordenação próprios', async () => {
  const data = fixture()
  data.professionals = ['UTC', 'America/Fortaleza'].map((zone, index) => {
    const professional = structuredClone(fixture().professionals[0])
    professional.id = `pro-${index}`
    if (professional.schedule) {
      professional.schedule.clinicTimeZone = zone
      professional.schedule.rules = [1, 2].map((weekday) => ({
        weekday,
        localStart: '09:00',
        localEnd: '11:00',
        effectiveFrom: '2026-01-01',
        effectiveTo: null,
        modality: 'onsite',
      }))
    }
    return professional
  })
  const result = await fixedService(data).execute(reception, {
    ...query,
    to: '2026-11-10',
  })
  assert.deepEqual(
    result.days.map((day) => day.slots.map((slot) => slot.startsAt)),
    ['2026-11-09', '2026-11-10'].map((day) =>
      ['09', '10', '12', '13'].map((hour) => `${day}T${hour}:00:00.000Z`),
    ),
  )
  assert.equal(result.nearestAvailableAt, '2026-11-09T09:00:00.000Z')
})

for (const scenario of [
  {
    date: '2026-03-08',
    opening: '01:00',
    closing: '04:00',
    hours: ['06:00', '06:30', '07:00', '07:30'],
  },
  {
    date: '2026-11-01',
    opening: '00:00',
    closing: '03:00',
    hours: ['04:00', '04:30', '07:00', '07:30'],
  },
]) {
  test(`DST ${scenario.date}: horários inexistentes/ambíguos não são ofertados`, async () => {
    const data = fixture()
    if (data.specialty) data.specialty.first = 30
    data.professionals = ['a', 'b'].map((id) => {
      const professional = structuredClone(fixture().professionals[0])
      professional.id = id
      if (professional.schedule) {
        professional.schedule.clinicTimeZone = 'America/New_York'
        professional.schedule.rules = [
          {
            weekday: 7,
            localStart: scenario.opening,
            localEnd: scenario.closing,
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            modality: 'onsite',
          },
        ]
      }
      return professional
    })
    const result = await fixedService(data, 'America/New_York').execute(
      reception,
      { ...query, from: scenario.date, to: scenario.date },
    )
    assert.deepEqual(
      result.days[0].slots.map(({ startsAt, professionalId }) => ({
        startsAt,
        professionalId,
      })),
      scenario.hours.flatMap((hour) =>
        ['a', 'b'].map((professionalId) => ({
          startsAt: `${scenario.date}T${hour}:00.000Z`,
          professionalId,
        })),
      ),
    )
    for (const professional of data.professionals)
      if (professional.schedule)
        professional.schedule.rules[0].localEnd =
          scenario.date === '2026-03-08' ? '02:30' : '01:30'
    assert.deepEqual(
      (
        await fixedService(data, 'America/New_York').execute(reception, {
          ...query,
          from: scenario.date,
          to: scenario.date,
        })
      ).days,
      [],
    )
  })
}

test('fechamento24:00 preserva slots adjacentes até a meia-noite seguinte', async () => {
  const data = fixture()
  if (data.specialty) data.specialty.first = 30
  const schedule = data.professionals[0].schedule
  assert.ok(schedule)
  schedule.rules[0].localStart = '23:00'
  schedule.rules[0].localEnd = '24:00'
  const result = await fixedService(data).execute(reception, query)
  assert.deepEqual(
    result.days[0].slots.map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
    [
      {
        startsAt: '2026-11-10T02:00:00.000Z',
        endsAt: '2026-11-10T02:30:00.000Z',
      },
      {
        startsAt: '2026-11-10T02:30:00.000Z',
        endsAt: '2026-11-10T03:00:00.000Z',
      },
    ],
  )
})

test('sala ocupada por outro profissional é considerada; remoto respeita ocupação própria sem sala', async () => {
  const data = fixture()
  data.roomIds.push('second-room')
  data.occupied = [
    {
      professionalId: 'other-specialty',
      roomId: 'room',
      startsAt: new Date('2026-11-09T13:00:00Z'),
      endsAt: new Date('2026-11-09T14:00:00Z'),
    },
    {
      professionalId: 'other-pro',
      roomId: 'second-room',
      startsAt: new Date('2026-11-09T12:00:00Z'),
      endsAt: new Date('2026-11-09T14:00:00Z'),
    },
    {
      professionalId: 'pro',
      roomId: null,
      startsAt: new Date('2026-11-09T14:00:00Z'),
      endsAt: new Date('2026-11-09T15:00:00Z'),
    },
  ]
  const result = await fixedService(data).execute(reception, query)
  assert.deepEqual(
    result.days[0].slots.map((s) => s.startsAt),
    ['2026-11-09T11:00:00.000Z', '2026-11-09T12:00:00.000Z'],
  )
  const schedule = data.professionals[0].schedule
  assert.ok(schedule)
  schedule.rules[0].modality = 'remote'
  const remote = await fixedService(data).execute(reception, {
    ...query,
    modality: 'remote',
  })
  assert.deepEqual(
    remote.days[0].slots.map((s) => s.startsAt),
    [
      '2026-11-09T11:00:00.000Z',
      '2026-11-09T12:00:00.000Z',
      '2026-11-09T13:00:00.000Z',
    ],
  )
})

test('nova execução recarrega reservas e grade, sem reutilizar resultado anterior', async () => {
  const data = fixture()
  let loads = 0
  const find = new FindAvailability(
    {
      load: async () => {
        loads++
        return data
      },
    },
    'America/Fortaleza',
    31,
    0,
    () => new Date('2026-01-01T00:00:00Z'),
  )
  assert.equal((await find.execute(reception, query)).days[0].slots.length, 4)
  data.occupied.push({
    professionalId: 'pro',
    roomId: 'room',
    startsAt: new Date('2026-11-09T11:00:00Z'),
    endsAt: new Date('2026-11-09T15:00:00Z'),
  })
  assert.equal((await find.execute(reception, query)).nearestAvailableAt, null)
  data.occupied = []
  const schedule = data.professionals[0].schedule
  assert.ok(schedule)
  schedule.rules[0].localStart = '09:00'
  schedule.rules[0].localEnd = '10:00'
  assert.deepEqual(
    (await find.execute(reception, query)).days[0].slots.map((s) => s.startsAt),
    ['2026-11-09T12:00:00.000Z'],
  )
  assert.equal(loads, 3)
})
