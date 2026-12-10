import { mayAccess, type Principal } from '../../domain/rules/access'
import { civilWindow } from '../../domain/rules/schedule'
import { ApplicationError } from '../errors/application-error'
import type { AuditQuery, AuditQueryStore } from '../ports/audit-queries'
import type { AuditContext } from '../ports/audit-writer'
export class ReadAuditEvents {
  constructor(
    private readonly store: AuditQueryStore,
    private readonly policy: { timeZone: string; maxWindowDays: number },
  ) {}
  async execute(actor: Principal, query: AuditQuery, context: AuditContext) {
    if (!mayAccess(actor, 'audit')) throw new ApplicationError('FORBIDDEN')
    let window: { startsAt: Date; endsAt: Date }
    try {
      window = civilWindow(
        query.from,
        query.to,
        this.policy.timeZone,
        this.policy.maxWindowDays,
      )
    } catch {
      throw new ApplicationError('VALIDATION_ERROR', [
        { field: 'to', reason: 'Período inválido ou maior que o permitido.' },
      ])
    }
    return this.store.read(actor, query, window, context)
  }
}
