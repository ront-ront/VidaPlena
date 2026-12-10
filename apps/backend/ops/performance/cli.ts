import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'
import { createPrismaClient } from '../../src/infrastructure/persistence/prisma/client'
import { loadConfig } from '../../src/shared/config/environment'
import { measureBrowserLcp } from './browser-lcp'
import { makePerformancePlan, performancePlanInput } from './plan'
import { runPerformance } from './run'
import { fixtureEnvironment } from './runtime'
import { seedEnvironment } from './safety'
import { generatePerformanceFixture } from './seed'

async function main() {
  const action = z
    .enum(['plan', 'seed', 'run', 'browser'])
    .parse(process.argv[2])
  if (action === 'browser') {
    const { reportPath, result } = await measureBrowserLcp(process.env)
    process.stdout.write(
      `${JSON.stringify({
        event: 'performance.browser_finished',
        reportPath,
        status: result.status,
        scope: result.scope,
        referenceConformity: false,
      })}\n`,
    )
    return
  }
  if (action === 'run') {
    const { reportPath, result } = await runPerformance(process.env)
    process.stdout.write(
      `${JSON.stringify({
        event: 'performance.run_finished',
        reportPath,
        state: result.state,
        k6ExitCode: result.k6ExitCode,
        referenceConformity: false,
      })}\n`,
    )
    if (result.k6ExitCode !== 0) process.exitCode = 1
    return
  }
  const plan = makePerformancePlan(
    performancePlanInput.parse({
      profile: process.env.PERF_PROFILE ?? 'reference-base',
      seed: process.env.PERF_SEED,
      baseDate: process.env.PERF_BASE_DATE,
    }),
  )
  if (action === 'plan') {
    const { perPatient: _, ...output } = plan
    process.stdout.write(`${JSON.stringify(output, null, 2)}\n`)
    return
  }
  const env = seedEnvironment.parse(process.env)
  const configuration = fixtureEnvironment(
      env.PERF_DATABASE_URL,
      env.PERF_OUTPUT_DIR,
    ),
    config = loadConfig(configuration)
  const db = createPrismaClient(config.databaseUrl)
  try {
    await db.$connect()
    const result = await generatePerformanceFixture(
      db,
      config,
      env.PERF_OUTPUT_DIR,
      plan,
    )
    await writeFile(
      join(env.PERF_OUTPUT_DIR, 'private-config.json'),
      JSON.stringify(configuration),
      { flag: 'wx', mode: 0o600 },
    )
    process.stdout.write(
      `${JSON.stringify({
        event: 'performance.fixture_ready',
        profile: result.profile,
        reference: result.reference,
        fingerprint: result.fingerprint,
        counts: result.counts,
      })}\n`,
    )
  } finally {
    await db.$disconnect()
  }
}
main().catch((error: unknown) => {
  if (error instanceof z.ZodError)
    process.stderr.write(
      `Configuração do ensaio inválida: ${[...new Set(error.issues.map((issue) => issue.path.join('.')))].join(', ')}.\n`,
    )
  else if (
    error instanceof Error &&
    /^(Espaço insuficiente|O banco deve|O diretório|Gerador permitido|Use diretório|O FileStorage)/.test(
      error.message,
    )
  )
    process.stderr.write(`${error.message}\n`)
  else
    process.stderr.write(
      'Falha no gerador isolado. Verifique migrations, parâmetros e diretório vazio; nenhum banco existente é limpo automaticamente.\n',
    )
  process.exitCode = 1
})
