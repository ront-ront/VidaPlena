import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../../src/generated/prisma/client'
import { readPrincipal } from '../../src/infrastructure/persistence/prisma/access-store'
import { createM1Database, fictitiousCpf } from '../support/m1-database'

let f: Awaited<ReturnType<typeof createM1Database>>
before(async () => {
  f = await createM1Database()
})
after(async () => {
  if (f) await f.close()
})
const policy = { internalMinutes: 30, patientMinutes: 60 }

test('snapshot usa um SELECT e reflete grants/revogações sem cache', async () => {
  const account = await f.account('manager')
  const client = new PrismaClient({
    adapter: new PrismaPg({ connectionString: f.config.databaseUrl }),
    errorFormat: 'minimal',
    log: [{ emit: 'event', level: 'query' }],
  })
  const statements: string[] = []
  client.$on('query', (event) => statements.push(event.query))
  const now = new Date()
  const read = (touch = false) =>
    readPrincipal(
      client,
      account.user.id,
      account.session.id,
      policy,
      now,
      touch,
    )
  try {
    await read()
    statements.length = 0
    const principal = await read()
    assert.deepEqual(principal?.roles, ['manager'])
    assert.deepEqual(principal?.permissions, [])
    assert.equal(statements.length, 1)
    assert.match(statements[0].trimStart(), /^SELECT/)
    const grant = await f.db.userPermissionGrant.create({
      data: { userId: account.user.id, permissionCode: 'privacy.dpo' },
    })
    assert.deepEqual((await read())?.permissions, ['privacy.dpo'])
    await f.db.userPermissionGrant.update({
      where: { id: grant.id },
      data: { revokedAt: now },
    })
    const role = await f.db.userRoleAssignment.create({
      data: { userId: account.user.id, roleCode: 'professional' },
    })
    assert.deepEqual(
      new Set((await read())?.roles),
      new Set(['manager', 'professional']),
    )
    await f.db.userRoleAssignment.update({
      where: { id: role.id },
      data: { revokedAt: now },
    })
    statements.length = 0
    const refreshed = await read(true)
    assert.deepEqual(refreshed?.roles, ['manager'])
    assert.deepEqual(refreshed?.permissions, [])
    assert.equal(statements.length, 2)
    assert.match(statements[1].trimStart(), /^UPDATE/)
  } finally {
    await client.$disconnect()
  }
})

test('nega sessão desconhecida, de outro usuário, revogada, expirada e conta inativa', async () => {
  const a = await f.account('admin')
  const b = await f.account('admin')
  const now = new Date()
  const read = () =>
    readPrincipal(f.db, a.user.id, a.session.id, policy, now, false)
  assert.equal(await readPrincipal(f.db, randomUUID(), a.session.id), null)
  assert.equal(await readPrincipal(f.db, a.user.id, randomUUID()), null)
  assert.equal(await readPrincipal(f.db, b.user.id, a.session.id), null)
  await f.db.session.update({
    where: { id: a.session.id },
    data: { revokedAt: now },
  })
  assert.equal(await read(), null)
  await f.db.session.update({
    where: { id: a.session.id },
    data: { revokedAt: null, expiresAt: now },
  })
  assert.equal(await read(), null)
  await f.db.session.update({
    where: { id: a.session.id },
    data: { expiresAt: new Date(now.getTime() + 60_000) },
  })
  for (const status of ['invited', 'locked', 'inactive'] as const) {
    await f.db.user.update({ where: { id: a.user.id }, data: { status } })
    assert.equal(await read(), null)
  }
  await f.db.user.update({
    where: { id: a.user.id },
    data: { status: 'active' },
  })
  assert.ok(await read())
})

test('mantém MFA interno e corte exato de inatividade configurável', async () => {
  const a = await f.account('professional')
  const now = new Date(),
    idlePolicy = { internalMinutes: 2, patientMinutes: 3 }
  const read = () =>
    readPrincipal(f.db, a.user.id, a.session.id, idlePolicy, now, false)
  await f.db.session.update({
    where: { id: a.session.id },
    data: { mfaVerifiedAt: null },
  })
  assert.equal(await read(), null)
  const cutoff = now.getTime() - idlePolicy.internalMinutes * 60_000
  await f.db.session.update({
    where: { id: a.session.id },
    data: { mfaVerifiedAt: now, lastActivityAt: new Date(cutoff) },
  })
  assert.equal(await read(), null)
  await f.db.session.update({
    where: { id: a.session.id },
    data: { lastActivityAt: new Date(cutoff + 1) },
  })
  assert.equal((await read())?.mfaVerified, true)
  const patient = await f.account('patient')
  await f.db.session.update({
    where: { id: patient.session.id },
    data: { lastActivityAt: new Date(cutoff) },
  })
  assert.equal(
    (
      await readPrincipal(
        f.db,
        patient.user.id,
        patient.session.id,
        idlePolicy,
        now,
        false,
      )
    )?.mfaVerified,
    false,
  )
})

test('touch false preserva atividade; touch true e cliente transacional mantêm atualização', async () => {
  const a = await f.account('admin')
  const now = new Date(a.session.lastActivityAt.getTime() + 1_000)
  await readPrincipal(f.db, a.user.id, a.session.id, policy, now, false)
  assert.equal(
    (
      await f.db.session.findUniqueOrThrow({ where: { id: a.session.id } })
    ).lastActivityAt.getTime(),
    a.session.lastActivityAt.getTime(),
  )
  await f.db.$transaction(async (tx) => {
    assert.ok(await readPrincipal(tx, a.user.id, a.session.id, policy, now))
    assert.equal(
      (
        await tx.session.findUniqueOrThrow({ where: { id: a.session.id } })
      ).lastActivityAt.getTime(),
      now.getTime(),
    )
  })
})

test('revogação entre leitura e touch é negada pela atualização condicional', async () => {
  const a = await f.account('admin')
  const now = new Date()
  const client = f.db.$extends({
    query: {
      session: {
        async updateMany({ args, query }) {
          await f.db.session.update({
            where: { id: a.session.id },
            data: { revokedAt: now },
          })
          return query(args)
        },
      },
    },
  })
  assert.equal(
    await readPrincipal(client, a.user.id, a.session.id, policy, now),
    null,
  )
})

test('paciente mantém consentimento pendente, ativo, nova versão e revogação', async () => {
  const admin = await f.account('admin')
  const a = await f.account('patient')
  const now = new Date()
  const read = () =>
    readPrincipal(f.db, a.user.id, a.session.id, policy, now, false)
  assert.equal((await read())?.consentState, 'pending')
  const patient = await f.db.patientProfile.create({
    data: {
      userId: a.user.id,
      fullName: 'Pessoa Sintética',
      birthDate: new Date('1990-01-01'),
      cpf: fictitiousCpf(),
    },
  })
  const document = await f.db.consentDocumentVersion.create({
    data: {
      kind: 'data',
      version: randomUUID(),
      bodyReference: 'Termo sintético',
      effectiveAt: new Date(now.getTime() - 1_000),
      publishedBy: admin.user.id,
    },
  })
  assert.equal((await read())?.consentState, 'pending')
  const consent = {
    patientId: patient.id,
    documentVersionId: document.id,
    actorUserId: a.user.id,
    source: 'portal',
    consentingPersonName: 'Pessoa Sintética',
  }
  await f.db.consentEvent.create({ data: { ...consent, action: 'accept' } })
  assert.equal((await read())?.consentState, 'active')
  await f.db.consentDocumentVersion.create({
    data: {
      kind: 'data',
      version: randomUUID(),
      bodyReference: 'Novo termo sintético',
      effectiveAt: now,
      publishedBy: admin.user.id,
    },
  })
  assert.equal((await read())?.consentState, 'pending')
  await f.db.consentEvent.create({ data: { ...consent, action: 'revoke' } })
  assert.equal(await read(), null)
})
