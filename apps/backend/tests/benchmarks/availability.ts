import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { cpus, tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { z } from 'zod'
import type {
  AvailabilityData,
  AvailabilityQuery,
} from '../../src/application/ports/availability'
import { FindAvailability } from '../../src/application/use-cases/find-availability'
import type { Principal } from '../../src/domain/rules/access'

const [revision, output] = z
  .tuple([z.string().regex(/^[a-f0-9]{7,40}$/), z.string().refine(isAbsolute)])
  .parse(process.argv.slice(2))
const sourcePath = resolve(
  __dirname,
  '../../src/application/use-cases/find-availability.ts',
)
const workspaceRequire = createRequire(join(__dirname, 'availability.cjs'))
const actor: Principal = {
  userId: 'synthetic',
  sessionId: 'synthetic',
  roles: ['receptionist'],
  permissions: [],
  mfaVerified: true,
  consentState: 'active',
}
const query: AvailabilityQuery = {
  specialtyId: 'synthetic',
  modality: 'onsite',
  visitType: 'first',
  from: '2026-11-09',
  to: '2026-11-09',
}
function fixture(): AvailabilityData {
  const professionalIds = Array.from(
    { length: 30 },
    (_, i) => `professional-${String(i).padStart(2, '0')}`,
  )
  const roomIds = Array.from({ length: 5 }, (_, i) => `room-${i}`)
  return {
    specialty: { first: 15, return: 15, modalities: ['onsite', 'remote'] },
    professionals: professionalIds.map((id) => ({
      id,
      modalities: ['onsite', 'remote'],
      schedule: {
        professionalId: id,
        version: 1,
        clinicTimeZone: 'America/Fortaleza',
        rules: [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) =>
          (['onsite', 'remote'] as const).map((modality) => ({
            weekday,
            localStart: '08:00',
            localEnd: '18:00',
            effectiveFrom: '2026-01-01',
            effectiveTo: null,
            modality,
          })),
        ),
        blocks: [],
      },
    })),
    roomIds,
    occupied: Array.from({ length: 1500 }, (_, index) => {
      const day = Math.floor(index / 50)
      const slot = Math.floor((index % 50) / 5)
      const startsAt = new Date(
        Date.parse('2026-11-09T11:00:00Z') + day * 86400000 + slot * 900000,
      )
      return {
        professionalId: professionalIds[index % professionalIds.length],
        roomId: roomIds[index % roomIds.length],
        startsAt,
        endsAt: new Date(startsAt.getTime() + 900000),
      }
    }),
  }
}
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
function summary(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b)
  const quantile = (p: number) => {
    const index = (sorted.length - 1) * p,
      low = Math.floor(index)
    return (
      sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low)
    )
  }
  return {
    samplesMs: samples,
    p50Ms: quantile(0.5),
    p95Ms: quantile(0.95),
    p99Ms: quantile(0.99),
  }
}
async function measure() {
  const baselineSource = execFileSync(
    'git',
    [
      'show',
      `${revision}:apps/backend/src/application/use-cases/find-availability.ts`,
    ],
    { encoding: 'utf8' },
  )
  const currentSource = await readFile(sourcePath, 'utf8')
  const root = await mkdtemp(join(tmpdir(), 'vidaplena-availability-bench-'))
  try {
    // Only resolve imports in the frozen source; do not rewrite business logic.
    const importsResolved = baselineSource.replace(
      /from (['"])([^'"]+)\1/g,
      (_match, _quote, specifier: string) =>
        `from ${JSON.stringify(specifier.startsWith('.') ? resolve(dirname(sourcePath), specifier) : workspaceRequire.resolve(specifier))}`,
    )
    const baselinePath = join(root, 'baseline.ts')
    await writeFile(baselinePath, importsResolved, { flag: 'wx', mode: 0o600 })
    const Original = (
      workspaceRequire(baselinePath) as {
        FindAvailability: typeof FindAvailability
      }
    ).FindAvailability
    const data = fixture()
    const results = []
    for (const modality of ['onsite', 'remote'] as const) {
      const store = { load: async () => data }
      const original = new Original(
        store,
        'America/Fortaleza',
        31,
        30,
        () => new Date('2026-11-08T00:00:00Z'),
      )
      const current = new FindAvailability(
        store,
        'America/Fortaleza',
        31,
        30,
        () => new Date('2026-11-08T00:00:00Z'),
      )
      const input = { ...query, modality }
      const expected = await original.execute(actor, input)
      assert.deepEqual(await current.execute(actor, input), expected)
      for (let i = 0; i < 3; i++) {
        await original.execute(actor, input)
        await current.execute(actor, input)
      }
      const before: number[] = [],
        after: number[] = []
      for (let i = 0; i < 12; i++) {
        for (const candidate of i % 2 === 0
          ? ['original', 'current']
          : ['current', 'original']) {
          const start = performance.now()
          const result = await (candidate === 'original'
            ? original
            : current
          ).execute(actor, input)
          const elapsed = performance.now() - start
          assert.deepEqual(result, expected)
          ;(candidate === 'original' ? before : after).push(elapsed)
        }
      }
      const baseline = summary(before),
        optimized = summary(after)
      results.push({
        modality,
        slots: expected.days.flatMap((d) => d.slots).length,
        outputSha256: hash(JSON.stringify(expected)),
        allResponsesEqual: true,
        baseline,
        optimized,
        medianRatio: baseline.p50Ms / optimized.p50Ms,
      })
    }
    return {
      format: 'vidaplena.availability-cpu.v1',
      recordedAt: new Date().toISOString(),
      baselineRevision: revision,
      baselineSourceSha256: hash(baselineSource),
      currentSourceSha256: hash(currentSource),
      benchmarkSourceSha256: hash(await readFile(__filename, 'utf8')),
      environment: {
        node: process.version,
        platform: process.platform,
        cpus: cpus().length,
        cpuModel: cpus()[0].model,
      },
      data: {
        professionals: 30,
        rooms: 5,
        occupiedIntervals: 1500,
        windowDays: 1,
        lookaheadDays: 30,
        minutesPerSlot: 15,
      },
      trialsPerVariant: 12,
      warmupPerVariant: 3,
      alternatedOrder: true,
      results,
      limitation:
        'CPU do use case com snapshot em memória; não mede HTTP, Prisma, auditoria, rede ou metas de referência da BE-051.',
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
measure()
  .then(async (report) => {
    await writeFile(
      output,
      `${JSON.stringify({ ...report, temporarySourceRemoved: true }, null, 2)}\n`,
      { flag: 'wx' },
    )
    process.stdout.write(
      `${JSON.stringify(report.results.map(({ modality, medianRatio }) => ({ modality, medianRatio })))}\n`,
    )
  })
  .catch(() => {
    process.stderr.write(
      'Falha no benchmark de disponibilidade; confira revisão/caminho de saída.\n',
    )
    process.exitCode = 1
  })
