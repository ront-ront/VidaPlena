import { randomUUID } from 'node:crypto'
import { composeBackendApplication } from '../../src/shared/composition/root'
import { createM1Database, fictitiousCpf } from './m1-database'
export async function createAuditFixture(
  overrides: Record<string, string> = {},
) {
  const ctx = await createM1Database({
    VIDEO_ENABLED: 'false',
    OPS_LOG_LEVEL: 'error',
    REPORT_WORKER_POLL_SECONDS: '3600',
    AUDIT_PAGE_SIZE: '3',
    ...overrides,
  })
  let runtime: Awaited<ReturnType<typeof composeBackendApplication>> | undefined
  try {
    const admin = await ctx.account('admin'),
      manager = await ctx.account('manager'),
      dpo = await ctx.account('manager')
    await ctx.db.userPermissionGrant.create({
      data: {
        userId: dpo.user.id,
        permissionCode: 'privacy.dpo',
        grantedBy: admin.user.id,
      },
    })
    const patient = await ctx.db.patientProfile.create({
      data: {
        fullName: 'NAO_EXIBIR_PACIENTE',
        birthDate: new Date('1990-01-01'),
        cpf: fictitiousCpf(),
      },
    })
    const ids: string[] = []
    for (let i = 0; i < 10; i++) {
      const id = randomUUID()
      ids.push(id)
      await ctx.db.auditEvent.create({
        data: {
          id,
          occurredAt: new Date('2026-11-04T12:00:00Z'),
          actorUserId: admin.user.id,
          actorRoles: ['admin'],
          subjectPatientId: patient.id,
          action:
            i === 0
              ? 'emergency_access.granted'
              : i === 1
                ? 'access.roles_changed'
                : i === 2
                  ? 'clinical.record_header_read'
                  : 'patient.registered',
          resourceType: 'Patient',
          resourceId: patient.id,
          originIp: '127.0.0.1',
          originClient: '  =1+1',
          requestId: randomUUID(),
          authorizationBasis:
            i === 2 ? `emergency_access:${randomUUID()}` : 'fixture',
          metadataSafe: {
            count: 1,
            status: 'ok',
            clinicalNote: 'NAO_EXIBIR_CLINICA',
            reason: 'NAO_EXIBIR_MOTIVO',
          },
        },
      })
    }
    runtime = await composeBackendApplication(ctx.config)
    const running = runtime
    const today = new Date().toLocaleDateString('sv-SE', {
      timeZone: ctx.config.clinicTimeZone,
    })
    return {
      ...ctx,
      admin,
      manager,
      dpo,
      patient,
      ids,
      app: running.app,
      filters: { from: '2026-11-04', to: today },
      async close() {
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
