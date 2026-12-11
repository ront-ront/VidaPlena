import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import type { CareLinkRecord } from '../../src/application/ports/care-links'
import { ManageCareLinks } from '../../src/application/use-cases/manage-care-links'
import {
  appointmentLink,
  basisFixture,
  basisNow,
  basisPolicy,
  delegatedLink,
} from '../support/care-basis'

async function main() {
  const [output, legacyPath] = process.argv.slice(2)
  assert.ok(output && legacyPath)
  const {
    ManageCareLinks: Legacy,
  }: { ManageCareLinks: typeof ManageCareLinks } = await import(
    pathToFileURL(legacyPath).href
  )
  let seed = 0x56494441
  const pick = (limit: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed % limit
  }
  const zones = ['America/Fortaleza', 'America/New_York', 'Europe/Berlin']
  const dates = [
    '2030-05-12T12:30:00Z',
    '2030-03-10T15:00:00Z',
    '2030-11-03T15:00:00Z',
  ]
  const statuses = [
    'confirmed',
    'waiting',
    'in_service',
    'completed',
    'no_show',
    'cancelled',
  ]
  let allowed = 0,
    denied = 0
  for (let round = 0; round < 1200; round++) {
    const now = new Date(dates[round % dates.length])
    const policy = {
      ...basisPolicy,
      timeZone: zones[pick(zones.length)],
      preHours: [1, 24, 48][pick(3)],
      postDays: [1, 7, 30][pick(3)],
      noShowDays: [1, 3][pick(2)],
    }
    const rows: CareLinkRecord[] = []
    const size = pick(25)
    for (let i = 0; i < size; i++) {
      const id = `${round}-${i}`,
        offset = [
          0,
          -3600000,
          -86400000,
          -31 * 86400000,
          3600000,
          2 * 86400000,
        ][pick(6)]
      let row = appointmentLink(
        id,
        {
          startsAt: new Date(+now + offset),
          endsAt: new Date(+now + offset + 3600000),
          status: statuses[pick(statuses.length)],
          clinicalEndedAt: pick(2) ? new Date(+now - 86400000) : null,
        },
        {
          startsAt: new Date(+now - 90 * 86400000),
          endsAt: new Date(
            +now + [0, 3600000, 86400000, 3 * 86400000][pick(4)],
          ),
        },
      )
      const kind = pick(10)
      if (kind === 0) row.status = 'revoked'
      if (kind === 1) row.startsAt = new Date(+now + 1)
      if (kind === 2) row.appointment = null
      if (kind === 3 && row.appointment) row.appointment.patientId = 'alien'
      if (kind === 4 && row.appointment)
        row.appointment.professionalId = 'alien'
      if (kind === 5 || kind === 6)
        row = {
          ...row,
          ...delegatedLink(id, kind === 5 ? row : null),
          startsAt: row.startsAt,
          endsAt: row.endsAt,
        }
      if (kind === 7)
        row = {
          ...row,
          source: 'substitution',
          sourceAppointmentId: null,
          appointment: null,
        }
      rows.push(row)
    }
    const appointmentId =
      round % 4 === 0
        ? (rows[pick(Math.max(size, 1))]?.sourceAppointmentId ?? 'missing')
        : undefined
    const previous = basisFixture(rows, now, policy, Legacy),
      current = basisFixture(rows, now, policy)
    async function outcome(f: typeof current) {
      try {
        return { value: await f.basis(appointmentId) }
      } catch (error) {
        assert.ok((error as { code?: string }).code)
        return { code: (error as { code: string }).code }
      }
    }
    const originalOrder = rows.map((r) => r.id)
    const old = await outcome(previous),
      next = await outcome(current)
    assert.deepEqual(next, old, `corpus round ${round}`)
    assert.deepEqual(
      rows.map((r) => r.id),
      originalOrder,
    )
    if ('value' in next) allowed++
    else denied++
  }
  const measurements: object[] = []
  for (const size of [20, 304]) {
    const rows = Array.from({ length: size }, (_, i) =>
      appointmentLink(`historical-${i}`, {
        status: 'completed',
        startsAt: new Date(+basisNow - (i + 1) * 60_000),
        endsAt: new Date(+basisNow - i * 60_000),
      }),
    )
    const services = {
      before: basisFixture(rows, basisNow, basisPolicy, Legacy),
      after: basisFixture(rows),
    }
    const raw: Record<'before' | 'after', number[]> = { before: [], after: [] }
    for (let round = 0; round < 18; round++)
      for (const name of round % 2
        ? (['after', 'before'] as const)
        : (['before', 'after'] as const)) {
        const start = performance.now()
        for (let i = 0; i < 3; i++)
          assert.equal((await services[name].basis()).id, 'historical-0')
        if (round >= 2) raw[name].push((performance.now() - start) / 3)
      }
    const zoneReads: Record<string, number> = {}
    for (const [name, Implementation] of Object.entries({
      before: Legacy,
      after: ManageCareLinks,
    })) {
      let reads = 0
      const observed = {
        ...basisPolicy,
        get timeZone() {
          reads++
          return basisPolicy.timeZone
        },
      }
      assert.equal(
        (await basisFixture(rows, basisNow, observed, Implementation).basis())
          .id,
        'historical-0',
      )
      zoneReads[name] = reads
    }
    const stats = (values: number[]) => {
      const sorted = values.toSorted((a, b) => a - b)
      return {
        samples: values.length,
        medianBatchMeanMs: (sorted[7] + sorted[8]) / 2,
        rawBatchMeanMs: values,
      }
    }
    measurements.push({
      links: size,
      before: stats(raw.before),
      after: stats(raw.after),
      diagnosticTimeZonePropertyReads: zoneReads,
    })
  }
  await writeFile(
    output,
    `${JSON.stringify(
      {
        spec: 'BE-030/P-109',
        legacyRevision: 'a1636ec',
        corpusSeed: '0x56494441',
        equivalentCorpusCases: 1200,
        allowed,
        denied,
        measurements,
        limitation:
          'Pure use-case fixture, not SQL/HTTP p95. Timings are means of three calls per batch; timeZone getter is a separate diagnostic, not an authorization bypass or count of phase calls. No cache or policy change.',
      },
      null,
      2,
    )}\n`,
  )
  console.log(
    JSON.stringify({
      equivalentCorpusCases: 1200,
      allowed,
      denied,
      measurements: measurements.length,
    }),
  )
}
void main()
