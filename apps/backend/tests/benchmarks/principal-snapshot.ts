import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { isAbsolute, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { PrismaPg } from '@prisma/adapter-pg'
import { z } from 'zod'
import { Prisma, PrismaClient } from '../../src/generated/prisma/client'
import { readPrincipal } from '../../src/infrastructure/persistence/prisma/access-store'
import { createM1Database } from '../support/m1-database'

const absolutePath = z.string().refine(isAbsolute)
const [output, legacyFile] = z
  .tuple([absolutePath, absolutePath])
  .parse(process.argv.slice(2))
const legacy = createRequire(__filename)(legacyFile)
  .readPrincipal as typeof readPrincipal
const sha = (raw: string) => createHash('sha256').update(raw).digest('hex')
function summary(samples: number[]) {
  const sorted = [...samples].sort((a, b) => a - b)
  const percentile = (p: number) => {
    const at = (sorted.length - 1) * p,
      lo = Math.floor(at)
    return sorted[lo] + (sorted[Math.ceil(at)] - sorted[lo]) * (at - lo)
  }
  return {
    msPerReadByBatch: samples,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
  }
}
async function main() {
  const f = await createM1Database()
  const clients: PrismaClient[] = []
  let report: Record<string, unknown> | undefined
  try {
    const a = await f.account('admin')
    await f.db.userPermissionGrant.create({
      data: { userId: a.user.id, permissionCode: 'privacy.dpo' },
    })
    const now = new Date(),
      policy = { internalMinutes: 30, patientMinutes: 60 }
    const variants = [legacy, readPrincipal].map((read, index) => {
      const client = new PrismaClient({
        adapter: new PrismaPg({ connectionString: f.config.databaseUrl }),
        errorFormat: 'minimal',
        log: [{ emit: 'event', level: 'query' }],
      })
      clients.push(client)
      const statements: string[] = []
      client.$on('query', (event) => statements.push(event.query))
      return {
        name: index === 0 ? 'baseline' : 'current',
        statements,
        read: (touch: boolean) =>
          read(client, a.user.id, a.session.id, policy, now, touch),
      }
    })
    const expected = await variants[0].read(false)
    assert.ok(expected)
    assert.deepEqual(await variants[1].read(false), expected)
    const results = []
    for (const touch of [false, true]) {
      const queryCounts: Record<string, number> = {}
      const samples: Record<string, number[]> = { baseline: [], current: [] }
      for (const variant of variants) {
        for (let i = 0; i < 10; i++)
          assert.deepEqual(await variant.read(touch), expected)
        variant.statements.length = 0
        assert.deepEqual(await variant.read(touch), expected)
        queryCounts[variant.name] = variant.statements.length
        variant.statements.length = 0
      }
      for (let batch = 0; batch < 12; batch++) {
        for (const variant of batch % 2 === 0
          ? variants
          : [...variants].reverse()) {
          const start = performance.now()
          let result: typeof expected | null = null
          for (let i = 0; i < 50; i++) result = await variant.read(touch)
          const elapsed = performance.now() - start
          assert.deepEqual(result, expected)
          samples[variant.name].push(elapsed / 50)
          variant.statements.length = 0
        }
      }
      const baseline = summary(samples.baseline),
        current = summary(samples.current)
      assert.equal(queryCounts.baseline, touch ? 5 : 4)
      assert.equal(queryCounts.current, touch ? 2 : 1)
      results.push({
        touchActivity: touch,
        queryCounts,
        baseline,
        current,
        medianRatio: baseline.p50Ms / current.p50Ms,
      })
    }
    report = {
      format: 'vidaplena.principal-snapshot-benchmark.v1',
      measuredAt: new Date().toISOString(),
      node: process.version,
      prisma: Prisma.prismaVersion.client,
      legacySourceSha256: sha(await readFile(legacyFile, 'utf8')),
      sourceSha256: sha(
        await readFile(
          resolve(
            __dirname,
            '../../src/infrastructure/persistence/prisma/access-store.ts',
          ),
          'utf8',
        ),
      ),
      benchmarkSourceSha256: sha(await readFile(__filename, 'utf8')),
      trialsPerVariant: 12,
      readsPerTrial: 50,
      warmupReadsPerVariant: 10,
      alternatedOrder: true,
      responsesEqual: true,
      responseSha256: sha(JSON.stringify(expected)),
      results,
      diagnosticOnly: true,
      sloAcceptance: false,
      limitation:
        'Banco pequeno aquecido e consultas sequenciais com mesmo usuário interno/grant; não mede HTTP, paciente/consentimento ou concorrência50/150. Não prova metas M4.',
    }
  } finally {
    await Promise.all(clients.map((client) => client.$disconnect()))
    await f.close()
  }
  assert.ok(report)
  await writeFile(
    output,
    `${JSON.stringify({ ...report, fixtureRemoved: true }, null, 2)}\n`,
    { flag: 'wx' },
  )
  process.stdout.write(
    'Leituras equivalentes e contagens SQL verificadas; fixture removido.\n',
  )
}
main().catch((error: unknown) => {
  process.stderr.write(
    `${JSON.stringify({ event: 'principal_benchmark_failed', errorType: error instanceof Error ? error.name : 'unknown' })}\n`,
  )
  process.exitCode = 1
})
