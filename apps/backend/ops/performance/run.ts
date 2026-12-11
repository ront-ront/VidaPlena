import { spawn, spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { arch, cpus, platform, release } from 'node:os'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { createPrismaClient } from '../../src/infrastructure/persistence/prisma/client'
import { loadPerformancePolicy } from './policy'
import { serverTimingSummary, summarizePerformance } from './report'
import {
  prepareCredentials,
  readDatasetManifest,
  readFixtureConfig,
} from './runtime'
import { sampleResources } from './samples'
import { startPerformanceServer } from './server-process'

export const runEnvironment = z.object({
  PERF_OUTPUT_DIR: z.string().min(1),
  PERF_K6_BIN: z.string().min(1).default('k6'),
  PERF_SCENARIO: z
    .enum(['smoke', 'base', 'peak', 'load-3x', 'data-3x', 'internal'])
    .default('smoke'),
  PERF_SMOKE_SECONDS: z.coerce.number().int().min(3).max(60).default(5),
  PERF_REDUCED_DATASET: z.enum(['true', 'false']).default('false'),
})
export async function runPerformance(
  environment: Record<string, string | undefined>,
) {
  const env = runEnvironment.parse(environment),
    root = resolve(env.PERF_OUTPUT_DIR)
  const { config, marker } = await readFixtureConfig(root)
  const dataset = await readDatasetManifest(root)
  if (dataset.fingerprint !== marker.fingerprint)
    throw new Error('Manifest da massa divergente.')
  const version = spawnSync(env.PERF_K6_BIN, ['version'], {
    encoding: 'utf8',
    maxBuffer: 16384,
  })
  if (version.status !== 0 || !version.stdout.startsWith('k6 v1.8.3 '))
    throw new Error('Este harness exige k6 v1.8.3 verificado.')
  const policy = loadPerformancePolicy(environment),
    smoke = env.PERF_SCENARIO === 'smoke'
  if (
    !smoke &&
    ((!dataset.reference &&
      !(
        dataset.profile.startsWith('local-5gb-') &&
        env.PERF_REDUCED_DATASET === 'true'
      )) ||
      (env.PERF_SCENARIO === 'data-3x') !== dataset.profile.endsWith('data-3x'))
  )
    throw new Error(
      'Cenário de referência exige a massa correspondente; smoke não a substitui.',
    )
  const users = smoke
    ? 1
    : env.PERF_SCENARIO === 'peak'
      ? policy['perf.peak_concurrent_users']
      : env.PERF_SCENARIO === 'load-3x'
        ? policy['perf.base_concurrent_users'] *
          policy['perf.growth_multiplier']
        : env.PERF_SCENARIO === 'internal'
          ? policy['perf.internal_concurrent_users_min']
          : policy['perf.base_concurrent_users']
  const warmupSeconds = smoke ? 0 : policy['perf.warmup_seconds'],
    steadySeconds = smoke
      ? env.PERF_SMOKE_SECONDS
      : policy['perf.steady_seconds']
  const runId = randomUUID(),
    summaryPath = join(root, `${runId}.k6.json`),
    manifestPath = join(root, `${runId}.private-run.json`)
  const db = createPrismaClient(config.databaseUrl)
  let server: Awaited<ReturnType<typeof startPerformanceServer>> | undefined
  let sessions: string[] = [],
    timer: ReturnType<typeof setInterval> | undefined,
    running = Promise.resolve()
  const resources: Awaited<ReturnType<typeof sampleResources>>[] = []
  try {
    if (
      !smoke &&
      ((await db.appointment.count({ where: { status: 'confirmed' } })) !==
        dataset.counts.future ||
        (await db.reportJob.count()))
    )
      throw new Error(
        'Cada cenário oficial exige uma base nova; a massa já recebeu operações de outro ensaio.',
      )
    const startup = Date.now()
    server = await startPerformanceServer(root)
    const startupMs = Date.now() - startup
    const provisioned = await prepareCredentials(
      db,
      config,
      dataset,
      users,
      warmupSeconds + steadySeconds + 5,
    )
    sessions = provisioned.sessionIds
    const latest = (
      await db.appointment.aggregate({ _max: { startsAt: true } })
    )._max.startsAt
    const freeDate = new Date(
      Math.max(
        Date.parse(`${dataset.freeDate}T00:00:00Z`),
        latest ? +latest + 2 * 86400000 : 0,
      ),
    )
      .toISOString()
      .slice(0, 10)
    const historyFrom = new Date(
      Date.parse(`${dataset.baseDate}T00:00:00Z`) -
        (config.managementIndicators.maxWindowDays - 1) * 86400000,
    )
      .toISOString()
      .slice(0, 10)
    const startedAt = new Date().toISOString()
    const manifest = {
      runId,
      scenario: env.PERF_SCENARIO,
      profile: dataset.profile,
      reference: !smoke && dataset.reference,
      users,
      warmupSeconds,
      steadySeconds,
      policy,
      startedAt,
      summaryPath,
      api: `http://127.0.0.1:${server.port}`,
      origin: config.frontendOrigin,
      baseDate: dataset.baseDate,
      freeDate,
      historyFrom,
      subjects: dataset.subjects,
      credentials: provisioned.credentials,
      patientIds: provisioned.patientIds,
      professionalIds: provisioned.professionalIds,
      roomIds: provisioned.roomIds,
    }
    await writeFile(manifestPath, JSON.stringify(manifest), {
      flag: 'wx',
      mode: 0o600,
    })
    const pid = server.pid
    const sample = () => {
      running = running
        .then(async () => {
          resources.push(await sampleResources(db, pid))
        })
        .catch(() => undefined)
    }
    sample()
    timer = setInterval(sample, 1000)
    const k6ConfigPath = join(root, `${runId}.k6-config.json`)
    await writeFile(k6ConfigPath, '{}', { flag: 'wx', mode: 0o600 })
    const child = spawn(
      env.PERF_K6_BIN,
      [
        'run',
        `--config=${k6ConfigPath}`,
        '--quiet',
        '--address=127.0.0.1:0',
        '--new-machine-readable-summary=false',
        '--env',
        `PERF_RUN_MANIFEST=${manifestPath}`,
        resolve(__dirname, 'workload.js'),
      ],
      {
        cwd: resolve(__dirname, '../..'),
        env: { PATH: process.env.PATH, K6_NO_USAGE_REPORT: 'true' },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    )
    // Never echo request details or private credential manifests to the terminal.
    child.stdout.resume()
    child.stderr.resume()
    const code = await new Promise<number | null>((resolveExit, reject) => {
      child.once('error', reject)
      child.once('exit', resolveExit)
    })
    clearInterval(timer)
    timer = undefined
    await running
    const endedAt = new Date().toISOString()
    const logPath = server.logPath
    await server.stop()
    server = undefined
    const serverLogs = await readFile(logPath, 'utf8')
    const summary = summarizePerformance(
      JSON.parse(await readFile(summaryPath, 'utf8')),
    )
    const result = {
      ...summary,
      state: smoke || !dataset.reference ? 'parcial' : 'pendente de ambiente',
      k6ExitCode: code,
      endedAt,
      startupMs,
      dataset: {
        profile: dataset.profile,
        seed: dataset.seed,
        baseDate: dataset.baseDate,
        fingerprint: dataset.fingerprint,
        schema: dataset.schema,
        migrations: dataset.migrations,
        counts: dataset.counts,
      },
      environment: {
        platform: platform(),
        release: release(),
        arch: arch(),
        node: process.version,
        k6: version.stdout.trim(),
        logicalCpus: cpus().length,
        cpuModel: cpus()[0]?.model ?? null,
        network: {
          status: 'pendente de ambiente',
          requiredMbps: 50,
          requiredLatencyMs: 40,
        },
      },
      serverTimings: serverTimingSummary(
        serverLogs,
        Date.parse(startedAt) + warmupSeconds * 1000,
        Date.parse(endedAt),
      ),
      resources,
      lcp: {
        status: 'pendente de ambiente',
        valueMs: null,
        reason:
          'Requer navegador/frontend autenticado em ambiente documentado; HTTP não mede LCP.',
      },
      distinctSimulatedIdentities: new Set(
        provisioned.credentials.map((actor) => actor.userId),
      ).size,
      expectedConflicts: {
        source: 'teste de colisão separado',
        notIncludedInUnexpectedErrorRate: true,
      },
    }
    const reportPath = join(root, `${runId}.report.json`)
    await writeFile(reportPath, JSON.stringify(result, null, 2), {
      flag: 'wx',
      mode: 0o600,
    })
    return { reportPath, result }
  } finally {
    if (timer) clearInterval(timer)
    await running
    if (server) await server.stop()
    if (sessions.length)
      await db.session.updateMany({
        where: { id: { in: sessions } },
        data: { revokedAt: new Date() },
      })
    await db.$disconnect()
  }
}
