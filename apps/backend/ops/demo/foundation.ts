import type { Prisma } from '../../src/generated/prisma/client'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import type { AppConfig } from '../../src/shared/config/environment'
import {
  type DemoManifest,
  demoAccounts,
  demoCpf,
  demoDate,
  demoId,
  patientNames,
  professionals,
  specialties,
} from './plan'

export async function seedDemoFoundation(
  tx: Prisma.TransactionClient,
  config: AppConfig,
  manifest: DemoManifest,
  adminId: string,
  passwordHash: string,
) {
  const now = new Date(manifest.createdAt)
  const startedAt = new Date(`${demoDate(manifest, -90)}T00:00:00Z`)
  const audit = new PrismaAuditWriter(tx)
  const context = {
    actorRoles: [],
    requestId: demoId('foundation-request'),
    originClient: 'presentation-seed',
    authorizationBasis: 'development_fictional_fixture',
  }
  const mfa = new AesSecretBox(config.encryptionKey, 'mfa')
  for (const account of demoAccounts) {
    await tx.user.create({
      data: {
        id: account.id,
        fullName: `${account.name} (demonstração)`,
        email: account.email,
        status: 'active',
        emailVerifiedAt: now,
        passwordHash,
        createdAt: startedAt,
        mfaSecretEncrypted:
          account.role === 'patient'
            ? null
            : mfa.seal(manifest.mfa[account.id], `mfa:${account.id}`),
        passwordHistory: { create: { passwordHash, createdAt: now } },
        roles: { create: { roleCode: account.role, grantedBy: adminId } },
        notificationPreference: {
          create: { channels: ['portal'], nonEssentialOptOut: true },
        },
      },
    })
    await audit.append({
      ...context,
      action: 'demo.account_seeded',
      resourceType: 'User',
      resourceId: account.id,
      metadata: { role: account.role },
    })
  }
  await tx.userPermissionGrant.create({
    data: {
      userId: demoId('manager'),
      permissionCode: 'privacy.dpo',
      grantedBy: adminId,
    },
  })
  await audit.append({
    ...context,
    action: 'permission.granted',
    actorUserId: adminId,
    actorRoles: ['admin'],
    resourceType: 'User',
    resourceId: demoId('manager'),
    metadata: { permission: 'privacy.dpo', source: 'development_fixture' },
  })
  for (const kind of ['data', 'teleconsultation', 'recording']) {
    if (
      await tx.consentDocumentVersion.findFirst({
        where: { kind, effectiveAt: { lte: now } },
      })
    )
      continue
    await tx.consentDocumentVersion.create({
      data: {
        id: demoId(`term-${kind}`),
        kind,
        version: 'presentation-demo-v1',
        bodyReference: `Termo fictício de ${kind} para apresentação acadêmica. Sem uso clínico real.`,
        effectiveAt: startedAt,
        publishedAt: startedAt,
        publishedBy: adminId,
      },
    })
    await audit.append({
      ...context,
      action: 'demo.term_seeded',
      resourceType: 'ConsentDocumentVersion',
      resourceId: demoId(`term-${kind}`),
    })
  }
  const term = await tx.consentDocumentVersion.findFirstOrThrow({
    where: { kind: 'data', effectiveAt: { lte: now } },
    orderBy: [{ effectiveAt: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
  })
  for (const [i, name] of patientNames.entries()) {
    const account = demoAccounts.find((a) => a.id === demoId('patient-user', i))
    await tx.patientProfile.create({
      data: {
        id: demoId('patient', i),
        userId: account?.id ?? null,
        fullName: `${name} (demonstração)`,
        cpf: demoCpf(i),
        birthDate: new Date(
          i === 29 ? '2014-05-12' : `${1965 + (i % 35)}-06-15`,
        ),
        email: account?.email,
        createdAt: startedAt,
        clinicalRecord: {
          create: {
            id: demoId('record', i),
            recordNumber: `VP-DEMO-${String(i + 1).padStart(3, '0')}`,
            createdAt: startedAt,
          },
        },
      },
    })
  }
  await tx.guardianLink.create({
    data: {
      id: demoId('guardian'),
      guardianUserId: demoId('patient-user', 28),
      patientId: demoId('patient', 29),
      relationship: 'mãe',
      startedAt,
    },
  })
  for (const [i, name] of patientNames.entries()) {
    await tx.consentEvent.create({
      data: {
        id: demoId('data-consent', i),
        patientId: demoId('patient', i),
        documentVersionId: term.id,
        actorUserId: demoId('patient-user', i === 29 ? 28 : i),
        source: 'portal',
        action: 'accept',
        occurredAt: now,
        consentingPersonName:
          i === 29 ? 'Paula Monteiro (demonstração)' : `${name} (demonstração)`,
        guardianLinkId: i === 29 ? demoId('guardian') : null,
        consentingRelationship: i === 29 ? 'mãe' : null,
      },
    })
    await audit.append({
      ...context,
      action: 'demo.fictional_consent_seeded',
      resourceType: 'Patient',
      resourceId: demoId('patient', i),
      subjectPatientId: demoId('patient', i),
    })
  }
  for (const [i, name] of specialties.entries())
    await tx.specialty.create({
      data: {
        id: demoId('specialty', i),
        code: `PRESENTATION${i + 1}`,
        name: `${name} (demo)`,
        allowedModalities: ['onsite', 'remote'],
        defaultMinutesFirst: 30,
        defaultMinutesReturn: 30,
      },
    })
  for (const [i, p] of professionals.entries()) {
    await tx.professionalProfile.create({
      data: {
        id: demoId('professional', i),
        userId: demoId('professional-user', i),
        councilType: p.council,
        councilNumber: `DEMO${i + 1}SEMVALIDADE`,
        councilRegion: 'CE',
        modalities: ['onsite', 'remote'],
        specialties: {
          create: { specialtyId: demoId('specialty', p.specialty) },
        },
      },
    })
    await tx.room.create({
      data: {
        id: demoId('room', i),
        name: `Consultório ${String(i + 1).padStart(2, '0')} (demo)`,
      },
    })
    await tx.scheduleVersion.create({
      data: {
        professionalId: demoId('professional', i),
        version: 1,
        clinicTimeZone: manifest.timeZone,
        publishedBy: adminId,
        publishedAt: startedAt,
        rules: {
          create: [1, 2, 3, 4, 5, 6, 7].flatMap((weekday) => [
            {
              weekday,
              localStart: '08:00',
              localEnd: '12:00',
              effectiveFrom: startedAt,
              modality: 'onsite' as const,
            },
            {
              weekday,
              localStart: '13:00',
              localEnd: '18:00',
              effectiveFrom: startedAt,
              modality: 'remote' as const,
            },
          ]),
        },
      },
    })
  }
}
