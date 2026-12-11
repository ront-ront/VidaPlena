import { randomBytes, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import type { Prisma, PrismaClient } from '../../src/generated/prisma/client'
import { JwtAccessTokens } from '../../src/infrastructure/security/access-tokens'
import { type AppConfig, loadConfig } from '../../src/shared/config/environment'
import {
  deterministicId,
  makePerformancePlan,
  performanceProfile,
} from './plan'
import type { generatePerformanceFixture } from './seed'

export type DatasetManifest = Awaited<
  ReturnType<typeof generatePerformanceFixture>
>
const uuid = z.uuid()
export const datasetManifestSchema = z
  .object({
    version: z.literal('vidaplena-perf-v1'),
    profile: performanceProfile,
    reference: z.boolean(),
    seed: z.string().min(1),
    baseDate: z.iso.date(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
    schema: z.string().regex(/^[a-f0-9]{64}$/),
    migrations: z.array(z.string()),
    generatedAt: z.iso.datetime(),
    freeDate: z.iso.date(),
    counts: z.object({
      patients: z.number().int().positive(),
      professionals: z.number().int().positive(),
      historical: z.number().int().positive(),
      future: z.number().int().positive(),
      evolutions: z.number().int().positive(),
      attachments: z.number().int().nonnegative(),
      bytes: z.number().int().nonnegative(),
    }),
    actors: z.object({
      adminId: uuid,
      managerId: uuid,
      receptionistId: uuid,
      specialtyId: uuid,
      documentId: uuid,
      operationalUserIds: z.array(uuid).min(1),
      professionalUserIds: z.array(uuid).min(1),
    }),
    subjects: z.object({
      heavyPatientId: uuid,
      mediumPatientId: uuid,
      professionalId: uuid,
      samplePatientId: uuid,
      sampleCpf: z.string().regex(/^\d{11}$/),
      specialtyId: uuid,
    }),
  })
  .refine(
    (value) =>
      value.reference === value.profile.startsWith('reference-') &&
      value.actors.professionalUserIds.length === value.counts.professionals,
    'Perfil/identidades do manifest divergentes.',
  )
export async function readDatasetManifest(root: string) {
  const dataset = datasetManifestSchema.parse(
    JSON.parse(await readFile(join(root, 'dataset.json'), 'utf8')),
  )
  const plan = makePerformancePlan({
    profile: dataset.profile,
    seed: dataset.seed,
    baseDate: dataset.baseDate,
  })
  const expected = {
    patients: plan.patients,
    professionals: plan.professionals,
    historical: plan.historical,
    future: plan.future,
    evolutions: plan.historical,
    attachments: plan.attachments,
    bytes: plan.attachments * plan.attachmentBytes,
  }
  if (
    dataset.fingerprint !== plan.fingerprint ||
    Object.entries(expected).some(
      ([key, value]) => dataset.counts[key as keyof typeof expected] !== value,
    )
  )
    throw new Error(
      'Contagens/fingerprint do manifest não correspondem ao perfil do gerador.',
    )
  return dataset
}

export function fixtureEnvironment(databaseUrl: string, root: string) {
  return {
    APP_ENV: 'test',
    DATABASE_URL: databaseUrl,
    CORS_ORIGINS: 'http://localhost:3000',
    JWT_SECRET: randomBytes(32).toString('hex'),
    FILE_ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    FILE_STORAGE_PATH: join(root, 'files'),
    EMAIL_MAILBOX_PATH: join(root, 'mail'),
    VIDEO_ENABLED: 'false',
    OPS_LOG_LEVEL: 'info',
  }
}
export async function readFixtureConfig(root: string) {
  const source: unknown = JSON.parse(
    await readFile(join(root, 'private-config.json'), 'utf8'),
  )
  const config = loadConfig(z.record(z.string(), z.string()).parse(source))
  if (
    config.environment !== 'test' ||
    !new URL(config.databaseUrl).pathname.endsWith('_test')
  )
    throw new Error('Harness exige fixture _test.')
  const marker = z
    .object({ status: z.literal('ready'), fingerprint: z.string().length(64) })
    .parse(
      JSON.parse(await readFile(join(root, 'fixture-marker.json'), 'utf8')),
    )
  return { config, marker }
}
export async function prepareCredentials(
  db: PrismaClient,
  config: AppConfig,
  dataset: DatasetManifest,
  users: number,
  seconds: number,
) {
  if (
    config.environment !== 'test' ||
    !new URL(config.databaseUrl).pathname.endsWith('_test')
  )
    throw new Error('Provisionamento somente na fixture _test.')
  if (seconds + 60 >= config.accessTokenMinutes * 60)
    throw new Error(
      'Política de sessão não cobre este ensaio. Não será ampliada automaticamente.',
    )
  const neededProfessionals = Math.ceil(users / 5)
  if (
    dataset.profile !== 'smoke' &&
    (neededProfessionals > dataset.actors.professionalUserIds.length ||
      users - neededProfessionals > dataset.actors.operationalUserIds.length)
  )
    throw new Error(
      'A massa não tem identidades distintas suficientes; nenhuma sessão será criada.',
    )
  const issuer = new JwtAccessTokens(config.jwtSecret)
  const credentials: Array<{
    kind: 'professional' | 'operational' | 'smoke'
    professional?: string
    reception?: string
    manager?: string
    userId: string
  }> = []
  const sessionIds: string[] = []
  const sessionRows: Prisma.SessionCreateManyInput[] = []
  const token = async (userId: string) => {
    const id = randomUUID(),
      now = new Date(),
      expiresAt = new Date(+now + config.accessTokenMinutes * 60000)
    sessionRows.push({
      id,
      userId,
      refreshTokenHash: randomBytes(32).toString('hex'),
      issuedAt: now,
      lastActivityAt: now,
      expiresAt,
      mfaVerifiedAt: now,
    })
    sessionIds.push(id)
    return `Bearer ${await issuer.issue({ userId, sessionId: id }, expiresAt)}`
  }
  if (dataset.profile === 'smoke') {
    const professional = await token(dataset.actors.professionalUserIds[0]),
      reception = await token(dataset.actors.operationalUserIds[0])
    for (let i = 0; i < users; i++)
      credentials.push({
        kind: 'smoke',
        professional,
        reception,
        manager: reception,
        userId: dataset.actors.professionalUserIds[0],
      })
  } else {
    let professional = 0,
      operational = 0
    for (let i = 0; i < users; i++) {
      if (i % 5 === 0) {
        const userId = dataset.actors.professionalUserIds[professional++]
        if (!userId)
          throw new Error(
            'A massa não tem profissionais distintos suficientes para esta carga.',
          )
        credentials.push({
          kind: 'professional',
          userId,
          professional: await token(userId),
        })
      } else {
        const userId = dataset.actors.operationalUserIds[operational++]
        if (!userId)
          throw new Error(
            'A massa não tem operadores distintos suficientes para esta carga.',
          )
        const authorization = await token(userId)
        credentials.push({
          kind: 'operational',
          userId,
          reception: authorization,
          manager: authorization,
        })
      }
    }
  }
  await db.session.createMany({ data: sessionRows })
  return {
    credentials,
    sessionIds,
    patientIds: Array.from({ length: dataset.counts.patients }, (_, i) =>
      deterministicId(dataset.seed, 'patient', i),
    ),
    professionalIds: Array.from(
      { length: dataset.counts.professionals },
      (_, i) => deterministicId(dataset.seed, 'professional', i),
    ),
    roomIds: Array.from({ length: dataset.counts.professionals }, (_, i) =>
      deterministicId(dataset.seed, 'room', i),
    ),
  }
}
