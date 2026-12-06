import { mayAccess } from '../../domain/rules/access'
import { isUnderCivilAge } from '../../domain/rules/patient-identity'
import { ApplicationError } from '../errors/application-error'
import type { TeleconsultContext } from '../ports/teleconsult-consent'

// Shared by consent and video, inside the same locked unit of work.
export function authorizeTeleconsultParticipant(
  c: TeleconsultContext,
  consentCommand: boolean,
  legalAdultAgeYears: number,
  now: Date,
) {
  const actor = c.actor,
    appointment = c.appointment
  if (!actor) throw new ApplicationError('UNAUTHENTICATED')
  if (!mayAccess(actor, 'session')) throw new ApplicationError('FORBIDDEN')
  if (!appointment) throw new ApplicationError('NOT_FOUND_OR_FORBIDDEN')
  const self =
    actor.roles.includes('patient') &&
    appointment.patientUserId === actor.userId &&
    !isUnderCivilAge(appointment.birthDate, now, legalAdultAgeYears)
  const guardianLinkId = actor.roles.includes('patient')
    ? c.guardianLinkId
    : null
  const professional =
    actor.roles.includes('professional') && c.professionalLinked
  if (!(self || guardianLinkId || (!consentCommand && professional)))
    throw new ApplicationError('FORBIDDEN')
  if (!c.dataActive) throw new ApplicationError('FORBIDDEN')
  if (
    appointment.modality !== 'remote' ||
    !['confirmed', 'waiting', 'in_service'].includes(appointment.status)
  )
    throw new ApplicationError('CONFLICT')
  return {
    actor,
    appointment,
    guardianLinkId,
    role:
      professional && !consentCommand
        ? ('professional' as const)
        : ('patient' as const),
  }
}
