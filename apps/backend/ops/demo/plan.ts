import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { Temporal } from '@js-temporal/polyfill'
import { Secret, TOTP } from 'otpauth'
import { z } from 'zod'
import type { Role } from '../../src/domain/rules/access'
import { localInstant } from '../../src/domain/rules/schedule'
import type { AppointmentStatus } from '../../src/generated/prisma/client'

export const namespace = 'vidaplena.presentation.v1'
export function demoId(kind: string, index = 0) {
  const hash = createHash('sha256')
    .update(`${namespace}:${kind}:${index}`)
    .digest('hex')
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}
export const patientNames = [
  'Ana Beatriz Lima',
  'Bruno Carvalho',
  'Camila Duarte',
  'Daniel Rocha',
  'Elisa Martins',
  'Felipe Almeida',
  'Gabriela Costa',
  'Henrique Ribeiro',
  'Isabela Nunes',
  'João Pedro Silva',
  'Karina Ferreira',
  'Leonardo Barros',
  'Mariana Freitas',
  'Nicolas Moreira',
  'Olívia Castro',
  'Pedro Henrique Souza',
  'Rafaela Gomes',
  'Samuel Oliveira',
  'Tatiana Melo',
  'Vinícius Teixeira',
  'Alice Cardoso',
  'Caio Fernandes',
  'Débora Araújo',
  'Eduardo Ramos',
  'Fernanda Dias',
  'Gustavo Pinto',
  'Helena Lopes',
  'Igor Mendonça',
  'Paula Monteiro',
  'Lucas Monteiro',
]
export const professionals = [
  { name: 'Helena Azevedo', email: 'helena', specialty: 0, council: 'CRM' },
  { name: 'Ricardo Mendes', email: 'ricardo', specialty: 0, council: 'CRM' },
  { name: 'Marina Farias', email: 'marina', specialty: 1, council: 'CRM' },
  { name: 'André Batista', email: 'andre', specialty: 1, council: 'CRM' },
  { name: 'Beatriz Campos', email: 'beatriz', specialty: 2, council: 'CRP' },
]
export const specialties = ['Clínica geral', 'Cardiologia', 'Psicologia']
export const demoAccounts = [
  {
    id: demoId('manager'),
    name: 'Sofia Andrade',
    email: 'gestao@presentation.vidaplena.test',
    role: 'manager' as Role,
  },
  {
    id: demoId('reception'),
    name: 'Carla Menezes',
    email: 'recepcao@presentation.vidaplena.test',
    role: 'receptionist' as Role,
  },
  ...professionals.map((p, i) => ({
    id: demoId('professional-user', i),
    name: p.name,
    email: `${p.email}@presentation.vidaplena.test`,
    role: 'professional' as Role,
  })),
  ...patientNames.slice(0, 29).map((name, i) => ({
    id: demoId('patient-user', i),
    name,
    email: `paciente${String(i + 1).padStart(2, '0')}@presentation.vidaplena.test`,
    role: 'patient' as Role,
  })),
]
export const manifestSchema = z.object({
  namespace: z.literal(namespace),
  owner: z.uuid(),
  createdAt: z.iso.datetime(),
  baseDate: z.iso.date(),
  timeZone: z.string(),
  password: z.string().min(1),
  mfa: z.record(z.string(), z.string()),
})
export type DemoManifest = z.infer<typeof manifestSchema>
export function createDemoManifest(
  timeZone: string,
  password?: string,
  now = new Date(),
): DemoManifest {
  return {
    namespace,
    owner: randomUUID(),
    createdAt: now.toISOString(),
    baseDate: Temporal.Instant.from(now.toISOString())
      .toZonedDateTimeISO(timeZone)
      .toPlainDate()
      .toString(),
    timeZone,
    password: password ?? `Demo!${randomBytes(24).toString('base64url')}`,
    mfa: Object.fromEntries(
      demoAccounts
        .filter((a) => a.role !== 'patient')
        .map((a) => [a.id, new Secret({ size: 20 }).base32]),
    ),
  }
}
export function mfaCode(secret: string) {
  return new TOTP({
    secret: Secret.fromBase32(secret),
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
  }).generate()
}
export function demoCpf(index: number) {
  let value = String(870_450_100 + index)
  for (const length of [9, 10]) {
    const sum = [...value].reduce(
      (total, digit, i) => total + Number(digit) * (length + 1 - i),
      0,
    )
    const check = (sum * 10) % 11
    value += check === 10 ? '0' : String(check)
  }
  return value
}
export function demoDate(manifest: DemoManifest, days = 0) {
  return Temporal.PlainDate.from(manifest.baseDate).add({ days }).toString()
}
export function demoIndicatorPeriod(manifest: DemoManifest) {
  const from = Temporal.PlainDate.from(manifest.baseDate)
    .with({ day: 1 })
    .subtract({ months: 1 })
  return {
    from: from.toString(),
    to: from.add({ months: 1 }).subtract({ days: 1 }).toString(),
  }
}
export type DemoAppointment = {
  id: string
  patient: number
  professional: number
  status: AppointmentStatus
  startsAt: Date
  endsAt: Date
  modality: 'onsite' | 'remote'
  current: boolean
}
export function appointmentPlan(manifest: DemoManifest): DemoAppointment[] {
  const rows: DemoAppointment[] = []
  const hours = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00']
  const add = (
    key: string,
    patient: number,
    date: string,
    status: AppointmentStatus,
    mode?: 'onsite' | 'remote',
  ) => {
    const slot = Math.floor(patient / professionals.length)
    const clock = mode
      ? `${String((mode === 'onsite' ? 8 : 13) + Math.floor(slot / 2)).padStart(2, '0')}:${slot % 2 ? '30' : '00'}`
      : hours[slot]
    const startsAt = localInstant(date, clock, manifest.timeZone)
    rows.push({
      id: demoId(key, patient),
      patient,
      professional: patient % professionals.length,
      status,
      startsAt,
      endsAt: new Date(+startsAt + 30 * 60000),
      modality: mode ?? (slot < 4 ? 'onsite' : 'remote'),
      current: false,
    })
  }
  const previous = Temporal.PlainDate.from(demoIndicatorPeriod(manifest).from)
  const historyDates = [3, 8, 15].map((day) =>
    previous.with({ day }).toString(),
  )
  historyDates.push(
    demoDate(manifest, -7),
    previous.with({ day: 20 }).toString(),
    previous.with({ day: 22 }).toString(),
  )
  for (let patient = 0; patient < patientNames.length; patient++) {
    for (const [round, date] of historyDates.entries())
      add(
        `history-${round}`,
        patient,
        date,
        round < 4 ? 'completed' : round === 4 ? 'no_show' : 'cancelled',
        round === 1 || round === 3 ? 'remote' : 'onsite',
      )
    add('future', patient, demoDate(manifest, 7), 'confirmed')
  }
  const currentStart = new Date(
    Math.floor(Date.parse(manifest.createdAt) / (30 * 60000)) * 30 * 60000,
  )
  for (let p = 0; p < professionals.length; p++)
    rows.push({
      id: demoId('current', p),
      patient: p,
      professional: p,
      status: p === 0 ? 'in_service' : p % 2 ? 'waiting' : 'confirmed',
      startsAt: currentStart,
      endsAt: new Date(+currentStart + 60 * 60000),
      modality: 'remote',
      current: true,
    })
  return rows
}
