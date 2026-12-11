import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { PrismaPg } from '@prisma/adapter-pg'
import { z } from 'zod'
import { Prisma, PrismaClient } from '../../src/generated/prisma/client'
import { createM1Database } from '../support/m1-database'

const [output] = z
  .tuple([z.string().refine(isAbsolute)])
  .parse(process.argv.slice(2))
let phase = 'fixture'
const sha = (raw: string) => createHash('sha256').update(raw).digest('hex')
const json = (value: unknown) =>
  JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? v.toString() : v))
function summary(samples: number[]) {
  const values = [...samples].sort((a, b) => a - b)
  const quantile = (p: number) => {
    const at = (values.length - 1) * p,
      low = Math.floor(at)
    return values[low] + (values[Math.ceil(at)] - values[low]) * (at - low)
  }
  return {
    msPerReadByBatch: samples,
    p50Ms: quantile(0.5),
    p95Ms: quantile(0.95),
  }
}
async function main() {
  const fixture = await createM1Database()
  let before: PrismaClient | undefined
  let report: Record<string, unknown> | undefined
  try {
    const account = await fixture.account('admin')
    before = new PrismaClient({
      adapter: new PrismaPg({ connectionString: fixture.config.databaseUrl }),
      errorFormat: 'colorless',
    })
    const current = fixture.db
    const now = new Date()
    const read = (client: PrismaClient) =>
      client.session.findFirst({
        where: {
          id: account.session.id,
          userId: account.user.id,
          revokedAt: null,
          expiresAt: { gt: now },
          user: { status: 'active' },
        },
        include: {
          user: {
            include: {
              roles: { where: { revokedAt: null } },
              permissions: { where: { revokedAt: null } },
            },
          },
        },
      })
    phase = 'lookup'
    const expected = await read(before)
    assert.ok(expected)
    assert.deepEqual(await read(current), expected)
    for (let i = 0; i < 10; i++) {
      await read(before)
      await read(current)
    }
    const baseline: number[] = [],
      optimized: number[] = []
    for (let trial = 0; trial < 12; trial++) {
      for (const variant of trial % 2 === 0
        ? ['colorless', 'minimal']
        : ['minimal', 'colorless']) {
        const client = variant === 'colorless' ? before : current
        const started = performance.now()
        let result: typeof expected | null = null
        for (let i = 0; i < 50; i++) result = await read(client)
        const elapsed = performance.now() - started
        assert.deepEqual(result, expected)
        ;(variant === 'colorless' ? baseline : optimized).push(elapsed / 50)
      }
    }
    const missing = randomUUID()
    const invalidSession = {
      userId: missing,
      refreshTokenHash: randomUUID(),
      expiresAt: new Date(Date.now() + 60000),
    }
    const errorChecks = []
    for (const [expectedCode, operation] of [
      [
        'P2002',
        (client: PrismaClient) =>
          client.user.create({
            data: { email: account.user.email, fullName: 'Pessoa Sintética' },
          }),
      ],
      [
        'P2003',
        (client: PrismaClient) =>
          client.session.create({ data: invalidSession }),
      ],
      [
        'P2025',
        (client: PrismaClient) =>
          client.user.findUniqueOrThrow({ where: { id: missing } }),
      ],
    ] as const) {
      phase = `error_${expectedCode}`
      const results = []
      for (const client of [before, current]) {
        try {
          await operation(client)
          assert.fail(
            'Operação deve violar a mesma constraint nas duas variantes',
          )
        } catch (error) {
          assert.ok(error instanceof Prisma.PrismaClientKnownRequestError)
          assert.equal(error.code, expectedCode)
          results.push({
            code: error.code,
            meta: JSON.parse(json(error.meta) ?? 'null'),
          })
        }
      }
      assert.deepEqual(results[0], results[1])
      errorChecks.push({
        code: expectedCode,
        codeAndMetadataEqual: true,
        metadataSha256: sha(json(results[0].meta)),
      })
    }
    const a = summary(baseline),
      b = summary(optimized)
    report = {
      format: 'vidaplena.prisma-format-benchmark.v1',
      measuredAt: new Date().toISOString(),
      node: process.version,
      prisma: Prisma.prismaVersion.client,
      clientSourceSha256: sha(
        await readFile(
          resolve(
            __dirname,
            '../../src/infrastructure/persistence/prisma/client.ts',
          ),
          'utf8',
        ),
      ),
      benchmarkSourceSha256: sha(await readFile(__filename, 'utf8')),
      variants: {
        baseline: 'errorFormat=colorless',
        current: 'factory createPrismaClient, errorFormat=minimal',
      },
      workload:
        'Session lookup with active user, current roles and permissions; same data/SQL shape; sequential reads.',
      trialsPerVariant: 12,
      readsPerTrial: 50,
      warmupReadsPerVariant: 10,
      alternatedOrder: true,
      baseline: a,
      current: b,
      medianRatio: a.p50Ms / b.p50Ms,
      responsesEqual: true,
      responseSha256: sha(json(expected)),
      errorChecks,
      diagnosticOnly: true,
      sloAcceptance: false,
      limitation:
        'Banco pequeno aquecido e consultas sequenciais. Não mede latência HTTP sob50/150 usuários nem aprova metas da M4.',
    }
  } finally {
    if (before) await before.$disconnect()
    await fixture.close()
  }
  assert.ok(report)
  await writeFile(
    output,
    `${JSON.stringify({ ...report, fixtureRemoved: true }, null, 2)}\n`,
    { flag: 'wx' },
  )
  process.stdout.write(
    'Benchmark Prisma concluído; respostas e códigos/metadados de erro equivalentes.\n',
  )
}
main().catch((error: unknown) => {
  process.stderr.write(
    `${JSON.stringify({ event: 'prisma_benchmark_failed', phase, errorType: error instanceof Error ? error.name : 'unknown' })}\n`,
  )
  process.exitCode = 1
})
