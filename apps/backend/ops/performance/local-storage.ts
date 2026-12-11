import { spawnSync } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'

const bytes = z.coerce.number().int().nonnegative()
export async function directoryBytes(root: string) {
  // CSV workers can rename a temporary file while du walks the tree.
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = spawnSync('du', ['-s', '-B1', root], {
      encoding: 'utf8',
      timeout: 10000,
    })
    const first = result.stdout?.trim().split(/\s+/)[0]
    const parsed = bytes.safeParse(first || undefined)
    if (result.status === 0 && parsed.success) return parsed.data
    if (attempt < 2) await delay(25)
  }
  throw new Error('STORAGE_MEASUREMENT_FAILED')
}
export function postgresTmpfsUsage(output: string) {
  const mounts = new Map<string, { used: number; capacity: number }>()
  for (const line of output.trim().split('\n').slice(1)) {
    const fields = line.trim().split(/\s+/)
    const mount = fields
      .at(-1)
      ?.replace('/var/run/postgresql', '/run/postgresql')
    if (
      !mount ||
      ![
        '/var/lib/postgresql/data',
        '/run/postgresql',
        '/tmp',
        '/dev/shm',
      ].includes(mount) ||
      mounts.has(mount)
    )
      throw new Error('POSTGRES_USAGE_INVALID')
    mounts.set(mount, {
      capacity: bytes.parse(fields[1]) * 1024,
      used: bytes.parse(fields[2]) * 1024,
    })
  }
  if (mounts.size !== 4) throw new Error('POSTGRES_USAGE_INVALID')
  return [...mounts.values()].reduce(
    (total, row) => ({
      usedBytes: total.usedBytes + row.used,
      capacityBytes: total.capacityBytes + row.capacity,
    }),
    { usedBytes: 0, capacityBytes: 0 },
  )
}
