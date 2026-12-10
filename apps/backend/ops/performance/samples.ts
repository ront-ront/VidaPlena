import { execFile } from 'node:child_process'
import { cpus, freemem, loadavg, totalmem } from 'node:os'
import { promisify } from 'node:util'
import type { PrismaClient } from '../../src/generated/prisma/client'

const execute = promisify(execFile)
export async function sampleResources(
  db: PrismaClient,
  pid: number | undefined,
) {
  const serverProcess = pid
    ? await execute('ps', ['-p', String(pid), '-o', 'pcpu=,rss='])
        .then((result) => {
          const [cpuPercentLifetimeMean, rssKb] = result.stdout
            .trim()
            .split(/\s+/)
            .map(Number)
          return { cpuPercentLifetimeMean, rssBytes: rssKb * 1024 }
        })
        .catch(() => null)
    : null
  const [database] = await db.$queryRaw<
    Array<{
      connections: number
      commits: number
      rollbacks: number
      blocksRead: number
      blocksHit: number
      deadlocks: number
      tempBytes: number
      sizeBytes: number
    }>
  >`SELECT
    numbackends::int AS connections,xact_commit::float8 AS commits,xact_rollback::float8 AS rollbacks,
    blks_read::float8 AS "blocksRead",blks_hit::float8 AS "blocksHit",deadlocks::float8 AS deadlocks,
    temp_bytes::float8 AS "tempBytes",pg_database_size(current_database())::float8 AS "sizeBytes"
    FROM pg_stat_database WHERE datname=current_database()`
  return {
    sampledAt: new Date().toISOString(),
    serverProcess,
    database,
    host: {
      logicalCpus: cpus().length,
      loadAverage: loadavg(),
      totalMemoryBytes: totalmem(),
      freeMemoryBytes: freemem(),
    },
  }
}
