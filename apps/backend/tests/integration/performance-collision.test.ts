import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { exerciseBookingCollision } from '../../ops/performance/collision'
import { createBookingFixture } from '../support/m1-bookings'

test('BE-051: concorrência HTTP/PostgreSQL confirma só uma reserva por profissional e sala, sem parciais', async () => {
  const f = await createBookingFixture({
    VIDEO_ENABLED: 'false',
    OPS_LOG_LEVEL: 'error',
  })
  const server = createServer(f.app)
  try {
    const people = []
    for (let i = 0; i < 16; i++) people.push(await f.patient())
    const rooms = await f.db.room.findMany({ orderBy: { id: 'asc' } })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const result = await exerciseBookingCollision(f.db, {
      api: `http://127.0.0.1:${address.port}`,
      origin: 'http://localhost:3000',
      authorization: f.reception.token,
      patientIds: people.map((person) => person.patientId),
      professionalIds: f.professionalIds,
      roomIds: rooms.map((room) => room.id),
      specialtyId: f.specialtyId,
      starts: [f.at(0), f.at(1), f.at(2)],
    })
    assert.equal(result.state, 'verificado', JSON.stringify(result))
    for (const item of result.cases) {
      assert.equal(item.accepted, 1)
      assert.equal(item.expectedConflicts, 15)
      assert.equal(item.partialReservations, 0)
      assert.equal(item.overlappingPairs, 0)
    }
    if (process.env.PERF_COLLISION_REPORT_OUTPUT) {
      const [postgres] = await f.db.$queryRaw<
        Array<{ version: string }>
      >`SELECT version() AS version`
      await writeFile(
        process.env.PERF_COLLISION_REPORT_OUTPUT,
        JSON.stringify(
          {
            format: 'vidaplena.collision.v1',
            recordedAt: new Date().toISOString(),
            environment: {
              node: process.version,
              postgres: postgres.version,
              profile: 'isolated_test',
            },
            dataset: {
              patients: people.length,
              professionals: f.professionalIds.length,
              rooms: rooms.length,
            },
            ...result,
          },
          null,
          2,
        ),
        { flag: 'wx', mode: 0o600 },
      )
    }
    assert.equal(await f.db.bookingCommand.count(), 3)
    assert.equal(
      await f.db.careLink.count({ where: { source: 'appointment' } }),
      3,
    )
  } finally {
    await new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeIdleConnections()
    })
    await f.close()
  }
})
