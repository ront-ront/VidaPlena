import { randomBytes, randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parse } from 'dotenv'
import { Secret, TOTP } from 'otpauth'
import { z } from 'zod'
import { PrismaAuditWriter } from '../../src/infrastructure/persistence/prisma/audit-writer'
import { syncAppointmentCareLink } from '../../src/infrastructure/persistence/prisma/care-link-store'
import { createPrismaClient } from '../../src/infrastructure/persistence/prisma/client'
import { JwtAccessTokens } from '../../src/infrastructure/security/access-tokens'
import { AesSecretBox } from '../../src/infrastructure/security/aes-secret-box'
import { BcryptPasswords } from '../../src/infrastructure/security/passwords'
import { loadConfig } from '../../src/shared/config/environment'

// Operator fixture for fictional actors only. Never changes existing accounts.
const manifestSchema = z.object({
  owner: z.literal('vidaplena-local-video-demo-v1'),
  patient: z.object({
    id: z.uuid(),
    profileId: z.uuid(),
    email: z.email(),
    password: z.string(),
    cpf: z.string(),
  }),
  professional: z.object({
    id: z.uuid(),
    profileId: z.uuid(),
    email: z.email(),
    password: z.string(),
    secret: z.string(),
  }),
  specialtyId: z.uuid(),
})
const directory = resolve('var/video-demo')
const credentialsPath = resolve(directory, 'participants.private.json')
const appointmentPath = resolve(directory, 'appointment.json')

function code(secret: string) {
  return new TOTP({
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  }).generate()
}
function fictitiousCpf() {
  let value = String(
    BigInt(`0x${randomBytes(4).toString('hex')}`) % 1_000_000_000n,
  ).padStart(9, '0')
  if (/^([0-9])\1+$/.test(value)) value = '123456789'
  for (const length of [9, 10]) {
    const sum = [...value].reduce(
      (total, digit, index) => total + Number(digit) * (length + 1 - index),
      0,
    )
    const check = (sum * 10) % 11
    value += check === 10 ? '0' : String(check)
  }
  return value
}

async function main() {
  const config = loadConfig({
    ...parse(await readFile('.env')),
    ...process.env,
  })
  if (config.environment !== 'development')
    throw new Error('Disponível somente em development.')
  const command = process.argv[2] ?? 'setup'
  if (!['setup', 'mfa', 'check'].includes(command))
    throw new Error('Use setup, mfa ou check.')
  let manifest: z.infer<typeof manifestSchema>
  try {
    manifest = manifestSchema.parse(
      JSON.parse(await readFile(credentialsPath, 'utf8')),
    )
  } catch (error) {
    if (
      (error as NodeJS.ErrnoException).code !== 'ENOENT' ||
      command !== 'setup'
    )
      throw error
    manifest = {
      owner: 'vidaplena-local-video-demo-v1',
      patient: {
        id: randomUUID(),
        profileId: randomUUID(),
        email: 'arthur.demo@vidaplena.test',
        password: `Demo!${randomBytes(18).toString('base64url')}`,
        cpf: fictitiousCpf(),
      },
      professional: {
        id: randomUUID(),
        profileId: randomUUID(),
        email: 'junior.demo@vidaplena.test',
        password: `Demo!${randomBytes(18).toString('base64url')}`,
        secret: new Secret({ size: 20 }).base32,
      },
      specialtyId: randomUUID(),
    }
    await mkdir(directory, { recursive: true, mode: 0o700 })
    await writeFile(credentialsPath, `${JSON.stringify(manifest, null, 2)}\n`, {
      mode: 0o600,
      flag: 'wx',
    })
  }
  if (command === 'mfa') {
    // Explicit local output for the owner of this fictional account, never a server bypass.
    console.log(code(manifest.professional.secret))
    return
  }
  const db = createPrismaClient(config.databaseUrl)
  try {
    if (command === 'check') {
      const { appointmentId } = z
        .object({ appointmentId: z.uuid() })
        .parse(JSON.parse(await readFile(appointmentPath, 'utf8')))
      const api = `http://127.0.0.1:${config.port}/v1`
      const origin = 'http://localhost:3000'
      const post = async (path: string, body: unknown) => {
        const response = await fetch(`${api}${path}`, {
          method: 'POST',
          headers: { Origin: origin, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
        const data = await response.json()
        if (!response.ok)
          throw new Error(
            `Falha HTTP ${response.status}: ${data.error?.code ?? 'unknown'}`,
          )
        return data
      }
      for (const [role, actor] of [
        ['patient', manifest.patient],
        ['professional', manifest.professional],
      ] as const) {
        let session = await post('/auth/login', {
          identifier: actor.email,
          password: actor.password,
        })
        if (role === 'professional') {
          if (session.status !== 'mfa_required' || session.enrollmentRequired)
            throw new Error('Desafio MFA inesperado.')
          session = await post('/auth/mfa/verify', {
            challengeId: session.challengeId,
            code: code(manifest.professional.secret),
          })
        }
        if (session.status !== 'authenticated')
          throw new Error('Login não autenticou.')
        try {
          for (const path of [
            '/me',
            `/teleconsultations/${appointmentId}/preflight`,
          ]) {
            const response = await fetch(`${api}${path}`, {
              headers: { Authorization: `Bearer ${session.accessToken}` },
            })
            if (!response.ok)
              throw new Error(`Falha ${role} ${path}: HTTP ${response.status}`)
          }
          console.log(
            JSON.stringify({
              role,
              login: 'ok',
              profile: 'ok',
              videoPreflight: 'ok',
            }),
          )
        } finally {
          // Verification sessions are real authenticated sessions, revoked after this check.
          const proof = await new JwtAccessTokens(config.jwtSecret).verify(
            session.accessToken,
          )
          if (proof)
            await db.session.updateMany({
              where: { id: proof.sessionId, userId: actor.id, revokedAt: null },
              data: { revokedAt: new Date() },
            })
        }
      }
      return
    }
    const passwords = new BcryptPasswords(
      config.passwordMinLength,
      config.passwordCommonListEnabled,
      config.bcryptRounds,
    )
    const patientHash = await passwords.hash(manifest.patient.password)
    const professionalHash = await passwords.hash(
      manifest.professional.password,
    )
    const appointment = await db.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('vidaplena-local-video-demo-v1'))`
        const admin = await tx.user.findFirst({
          where: {
            status: 'active',
            roles: { some: { roleCode: 'admin', revokedAt: null } },
          },
        })
        if (!admin)
          throw new Error(
            'Admin ativo necessário para identificar o operador do seed.',
          )
        const context = {
          actorRoles: [] as string[],
          requestId: randomUUID(),
          originClient: 'dev-video-demo',
          authorizationBasis: 'development_demo_seed',
        }
        const audit = new PrismaAuditWriter(tx)
        for (const [role, actor, name, hash] of [
          ['patient', manifest.patient, 'Arthur (demonstração)', patientHash],
          [
            'professional',
            manifest.professional,
            'Junior (demonstração)',
            professionalHash,
          ],
        ] as const) {
          const existing = await tx.user.findUnique({
            where: { email: actor.email },
          })
          if (existing && existing.id !== actor.id)
            throw new Error(
              'E-mail reservado já pertence a outro cadastro. Nenhuma conta alterada.',
            )
          if (existing) continue
          await tx.user.create({
            data: {
              id: actor.id,
              email: actor.email,
              fullName: name,
              status: 'active',
              emailVerifiedAt: new Date(),
              passwordHash: hash,
              mfaSecretEncrypted:
                role === 'professional'
                  ? new AesSecretBox(config.encryptionKey, 'mfa').seal(
                      manifest.professional.secret,
                      `mfa:${actor.id}`,
                    )
                  : null,
              roles: { create: { roleCode: role, grantedBy: admin.id } },
              passwordHistory: { create: { passwordHash: hash } },
            },
          })
          await audit.append({
            ...context,
            action: 'dev_demo.account_created',
            resourceType: 'User',
            resourceId: actor.id,
            metadata: { role },
          })
        }
        await tx.specialty.upsert({
          where: { id: manifest.specialtyId },
          update: {},
          create: {
            id: manifest.specialtyId,
            code: 'DEV-VIDEO-DEMO',
            name: 'Teleconsulta demonstrativa (sem uso clínico)',
            allowedModalities: ['remote'],
            defaultMinutesFirst: 120,
            defaultMinutesReturn: 120,
          },
        })
        await tx.patientProfile.upsert({
          where: { id: manifest.patient.profileId },
          update: {},
          create: {
            id: manifest.patient.profileId,
            userId: manifest.patient.id,
            fullName: 'Arthur (demonstração)',
            email: manifest.patient.email,
            cpf: manifest.patient.cpf,
            birthDate: new Date('2000-01-01'),
          },
        })
        await tx.professionalProfile.upsert({
          where: { id: manifest.professional.profileId },
          update: {},
          create: {
            id: manifest.professional.profileId,
            userId: manifest.professional.id,
            councilType: 'CRM',
            councilRegion: 'CE',
            councilNumber: 'DEMOSEMVALIDADE',
            modalities: ['remote'],
            specialties: { create: { specialtyId: manifest.specialtyId } },
          },
        })
        const term = await tx.consentDocumentVersion.findFirst({
          where: { kind: 'data', effectiveAt: { lte: new Date() } },
          orderBy: [
            { effectiveAt: 'desc' },
            { publishedAt: 'desc' },
            { id: 'desc' },
          ],
        })
        if (!term) throw new Error('Publique primeiro o termo de dados.')
        const priorConsent = await tx.consentEvent.findFirst({
          where: { patientId: manifest.patient.profileId },
        })
        if (!priorConsent) {
          await tx.consentEvent.create({
            data: {
              patientId: manifest.patient.profileId,
              documentVersionId: term.id,
              action: 'accept',
              actorUserId: manifest.patient.id,
              source: 'portal',
              consentingPersonName: 'Arthur (demonstração)',
            },
          })
          await audit.append({
            ...context,
            action: 'dev_demo.fictional_data_consent_seeded',
            resourceType: 'Patient',
            resourceId: manifest.patient.profileId,
            subjectPatientId: manifest.patient.profileId,
          })
        }
        await tx.scheduleVersion.upsert({
          where: {
            professionalId_version: {
              professionalId: manifest.professional.profileId,
              version: 1,
            },
          },
          update: {},
          create: {
            professionalId: manifest.professional.profileId,
            version: 1,
            clinicTimeZone: config.clinicTimeZone,
            publishedBy: admin.id,
            rules: {
              create: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
                weekday,
                localStart: '00:00',
                localEnd: '23:59',
                effectiveFrom: new Date('2026-12-11'),
                modality: 'remote',
              })),
            },
          },
        })
        const current = await tx.appointment.findFirst({
          where: {
            patientId: manifest.patient.profileId,
            professionalId: manifest.professional.profileId,
            status: { in: ['confirmed', 'waiting', 'in_service'] },
            startsAt: { lte: new Date() },
            endsAt: { gt: new Date() },
          },
        })
        if (current) return current
        const startsAt = new Date(Math.floor(Date.now() / 60000) * 60000)
        const endsAt = new Date(+startsAt + 120 * 60000)
        const row = await tx.appointment.create({
          data: {
            patientId: manifest.patient.profileId,
            professionalId: manifest.professional.profileId,
            specialtyId: manifest.specialtyId,
            modality: 'remote',
            visitType: 'first',
            startsAt,
            endsAt,
            durationMinutes: 120,
            specialtyVersion: 1,
            status: 'confirmed',
            bookingSource: 'fit_in',
            createdBy: admin.id,
            reason:
              'Encaixe demonstrativo DEV com dados fictícios; sem uso clínico.',
          },
        })
        await tx.slotReservation.create({
          data: {
            appointmentId: row.id,
            professionalId: row.professionalId,
            modality: 'remote',
            startsAt,
            endsAt,
            state: 'confirmed',
            requestKey: randomUUID(),
            requestHash: 'd'.repeat(64),
          },
        })
        await tx.appointmentHistory.create({
          data: {
            appointmentId: row.id,
            action: 'created',
            actorUserId: admin.id,
            origin: 'clinic',
            reason: row.reason,
            next: {
              status: 'confirmed',
              modality: 'remote',
              startsAt: startsAt.toISOString(),
              endsAt: endsAt.toISOString(),
            },
          },
        })
        await syncAppointmentCareLink(
          tx,
          row,
          config.careLinkPolicy,
          null,
          context,
        )
        await audit.append({
          ...context,
          action: 'dev_demo.appointment_created',
          resourceType: 'Appointment',
          resourceId: row.id,
          subjectPatientId: row.patientId,
        })
        return row
      },
      { timeout: 15000 },
    )
    const result = {
      appointmentId: appointment.id,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
      preparationUrl: `http://localhost:3000/teleconsultas/${appointment.id}/preparo`,
    }
    await writeFile(appointmentPath, `${JSON.stringify(result, null, 2)}\n`, {
      mode: 0o600,
    })
    await rm(resolve(directory, 'failure.private.txt'), { force: true })
    console.log(JSON.stringify({ ...result, credentialsPath }))
  } finally {
    await db.$disconnect()
  }
}

main().catch((error: unknown) => {
  console.error(
    'Falha na preparação DEV. Confira o ambiente, colisões de cadastro e disponibilidade; nenhum segredo foi exibido.',
  )
  if (error instanceof Error) {
    mkdir(directory, { recursive: true, mode: 0o700 })
      .then(() =>
        writeFile(
          resolve(directory, 'failure.private.txt'),
          error.stack ?? error.message,
          { mode: 0o600 },
        ),
      )
      .catch(() => {})
  }
  console.error(
    JSON.stringify({
      type: error instanceof Error ? error.name : 'unknown',
      code:
        typeof error === 'object' && error && 'code' in error
          ? String(error.code).replace(/[^A-Z0-9_]/g, '')
          : undefined,
    }),
  )
  process.exitCode = 1
})
