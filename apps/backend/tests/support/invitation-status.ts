import { randomUUID } from 'node:crypto'
import type { ProvisioningStore } from '../../src/application/ports/provisioning-store'
import { ProvisionAccounts } from '../../src/application/use-cases/provision-accounts'
import type { Principal } from '../../src/domain/rules/access'
import { PrismaProvisioningStore } from '../../src/infrastructure/persistence/prisma/provisioning-store'
import { composeProvisioning } from '../../src/shared/composition/provisioning'
import { createM1Database, fictitiousCpf } from './m1-database'

export async function invitationFixture() {
  const f = await createM1Database()
  try {
    const admin = await f.account('admin')
    const document = await f.db.consentDocumentVersion.create({
      data: {
        kind: 'data',
        version: randomUUID(),
        bodyReference: 'Termo fictício de teste',
        effectiveAt: new Date(Date.now() - 1000),
        publishedBy: admin.user.id,
      },
    })
    const { service, passwords, tokens } = composeProvisioning(f.config, f.db)
    const store = new PrismaProvisioningStore(f.db)
    const actor = (a: typeof admin): Principal => ({
      userId: a.user.id,
      sessionId: a.session.id,
      roles: ['admin'],
      permissions: [],
      mfaVerified: true,
    })
    async function patient(consent: 'accept' | 'refuse' | 'revoke' = 'accept') {
      const a = await f.account('patient')
      await f.db.user.update({
        where: { id: a.user.id },
        data: { status: 'invited' },
      })
      const p = await f.db.patientProfile.create({
        data: {
          userId: a.user.id,
          fullName: 'Paciente sintético',
          cpf: fictitiousCpf(),
          birthDate: new Date('1990-01-01'),
        },
      })
      for (const action of consent === 'revoke'
        ? (['accept', 'revoke'] as const)
        : [consent])
        await f.db.consentEvent.create({
          data: {
            patientId: p.id,
            documentVersionId: document.id,
            action,
            source: 'portal',
            actorUserId: a.user.id,
            consentingPersonName: p.fullName,
          },
        })
      return { ...a, patientId: p.id }
    }
    // Uses the same policy with the previous adapter supplied by the benchmark.
    function withStore(adapter: ProvisioningStore) {
      return new ProvisionAccounts(
        adapter,
        passwords,
        tokens,
        {
          seal: () => {
            throw new Error('Read must not seal tokens')
          },
          open: () => {
            throw new Error('Read must not open tokens')
          },
        },
        f.config.inviteLinkHours,
        f.config.accountInactivityReviewDays,
      )
    }
    return { ...f, admin, document, actor, patient, service, store, withStore }
  } catch (error) {
    await f.close()
    throw error
  }
}
