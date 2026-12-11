import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import request from 'supertest'
import { ListMyAppointments } from '../../src/application/use-cases/list-my-appointments'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import { myAppointmentsResponse } from '../../src/shared/infra/http/contracts/appointments'
import { createBookingFixture } from '../support/m1-bookings'

let f: Awaited<ReturnType<typeof createBookingFixture>>
before(async () => {
  f = await createBookingFixture({ CLINIC_TIME_ZONE: 'America/Fortaleza' })
})
after(async () => {
  if (f) await f.close()
})
test('BE-022/P-41: política reflete limite exato RN-004 sem cópia da regra no cliente', async () => {
  const p = await f.patient(),
    a = await f.book(p, 0)
  const deadline = new Date(new Date(a.startsAt).getTime() - 4 * 3_600_000)
  for (const delta of [0, 1]) {
    const now = new Date(deadline.getTime() + delta)
    const service = new ListMyAppointments(
      f.store,
      f.config.clinicTimeZone,
      new PrismaAuditWriter(f.db),
      () => now,
    )
    const result = await service.execute(
      f.principal(p, 'patient'),
      {},
      { requestId: randomUUID(), actorRoles: [], authorizationBasis: 'test' },
    )
    assert.equal(result.clinicTimeZone, f.config.clinicTimeZone)
    assert.equal(result.serverNow, now.toISOString())
    assert.deepEqual(result.items[0].selfService, {
      deadline: deadline.toISOString(),
      rescheduleAllowed: delta === 0,
      cancelAllowed: delta === 0,
    })
    assert.equal(result.items[0].lastChange, null)
  }
})
test('BE-022/P-41: última origem é administrativa, cancelamento desabilita ações e sujeito alheio é negado', async () => {
  const p = await f.patient(),
    a = await f.book(p, 1)
  await request(f.app)
    .post(`/v1/appointments/${a.id}/reschedule`)
    .set('Authorization', f.reception.token)
    .set('Idempotency-Key', randomUUID())
    .send({
      startsAt: f.at(2),
      expectedVersion: 1,
      origin: 'clinic',
      reason: 'Motivo privado não expor',
    })
    .expect(200)
  const list = () =>
    request(f.app)
      .get('/v1/me/appointments')
      .set('Authorization', p.token)
      .expect(200)
  const moved = (await list()).body
  myAppointmentsResponse.parse(moved)
  assert.equal(moved.items[0].lastChange.origin, 'clinic')
  assert.equal(moved.items[0].lastChange.action, 'rescheduled')
  const safe = JSON.stringify(moved)
  for (const text of ['Motivo privado', 'actorUserId', 'previous', 'next:'])
    assert.ok(!safe.includes(text))
  await request(f.app)
    .post(`/v1/appointments/${a.id}/cancel`)
    .set('Authorization', p.token)
    .set('Idempotency-Key', randomUUID())
    .send({ expectedVersion: 2, origin: 'patient' })
    .expect(200)
  const cancelled = (await list()).body.items[0]
  assert.equal(cancelled.status, 'cancelled')
  assert.equal(cancelled.lastChange.action, 'cancelled')
  assert.equal(cancelled.lastChange.origin, 'patient')
  assert.equal(cancelled.selfService.cancelAllowed, false)
  assert.equal(cancelled.selfService.rescheduleAllowed, false)
  const other = await f.patient()
  await request(f.app)
    .get(`/v1/me/appointments?patientId=${p.patientId}`)
    .set('Authorization', other.token)
    .expect(404)
})

test('BE-022/P-41: filtro de visão inclui cancelada futura no histórico antes de paginar', async () => {
  const p = await f.patient(),
    active = await f.book(p, 3),
    cancelled = await f.book(p, 4, { confirmDuplicateSpecialty: true })
  await request(f.app)
    .post(`/v1/appointments/${cancelled.id}/cancel`)
    .set('Authorization', p.token)
    .set('Idempotency-Key', randomUUID())
    .send({ expectedVersion: 1, origin: 'patient' })
    .expect(200)
  for (const view of ['upcoming', 'history']) {
    const result = (
      await request(f.app)
        .get(`/v1/me/appointments?view=${view}`)
        .set('Authorization', p.token)
        .expect(200)
    ).body
    assert.deepEqual(
      result.items.map((item: { id: string }) => item.id),
      [view === 'upcoming' ? active.id : cancelled.id],
    )
  }
  await request(f.app)
    .get('/v1/me/appointments?view=all')
    .set('Authorization', p.token)
    .expect(400)
})

test('BE-022: consulta ativa atrasada permanece hoje, sem duplicar no histórico, pelo fuso da clínica', async () => {
  const p = await f.patient(),
    yesterday = await f.book(p, 5),
    today = await f.book(p, 6, { confirmDuplicateSpecialty: true }),
    tomorrow = await f.book(p, 7, { confirmDuplicateSpecialty: true })
  // 23:30 em Fortaleza já é o dia seguinte em UTC, e o intervalo previsto acabou.
  const now = new Date(f.at(6, '23:30'))
  const service = new ListMyAppointments(
    f.store,
    f.config.clinicTimeZone,
    new PrismaAuditWriter(f.db),
    () => now,
  )
  const list = (view: 'upcoming' | 'history', extra = {}) =>
    service.execute(
      f.principal(p, 'patient'),
      { view, ...extra },
      { requestId: randomUUID(), actorRoles: [], authorizationBasis: 'test' },
    )
  for (const status of ['confirmed', 'waiting', 'in_service'] as const) {
    await f.db.appointment.update({ where: { id: today.id }, data: { status } })
    const upcoming = await list('upcoming')
    myAppointmentsResponse.parse(upcoming)
    assert.deepEqual(
      upcoming.items.map((item) => item.id),
      [today.id, tomorrow.id],
    )
    assert.deepEqual(
      (await list('history')).items.map((item) => item.id),
      [yesterday.id],
    )
    assert.equal(upcoming.items[0].selfService.cancelAllowed, false)
    assert.equal(upcoming.items[0].selfService.rescheduleAllowed, false)
  }
  assert.deepEqual(
    (
      await list('upcoming', { from: f.day.add({ days: 7 }).toString() })
    ).items.map((item) => item.id),
    [tomorrow.id],
  )
  const other = await f.patient()
  const foreign = await service.execute(
    f.principal(other, 'patient'),
    { view: 'upcoming' },
    { requestId: randomUUID(), actorRoles: [], authorizationBasis: 'test' },
  )
  assert.deepEqual(foreign.items, [])
  // A virada considerada é a meia-noite da clínica, não a meia-noite UTC.
  now.setTime(Date.parse(f.at(7, '00:00')))
  assert.deepEqual(
    (await list('upcoming')).items.map((item) => item.id),
    [tomorrow.id],
  )
  assert.deepEqual(
    (await list('history')).items.map((item) => item.id),
    [yesterday.id, today.id],
  )
})

test('BE-022: estados encerrados de hoje aparecem somente no histórico', async () => {
  const p = await f.patient(),
    appointment = await f.book(p, 8)
  const service = new ListMyAppointments(
    f.store,
    f.config.clinicTimeZone,
    new PrismaAuditWriter(f.db),
    () => new Date(f.at(8, '07:00')),
  )
  for (const status of ['completed', 'no_show', 'cancelled'] as const) {
    await f.db.$transaction(async (tx) => {
      await tx.appointment.update({
        where: { id: appointment.id },
        data: { status },
      })
      await tx.slotReservation.updateMany({
        where: { appointmentId: appointment.id },
        data: { state: 'released' },
      })
    })
    for (const view of ['upcoming', 'history'] as const) {
      const result = await service.execute(
        f.principal(p, 'patient'),
        { view },
        { requestId: randomUUID(), actorRoles: [], authorizationBasis: 'test' },
      )
      assert.deepEqual(
        result.items.map((item) => item.id),
        view === 'history' ? [appointment.id] : [],
      )
    }
  }
})
