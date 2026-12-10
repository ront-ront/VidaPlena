import { randomBytes } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { hash } from 'bcryptjs'
import type { PrismaClient } from '../../src/generated/prisma/client'
import type { AppConfig } from '../../src/shared/config/environment'
import type { seedFoundation } from './foundation'
import { deterministicId, type PerformancePlan } from './plan'

/** Optional normal UI/MFA entry for preparing private browser storage state; never printed in reports. */
export async function seedFixtureAccess(
  db: PrismaClient,
  config: AppConfig,
  root: string,
  plan: PerformancePlan,
  foundation: Awaited<ReturnType<typeof seedFoundation>>,
) {
  const accounts = []
  for (const [purpose, userId] of [
    ['admin', foundation.adminId],
    ['professional', deterministicId(plan.seed, 'professional-user', 0)],
    ['operation', foundation.operationalUserIds[0]],
  ] as const) {
    const password = `Perf_Fixture_${randomBytes(20).toString('hex')}`
    const user = await db.user.update({
      where: { id: userId },
      data: { passwordHash: await hash(password, config.bcryptRounds) },
      select: { email: true },
    })
    accounts.push({ purpose, email: user.email, password })
  }
  await writeFile(
    join(root, 'fixture-access.json'),
    JSON.stringify({ fixtureOnly: true, accounts }, null, 2),
    { flag: 'wx', mode: 0o600 },
  )
}
