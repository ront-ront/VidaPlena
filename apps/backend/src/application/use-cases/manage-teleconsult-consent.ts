import type { Principal } from '../../domain/rules/access'
import { recordingConsentStatus } from '../../domain/rules/recording-consent'
import { teleconsultConsentStatus } from '../../domain/rules/teleconsult-consent'
import { ApplicationError } from '../errors/application-error'
import type { AuditContext, AuditWriter } from '../ports/audit-writer'
import type {
  TeleconsultConsentStore,
  TeleconsultConsentTransaction,
} from '../ports/teleconsult-consent'

import { authorizeTeleconsultParticipant } from './authorize-teleconsult-participant'

export class ManageTeleconsultConsent {
  constructor(
    private readonly store: TeleconsultConsentStore,
    private readonly audit: AuditWriter,
    private readonly legalAdultAgeYears: number,
    private readonly now = () => new Date(),
  ) {}

  private async authorized<T>(
    actor: Principal,
    appointmentId: string,
    context: AuditContext,
    command: boolean,
    run: (
      tx: TeleconsultConsentTransaction,
      guardianLinkId: string | null,
    ) => Promise<T>,
  ) {
    try {
      return await this.store.transaction(appointmentId, actor, async (tx) => {
        const { guardianLinkId } = authorizeTeleconsultParticipant(
          tx.context,
          command,
          this.legalAdultAgeYears,
          this.now(),
        )
        return run(tx, guardianLinkId)
      })
    } catch (error) {
      if (
        error instanceof ApplicationError &&
        ['FORBIDDEN', 'NOT_FOUND_OR_FORBIDDEN', 'UNAUTHENTICATED'].includes(
          error.code,
        )
      )
        await this.audit.append({
          ...context,
          actorUserId: actor.userId,
          actorRoles: actor.roles,
          authorizationBasis: 'denied',
          action: 'teleconsult.authorization_denied',
          resourceType: 'Appointment',
          resourceId: appointmentId,
        })
      throw error
    }
  }

  terms(actor: Principal, appointmentId: string, context: AuditContext) {
    return this.authorized(actor, appointmentId, context, false, async (tx) => {
      const { appointment: a, term, latest } = tx.context
      if (!a || !term) throw new ApplicationError('CONFLICT')
      const recording = await tx.recordingSummary()
      await tx.audit.append({
        ...context,
        actorUserId: actor.userId,
        actorRoles: tx.context.actor?.roles ?? actor.roles,
        authorizationBasis: 'teleconsult:participant',
        action: 'teleconsult.terms_viewed',
        resourceType: 'Appointment',
        resourceId: a.id,
        subjectPatientId: a.patientId,
      })
      return {
        appointmentId: a.id,
        appointmentVersion: a.version,
        teleconsultTerm: { version: term.version, text: term.text },
        recordingTerm: recording.term
          ? { version: recording.term.version, text: recording.term.text }
          : null,
        teleconsultConsentStatus: teleconsultConsentStatus(
          latest,
          term.version,
          a.version,
        ),
        recordingConsentStatus: recordingConsentStatus(
          recording.consent,
          recording.term?.version ?? null,
        ),
        consent: latest,
      }
    })
  }

  record(
    actor: Principal,
    appointmentId: string,
    input: { termVersion: string; accepted: boolean; guardianLinkId?: string },
    context: AuditContext,
  ) {
    return this.authorized(
      actor,
      appointmentId,
      context,
      true,
      async (tx, guardian) => {
        const { term } = tx.context
        if (!term || term.version !== input.termVersion)
          throw new ApplicationError('CONFLICT')
        if (input.guardianLinkId && input.guardianLinkId !== guardian)
          throw new ApplicationError('FORBIDDEN')
        return this.append(
          tx,
          actor,
          input.accepted ? 'accept' : 'refuse',
          guardian,
          term.id,
          context,
        )
      },
    )
  }

  revoke(
    actor: Principal,
    appointmentId: string,
    termVersion: string,
    context: AuditContext,
  ) {
    return this.authorized(
      actor,
      appointmentId,
      context,
      true,
      async (tx, guardian) => {
        const { latest } = tx.context
        if (latest?.action !== 'accept' || latest.termVersion !== termVersion)
          throw new ApplicationError('CONFLICT')
        // The accepted term can have been superseded; revocation must still be recorded.
        return this.append(tx, actor, 'revoke', guardian, null, context)
      },
    )
  }

  private async append(
    tx: TeleconsultConsentTransaction,
    actor: Principal,
    action: 'accept' | 'refuse' | 'revoke',
    guardian: string | null,
    documentVersionId: string | null,
    context: AuditContext,
  ) {
    const event = await tx.append(action, guardian, documentVersionId)
    if (action !== 'accept') await tx.requestEnd(event)
    await tx.audit.append({
      ...context,
      actorUserId: actor.userId,
      actorRoles: tx.context.actor?.roles ?? actor.roles,
      authorizationBasis: guardian ? 'guardian:active' : 'patient:self',
      action: `teleconsult.consent_${action}`,
      resourceType: 'TeleconsultConsent',
      resourceId: event.eventId,
      subjectPatientId: tx.context.appointment?.patientId,
    })
    return { ...event, endRequested: action !== 'accept' }
  }
}
