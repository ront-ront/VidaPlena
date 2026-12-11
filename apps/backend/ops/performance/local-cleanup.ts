import { spawnSync } from 'node:child_process'
import { z } from 'zod'

// Absence is proven only by a successful query, never by an inspect/daemon error.
export function localContainerAbsent(name: string) {
  const prefix = 'vidaplena-perf5gb-'
  if (
    !name.startsWith(prefix) ||
    !z.uuid().safeParse(name.slice(prefix.length)).success
  )
    return false
  const result = spawnSync(
    'docker',
    ['ps', '-a', '--filter', `name=^/${name}$`, '--format', '{{.ID}}'],
    {
      encoding: 'utf8',
      timeout: 10000,
      maxBuffer: 65536,
    },
  )
  return result.status === 0 && result.stdout.trim() === ''
}
