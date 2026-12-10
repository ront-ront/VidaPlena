import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import type { PrismaClient } from '../../src/generated/prisma/client'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import type { AppConfig } from '../../src/shared/config/environment'
import { seedClinicalHistory } from './clinical'
import { seedFixtureAccess } from './fixture-access'
import { seedFoundation } from './foundation'
import { seedFutureAppointments } from './future'
import { deterministicId, type PerformancePlan, syntheticCpf } from './plan'
import { assertEmptyFixture } from './safety'

export async function generatePerformanceFixture(
  db: PrismaClient,
  config: AppConfig,
  root: string,
  plan: PerformancePlan,
) {
  await assertEmptyFixture(db, config, root, plan)
  const foundation = await seedFoundation(db, plan)
  await seedFixtureAccess(db, config, root, plan, foundation)
  await seedClinicalHistory(db, config, plan, foundation)
  const { freeDate } = await seedFutureAppointments(
    db,
    config,
    plan,
    foundation,
  )
  const counts = {
    patients: await db.patientProfile.count(),
    professionals: await db.professionalProfile.count(),
    historical: await db.appointment.count({ where: { status: 'completed' } }),
    future: await db.appointment.count({ where: { status: 'confirmed' } }),
    evolutions: await db.clinicalEvolution.count({
      where: { status: 'finalized' },
    }),
    attachments: await db.fileObject.count(),
    bytes: Number(
      (await db.fileObject.aggregate({ _sum: { size: true } }))._sum.size ?? 0n,
    ),
  }
  if (
    counts.patients !== plan.patients ||
    counts.professionals !== plan.professionals ||
    counts.historical !== plan.historical ||
    counts.future !== plan.future ||
    counts.evolutions !== plan.historical ||
    counts.attachments !== plan.attachments ||
    counts.bytes !== plan.attachments * plan.attachmentBytes
  )
    throw new Error(
      'As contagens do banco não coincidem com o plano; massa permanece incompleta.',
    )
  const schema = createHash('sha256')
    .update(await readFile(resolve(__dirname, '../../prisma/schema.prisma')))
    .digest('hex')
  const migrations = (
    await readdir(resolve(__dirname, '../../prisma/migrations'))
  )
    .filter((name) => /^\d/.test(name))
    .sort()
  const id = (kind: string, index = 0) =>
    deterministicId(plan.seed, kind, index)
  const manifest = {
    version: plan.version,
    profile: plan.profile,
    reference: plan.reference,
    seed: plan.seed,
    baseDate: plan.baseDate,
    fingerprint: plan.fingerprint,
    schema,
    migrations,
    counts,
    generatedAt: new Date().toISOString(),
    freeDate,
    actors: {
      ...foundation,
      professionalUserIds: Array.from({ length: plan.professionals }, (_, i) =>
        id('professional-user', i),
      ),
    },
    subjects: {
      heavyPatientId: id('patient'),
      mediumPatientId: id('patient', plan.professionals),
      professionalId: id('professional'),
      samplePatientId: id('patient', 1),
      sampleCpf: syntheticCpf(1),
      specialtyId: foundation.specialtyId,
    },
  }
  await new PrismaAuditWriter(db).append({
    actorUserId: foundation.adminId,
    actorRoles: ['admin'],
    requestId: id('seed-request'),
    action: 'performance.fixture_seeded',
    resourceType: 'PerformanceFixture',
    resourceId: plan.fingerprint,
    authorizationBasis: 'isolated_test_seed',
    metadata: {
      count: plan.historical,
      version: plan.version,
      scope: plan.profile,
    },
  })
  await writeFile(
    join(root, 'dataset.json'),
    JSON.stringify(manifest, null, 2),
    { flag: 'wx', mode: 0o600 },
  )
  await writeFile(
    join(root, 'fixture-marker.json'),
    JSON.stringify({
      version: plan.version,
      fingerprint: plan.fingerprint,
      status: 'ready',
    }),
    { mode: 0o600 },
  )
  return manifest
}
