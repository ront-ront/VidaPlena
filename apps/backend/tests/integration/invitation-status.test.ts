import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { PrismaAccessStore } from '../../src/infrastructure/persistence/prisma/access-store'
import { PrismaConsentStore } from '../../src/infrastructure/persistence/prisma/consent-store'
import { lockNotificationRecipient } from '../../src/infrastructure/persistence/prisma/notification-store'
import { invitationFixture } from '../support/invitation-status'

let f: Awaited<ReturnType<typeof invitationFixture>>
before(async () => {
  f = await invitationFixture()
})
after(async () => {
  if (f) await f.close()
})

async function bounded<T>(value: Promise<T>) {
  const abort = new AbortController()
  try {
    return await Promise.race([
      value,
      delay(2000, undefined, { signal: abort.signal }).then(() => {
        throw new Error('Expected database barrier was not reached')
      }),
    ])
  } finally {
    abort.abort()
  }
}

async function waitingWriter() {
  for (let i = 0; i < 100; i++) {
    const [row] = await f.db.$queryRaw<{ count: bigint }[]>`
      SELECT count(*) AS count FROM pg_locks
      WHERE locktype = 'advisory' AND classid = 0 AND objid = 775001
        AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
        AND NOT granted AND mode = 'ExclusiveLock'
    `
    if (row.count > 0) return
    await delay(10)
  }
  assert.fail('Writer must wait for the shared reader, not bypass it')
}

test('Elegibilidade: dois atores leem o mesmo paciente sem exclusão entre leitores', async () => {
  const p = await f.patient(),
    other = await f.account('receptionist')
  const entered = Promise.withResolvers<void>(),
    release = Promise.withResolvers<void>()
  const first = f.store.readPatientInvitation(async (reader) => {
    assert.deepEqual(Object.keys(reader).sort(), [
      'patientAccount',
      'principal',
    ])
    assert.ok(await reader.principal(f.actor(f.admin)))
    assert.equal(
      (await reader.patientAccount(p.patientId))?.consentState,
      'active',
    )
    entered.resolve()
    await release.promise
  })
  try {
    await bounded(entered.promise)
    assert.deepEqual(
      await bounded(
        f.service.patientInvitationStatus(f.actor(other), p.patientId),
      ),
      {
        canResend: true,
        unavailableReason: null,
      },
    )
  } finally {
    release.resolve()
    await first
  }
})

test('Elegibilidade: leitura não disputa lock de entrega por destinatário', async () => {
  const p = await f.patient(),
    entered = Promise.withResolvers<void>(),
    release = Promise.withResolvers<void>()
  const delivery = f.db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock_shared(775001)`
    await lockNotificationRecipient(tx, p.user.id)
    entered.resolve()
    await release.promise
  })
  try {
    await bounded(entered.promise)
    assert.equal(
      (
        await bounded(
          f.service.patientInvitationStatus(f.actor(f.admin), p.patientId),
        )
      ).canResend,
      true,
    )
  } finally {
    release.resolve()
    await delivery
  }
})

for (const mutation of [
  'status',
  'target_role',
  'actor_role',
  'session',
  'consent',
] as const)
  test(`Elegibilidade: ${mutation} aguarda leitor e vale na próxima consulta`, async () => {
    const p = await f.patient(),
      admin = await f.account('admin'),
      actor = f.actor(admin)
    const access = new PrismaAccessStore(f.db),
      consent = new PrismaConsentStore(f.db)
    const entered = Promise.withResolvers<void>(),
      release = Promise.withResolvers<void>()
    const read = f.store.readPatientInvitation(async (reader) => {
      assert.ok(await reader.principal(actor))
      assert.ok(await reader.patientAccount(p.patientId))
      entered.resolve()
      await release.promise
    })
    let writer: Promise<unknown> | undefined
    try {
      await bounded(entered.promise)
      writer =
        mutation === 'consent'
          ? consent.transaction((tx) =>
              tx.record({
                patientId: p.patientId,
                documentVersionId: f.document.id,
                actorUserId: p.user.id,
                source: 'portal',
                action: 'revoke',
                consentingPersonName: 'Paciente sintético',
              }),
            )
          : access.withLock(async (tx) => {
              if (mutation === 'status')
                await tx.setStatus(p.user.id, 'inactive')
              if (mutation === 'target_role')
                await tx.replaceRoles(
                  p.user.id,
                  ['professional'],
                  admin.user.id,
                )
              if (mutation === 'actor_role')
                await tx.replaceRoles(
                  admin.user.id,
                  ['professional'],
                  f.admin.user.id,
                )
              if (mutation === 'session') await tx.revokeSessions(admin.user.id)
            })
      await waitingWriter()
    } finally {
      release.resolve()
      await read
      await writer
    }
    if (mutation === 'actor_role' || mutation === 'session')
      await assert.rejects(
        f.service.patientInvitationStatus(actor, p.patientId),
        { code: 'FORBIDDEN' },
      )
    else {
      assert.equal(
        (await f.service.patientInvitationStatus(actor, p.patientId)).canResend,
        false,
      )
      await assert.rejects(
        f.service.resendPatient(actor, p.patientId, {
          requestId: randomUUID(),
        }),
        { code: 'CONFLICT' },
      )
    }
  })

test('Elegibilidade: reenvio continua exclusivo e atômico após a leitura', async () => {
  const p = await f.patient(),
    entered = Promise.withResolvers<void>(),
    release = Promise.withResolvers<void>()
  const first = f.store.readPatientInvitation(async (reader) => {
    await reader.patientAccount(p.patientId)
    entered.resolve()
    await release.promise
  })
  let resend: Promise<unknown> | undefined
  try {
    await bounded(entered.promise)
    resend = f.service.resendPatient(f.actor(f.admin), p.patientId, {
      requestId: randomUUID(),
    })
    await waitingWriter()
    assert.equal(
      await f.db.invitation.count({ where: { userId: p.user.id } }),
      0,
    )
  } finally {
    release.resolve()
    await first
    await resend
  }
  assert.equal(
    await f.db.invitation.count({
      where: { userId: p.user.id, consumedAt: null },
    }),
    1,
  )
  assert.equal(
    await f.db.notification.count({
      where: {
        userId: p.user.id,
        templateKey: 'account.invited',
        deliveryStatus: 'queued',
      },
    }),
    1,
  )
})

test('Elegibilidade: MFA e estado da sessão são revalidados; consulta atualiza atividade', async () => {
  const p = await f.patient(),
    admin = await f.account('admin'),
    actor = f.actor(admin)
  const earlier = new Date(Date.now() - 60_000)
  await f.db.session.update({
    where: { id: admin.session.id },
    data: { lastActivityAt: earlier },
  })
  assert.equal(
    (await f.service.patientInvitationStatus(actor, p.patientId)).canResend,
    true,
  )
  assert.ok(
    (await f.db.session.findUniqueOrThrow({ where: { id: admin.session.id } }))
      .lastActivityAt > earlier,
  )
  await f.db.session.update({
    where: { id: admin.session.id },
    data: { mfaVerifiedAt: null },
  })
  await assert.rejects(f.service.patientInvitationStatus(actor, p.patientId), {
    code: 'FORBIDDEN',
  })
})
