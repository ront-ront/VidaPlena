import assert from 'node:assert/strict'
import type { AuditInput } from '../../src/application/ports/audit-writer'
import type {
  CareLinkRecord,
  CareLinkStore,
  CareLinkTransaction,
} from '../../src/application/ports/care-links'
import { ManageCareLinks } from '../../src/application/use-cases/manage-care-links'
import type { Principal } from '../../src/domain/rules/access'
import type {
  CareAppointment,
  CareLinkPolicy,
} from '../../src/domain/rules/care-link'

export const basisNow = new Date('2030-05-12T12:30:00Z')
// Defaults of access.link_pre_hours/link_post_days/link_noshow_days/shared_case_enabled.
export const basisPolicy: CareLinkPolicy = {
  preHours: 24,
  postDays: 30,
  noShowDays: 1,
  sharedCaseEnabled: true,
  timeZone: 'America/Fortaleza',
}
export const basisActor: Principal = {
  userId: 'actor',
  sessionId: 'session',
  roles: ['professional'],
  permissions: [],
  mfaVerified: true,
}
export function appointmentLink(
  id: string,
  appointment: Partial<CareAppointment> = {},
  row: Partial<CareLinkRecord> = {},
): CareLinkRecord {
  const appt: CareAppointment = {
    id: `${id}-appointment`,
    patientId: 'patient',
    professionalId: 'professional',
    startsAt: new Date('2030-05-12T12:00:00Z'),
    endsAt: new Date('2030-05-12T13:00:00Z'),
    status: 'confirmed',
    version: 1,
    ...appointment,
  }
  return {
    id,
    patientId: 'patient',
    professionalId: 'professional',
    source: 'appointment',
    sourceAppointmentId: appt.id,
    parentLinkId: null,
    startsAt: new Date('2030-04-01T00:00:00Z'),
    endsAt: new Date('2030-07-01T00:00:00Z'),
    status: 'active',
    appointment: appt,
    ...row,
  }
}
export function delegatedLink(
  id: string,
  parent: CareLinkRecord | null,
  source: 'shared_case' | 'substitution' = 'shared_case',
): CareLinkRecord {
  return appointmentLink(
    id,
    {},
    {
      source,
      sourceAppointmentId: null,
      appointment: null,
      parentLinkId: parent?.id ?? null,
      parent,
    },
  )
}
export function basisFixture(
  rows: CareLinkRecord[],
  now = basisNow,
  policy = basisPolicy,
  Implementation = ManageCareLinks,
) {
  let current: Principal | null = basisActor
  let profile: { id: string } | null = { id: 'professional' }
  let principalReads = 0,
    professionalReads = 0,
    linksReads = 0
  const auditEvents: AuditInput[] = []
  const audit = {
    append: async (input: AuditInput) => {
      auditEvents.push(input)
      return `audit-${auditEvents.length}`
    },
  }
  const unexpected = async (): Promise<never> => {
    throw new Error('Unexpected mutation in basis fixture')
  }
  const tx: CareLinkTransaction = {
    principal: async () => {
      principalReads++
      return current
    },
    professional: async () => {
      professionalReads++
      return profile
    },
    links: async (professionalId, patientId) => {
      assert.equal(professionalId, 'professional')
      assert.equal(patientId, 'patient')
      linksReads++
      return rows
    },
    target: unexpected,
    patientExists: unexpected,
    lock: unexpected,
    page: unexpected,
    grant: unexpected,
    audit,
  }
  const store: CareLinkStore = {
    transaction: (run) => run(tx),
    reconcile: unexpected,
  }
  const service = new Implementation(store, audit, policy, () => now)
  return {
    service,
    tx,
    auditEvents,
    basis: (appointmentId?: string) =>
      service.basis(tx, basisActor, 'patient', appointmentId),
    setCurrent: (value: Principal | null) => {
      current = value
    },
    setProfile: (value: { id: string } | null) => {
      profile = value
    },
    counts: () => ({ principalReads, professionalReads, linksReads }),
  }
}
