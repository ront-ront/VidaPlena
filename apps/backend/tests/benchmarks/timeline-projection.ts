import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { isAbsolute, resolve } from 'node:path'
import { performance } from 'node:perf_hooks'
import { PrismaPg } from '@prisma/adapter-pg'
import { z } from 'zod'
import type { TimelineQuery } from '../../src/application/ports/clinical-records'
import { Prisma, PrismaClient } from '../../src/generated/prisma/client'
import { PrismaClinicalRecordStore } from '../../src/infrastructure/persistence/prisma/clinical-record-store'
import { createTimelineProjectionFixture } from '../support/timeline-projection'

const [mode, output, legacyFile] = z
  .tuple([
    z.enum(['probe', 'compare']),
    z.string().refine(isAbsolute),
    z.string().refine(isAbsolute),
  ])
  .parse(process.argv.slice(2))
const Legacy = createRequire(__filename)(legacyFile)
  .PrismaClinicalRecordStore as typeof PrismaClinicalRecordStore
const sha = (raw: string) => createHash('sha256').update(raw).digest('hex')
function stats(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const at = (p: number) => {
    const index = (sorted.length - 1) * p,
      low = Math.floor(index)
    return (
      sorted[low] + (sorted[Math.ceil(index)] - sorted[low]) * (index - low)
    )
  }
  return { msPerPageByBatch: values, p50Ms: at(0.5), p95Ms: at(0.95) }
}
async function main() {
  const f = await createTimelineProjectionFixture()
  const clients: PrismaClient[] = []
  let report: Record<string, unknown> | undefined
  try {
    const variants = [Legacy, PrismaClinicalRecordStore].map((Store, index) => {
      const db = new PrismaClient({
        adapter: new PrismaPg({ connectionString: f.config.databaseUrl }),
        errorFormat: 'minimal',
        log: [{ emit: 'event', level: 'query' }],
      })
      clients.push(db)
      const events: { kind: string; tables: string[] }[] = []
      db.$on('query', (e) =>
        events.push({
          kind: e.query.trim().split(/\s+/)[0],
          tables: [
            'Appointment',
            'ClinicalEncounter',
            'ClinicalTimelineEntry',
            'ProfessionalProfile',
            'User',
            'Specialty',
          ].filter((t) => e.query.includes(`"${t}"`)),
        }),
      )
      const store = f.store(db, Store)
      return {
        name: index === 0 ? 'baseline' : 'current',
        events,
        read: (query: TimelineQuery) =>
          store.transaction((tx) => tx.timeline(f.record, query)),
      }
    })
    const first = await variants[0].read({})
    assert.equal(first.items.length, 30)
    assert.ok(first.nextCursor)
    const cases = [
      { name: 'first', query: {} },
      { name: 'next', query: { cursor: first.nextCursor } },
      { name: 'imported', query: { type: 'imported_history' as const } },
      { name: 'encounters', query: { type: 'encounter' as const } },
      { name: 'specialty', query: { specialtyId: f.otherSpecialty.id } },
      {
        name: 'date-range',
        query: {
          from: new Date(+f.base - 120_000).toISOString(),
          to: f.base.toISOString(),
        },
      },
      { name: 'empty', query: { type: 'document' as const } },
    ]
    const checks = []
    for (const scenario of cases) {
      const responses = [],
        counts = []
      for (const variant of variants) {
        variant.events.length = 0
        responses.push(await variant.read(scenario.query))
        counts.push({
          variant: variant.name,
          totalCommands: variant.events.length,
          readCommands: variant.events.filter((e) =>
            ['SELECT', 'WITH'].includes(e.kind),
          ).length,
          events: [...variant.events],
        })
      }
      assert.deepEqual(responses[0], responses[1])
      checks.push({
        name: scenario.name,
        items: responses[0].items.length,
        responsesEqual: true,
        responseSha256: sha(JSON.stringify(responses[0])),
        counts,
      })
    }
    const complete = []
    for (const variant of variants) {
      let cursor: string | undefined
      const items = []
      do {
        const page = await variant.read(cursor ? { cursor } : {})
        items.push(...page.items)
        cursor = page.nextCursor ?? undefined
      } while (cursor)
      assert.equal(items.length, 70)
      assert.equal(new Set(items.map((x) => `${x.type}:${x.id}`)).size, 70)
      complete.push(items)
    }
    assert.deepEqual(complete[0], complete[1])
    for (const variant of variants) {
      for (const query of [
        { cursor: `imported_history:${f.peerEntry.id}` },
        { cursor: first.nextCursor, type: 'document' as const },
      ]) {
        await assert.rejects(
          variant.read(query),
          (e: unknown) =>
            e instanceof Error &&
            'code' in e &&
            e.code === 'NOT_FOUND_OR_FORBIDDEN',
        )
      }
    }
    const timings = []
    if (mode === 'compare')
      for (const scenario of cases.slice(0, 2)) {
        const values: Record<string, number[]> = { baseline: [], current: [] }
        for (const variant of variants)
          for (let i = 0; i < 10; i++) await variant.read(scenario.query)
        for (let batch = 0; batch < 12; batch++)
          for (const variant of batch % 2 === 0
            ? variants
            : [...variants].reverse()) {
            const start = performance.now()
            for (let i = 0; i < 30; i++) await variant.read(scenario.query)
            values[variant.name].push((performance.now() - start) / 30)
          }
        const baseline = stats(values.baseline),
          current = stats(values.current)
        timings.push({
          name: scenario.name,
          baseline,
          current,
          medianRatio: baseline.p50Ms / current.p50Ms,
        })
      }
    report = {
      format: 'vidaplena.timeline-projection-benchmark.v1',
      mode,
      measuredAt: new Date().toISOString(),
      node: process.version,
      prisma: Prisma.prismaVersion.client,
      legacySourceSha256: sha(await readFile(legacyFile, 'utf8')),
      currentSourceSha256: sha(
        await readFile(
          resolve(
            __dirname,
            '../../src/infrastructure/persistence/prisma/clinical-record-store.ts',
          ),
          'utf8',
        ),
      ),
      benchmarkSourceSha256: sha(await readFile(__filename, 'utf8')),
      checks,
      all70ItemsEqual: true,
      scopedCursorErrorsEqual: true,
      timings,
      timingProtocol:
        mode === 'compare'
          ? {
              warmupPages: 10,
              batches: 12,
              pagesPerBatch: 30,
              alternated: true,
            }
          : null,
      diagnosticOnly: true,
      sloAcceptance: false,
      limitation:
        'Adaptador com índice de resumos sintéticos em banco pequeno; não mede HTTP, segurança dos guards ou50/150 usuários. Regressões HTTP são verificadas separadamente.',
    }
  } finally {
    await Promise.all(clients.map((c) => c.$disconnect()))
    await f.close()
  }
  assert.ok(report)
  await writeFile(
    output,
    `${JSON.stringify({ ...report, fixtureRemoved: true }, null, 2)}\n`,
    { flag: 'wx' },
  )
  process.stdout.write(
    'Projeções,70 itens e erros de cursor equivalentes; fixture removido.\n',
  )
}
main().catch((error: unknown) => {
  process.stderr.write(
    `${JSON.stringify({
      event: 'timeline_benchmark_failed',
      errorType: error instanceof Error ? error.name : 'unknown',
    })}\n`,
  )
  process.exitCode = 1
})
