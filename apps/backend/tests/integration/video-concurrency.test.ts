import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { PrismaVideoSessionStore } from '../../src/infrastructure/persistence/prisma/video-session-store'
import { createBookingFixture } from '../support/m1-bookings'

let f: Awaited<ReturnType<typeof createBookingFixture>>,
  store: PrismaVideoSessionStore,
  patient: Awaited<ReturnType<typeof f.patient>>,
  appointments: string[]
before(async () => {
  f = await createBookingFixture()
  patient = await f.patient()
  appointments = [
    (await f.book(patient, 1)).id,
    (await f.book(patient, 2, { confirmDuplicateSpecialty: true })).id,
  ]
  store = new PrismaVideoSessionStore(
    f.db,
    {
      internalMinutes: f.config.internalIdleMinutes,
      patientMinutes: f.config.patientIdleMinutes,
    },
    { maxWait: 10000, timeout: 15000 },
  )
})
after(async () => {
  if (f) await f.close()
})
const proof = () => ({ userId: patient.user.id, sessionId: patient.session.id })
const selector = (index: number) => ({ appointmentId: appointments[index] })
async function waitFor(check: () => Promise<boolean>) {
  const deadline = Date.now() + 5000
  while (!(await check())) {
    assert.ok(Date.now() < deadline, 'A barreira esperada não foi observada')
    await delay(10)
  }
}
async function waitingLocks(min: number) {
  await waitFor(async () => {
    const rows = await f.db.$queryRaw<Array<{ count: number }>>`
      SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname=current_database() AND wait_event_type='Lock'`
    return rows[0].count >= min
  })
}

test('BE-045 P-102: sinais de consultas distintas entram antes de qualquer commit', async () => {
  const release = Promise.withResolvers<void>(),
    entered = [Promise.withResolvers<void>(), Promise.withResolvers<void>()]
  const pending = entered.map((gate, index) =>
    store.signalTransaction(selector(index), proof(), async (tx) => {
      assert.equal(tx.context.actor?.userId, patient.user.id)
      gate.resolve()
      await release.promise
    }),
  )
  try {
    await Promise.race([
      Promise.all(entered.map((gate) => gate.promise)),
      delay(5000).then(() =>
        assert.fail('Consultas independentes serializaram'),
      ),
    ])
  } finally {
    release.resolve()
    await Promise.all(pending)
  }
})

test('BE-045 P-102: mesma consulta mantém exclusão por linha', async () => {
  const release = Promise.withResolvers<void>(),
    entered = Promise.withResolvers<void>()
  let secondEntered = false
  const first = store.signalTransaction(selector(0), proof(), async () => {
    entered.resolve()
    await release.promise
  })
  await entered.promise
  const second = store.signalTransaction(selector(0), proof(), async () => {
    secondEntered = true
  })
  try {
    await waitingLocks(1)
    assert.equal(secondEntered, false)
  } finally {
    release.resolve()
    await Promise.all([first, second])
  }
  assert.equal(secondEntered, true)
})

test('BE-045 P-102: caminho de ciclo/gravação/arquivos permanece exclusivo', async () => {
  const release = Promise.withResolvers<void>(),
    entered = Promise.withResolvers<void>()
  let mutationEntered = false
  const first = store.signalTransaction(selector(0), proof(), async () => {
    entered.resolve()
    await release.promise
  })
  await entered.promise
  const mutation = store.withTransaction(selector(1), proof(), async () => {
    mutationEntered = true
  })
  try {
    await waitingLocks(1)
    assert.equal(mutationEntered, false)
  } finally {
    release.resolve()
    await Promise.all([first, mutation])
  }
  assert.equal(mutationEntered, true)
})

test('BE-045 P-102: revogação aguarda sinal, bloqueia novos sinais e é visível após commit', async () => {
  const releaseSignal = Promise.withResolvers<void>(),
    signalEntered = Promise.withResolvers<void>(),
    releaseWriter = Promise.withResolvers<void>(),
    writerEntered = Promise.withResolvers<void>()
  let newSignalEntered = false
  const first = store.signalTransaction(selector(0), proof(), async () => {
    signalEntered.resolve()
    await releaseSignal.promise
  })
  await signalEntered.promise
  const writer = f.db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(775001)`
    await tx.session.update({
      where: { id: patient.session.id },
      data: { revokedAt: new Date() },
    })
    writerEntered.resolve()
    await releaseWriter.promise
  })
  let next: Promise<unknown> | undefined
  try {
    await waitingLocks(1)
    next = store.signalTransaction(selector(1), proof(), async (tx) => {
      newSignalEntered = true
      assert.equal(tx.context.actor, null)
    })
    await waitingLocks(2)
    releaseSignal.resolve()
    await writerEntered.promise
    assert.equal(newSignalEntered, false)
  } finally {
    releaseSignal.resolve()
    releaseWriter.resolve()
    await Promise.all([first, writer, next])
  }
  assert.equal(newSignalEntered, true)
})
