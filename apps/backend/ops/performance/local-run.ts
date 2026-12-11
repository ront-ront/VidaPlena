import { spawn, spawnSync } from 'node:child_process'
import { randomBytes, randomUUID } from 'node:crypto'
import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  statfs,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { compareGrowth } from './growth'
import { localContainerAbsent } from './local-cleanup'
import { directoryBytes, postgresTmpfsUsage } from './local-storage'

const budget = 5_000_000_000
const postgresCapacity = 1_073_741_824 + 16_777_216 + 65_536 + 67_108_864
const margin = 268_435_456
const scenario = z.enum(['base', 'peak', 'load-3x', 'data-3x'])
const environment = z.object({
  PERF_K6_BIN: z.string().min(1),
  PERF_LOCAL_REPORT_DIR: z.string().refine(isAbsolute),
  PERF_LOCAL_SCENARIOS: z
    .string()
    .default('base,peak,load-3x,data-3x')
    .transform((s) => s.split(','))
    .pipe(z.array(scenario).min(1).max(4))
    .refine((items) => new Set(items).size === items.length),
  PERF_LOCAL_TEST_FAILURE: z
    .enum(['none', 'before-seed', 'after-seed'])
    .default('none'),
  PERF_LOCAL_POSTGRES_IMAGE: z
    .string()
    .regex(/^sha256:[a-f0-9]{64}$/)
    .default(
      'sha256:1bea307dfb3ee30541a7acf7de14b58bcd6948da98e5d31a04c627c4d35ec64b',
    ),
})
function docker(args: string[], env?: NodeJS.ProcessEnv) {
  const result = spawnSync('docker', args, {
    encoding: 'utf8',
    timeout: 20000,
    maxBuffer: 1024 * 1024,
    env: env ?? process.env,
  })
  if (result.status !== 0) throw new Error('DOCKER_COMMAND_FAILED')
  return result.stdout.trim()
}
async function main() {
  const env = environment.parse(process.env)
  const output = resolve(env.PERF_LOCAL_REPORT_DIR)
  const k6BinaryBytes = (await stat(env.PERF_K6_BIN)).blocks * 512
  await mkdir(output, { mode: 0o700 }) // Existing directories are never adopted or removed.
  const results: unknown[] = []
  let activeChild: ReturnType<typeof spawn> | undefined
  let interrupted = false
  const stopChild = () => {
    if (
      activeChild?.pid &&
      activeChild.exitCode === null &&
      activeChild.signalCode === null
    ) {
      const target = activeChild
      try {
        process.kill(-activeChild.pid, 'SIGTERM')
      } catch {
        /* Already exited. */
      }
      const killTimer = setTimeout(() => {
        if (
          target.pid &&
          target.exitCode === null &&
          target.signalCode === null
        ) {
          try {
            process.kill(-target.pid, 'SIGKILL')
          } catch {
            /* Already exited. */
          }
        }
      }, 5000)
      killTimer.unref()
    }
  }
  const interrupt = () => {
    interrupted = true
    stopChild()
  }
  process.on('SIGINT', interrupt)
  process.on('SIGTERM', interrupt)
  async function child(args: string[], childEnv: NodeJS.ProcessEnv) {
    if (interrupted) throw new Error('INTERRUPTED')
    activeChild = spawn(process.execPath, args, {
      cwd: resolve(__dirname, '../..'),
      env: childEnv,
      detached: true,
      stdio: 'ignore',
    })
    const handle = activeChild
    const timeout = setTimeout(stopChild, 25 * 60000)
    try {
      return await new Promise<number | null>((resolveExit, reject) => {
        handle.once('error', reject)
        handle.once('close', resolveExit)
      })
    } finally {
      clearTimeout(timeout)
      if (activeChild === handle) activeChild = undefined
    }
  }
  try {
    for (const selected of env.PERF_LOCAL_SCENARIOS) {
      if (interrupted) break
      const runId = randomUUID()
      const root = await mkdtemp(join(tmpdir(), 'vidaplena-perf5gb-'))
      const name = `vidaplena-perf5gb-${runId}`
      const password = randomBytes(24).toString('hex')
      let container: string | undefined
      let timer: ReturnType<typeof setInterval> | undefined
      let sampling = Promise.resolve()
      let peakDirectoryBytes = 0,
        peakObservedBytes: number | null = null,
        storageGuardTriggered = false
      let storageMeasurementFailure: string | null = null
      let postgresUsageSamplesMissing = 0
      let stage = 'preflight',
        failure: string | null = null
      let report: unknown = null
      const beforeFree =
        (await statfs(root)).bavail * (await statfs(root)).bsize
      const sample = async () => {
        const files =
          (await directoryBytes(root)) +
          (await directoryBytes(output)) +
          k6BinaryBytes
        peakDirectoryBytes = Math.max(peakDirectoryBytes, files)
        if (files + postgresCapacity > budget - margin) {
          storageGuardTriggered = true
          stopChild()
          throw new Error('STORAGE_BUDGET_EXCEEDED')
        }
        if (container) {
          // The budget reserves the kernel-enforced capacity, independent of this telemetry.
          // df reads filesystem counters instead of racing WAL/temp file removal with du.
          let usage: ReturnType<typeof postgresTmpfsUsage>
          try {
            usage = postgresTmpfsUsage(
              docker([
                'exec',
                container,
                'df',
                '-Pk',
                '/var/lib/postgresql/data',
                '/var/run/postgresql',
                '/tmp',
                '/dev/shm',
              ]),
            )
          } catch {
            postgresUsageSamplesMissing++
            return
          }
          if (usage.capacityBytes !== postgresCapacity)
            throw new Error('POSTGRES_STORAGE_CAPACITY_MISMATCH')
          peakObservedBytes = Math.max(
            peakObservedBytes ?? 0,
            files + usage.usedBytes,
          )
        }
      }
      const sampleSafe = () => {
        sampling = sampling.then(sample).catch((error: unknown) => {
          if (
            error instanceof Error &&
            error.message === 'STORAGE_BUDGET_EXCEEDED'
          )
            storageGuardTriggered = true
          else
            storageMeasurementFailure =
              error instanceof Error &&
              error.message === 'POSTGRES_STORAGE_CAPACITY_MISMATCH'
                ? error.message
                : 'STORAGE_MEASUREMENT_FAILED'
          stopChild()
        })
      }
      let cleanupVerified = false
      try {
        if (beforeFree < budget) throw new Error('INSUFFICIENT_FREE_SPACE')
        docker(['image', 'inspect', env.PERF_LOCAL_POSTGRES_IMAGE])
        stage = 'container'
        container = docker(
          [
            'run',
            '-d',
            '--pull=never',
            '--name',
            name,
            '--label',
            `vidaplena.perf5gb=${runId}`,
            '--read-only',
            '--log-driver=none',
            '--memory=2147483648',
            '--memory-swap=2147483648',
            '--cpus=2',
            '--shm-size=67108864',
            '--tmpfs',
            '/var/lib/postgresql/data:rw,size=1073741824',
            '--tmpfs',
            '/var/run/postgresql:rw,size=65536',
            '--tmpfs',
            '/tmp:rw,size=16777216',
            '-p',
            '127.0.0.1::5432',
            '-e',
            'POSTGRES_PASSWORD',
            '-e',
            'POSTGRES_DB=perf_control_test',
            env.PERF_LOCAL_POSTGRES_IMAGE,
            'postgres',
            '-c',
            'max_wal_size=128MB',
            '-c',
            'min_wal_size=32MB',
          ],
          { ...process.env, POSTGRES_PASSWORD: password },
        )
        if (!/^[a-f0-9]{64}$/.test(container))
          throw new Error('INVALID_OWNED_CONTAINER')
        let ready = false
        for (let i = 0; i < 100 && !interrupted; i++) {
          const check = spawnSync(
            'docker',
            [
              'exec',
              container,
              'pg_isready',
              '-h',
              '127.0.0.1',
              '-U',
              'postgres',
              '-d',
              'perf_control_test',
            ],
            { stdio: 'ignore', timeout: 5000 },
          )
          if (check.status === 0) {
            ready = true
            break
          }
          await delay(200)
        }
        if (!ready) throw new Error('POSTGRES_NOT_READY')
        const port = z
          .string()
          .regex(/^127\.0\.0\.1:\d+$/)
          .parse(docker(['port', container, '5432/tcp']))
          .split(':')[1]
        const database = `perf_${runId.replaceAll('-', '')}_test`
        docker([
          'exec',
          container,
          'psql',
          '-U',
          'postgres',
          '-d',
          'perf_control_test',
          '-v',
          'ON_ERROR_STOP=1',
          '-c',
          `CREATE DATABASE "${database}"`,
        ])
        const databaseUrl = `postgresql://postgres:${password}@127.0.0.1:${port}/${database}`
        const data = join(root, 'dataset')
        const childEnv = {
          ...process.env,
          DOTENV_CONFIG_PATH: '/dev/null',
          DATABASE_URL: databaseUrl,
          PERF_DATABASE_URL: databaseUrl,
          PERF_OUTPUT_DIR: data,
          PERF_BASE_DATE: new Date(Date.now() + 86400000)
            .toISOString()
            .slice(0, 10),
          PERF_PROFILE:
            selected === 'data-3x' ? 'local-5gb-data-3x' : 'local-5gb-base',
          PERF_REDUCED_DATASET: 'true',
          PERF_SCENARIO: selected,
          PERF_K6_BIN: env.PERF_K6_BIN,
        }
        timer = setInterval(sampleSafe, 2000)
        await sample()
        if (env.PERF_LOCAL_TEST_FAILURE === 'before-seed')
          throw new Error('CONTROLLED_FAILURE')
        stage = 'migrations'
        if (
          (await child(
            [
              resolve(
                __dirname,
                '../../../../node_modules/prisma/build/index.js',
              ),
              'migrate',
              'deploy',
            ],
            childEnv,
          )) !== 0
        )
          throw new Error('MIGRATIONS_FAILED')
        stage = 'seed'
        process.stdout.write(
          `${JSON.stringify({ event: 'performance.local_stage', scenario: selected, stage })}\n`,
        )
        if (
          (await child(
            ['--import', 'tsx', resolve(__dirname, 'cli.ts'), 'seed'],
            childEnv,
          )) !== 0
        )
          throw new Error('SEED_FAILED')
        await sample()
        if (env.PERF_LOCAL_TEST_FAILURE === 'after-seed')
          throw new Error('CONTROLLED_FAILURE')
        if (storageMeasurementFailure)
          throw new Error(storageMeasurementFailure)
        if (storageGuardTriggered) throw new Error('STORAGE_BUDGET_EXCEEDED')
        stage = 'load'
        process.stdout.write(
          `${JSON.stringify({ event: 'performance.local_stage', scenario: selected, stage })}\n`,
        )
        await child(
          ['--import', 'tsx', resolve(__dirname, 'cli.ts'), 'run'],
          childEnv,
        )
        await sample()
        if (interrupted) throw new Error('INTERRUPTED')
        if (storageMeasurementFailure)
          throw new Error(storageMeasurementFailure)
        if (storageGuardTriggered) throw new Error('STORAGE_BUDGET_EXCEEDED')
        const reports = (await readdir(data)).filter((p) =>
          p.endsWith('.report.json'),
        )
        if (reports.length !== 1) throw new Error('REPORT_MISSING')
        report = JSON.parse(await readFile(join(data, reports[0]), 'utf8'))
        await writeFile(
          join(output, `${selected}.report.json`),
          JSON.stringify(report, null, 2),
          { flag: 'wx', mode: 0o600 },
        )
      } catch (error) {
        const code = error instanceof Error ? error.message : ''
        failure = storageGuardTriggered
          ? 'STORAGE_BUDGET_EXCEEDED'
          : (storageMeasurementFailure ??
            (/^[A-Z_]+$/.test(code) ? code : 'LOCAL_RUN_FAILED'))
      } finally {
        if (timer) clearInterval(timer)
        await sampling
        stopChild()
        try {
          // Inspect our generated name too if Docker created it before a startup error.
          const owned = spawnSync(
            'docker',
            [
              'inspect',
              '--format',
              '{{index .Config.Labels "vidaplena.perf5gb"}}',
              name,
            ],
            { encoding: 'utf8', timeout: 10000 },
          )
          if (owned.status === 0) {
            if (owned.stdout.trim() === runId)
              docker(['rm', '-f', '-v', container ?? name])
            else failure ??= 'CLEANUP_OWNERSHIP_MISMATCH'
          }
        } catch {
          failure ??= 'CONTAINER_CLEANUP_FAILED'
        }
        try {
          await rm(root, { recursive: true, force: true })
        } catch {
          failure ??= 'DIRECTORY_CLEANUP_FAILED'
        }
        const rootGone = await stat(root).then(
          () => false,
          (e: NodeJS.ErrnoException) => e.code === 'ENOENT',
        )
        const containerGone = localContainerAbsent(name)
        cleanupVerified = rootGone && containerGone
        const after = await statfs(tmpdir())
        const result = {
          scenario: selected,
          stage,
          failure,
          storageGuardTriggered,
          storageMeasurementFailure,
          postgresUsageSamplesMissing,
          budgetBytes: budget,
          postgresCapacityBytes: postgresCapacity,
          peakDirectoryBytes,
          peakObservedBytes,
          conservativePeakBytes: peakDirectoryBytes + postgresCapacity,
          beforeFreeBytes: beforeFree,
          afterFreeBytes: after.bavail * after.bsize,
          cleanupVerified,
          rootGone,
          containerGone,
          validReport: report !== null,
          referenceConformity: false,
          k6BinaryBytes,
          temporaryFilesystemType: (await statfs(tmpdir())).type,
          databaseStorage:
            'tmpfs limitado; não equivale a disco de homologação',
        }
        results.push(result)
        await writeFile(
          join(output, 'cleanup.json'),
          JSON.stringify(results, null, 2),
          { mode: 0o600 },
        )
        process.stdout.write(
          `${JSON.stringify({ event: 'performance.local_cleaned', ...result })}\n`,
        )
      }
      if (!cleanupVerified || failure || storageGuardTriggered || interrupted) {
        process.exitCode = 1
        break
      }
    }
  } finally {
    process.off('SIGINT', interrupt)
    process.off('SIGTERM', interrupt)
  }
  const saved = async (name: string) => {
    try {
      return JSON.parse(
        await readFile(join(output, `${name}.report.json`), 'utf8'),
      )
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  }
  await writeFile(
    join(output, 'growth.json'),
    JSON.stringify(
      compareGrowth(
        await saved('base'),
        await saved('load-3x'),
        await saved('data-3x'),
      ),
      null,
      2,
    ),
    { flag: 'wx', mode: 0o600 },
  )
}
main().catch(() => {
  process.stderr.write(
    'Falha no ensaio local; confira cleanup.json no diretório exclusivo de relatórios.\n',
  )
  process.exitCode = 1
})
