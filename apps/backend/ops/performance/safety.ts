import { mkdir, readdir, statfs, writeFile } from 'node:fs/promises'
import { dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { z } from 'zod'
import type { PrismaClient } from '../../src/generated/prisma/client'
import type { AppConfig } from '../../src/shared/config/environment'
import type { PerformancePlan } from './plan'

export const seedEnvironment = z.object({
  PERF_DATABASE_URL: z.url().refine((value) => {
    const url = new URL(value)
    return (
      ['postgresql:', 'postgres:'].includes(url.protocol) &&
      /^\/[a-zA-Z0-9_]+_test$/.test(url.pathname)
    )
  }, 'Use banco descartável com nome terminado em _test.'),
  PERF_OUTPUT_DIR: z
    .string()
    .min(1)
    .refine(isAbsolute, 'Use um diretório absoluto novo.'),
  PERF_PROFILE: z
    .enum(['reference-base', 'reference-data-3x', 'smoke'])
    .default('reference-base'),
  PERF_SEED: z.string().min(1).max(100).default('vidaplena-m4-v1'),
  PERF_BASE_DATE: z.iso.date(),
})
export async function assertEmptyFixture(
  db: PrismaClient,
  config: AppConfig,
  root: string,
  plan: PerformancePlan,
) {
  if (
    config.environment !== 'test' ||
    !new URL(config.databaseUrl).pathname.endsWith('_test')
  )
    throw new Error('Gerador permitido somente em banco de teste descartável.')
  if (!isAbsolute(root)) throw new Error('Use diretório absoluto isolado.')
  root = resolve(root)
  if (!resolve(config.fileStoragePath).startsWith(`${root}${sep}`))
    throw new Error(
      'O FileStorage do seed deve estar dentro do diretório isolado da massa.',
    )
  if (root === resolve('/') || !isAbsolute(root))
    throw new Error('Diretório de massa inválido.')
  const existing = await readdir(root).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    throw error
  })
  if (existing.length)
    throw new Error(
      'O diretório de saída deve estar vazio; não será limpo automaticamente.',
    )
  if (
    (await db.user.count()) ||
    (await db.patientProfile.count()) ||
    (await db.appointment.count()) ||
    (await db.clinicalRecord.count())
  )
    throw new Error(
      'O banco deve estar vazio após migrations; nenhum dado existente será apagado.',
    )
  const ancestor = await statfs(root).catch((error) => {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return statfs(dirname(root))
    throw error
  })
  const available = ancestor.bavail * ancestor.bsize
  const required =
    plan.estimatedFileBytes + plan.historical * 16384 + 512 * 1024 * 1024
  if (available < required)
    throw new Error(
      `Espaço insuficiente para ${plan.profile}: necessário pelo menos ${Math.ceil(required / 1024 / 1024)} MiB no disco dos arquivos. Banco/WAL exigem espaço adicional.`,
    )
  await mkdir(root, { recursive: true, mode: 0o700 })
  await writeFile(
    join(root, 'fixture-marker.json'),
    JSON.stringify({
      version: plan.version,
      profile: plan.profile,
      seed: plan.seed,
      baseDate: plan.baseDate,
      fingerprint: plan.fingerprint,
      status: 'incomplete',
    }),
    { flag: 'wx', mode: 0o600 },
  )
}
