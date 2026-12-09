import { composeBackendApplication } from '../../src/shared/composition/root'
import { createM1Database, fictitiousCpf } from './m1-database'

export async function createIndicatorFixture(
  overrides: Record<string, string> = {},
) {
  const ctx = await createM1Database({
    VIDEO_ENABLED: 'false',
    OPS_LOG_LEVEL: 'error',
    ...overrides,
  })
  let runtime: Awaited<ReturnType<typeof composeBackendApplication>> | undefined
  try {
    const admin = await ctx.account('admin'),
      manager = await ctx.account('manager')
    const document = await ctx.db.consentDocumentVersion.create({
      data: {
        kind: 'data',
        version: 'm4-test',
        bodyReference: 'Termo fictício',
        effectiveAt: new Date('2020-01-01'),
        publishedBy: admin.user.id,
      },
    })
    const specialty = await ctx.db.specialty.create({
      data: {
        code: 'M4',
        name: 'Especialidade Fictícia',
        allowedModalities: ['onsite', 'remote'],
        defaultMinutesFirst: 30,
        defaultMinutesReturn: 15,
      },
    })
    const professionalUsers = [
      await ctx.account('professional'),
      await ctx.account('professional'),
    ]
    const professionals = []
    for (const account of professionalUsers)
      professionals.push(
        await ctx.db.professionalProfile.create({
          data: {
            userId: account.user.id,
            councilType: 'CRM',
            councilNumber: String(100 + professionals.length),
            councilRegion: 'CE',
            modalities: ['onsite', 'remote'],
            specialties: { create: { specialtyId: specialty.id } },
          },
        }),
      )
    const room = await ctx.db.room.create({
      data: { name: 'Sala M4 fictícia' },
    })
    const date = '2026-11-02'
    const at = (hour: number, minute = 0) =>
      new Date(
        Date.parse(`${date}T00:00:00.000Z`) +
          ((hour + 3) * 60 + minute) * 60000,
      )
    await ctx.db.scheduleVersion.create({
      data: {
        professionalId: professionals[0].id,
        version: 1,
        clinicTimeZone: 'America/Fortaleza',
        publishedBy: admin.user.id,
        publishedAt: new Date('2026-10-01'),
        rules: {
          create: [
            {
              weekday: 1,
              localStart: '08:00',
              localEnd: '12:00',
              effectiveFrom: new Date('2026-01-01'),
              modality: 'onsite',
            },
            {
              weekday: 1,
              localStart: '13:00',
              localEnd: '18:00',
              effectiveFrom: new Date('2026-01-01'),
              modality: 'remote',
            },
          ],
        },
        blocks: {
          create: [
            {
              startsAt: at(11),
              endsAt: at(12),
              kind: 'break',
              reason: 'Pausa fictícia',
            },
          ],
        },
      },
    })
    async function patient() {
      const account = await ctx.account('patient')
      const profile = await ctx.db.patientProfile.create({
        data: {
          userId: account.user.id,
          fullName: 'NAO_SERIALIZAR_PACIENTE',
          birthDate: new Date('1990-01-01'),
          cpf: fictitiousCpf(),
        },
      })
      await ctx.db.consentEvent.create({
        data: {
          patientId: profile.id,
          documentVersionId: document.id,
          actorUserId: account.user.id,
          source: 'portal',
          action: 'accept',
          consentingPersonName: profile.fullName,
        },
      })
      return { ...account, profile }
    }
    const patients: Awaited<ReturnType<typeof patient>>[] = []
    async function appointment(
      input: {
        status?: 'completed' | 'no_show' | 'confirmed' | 'cancelled'
        modality?: 'onsite' | 'remote'
        professionalId?: string
        patientId?: string
        hour?: number
        minute?: number
        visitType?: 'first' | 'return'
        duration?: number
      } = {},
    ) {
      const person = input.patientId ? undefined : await patient()
      if (person) patients.push(person)
      const start = at(input.hour ?? 8, input.minute ?? 0)
      return ctx.db.appointment.create({
        data: {
          patientId: input.patientId ?? person?.profile.id ?? '',
          professionalId: input.professionalId ?? professionals[0].id,
          specialtyId: specialty.id,
          modality: input.modality ?? 'onsite',
          roomId: input.modality === 'remote' ? null : room.id,
          visitType: input.visitType ?? 'return',
          startsAt: start,
          endsAt: new Date(start.getTime() + (input.duration ?? 15) * 60000),
          durationMinutes: input.duration ?? 15,
          specialtyVersion: 1,
          status: input.status ?? 'completed',
          bookingSource: 'portal',
          createdBy: admin.user.id,
          reason: 'NAO_SERIALIZAR_NOTA_ADMINISTRATIVA',
        },
      })
    }
    const appointments = []
    // Each nonempty status × modality cell has report.aggregation_min_subjects subjects.
    const minimum = ctx.config.managementIndicators.minimum
    for (const [status, modality, hour] of [
      ['completed', 'onsite', 8],
      ['completed', 'remote', 13],
      ['no_show', 'onsite', 9.25],
    ] as const)
      for (let i = 0; i < minimum; i++) {
        const minutes = hour * 60 + i * 15
        appointments.push(
          await appointment({
            status,
            modality,
            hour: Math.floor(minutes / 60),
            minute: minutes % 60,
          }),
        )
      }
    runtime = await composeBackendApplication(ctx.config)
    const running = runtime
    return {
      ...ctx,
      admin,
      manager,
      document,
      specialty,
      professionals,
      professionalUsers,
      patients,
      appointments,
      appointment,
      patient,
      date,
      at,
      app: running.app,
      close: async () => {
        await running.close()
        await ctx.close()
      },
    }
  } catch (error) {
    await runtime?.close()
    await ctx.close()
    throw error
  }
}
