import { createHash, randomBytes, randomUUID } from 'node:crypto'
import request from 'supertest'
import { syncAppointmentCareLink } from '../../src/infrastructure/persistence/prisma/care-link-store'
import { JwtAccessTokens } from '../../src/infrastructure/security/access-tokens'
import { startServer } from '../../src/shared/infra/http/bootstrap'
import { createBookingFixture } from '../../tests/support/m1-bookings'

export async function createVideoPerformanceFixture(
  origin: string,
  pairs: number,
  overrides: Record<string, string>,
) {
  const f = await createBookingFixture({
    ...overrides,
    CORS_ORIGINS: origin,
    OPS_LOG_LEVEL: 'error',
    VIDEO_ENABLED: 'true',
  })
  let server: Awaited<ReturnType<typeof startServer>> | undefined
  try {
    server = await startServer(
      { ...f.config, host: '127.0.0.1', port: 0 },
      { ...f.runtime, close: async () => {} },
    )
    const address = server.server.address()
    if (!address || typeof address === 'string')
      throw new Error('Servidor isolado indisponível.')
    const api = `http://127.0.0.1:${address.port}`
    const termVersion = 'perf-video-ficticio-v1'
    await request(f.app)
      .post('/v1/admin/consent-documents')
      .set('Authorization', f.admin.token)
      .send({
        kind: 'teleconsultation',
        version: termVersion,
        bodyReference: 'Termo fictício exclusivo de ensaio, sem uso clínico.',
      })
      .expect(201)
    const cases = []
    for (let index = 0; index < pairs; index++) {
      const patient = await f.patient()
      const professional =
        index < f.professionalAccounts.length
          ? f.professionalAccounts[index]
          : await f.account('professional')
      const professionalId =
        index < f.professionalIds.length
          ? f.professionalIds[index]
          : (
              await f.db.professionalProfile.create({
                data: {
                  userId: professional.user.id,
                  councilType: 'CRM',
                  councilRegion: 'CE',
                  councilNumber: `PERF${index}`,
                  modalities: ['remote'],
                  specialties: { create: { specialtyId: f.specialtyId } },
                },
              })
            ).id
      const startsAt = new Date(Date.now() - 60000),
        endsAt = new Date(+startsAt + 7200000)
      const appointment = await f.db.$transaction(async (tx) => {
        const row = await tx.appointment.create({
          data: {
            patientId: patient.patientId,
            professionalId,
            specialtyId: f.specialtyId,
            modality: 'remote',
            visitType: 'first',
            startsAt,
            endsAt,
            durationMinutes: 120,
            specialtyVersion: 1,
            status: 'confirmed',
            bookingSource: 'imported',
            createdBy: f.admin.user.id,
          },
        })
        await tx.slotReservation.create({
          data: {
            appointmentId: row.id,
            professionalId,
            modality: 'remote',
            startsAt,
            endsAt,
            state: 'confirmed',
            requestKey: randomUUID(),
            requestHash: 'f'.repeat(64),
          },
        })
        await syncAppointmentCareLink(tx, row, f.config.careLinkPolicy, null, {
          requestId: randomUUID(),
          actorRoles: ['admin'],
          originClient: 'test',
          authorizationBasis: 'isolated_video_performance_fixture',
        })
        return row
      })
      await request(f.app)
        .post(`/v1/teleconsultations/${appointment.id}/consent`)
        .set('Authorization', patient.token)
        .send({ termVersion, accepted: true })
        .expect(201)
      const actors = []
      for (const [role, account] of [
        ['patient', patient],
        ['professional', professional],
      ] as const) {
        const csrf = randomBytes(32).toString('base64url')
        await f.db.session.update({
          where: { id: account.session.id },
          data: {
            csrfTokenHash: createHash('sha256').update(csrf).digest('hex'),
          },
        })
        actors.push({ role, account, csrf })
      }
      cases.push({ index, appointmentId: appointment.id, termVersion, actors })
    }
    async function privateManifest() {
      const issuer = new JwtAccessTokens(f.config.jwtSecret)
      const expiresAt = new Date(
        Date.now() + f.config.accessTokenMinutes * 60000,
      )
      return Promise.all(
        cases.map(async (item) => ({
          index: item.index,
          appointmentId: item.appointmentId,
          termVersion: item.termVersion,
          actors: await Promise.all(
            item.actors.map(async (actor) => ({
              role: actor.role,
              csrf: actor.csrf,
              expiresAt: expiresAt.toISOString(),
              accessToken: await issuer.issue(
                {
                  userId: actor.account.user.id,
                  sessionId: actor.account.session.id,
                },
                expiresAt,
              ),
            })),
          ),
        })),
      )
    }
    return {
      db: f.db,
      api,
      config: f.config,
      privateManifest,
      close: async () => {
        try {
          await server?.close()
        } finally {
          await f.close()
        }
      },
    }
  } catch (error) {
    try {
      await server?.close()
    } finally {
      await f.close()
    }
    throw error
  }
}
