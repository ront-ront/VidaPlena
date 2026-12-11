import { Pool, type PoolClient } from 'pg'
import type { PrismaClient } from '../../src/generated/prisma/client'
import { BcryptPasswords } from '../../src/infrastructure/security/passwords'
import type { AppConfig } from '../../src/shared/config/environment'
import { seedDemoAppointments } from './appointments'
import { seedDemoDocuments, seedDemoResults } from './artifacts'
import { seedDemoAlerts } from './clinical'
import { seedDemoFoundation } from './foundation'
import { type DemoManifest, demoAccounts, demoId, namespace } from './plan'

export class DemoSeedError extends Error {}

export function assertDemoEnvironment(config: AppConfig) {
  const test =
    config.environment === 'test' &&
    new URL(config.databaseUrl).pathname.endsWith('_test')
  if (config.environment !== 'development' && !test)
    throw new DemoSeedError(
      'Seed de apresentação permitido somente em development ou teste isolado _test.',
    )
  if (config.signatureProvider !== 'dev' || config.malwareScanner !== 'dev')
    throw new DemoSeedError(
      'Use SIGNATURE_PROVIDER=dev e MALWARE_SCANNER=dev para os arquivos fictícios.',
    )
}

export async function demoCounts(db: PrismaClient) {
  const patients = Array.from({ length: 30 }, (_, i) => demoId('patient', i))
  return {
    patients: await db.patientProfile.count({
      where: { id: { in: patients } },
    }),
    professionals: await db.professionalProfile.count({
      where: {
        id: {
          in: Array.from({ length: 5 }, (_, i) => demoId('professional', i)),
        },
      },
    }),
    appointments: await db.appointment.count({
      where: {
        patientId: { in: patients },
        professionalId: {
          in: Array.from({ length: 5 }, (_, i) => demoId('professional', i)),
        },
      },
    }),
    evolutions: await db.clinicalEvolution.count({
      where: { encounter: { record: { patientId: { in: patients } } } },
    }),
    results: await db.examResult.count({
      where: { record: { patientId: { in: patients } } },
    }),
    documents: await db.clinicalDocument.count({
      where: { record: { patientId: { in: patients } } },
    }),
  }
}

export async function seedPresentation(
  db: PrismaClient,
  config: AppConfig,
  manifest: DemoManifest,
) {
  assertDemoEnvironment(config)
  if (
    manifest.namespace !== namespace ||
    manifest.timeZone !== config.clinicTimeZone
  )
    throw new DemoSeedError(
      'Manifesto incompatível com esta versão ou fuso da clínica.',
    )
  const pool = new Pool({ connectionString: config.databaseUrl, max: 1 })
  let lock: PoolClient | undefined
  try {
    lock = await pool.connect()
    const { rows } = await lock.query(
      'SELECT pg_try_advisory_lock(hashtext($1)) AS acquired',
      [namespace],
    )
    if (!rows[0].acquired)
      throw new DemoSeedError('Outro seed de apresentação já está em execução.')
    const core = await db.auditEvent.findUnique({
      where: { id: demoId('core-marker') },
    })
    if (core && core.resourceId !== manifest.owner)
      throw new DemoSeedError(
        'Esta base já tem outro manifesto de apresentação. Preserve o arquivo original de credenciais.',
      )
    const finished = await db.auditEvent.findUnique({
      where: { id: demoId('complete-marker') },
    })
    if (finished) return { created: false, counts: await demoCounts(db) }
    if (!core) {
      const hash = await new BcryptPasswords(
        config.passwordMinLength,
        config.passwordCommonListEnabled,
        config.bcryptRounds,
      ).hash(manifest.password)
      await db.$transaction(
        async (tx) => {
          // Coordinate term publication/grants with the existing identity lock.
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(775001)`
          const admin = await tx.user.findFirst({
            where: {
              status: 'active',
              roles: { some: { roleCode: 'admin', revokedAt: null } },
            },
          })
          if (!admin)
            throw new DemoSeedError(
              'Execute primeiro o seed do admin (yarn db:seed). Nenhum admin será criado por este script.',
            )
          const collision = await tx.user.findFirst({
            where: {
              OR: [
                { id: { in: demoAccounts.map((a) => a.id) } },
                { email: { in: demoAccounts.map((a) => a.email) } },
              ],
            },
            select: { id: true },
          })
          if (collision)
            throw new DemoSeedError(
              'Há conflito com um cadastro reservado da apresentação. Nenhum cadastro existente foi sobrescrito.',
            )
          await seedDemoFoundation(tx, config, manifest, admin.id, hash)
          await seedDemoAppointments(tx, config, manifest)
          await seedDemoAlerts(tx, config, manifest)
          await tx.auditEvent.create({
            data: {
              id: demoId('core-marker'),
              actorRoles: [],
              action: 'demo.core_completed',
              resourceType: 'PresentationSeed',
              resourceId: manifest.owner,
              requestId: demoId('core-request'),
              originClient: 'presentation-seed',
              authorizationBasis: 'development_fictional_fixture',
              metadataSafe: { count: 30, from: manifest.baseDate, version: 1 },
            },
          })
        },
        { timeout: 120000, maxWait: 10000 },
      )
    }
    await seedDemoResults(db, config, manifest)
    await seedDemoDocuments(db, config, manifest)
    const counts = await demoCounts(db)
    if (
      counts.patients !== 30 ||
      counts.professionals !== 5 ||
      counts.appointments !== 215 ||
      counts.evolutions !== 121 ||
      counts.results !== 10 ||
      counts.documents !== 5
    )
      throw new DemoSeedError(
        'Massa de apresentação incompleta. Reexecute com o mesmo manifesto para retomar os arquivos/documentos.',
      )
    await db.auditEvent.create({
      data: {
        id: demoId('complete-marker'),
        actorRoles: [],
        action: 'demo.completed',
        resourceType: 'PresentationSeed',
        resourceId: manifest.owner,
        requestId: demoId('complete-request'),
        originClient: 'presentation-seed',
        authorizationBasis: 'development_fictional_fixture',
        metadataSafe: { count: counts.appointments, version: 1 },
      },
    })
    return { created: true, counts }
  } finally {
    try {
      if (lock)
        await lock.query('SELECT pg_advisory_unlock(hashtext($1))', [namespace])
    } finally {
      lock?.release()
      await pool.end()
    }
  }
}
