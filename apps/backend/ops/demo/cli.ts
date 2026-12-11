import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parse } from 'dotenv'
import { createPrismaClient } from '../../src/infrastructure/persistence/prisma/client'
import {
  ConfigurationError,
  loadConfig,
} from '../../src/shared/config/environment'
import {
  createDemoManifest,
  demoAccounts,
  demoId,
  demoIndicatorPeriod,
  manifestSchema,
  mfaCode,
} from './plan'
import { assertDemoEnvironment, DemoSeedError, seedPresentation } from './seed'

async function main() {
  const config = loadConfig({
    ...parse(await readFile('.env')),
    ...process.env,
  })
  if (config.environment !== 'development')
    throw new DemoSeedError(
      'O comando db:seed:demo só pode ser executado com APP_ENV=development.',
    )
  assertDemoEnvironment(config)
  const command = process.argv[2] ?? 'seed'
  if (!['seed', 'mfa'].includes(command))
    throw new DemoSeedError(
      'Use db:seed:demo ou db:seed:demo mfa <email-da-conta-demo>.',
    )
  const target = new URL(config.databaseUrl)
  const targetId = createHash('sha256')
    .update(`${target.host}${target.pathname}`)
    .digest('hex')
    .slice(0, 12)
  const directory = resolve('var/presentation-demo', targetId)
  const path = resolve(directory, 'credentials.private.json')
  let manifest: ReturnType<typeof createDemoManifest>
  try {
    manifest = manifestSchema.parse(JSON.parse(await readFile(path, 'utf8')))
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== 'ENOENT' ||
      command !== 'seed'
    )
      throw error
    manifest = createDemoManifest(
      config.clinicTimeZone,
      process.env.DEMO_SEED_PASSWORD,
    )
    await mkdir(directory, { recursive: true, mode: 0o700 })
    await writeFile(
      path,
      `${JSON.stringify({ ...manifest, accounts: demoAccounts }, null, 2)}\n`,
      { mode: 0o600, flag: 'wx' },
    )
  }
  if (command === 'mfa') {
    const email = (process.argv[3] ?? '').trim().toLowerCase()
    const actor = demoAccounts.find(
      (account) => account.email === email && account.role !== 'patient',
    )
    if (!actor || !manifest.mfa[actor.id])
      throw new DemoSeedError(
        'Informe o e-mail de uma conta interna criada por este seed.',
      )
    console.log(mfaCode(manifest.mfa[actor.id]))
    return
  }
  const db = createPrismaClient(config.databaseUrl)
  try {
    const result = await seedPresentation(db, config, manifest)
    const summary = {
      event: result.created ? 'demo.seed_completed' : 'demo.already_seeded',
      baseDate: manifest.baseDate,
      timeZone: manifest.timeZone,
      indicatorsPeriod: demoIndicatorPeriod(manifest),
      counts: result.counts,
      credentialsPath: path,
      recommendedAccounts: {
        professional: demoAccounts[2].email,
        patient: demoAccounts[7].email,
        manager: demoAccounts[0].email,
        reception: demoAccounts[1].email,
      },
      clinicalRecordPath: `/prontuarios/${demoId('patient')}`,
      videoPreparationPath: `/teleconsultas/${demoId('current')}/preparo`,
    }
    await writeFile(
      resolve(directory, 'summary.json'),
      `${JSON.stringify(summary, null, 2)}\n`,
      { mode: 0o600 },
    )
    console.info(JSON.stringify(summary, null, 2))
  } catch (error) {
    if (error instanceof Error)
      await writeFile(
        resolve(directory, 'failure.private.txt'),
        error.stack ?? error.message,
        { mode: 0o600 },
      )
    throw error
  } finally {
    await db.$disconnect()
  }
}

main().catch((error: unknown) => {
  console.error(
    JSON.stringify({
      event: 'demo.seed_failed',
      message:
        error instanceof DemoSeedError
          ? error.message
          : error instanceof ConfigurationError
            ? 'Configuração inválida. Confira as variáveis de ambiente.'
            : 'Falha ao preparar a apresentação. Confira as migrations e o diagnóstico privado na pasta var/presentation-demo.',
      code:
        typeof error === 'object' && error && 'code' in error
          ? String(error.code).replace(/[^A-Z0-9_]/g, '')
          : undefined,
    }),
  )
  process.exitCode = 1
})
